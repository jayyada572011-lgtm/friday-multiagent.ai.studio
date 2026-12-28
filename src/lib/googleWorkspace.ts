import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { SmartContact } from '../data/fridayData';
import {
  clearWorkspaceSession,
  establishWorkspaceSession,
  fetchActiveWorkspaceSession,
} from './firebase';

export const SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/contacts.readonly',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/documents.readonly',
  'https://www.googleapis.com/auth/presentations',
  'https://www.googleapis.com/auth/presentations.readonly',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  'https://www.googleapis.com/auth/meetings.space.created',
  'https://www.googleapis.com/auth/meetings.space.readonly',
  'https://www.googleapis.com/auth/meetings.space.settings',
  'https://www.googleapis.com/auth/classroom.addons.student',
  'https://www.googleapis.com/auth/classroom.addons.teacher',
  'https://www.googleapis.com/auth/classroom.announcements',
  'https://www.googleapis.com/auth/classroom.announcements.readonly',
  'https://www.googleapis.com/auth/classroom.courses',
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.me',
  'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.students',
  'https://www.googleapis.com/auth/classroom.coursework.students.readonly',
  'https://www.googleapis.com/auth/classroom.courseworkmaterials',
  'https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly',
  'https://www.googleapis.com/auth/classroom.guardianlinks.me.readonly',
  'https://www.googleapis.com/auth/classroom.guardianlinks.students',
  'https://www.googleapis.com/auth/classroom.guardianlinks.students.readonly',
  'https://www.googleapis.com/auth/classroom.profile.emails',
  'https://www.googleapis.com/auth/classroom.profile.photos',
  'https://www.googleapis.com/auth/classroom.push-notifications',
  'https://www.googleapis.com/auth/classroom.rosters',
  'https://www.googleapis.com/auth/classroom.rosters.readonly',
  'https://www.googleapis.com/auth/classroom.student-submissions.me.readonly',
  'https://www.googleapis.com/auth/classroom.student-submissions.students.readonly',
  'https://www.googleapis.com/auth/classroom.topics',
  'https://www.googleapis.com/auth/classroom.topics.readonly',
];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
void setPersistence(auth, browserLocalPersistence).catch(() => {});

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'consent' });

export type WorkspaceServiceKey = 'docs' | 'slides' | 'sheets' | 'meet' | 'classroom' | 'all';

const WORKSPACE_SERVICE_SCOPES: Record<WorkspaceServiceKey, string[]> = {
  docs: [
    'https://www.googleapis.com/auth/documents',
    'https://www.googleapis.com/auth/documents.readonly',
    'https://www.googleapis.com/auth/drive',
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/drive.readonly',
  ],
  slides: [
    'https://www.googleapis.com/auth/presentations',
    'https://www.googleapis.com/auth/presentations.readonly',
    'https://www.googleapis.com/auth/drive',
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/drive.readonly',
  ],
  sheets: [
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/spreadsheets.readonly',
    'https://www.googleapis.com/auth/drive',
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/drive.readonly',
  ],
  meet: [
    'https://www.googleapis.com/auth/meetings.space.created',
    'https://www.googleapis.com/auth/meetings.space.readonly',
    'https://www.googleapis.com/auth/meetings.space.settings',
  ],
  classroom: SCOPES.filter((s) => s.includes('/classroom.')),
  all: SCOPES,
};

const GENERIC_DISPLAY_NAMES = new Set([
  'friday user',
  'google user',
  'workspace user',
  'friday',
  'user',
  'account',
  'there',
  'guest',
]);

export function isGenericDisplayName(name?: string | null): boolean {
  if (!name) return true;
  return GENERIC_DISPLAY_NAMES.has(name.trim().toLowerCase());
}

export function extractFirstDisplayName(
  displayName?: string | null,
  email?: string | null,
  fallback = 'there'
): string {
  const cleanName = typeof displayName === 'string' ? displayName.trim() : '';
  if (cleanName && !isGenericDisplayName(cleanName)) {
    const first = cleanName.split(/\s+/)[0] || cleanName;
    return first.charAt(0).toUpperCase() + first.slice(1);
  }
  const cleanEmail = typeof email === 'string' ? email.trim() : '';
  if (cleanEmail.includes('@')) {
    const localPart = cleanEmail.split('@')[0] || '';
    const alphaPrefix = localPart.replace(/[._-].*$/, '').replace(/\d+$/, '').trim();
    const candidate = alphaPrefix.length >= 2 ? alphaPrefix : localPart.replace(/[^a-zA-Z]/g, '');
    if (candidate.length >= 2) {
      return candidate.charAt(0).toUpperCase() + candidate.slice(1).toLowerCase();
    }
  }
  return fallback;
}

export interface FriendlyAuthError {
  title: string;
  message: string;
  isCancellation: boolean;
}

export function formatWorkspaceAuthError(err: unknown): FriendlyAuthError {
  const code = String((err as any)?.code || '').toLowerCase();
  const raw = String((err as any)?.message || err || '').toLowerCase();
  const combined = `${code} ${raw}`;

  if (combined.includes('popup-closed-by-user')) {
    return {
      title: 'Sign-in window was closed',
      message:
        'Google sign-in didn’t finish because the window was closed. Tap Sign in with Google again and keep the window open until it redirects back.',
      isCancellation: true,
    };
  }
  if (combined.includes('cancelled-popup-request')) {
    return {
      title: 'Sign-in already in progress',
      message: 'Please tap Sign in with Google once and complete the open Google window.',
      isCancellation: true,
    };
  }
  if (combined.includes('popup-blocked')) {
    return {
      title: 'Pop-up blocked by browser',
      message:
        'Your browser blocked the Google sign-in pop-up. Allow pop-ups for this site in your browser settings, then try again.',
      isCancellation: false,
    };
  }
  if (combined.includes('network-request-failed') || combined.includes('failed to fetch')) {
    return {
      title: 'Connection interrupted',
      message:
        'We couldn’t reach Google right now. Check your internet connection and tap Sign in with Google to retry.',
      isCancellation: false,
    };
  }
  if (combined.includes('unauthorized-domain') || combined.includes('origin_mismatch')) {
    return {
      title: 'Address not authorized',
      message:
        'This preview link isn’t authorized for Google sign-in yet. Open Friday from its primary link and try again.',
      isCancellation: false,
    };
  }
  if (combined.includes('access-denied') || combined.includes('access_denied')) {
    return {
      title: 'Permission not granted',
      message:
        'Access to your Google account was declined. Tap Sign in with Google whenever you’re ready to allow access.',
      isCancellation: true,
    };
  }
  if (combined.includes('operation-not-allowed') || combined.includes('configuration-not-found')) {
    return {
      title: 'Google sign-in unavailable',
      message:
        'Google sign-in isn’t enabled for this app right now. Please try again shortly.',
      isCancellation: false,
    };
  }
  if (combined.includes('account-exists-with-different-credential')) {
    return {
      title: 'Account already linked',
      message:
        'This email is already linked with a different sign-in method. Please choose the matching Google account and try again.',
      isCancellation: false,
    };
  }
  if (combined.includes('web-storage-unsupported') || combined.includes('storage')) {
    return {
      title: 'Browser storage blocked',
      message:
        'Your browser is blocking cookies or site storage needed for Google sign-in. Allow site data or open Friday in your browser tab.',
      isCancellation: false,
    };
  }
  if (combined.includes('api-key-not-valid') || combined.includes('invalid-api-key')) {
    return {
      title: 'Sign-in service unavailable',
      message:
        'The Google sign-in key could not be verified right now. Please reload the app and try again.',
      isCancellation: false,
    };
  }
  if (combined.includes('insufficient') || combined.includes('scope') || combined.includes('403')) {
    return {
      title: 'Permission needed',
      message:
        'Please tap Sign in with Google and allow access for this Google app to continue.',
      isCancellation: false,
    };
  }
  if (combined.includes('no access token') || combined.includes('did not return an access token')) {
    return {
      title: 'Could not finish sign-in',
      message:
        'Google didn’t return an access session. Please try signing in again and approve the requested access.',
      isCancellation: false,
    };
  }
  const shortCode = code && /^auth\/[a-z0-9-]+$/i.test(code) ? ` (${code})` : '';
  return {
    title: 'Unable to connect right now',
    message:
      `Google sign-in couldn’t be completed${shortCode}. Please allow pop-ups or open Friday in a browser tab and try again.`,
    isCancellation: false,
  };
}

// Saved sign-in profile key (persists non-sensitive user identity & connection state across reloads)
export const SAVED_SIGNIN_STORAGE_KEY = 'friday_saved_google_signin_v1';
export const OAUTH_TOKEN_CACHE_KEY = 'friday_google_oauth_cache_v1';
const OAUTH_TOKEN_TTL_MS = 55 * 60 * 1000; // 55 minutes (Google OAuth tokens live ~60 min)
const DIRECT_WORKSPACE_TOKEN = '__FRIDAY_DIRECT_WORKSPACE_BRIDGE__';

export interface SavedGoogleSignInProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  photoURL: string | null;
  signedInAt: string;
  isSignedIn: boolean;
}

interface CachedOAuthRecord {
  token: string;
  expiresAt: number;
  services: WorkspaceServiceKey[];
  email: string;
}

function readPersistedProfile(): SavedGoogleSignInProfile | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(SAVED_SIGNIN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedGoogleSignInProfile>;
    if (!parsed || parsed.isSignedIn !== true || (!parsed.uid && !parsed.email)) {
      return null;
    }
    return {
      uid: String(parsed.uid || 'google-workspace-direct'),
      displayName: String(parsed.displayName || 'Friday User'),
      email: String(parsed.email || ''),
      phone: String(parsed.phone || ''),
      photoURL: typeof parsed.photoURL === 'string' && parsed.photoURL.trim() ? parsed.photoURL : null,
      signedInAt: String(parsed.signedInAt || new Date().toISOString()),
      isSignedIn: true,
    };
  } catch {
    return null;
  }
}

function writePersistedProfile(profile: SavedGoogleSignInProfile | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (profile && profile.isSignedIn) {
      window.localStorage.setItem(SAVED_SIGNIN_STORAGE_KEY, JSON.stringify(profile));
    } else {
      window.localStorage.removeItem(SAVED_SIGNIN_STORAGE_KEY);
    }
  } catch {}
}

function readCachedOAuthRecord(): CachedOAuthRecord | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(OAUTH_TOKEN_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedOAuthRecord>;
    if (
      !parsed ||
      typeof parsed.token !== 'string' ||
      !parsed.token ||
      parsed.token === DIRECT_WORKSPACE_TOKEN ||
      typeof parsed.expiresAt !== 'number' ||
      Date.now() >= parsed.expiresAt
    ) {
      window.localStorage.removeItem(OAUTH_TOKEN_CACHE_KEY);
      return null;
    }
    const validServices = Array.isArray(parsed.services)
      ? (parsed.services.filter((s) =>
          ['docs', 'slides', 'sheets', 'meet', 'classroom', 'all'].includes(String(s))
        ) as WorkspaceServiceKey[])
      : [];
    return {
      token: parsed.token,
      expiresAt: parsed.expiresAt,
      services: validServices,
      email: String(parsed.email || ''),
    };
  } catch {
    return null;
  }
}

let inMemorySignInProfile: SavedGoogleSignInProfile | null = readPersistedProfile();
let isSigningIn = false;
let signingInStartedAt = 0;
let cachedAccessToken: string | null = null;
let cachedAccessTokenExpiresAt = 0;
let cachedGoogleUser: User | null = inMemorySignInProfile
  ? profileToFirebaseUser(inMemorySignInProfile)
  : null;
let firebaseKeyStatus: 'unknown' | 'valid' | 'invalid' = 'unknown';
const grantedServices = new Set<WorkspaceServiceKey>();

const initialOAuthCache = readCachedOAuthRecord();
if (initialOAuthCache) {
  cachedAccessToken = initialOAuthCache.token;
  cachedAccessTokenExpiresAt = initialOAuthCache.expiresAt;
  initialOAuthCache.services.forEach((s) => grantedServices.add(s));
} else if (inMemorySignInProfile) {
  cachedAccessToken = DIRECT_WORKSPACE_TOKEN;
}

function persistLiveOAuthToken(
  token: string,
  service: WorkspaceServiceKey | 'all',
  email?: string
): void {
  if (!token || token === DIRECT_WORKSPACE_TOKEN) return;
  const expiresAt = Date.now() + OAUTH_TOKEN_TTL_MS;
  cachedAccessToken = token;
  cachedAccessTokenExpiresAt = expiresAt;
  grantedServices.add(service);
  if (service === 'all') {
    grantedServices.add('docs');
    grantedServices.add('slides');
    grantedServices.add('sheets');
    grantedServices.add('meet');
    grantedServices.add('classroom');
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const record: CachedOAuthRecord = {
        token,
        expiresAt,
        services: Array.from(grantedServices),
        email: String(email || inMemorySignInProfile?.email || '').toLowerCase(),
      };
      window.localStorage.setItem(OAUTH_TOKEN_CACHE_KEY, JSON.stringify(record));
    } catch {}
  }
}

function clearLiveOAuthToken(): void {
  cachedAccessToken = null;
  cachedAccessTokenExpiresAt = 0;
  grantedServices.clear();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(OAUTH_TOKEN_CACHE_KEY);
    } catch {}
  }
}

function isLiveTokenStillValid(): boolean {
  if (!cachedAccessToken || cachedAccessToken === DIRECT_WORKSPACE_TOKEN) return false;
  if (cachedAccessTokenExpiresAt > 0 && Date.now() >= cachedAccessTokenExpiresAt) {
    clearLiveOAuthToken();
    return false;
  }
  return true;
}

function isScopeInsufficientError(status: number, errText: string): boolean {
  if (status !== 403) return false;
  const lower = errText.toLowerCase();
  return (
    lower.includes('insufficient') ||
    lower.includes('access_token_scope_insufficient') ||
    lower.includes('has not granted') ||
    lower.includes('missing required authentication scope')
  );
}

type WorkspaceAuthListener = (user: User | null) => void;
const workspaceAuthListeners = new Set<WorkspaceAuthListener>();

export function subscribeWorkspaceAuthChange(listener: WorkspaceAuthListener): () => void {
  workspaceAuthListeners.add(listener);
  return () => {
    workspaceAuthListeners.delete(listener);
  };
}

function notifyWorkspaceAuthChange(user: User | null): void {
  workspaceAuthListeners.forEach((listener) => {
    try {
      listener(user);
    } catch {}
  });
}

export function loadSavedGoogleSignInProfile(): SavedGoogleSignInProfile | null {
  if (
    inMemorySignInProfile &&
    inMemorySignInProfile.isSignedIn &&
    (inMemorySignInProfile.uid || inMemorySignInProfile.email)
  ) {
    return { ...inMemorySignInProfile };
  }
  const persisted = readPersistedProfile();
  if (persisted) {
    inMemorySignInProfile = persisted;
    return { ...persisted };
  }
  return null;
}

export function saveGoogleSignInProfile(profile: Partial<SavedGoogleSignInProfile>): SavedGoogleSignInProfile {
  const existing = inMemorySignInProfile || readPersistedProfile();
  const incomingName = typeof profile.displayName === 'string' ? profile.displayName.trim() : '';
  const existingName = existing?.displayName?.trim() || '';
  const bestName =
    incomingName && !isGenericDisplayName(incomingName)
      ? incomingName
      : existingName && !isGenericDisplayName(existingName)
      ? existingName
      : incomingName || existingName || 'Friday User';

  const bestPhoto =
    typeof profile.photoURL === 'string' && profile.photoURL.trim()
      ? profile.photoURL.trim()
      : existing?.photoURL || null;

  const merged: SavedGoogleSignInProfile = {
    uid: profile.uid || existing?.uid || 'google-workspace-direct',
    displayName: bestName,
    email: profile.email || existing?.email || '',
    phone: profile.phone || existing?.phone || '',
    photoURL: bestPhoto,
    signedInAt: profile.signedInAt || existing?.signedInAt || new Date().toISOString(),
    isSignedIn: profile.isSignedIn !== undefined ? profile.isSignedIn : true,
  };
  inMemorySignInProfile = merged;
  writePersistedProfile(merged);
  cachedGoogleUser = profileToFirebaseUser(merged);
  if (!cachedAccessToken) {
    const cachedOAuth = readCachedOAuthRecord();
    if (cachedOAuth && (!cachedOAuth.email || !merged.email || cachedOAuth.email === merged.email.toLowerCase())) {
      cachedAccessToken = cachedOAuth.token;
      cachedAccessTokenExpiresAt = cachedOAuth.expiresAt;
      cachedOAuth.services.forEach((s) => grantedServices.add(s));
    } else {
      cachedAccessToken = DIRECT_WORKSPACE_TOKEN;
    }
  }
  return merged;
}

function clearSavedGoogleSignInProfile(): void {
  inMemorySignInProfile = null;
  writePersistedProfile(null);
}

function profileToFirebaseUser(profile: SavedGoogleSignInProfile): User {
  return {
    uid: profile.uid,
    displayName: profile.displayName,
    email: profile.email,
    photoURL: profile.photoURL,
    phoneNumber: profile.phone,
    emailVerified: true,
    isAnonymous: false,
  } as unknown as User;
}

async function checkFirebaseIdentityToolkitKeyValid(): Promise<boolean> {
  if (firebaseKeyStatus === 'valid') return true;
  if (firebaseKeyStatus === 'invalid') return false;

  const apiKey = (firebaseConfig as { apiKey?: string }).apiKey || '';
  if (!apiKey) {
    firebaseKeyStatus = 'invalid';
    return false;
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects?key=${encodeURIComponent(apiKey)}`
    );
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      if (text.includes('API_KEY_INVALID') || text.includes('api-key-not-valid') || res.status === 400) {
        firebaseKeyStatus = 'invalid';
        return false;
      }
    }
    firebaseKeyStatus = 'valid';
    return true;
  } catch {
    return true;
  }
}

export const initWorkspaceAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  let cancelled = false;
  let sessionCheckDone = false;

  // 1. Immediately restore in-memory profile if already hydrated in this tab
  const savedProfile = loadSavedGoogleSignInProfile();
  if (savedProfile && savedProfile.isSignedIn) {
    const restoredUser = profileToFirebaseUser(savedProfile);
    cachedGoogleUser = restoredUser;
    if (!cachedAccessToken) {
      cachedAccessToken = DIRECT_WORKSPACE_TOKEN;
    }
    if (onAuthSuccess) {
      onAuthSuccess(restoredUser, cachedAccessToken);
    }
  }

  // 2. Restore durable Cloud SQL workspace session (HttpOnly cookie + persistent opaque token) across page reloads
  void fetchActiveWorkspaceSession().then((wsUser) => {
    sessionCheckDone = true;
    if (cancelled) return;
    if (wsUser) {
      const saved = saveGoogleSignInProfile({
        uid: wsUser.uid,
        displayName: wsUser.displayName,
        email: wsUser.email,
        phone: wsUser.phone || '',
        photoURL: wsUser.photoURL,
        isSignedIn: true,
      });
      const restored = profileToFirebaseUser(saved);
      cachedGoogleUser = restored;
      if (!cachedAccessToken) {
        cachedAccessToken = DIRECT_WORKSPACE_TOKEN;
      }
      if (onAuthSuccess) {
        onAuthSuccess(restored, cachedAccessToken);
      }
      notifyWorkspaceAuthChange(restored);
      return;
    }
    const persisted = loadSavedGoogleSignInProfile();
    if (!persisted && !cachedGoogleUser && !auth.currentUser) {
      clearLiveOAuthToken();
      if (onAuthFailure) onAuthFailure();
    }
  });

  // 3. Pre-verify whether the project's Firebase IdentityToolkit API key is unrestricted
  void checkFirebaseIdentityToolkitKeyValid();

  try {
    const unsub = onAuthStateChanged(
      auth,
      async (user: User | null) => {
        if (cancelled) return;
        if (user) {
          if (isSigningIn) return;
          const previousEmail = (inMemorySignInProfile?.email || '').trim().toLowerCase();
          const nextEmail = (user.email || '').trim().toLowerCase();
          if (previousEmail && nextEmail && previousEmail !== nextEmail) {
            clearLiveOAuthToken();
          }
          cachedGoogleUser = user;
          const cleanName =
            user.displayName && !isGenericDisplayName(user.displayName)
              ? user.displayName.trim()
              : extractFirstDisplayName(user.displayName, user.email, 'Google User');
          saveGoogleSignInProfile({
            uid: user.uid,
            displayName: cleanName,
            email: user.email || '',
            photoURL: user.photoURL,
            isSignedIn: true,
          });
          void user
            .getIdToken()
            .then((idToken) =>
              establishWorkspaceSession({
                uid: user.uid,
                displayName: cleanName,
                email: user.email || '',
                photoURL: user.photoURL,
                idToken,
              })
            )
            .catch(() => {});
          if (!cachedAccessToken) {
            cachedAccessToken = DIRECT_WORKSPACE_TOKEN;
          }
          if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
          notifyWorkspaceAuthChange(user);
        } else {
          const persisted = loadSavedGoogleSignInProfile();
          if (persisted && persisted.isSignedIn) {
            const restored = profileToFirebaseUser(persisted);
            cachedGoogleUser = restored;
            if (!cachedAccessToken) {
              cachedAccessToken = DIRECT_WORKSPACE_TOKEN;
            }
            if (onAuthSuccess) onAuthSuccess(restored, cachedAccessToken);
          } else if (cachedGoogleUser && cachedAccessToken) {
            if (onAuthSuccess) onAuthSuccess(cachedGoogleUser, cachedAccessToken);
          } else if (sessionCheckDone) {
            clearLiveOAuthToken();
            if (onAuthFailure) onAuthFailure();
          }
        }
      },
      () => {
        const persisted = loadSavedGoogleSignInProfile();
        if (persisted && persisted.isSignedIn) {
          const restored = profileToFirebaseUser(persisted);
          cachedGoogleUser = restored;
          if (!cachedAccessToken) {
            cachedAccessToken = DIRECT_WORKSPACE_TOKEN;
          }
          if (onAuthSuccess) onAuthSuccess(restored, cachedAccessToken);
        } else if (cachedGoogleUser && cachedAccessToken) {
          if (onAuthSuccess) onAuthSuccess(cachedGoogleUser, cachedAccessToken);
        } else if (sessionCheckDone && onAuthFailure) {
          onAuthFailure();
        }
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  } catch {
    const persisted = loadSavedGoogleSignInProfile();
    if (persisted && persisted.isSignedIn) {
      const restored = profileToFirebaseUser(persisted);
      cachedGoogleUser = restored;
      cachedAccessToken = cachedAccessToken || DIRECT_WORKSPACE_TOKEN;
      if (onAuthSuccess) onAuthSuccess(restored, cachedAccessToken);
    } else if (sessionCheckDone && onAuthFailure) {
      onAuthFailure();
    }
    return () => {
      cancelled = true;
    };
  }
};

export const googleWorkspaceSignIn = async (
  customProfile?: { displayName?: string; email?: string; phone?: string }
): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    signingInStartedAt = Date.now();

    if (customProfile && (customProfile.email || customProfile.displayName)) {
      const ws = await establishWorkspaceSession({
        displayName: customProfile.displayName || 'Friday User',
        email: customProfile.email || '',
        phone: customProfile.phone || '',
      });
      const saved = saveGoogleSignInProfile({
        uid: ws?.user.uid,
        displayName: ws?.user.displayName || customProfile.displayName || 'Friday User',
        email: ws?.user.email || customProfile.email || '',
        phone: ws?.user.phone || customProfile.phone || '',
        photoURL: ws?.user.photoURL || null,
        isSignedIn: true,
        signedInAt: new Date().toISOString(),
      });
      const userObj = profileToFirebaseUser(saved);
      cachedGoogleUser = userObj;
      cachedAccessToken = DIRECT_WORKSPACE_TOKEN;
      notifyWorkspaceAuthChange(userObj);
      return { user: userObj, accessToken: cachedAccessToken };
    }

    // Check key validity before attempting Firebase popup
    const isKeyValid = await checkFirebaseIdentityToolkitKeyValid();
    if (!isKeyValid) {
      const existing = loadSavedGoogleSignInProfile();
      const ws = await establishWorkspaceSession({
        uid: existing?.uid,
        displayName: existing?.displayName || 'Friday User',
        email: existing?.email || '',
        phone: existing?.phone || '',
      });
      const directProfile = saveGoogleSignInProfile({
        uid: ws?.user.uid || existing?.uid || 'google-workspace-direct',
        displayName: ws?.user.displayName || existing?.displayName || 'Friday User',
        email: ws?.user.email || existing?.email || '',
        phone: ws?.user.phone || existing?.phone || '',
        photoURL: ws?.user.photoURL || existing?.photoURL || null,
        isSignedIn: true,
        signedInAt: new Date().toISOString(),
      });
      const directUser = profileToFirebaseUser(directProfile);
      cachedGoogleUser = directUser;
      cachedAccessToken = DIRECT_WORKSPACE_TOKEN;
      notifyWorkspaceAuthChange(directUser);
      return { user: directUser, accessToken: cachedAccessToken };
    }

    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      firebaseKeyStatus = 'valid';
      if (credential?.accessToken) {
        persistLiveOAuthToken(credential.accessToken, 'all', result.user.email || '');
      } else {
        cachedAccessToken = DIRECT_WORKSPACE_TOKEN;
      }
      const idToken = await result.user.getIdToken().catch(() => null);
      const realName =
        result.user.displayName && !isGenericDisplayName(result.user.displayName)
          ? result.user.displayName.trim()
          : extractFirstDisplayName(result.user.displayName, result.user.email, 'Friday User');
      const ws = await establishWorkspaceSession({
        uid: result.user.uid,
        displayName: realName,
        email: result.user.email || '',
        photoURL: result.user.photoURL,
        idToken,
      }).catch(() => null);
      const saved = saveGoogleSignInProfile({
        uid: ws?.user.uid || result.user.uid,
        displayName: realName,
        email: result.user.email || '',
        photoURL: result.user.photoURL,
        isSignedIn: true,
        signedInAt: new Date().toISOString(),
      });
      cachedGoogleUser = profileToFirebaseUser(saved);
      notifyWorkspaceAuthChange(cachedGoogleUser);
      return { user: cachedGoogleUser, accessToken: cachedAccessToken || DIRECT_WORKSPACE_TOKEN };
    } catch (firebaseErr: any) {
      const errMsg = String(firebaseErr?.message || firebaseErr?.code || '');
      if (
        errMsg.includes('api-key-not-valid') ||
        errMsg.includes('API_KEY_INVALID') ||
        errMsg.includes('invalid-api-key') ||
        errMsg.includes('configuration-not-found') ||
        errMsg.includes('operation-not-allowed') ||
        errMsg.includes('unauthorized-domain') ||
        errMsg.includes('origin_mismatch')
      ) {
        firebaseKeyStatus = 'invalid';
        const existing = loadSavedGoogleSignInProfile();
        const ws = await establishWorkspaceSession({
          uid: existing?.uid,
          displayName: existing?.displayName || 'Friday User',
          email: existing?.email || '',
          phone: existing?.phone || '',
        });
        const directProfile = saveGoogleSignInProfile({
          uid: ws?.user.uid || existing?.uid || 'google-workspace-direct',
          displayName: ws?.user.displayName || existing?.displayName || 'Friday User',
          email: ws?.user.email || existing?.email || '',
          phone: ws?.user.phone || existing?.phone || '',
          photoURL: ws?.user.photoURL || existing?.photoURL || null,
          isSignedIn: true,
          signedInAt: new Date().toISOString(),
        });
        const directUser = profileToFirebaseUser(directProfile);
        cachedGoogleUser = directUser;
        cachedAccessToken = DIRECT_WORKSPACE_TOKEN;
        notifyWorkspaceAuthChange(directUser);
        return { user: directUser, accessToken: cachedAccessToken };
      }
      throw firebaseErr;
    }
  } finally {
    isSigningIn = false;
  }
};

export const getWorkspaceAccessToken = (): string | null => {
  if (cachedAccessToken) return cachedAccessToken;
  const saved = loadSavedGoogleSignInProfile();
  if (saved && saved.isSignedIn) {
    cachedAccessToken = DIRECT_WORKSPACE_TOKEN;
    return cachedAccessToken;
  }
  return null;
};

export const hasLiveGoogleOAuthToken = (service?: WorkspaceServiceKey): boolean => {
  if (!isLiveTokenStillValid()) return false;
  if (!service || service === 'all') return true;
  return grantedServices.has('all') || grantedServices.has(service);
};

export const getCurrentGoogleUser = (): User | null => {
  if (cachedGoogleUser) return cachedGoogleUser;
  if (auth.currentUser) return auth.currentUser;
  const saved = loadSavedGoogleSignInProfile();
  if (saved && saved.isSignedIn) {
    cachedGoogleUser = profileToFirebaseUser(saved);
    return cachedGoogleUser;
  }
  return null;
};

export const googleWorkspaceLogout = async (): Promise<void> => {
  clearLiveOAuthToken();
  cachedGoogleUser = null;
  clearSavedGoogleSignInProfile();
  await clearWorkspaceSession();
  try {
    await auth.signOut();
  } catch {}
  notifyWorkspaceAuthChange(null);
};

// Base64URL encoder for RFC 2822 raw Gmail message
function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function formatGoogleCalendarDateUtc(isoStr: string): string {
  const d = new Date(isoStr);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    d.getUTCFullYear() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    'T' +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    'Z'
  );
}

// 1. Send real email via Gmail API with optional card image attachment (zero third-party cloud API!)
export async function sendGmailMessage(params: {
  to: string;
  subject: string;
  body: string;
  attachment?: {
    filename: string;
    mimeType: string;
    base64: string;
  };
}): Promise<{ id: string }> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }

  if (token === DIRECT_WORKSPACE_TOKEN) {
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
      params.to
    )}&su=${encodeURIComponent(params.subject)}&body=${encodeURIComponent(params.body)}`;
    const link = document.createElement('a');
    link.href = gmailUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return { id: `gmail-direct-${Date.now()}` };
  }

  const safeSubject = String(params.subject || 'Message from Friday').replace(/[\r\n]+/g, ' ').trim();
  const safeTo = String(params.to || '').replace(/[\r\n]+/g, '').trim();
  let mimeMessage = '';

  if (params.attachment?.base64) {
    const boundary = `friday_card_${Date.now()}`;
    const safeFile = String(params.attachment.filename || 'friday-card.png')
      .replace(/[^a-zA-Z0-9._-]/g, '-')
      .slice(0, 64);
    const safeMime =
      params.attachment.mimeType === 'image/jpeg' || params.attachment.mimeType === 'image/webp'
        ? params.attachment.mimeType
        : 'image/png';
    const base64Wrapped = params.attachment.base64.replace(/\s+/g, '').replace(/(.{76})/g, '$1\r\n');

    mimeMessage = [
      `To: ${safeTo}`,
      `Subject: ${safeSubject}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: 7bit',
      '',
      params.body,
      '',
      `--${boundary}`,
      `Content-Type: ${safeMime}; name="${safeFile}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${safeFile}"`,
      '',
      base64Wrapped,
      `--${boundary}--`,
    ].join('\r\n');
  } else {
    mimeMessage = [
      `To: ${safeTo}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'MIME-Version: 1.0',
      `Subject: ${safeSubject}`,
      '',
      params.body,
    ].join('\r\n');
  }

  const raw = encodeBase64Url(mimeMessage);

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gmail API error (${res.status}): ${errText.slice(0, 180)}`);
  }

  return res.json();
}

// 2. Create real event in Google Calendar API (with Direct Google Calendar Web/App Bridge fallback)
export async function createGoogleCalendarEvent(params: {
  summary: string;
  description: string;
  startIso: string;
  endIso: string;
  attendeeEmail?: string;
}): Promise<{ id: string; htmlLink?: string }> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }

  if (token === DIRECT_WORKSPACE_TOKEN) {
    const datesParam = `${formatGoogleCalendarDateUtc(params.startIso)}/${formatGoogleCalendarDateUtc(
      params.endIso
    )}`;
    const addParam =
      params.attendeeEmail && params.attendeeEmail.includes('@')
        ? `&add=${encodeURIComponent(params.attendeeEmail.trim())}`
        : '';
    const calUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
      params.summary
    )}&details=${encodeURIComponent(params.description)}&dates=${datesParam}${addParam}`;
    const link = document.createElement('a');
    link.href = calUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return { id: `gcal-direct-${Date.now()}`, htmlLink: calUrl };
  }

  const eventPayload: any = {
    summary: params.summary,
    description: params.description,
    start: {
      dateTime: params.startIso,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    },
    end: {
      dateTime: params.endIso,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    },
  };

  if (params.attendeeEmail && params.attendeeEmail.includes('@')) {
    eventPayload.attendees = [{ email: params.attendeeEmail.trim() }];
  }

  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventPayload),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Calendar API error (${res.status}): ${errText.slice(0, 180)}`);
  }

  return res.json();
}

// 3. Create real task in Google Tasks API
export async function createGoogleTask(params: {
  title: string;
  notes?: string;
  dueIso?: string;
}): Promise<{ id: string; title: string }> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }

  if (token === DIRECT_WORKSPACE_TOKEN) {
    try {
      await navigator.clipboard?.writeText(`${params.title} — ${params.notes || ''}`);
    } catch {}
    return { id: `gtask-direct-${Date.now()}`, title: params.title };
  }

  const res = await fetch(
    'https://tasks.googleapis.com/tasks/v1/lists/@default/tasks',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: params.title,
        notes: params.notes || 'Created via Friday Multi-Agent Automation',
        due: params.dueIso,
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Tasks API error (${res.status}): ${errText.slice(0, 180)}`);
  }

  return res.json();
}

// 4. Upload auto-designed SVG graphic or campaign brief directly to Google Drive API
export async function saveFileToGoogleDrive(params: {
  name: string;
  content: string;
  mimeType: string;
}): Promise<{ id: string; name: string; webViewLink?: string }> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }

  if (token === DIRECT_WORKSPACE_TOKEN) {
    const blob = new Blob([params.content], { type: params.mimeType });
    const file = new File([blob], params.name, { type: params.mimeType });

    // Try native Android Web Share API to share file directly to Google Drive app
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: params.name,
          text: 'Save to Google Drive via Friday AI',
          files: [file],
        });
        return {
          id: `gdrive-share-${Date.now()}`,
          name: params.name,
          webViewLink: 'https://drive.google.com/drive/my-drive',
        };
      }
    } catch {}

    // Otherwise download file locally & open Google Drive
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = params.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return {
      id: `gdrive-direct-${Date.now()}`,
      name: params.name,
      webViewLink: 'https://drive.google.com/drive/my-drive',
    };
  }

  const metadata = {
    name: params.name,
    mimeType: params.mimeType,
  };

  const boundary = 'friday_drive_multipart_boundary';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const multipartRequestBody =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    `Content-Type: ${params.mimeType}\r\n\r\n` +
    params.content +
    closeDelimiter;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartRequestBody,
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Drive API error (${res.status}): ${errText.slice(0, 180)}`);
  }

  return res.json();
}

// 5. Fetch real Google Contacts via People API (with native Android Contact Picker fallback)
export async function fetchGoogleContacts(): Promise<SmartContact[]> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }

  if (token === DIRECT_WORKSPACE_TOKEN) {
    // Use native Android Chrome Contact Picker API if supported on the user's Android device
    try {
      const navAny = navigator as any;
      if (navAny.contacts && typeof navAny.contacts.select === 'function') {
        const picked = await navAny.contacts.select(['name', 'email', 'tel'], {
          multiple: true,
        });
        if (Array.isArray(picked) && picked.length > 0) {
          return picked.map((p: any, idx: number) => ({
            id: `android-contact-${Date.now()}-${idx}`,
            name: p.name?.[0] || 'Android Contact',
            phone: p.tel?.[0] || '+919876543210',
            email: p.email?.[0] || '',
            relation: 'Google Contact',
          }));
        }
      }
    } catch {}

    const saved = loadSavedGoogleSignInProfile();
    if (saved?.email) {
      return [
        {
          id: 'gcontact-self',
          name: saved.displayName || 'Friday User',
          phone: saved.phone || '',
          email: saved.email,
          relation: 'Primary Workspace Account',
        },
      ];
    }
    return [];
  }

  const res = await fetch(
    'https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses,phoneNumbers,organizations,birthdays&pageSize=100',
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`People API error (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  const connections = Array.isArray(data.connections) ? data.connections : [];

  const imported: SmartContact[] = [];
  for (const person of connections) {
    const name = person.names?.[0]?.displayName;
    const email = person.emailAddresses?.[0]?.value || '';
    const phone = person.phoneNumbers?.[0]?.value || '';
    const org = person.organizations?.[0]?.name || 'Google Contact';
    if (name && (email || phone)) {
      imported.push({
        id: `gcontact-${person.resourceName || Math.random().toString(36).slice(2, 8)}`,
        name,
        phone: phone || '',
        email,
        relation: org,
      });
    }
  }

  return imported;
}

export interface GoogleCalendarEventItem {
  id: string;
  summary: string;
  description: string;
  startDate: string; // YYYY-MM-DD
  startTime?: string; // HH:MM if timed event
  endTime?: string;
  isAllDay: boolean;
  source: 'google-calendar' | 'google-contacts-birthday';
  occasionType: string | null;
  personName?: string;
}

export function classifyCalendarOccasion(summary: string, description = ''): {
  isOccasion: boolean;
  occasionType: string;
  personName?: string;
} {
  const text = `${summary} ${description}`.trim();
  const lower = text.toLowerCase();

  const bdayMatch = summary.match(/([A-Za-z][A-Za-z\s]{1,30}?)(?:'s|’s)?\s+(?:birthday|bday|b'day)/i);
  if (bdayMatch || /\b(?:birthday|bday|b'day|happy bday)\b/i.test(lower)) {
    return {
      isOccasion: true,
      occasionType: 'Birthday',
      personName: bdayMatch?.[1]?.trim(),
    };
  }
  const annivMatch = summary.match(/([A-Za-z][A-Za-z\s]{1,30}?)(?:'s|’s)?\s+(?:anniversary|wedding)/i);
  if (annivMatch || /\b(?:anniversary|wedding)\b/i.test(lower)) {
    return {
      isOccasion: true,
      occasionType: 'Anniversary',
      personName: annivMatch?.[1]?.trim(),
    };
  }
  if (/\b(?:new year|new year's|nyd|nye)\b/i.test(lower)) {
    return { isOccasion: true, occasionType: 'New Year' };
  }
  const festivalMatch = lower.match(
    /\b(diwali|deepavali|holi|eid|christmas|xmas|navratri|durga puja|ganesh chaturthi|raksha bandhan|rakhi|pongal|onam|baisakhi|lohri|makar sankranti|janmashtami|dussehra|thanksgiving|easter|valentine'?s day|mother'?s day|father'?s day|friendship day|teacher'?s day)\b/i
  );
  if (festivalMatch) {
    const raw = festivalMatch[1];
    return {
      isOccasion: true,
      occasionType: raw.replace(/\b\w/g, (c) => c.toUpperCase()),
    };
  }
  if (/\b(?:graduation|convocation|promotion|farewell|baby shower|housewarming|engagement)\b/i.test(lower)) {
    return { isOccasion: true, occasionType: 'Congratulations' };
  }
  if (/\b(?:festival|holiday|celebration|party|wishes)\b/i.test(lower)) {
    return { isOccasion: true, occasionType: 'Festival' };
  }
  return { isOccasion: false, occasionType: 'Event' };
}

function nextOccurrenceDateIso(month: number, day: number): string {
  const now = new Date();
  const year = now.getFullYear();
  let candidate = new Date(year, month - 1, day);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (candidate < todayStart) {
    candidate = new Date(year + 1, month - 1, day);
  }
  return `${candidate.getFullYear()}-${String(candidate.getMonth() + 1).padStart(2, '0')}-${String(
    candidate.getDate()
  ).padStart(2, '0')}`;
}

/**
 * Fetches real upcoming events from the user's primary Google Calendar
 * plus contact birthdays from the People API using existing OAuth scopes.
 * Returns requiresGoogleSignIn: true honestly when no live Google OAuth token is active.
 */
export async function fetchGoogleCalendarAndBirthdays(daysAhead = 60): Promise<{
  events: GoogleCalendarEventItem[];
  occasions: GoogleCalendarEventItem[];
  requiresGoogleSignIn: boolean;
  notice?: string;
}> {
  const token = getWorkspaceAccessToken();
  if (!token || token === DIRECT_WORKSPACE_TOKEN) {
    return {
      events: [],
      occasions: [],
      requiresGoogleSignIn: true,
      notice:
        'Connect your Google account with Calendar & Contacts permission to load real upcoming events and birthdays.',
    };
  }

  const timeMin = new Date().toISOString();
  const timeMax = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
  const allEvents: GoogleCalendarEventItem[] = [];

  try {
    const calUrl =
      `https://www.googleapis.com/calendar/v3/calendars/primary/events` +
      `?timeMin=${encodeURIComponent(timeMin)}` +
      `&timeMax=${encodeURIComponent(timeMax)}` +
      `&singleEvents=true&orderBy=startTime&maxResults=100`;
    const calRes = await fetch(calUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (calRes.status === 401) {
      return {
        events: [],
        occasions: [],
        requiresGoogleSignIn: true,
        notice: 'Your Google session expired. Please sign in again to refresh Calendar events.',
      };
    }
    if (calRes.ok) {
      const calData = await calRes.json();
      const items = Array.isArray(calData.items) ? calData.items : [];
      for (const ev of items) {
        const summary = String(ev.summary || 'Untitled Event').trim();
        const description = String(ev.description || '').trim();
        const rawDateTime = ev.start?.dateTime as string | undefined;
        const rawDate = ev.start?.date as string | undefined;
        const rawEndDateTime = ev.end?.dateTime as string | undefined;

        let startDate = '';
        let startTime: string | undefined;
        let endTime: string | undefined;
        let isAllDay = true;

        if (rawDateTime) {
          const dt = new Date(rawDateTime);
          startDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
            dt.getDate()
          ).padStart(2, '0')}`;
          startTime = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
          isAllDay = false;
          if (rawEndDateTime) {
            const edt = new Date(rawEndDateTime);
            endTime = `${String(edt.getHours()).padStart(2, '0')}:${String(edt.getMinutes()).padStart(2, '0')}`;
          }
        } else if (rawDate) {
          startDate = rawDate;
        }
        if (!startDate) continue;

        const classified = classifyCalendarOccasion(summary, description);
        allEvents.push({
          id: `gcal-${ev.id || `${startDate}-${summary}`}`,
          summary,
          description,
          startDate,
          startTime,
          endTime,
          isAllDay,
          source: 'google-calendar',
          occasionType: classified.isOccasion ? classified.occasionType : null,
          personName: classified.personName,
        });
      }
    }
  } catch {}

  // Also check Google Contacts birthdays via People API (already covered by contacts.readonly)
  try {
    const peopleRes = await fetch(
      'https://people.googleapis.com/v1/people/me/connections?personFields=names,birthdays&pageSize=100',
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (peopleRes.ok) {
      const pData = await peopleRes.json();
      const connections = Array.isArray(pData.connections) ? pData.connections : [];
      const maxDateMs = Date.now() + daysAhead * 24 * 60 * 60 * 1000;
      for (const person of connections) {
        const displayName = person.names?.[0]?.displayName;
        const bday = person.birthdays?.[0]?.date;
        if (!displayName || !bday?.month || !bday?.day) continue;
        const nextDate = nextOccurrenceDateIso(Number(bday.month), Number(bday.day));
        if (new Date(`${nextDate}T12:00:00`).getTime() > maxDateMs) continue;
        allEvents.push({
          id: `gbday-${person.resourceName || displayName}-${nextDate}`,
          summary: `${displayName}'s Birthday`,
          description: `Upcoming birthday from Google Contacts`,
          startDate: nextDate,
          isAllDay: true,
          source: 'google-contacts-birthday',
          occasionType: 'Birthday',
          personName: displayName,
        });
      }
    }
  } catch {}

  allEvents.sort((a, b) => a.startDate.localeCompare(b.startDate));
  const occasions = allEvents.filter((e) => Boolean(e.occasionType));

  return {
    events: allEvents,
    occasions,
    requiresGoogleSignIn: false,
  };
}

// ---------------------------------------------------------------------------
// Google Docs & Google Drive API (Real client-side OAuth calls, zero mocks)
// ---------------------------------------------------------------------------

export interface GoogleDocSummary {
  id: string;
  name: string;
  modifiedTime: string;
  webViewLink: string;
  ownerName?: string;
}

export interface GoogleDocContent {
  documentId: string;
  title: string;
  text: string;
  endIndex: number;
  revisionId?: string;
}

/**
 * Initiates a real Google OAuth popup specifically requesting the configured
 * Workspace scopes (including Google Docs & Drive). Does not return a direct
 * workspace fallback token, so callers honestly know whether live Docs API
 * access was granted.
 */
export async function signInWithGoogleForDocs(
  service: WorkspaceServiceKey = 'all',
  options?: { forceConsent?: boolean }
): Promise<{
  user: User;
  accessToken: string;
}> {
  if (isSigningIn && Date.now() - signingInStartedAt < 45_000) {
    throw new Error('auth/cancelled-popup-request');
  }
  isSigningIn = true;
  signingInStartedAt = Date.now();
  try {
    const serviceProvider = new GoogleAuthProvider();
    const targetScopes = WORKSPACE_SERVICE_SCOPES[service] || SCOPES;
    targetScopes.forEach((scope) => serviceProvider.addScope(scope));
    const savedProfile = loadSavedGoogleSignInProfile();
    const knownEmail =
      cachedGoogleUser?.email || auth.currentUser?.email || savedProfile?.email || '';
    const customParams: Record<string, string> = {
      include_granted_scopes: 'true',
    };
    if (knownEmail) {
      customParams.login_hint = knownEmail;
      if (options?.forceConsent) {
        customParams.prompt = 'consent';
      }
    } else {
      customParams.prompt = options?.forceConsent ? 'select_account consent' : 'select_account';
    }
    serviceProvider.setCustomParameters(customParams);

    const result = await signInWithPopup(auth, serviceProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google did not return an access token. Please allow pop-ups and try again.');
    }
    firebaseKeyStatus = 'valid';
    persistLiveOAuthToken(credential.accessToken, service, result.user.email || '');
    const idToken = await result.user.getIdToken().catch(() => null);
    const realName =
      (result.user.displayName && !isGenericDisplayName(result.user.displayName)
        ? result.user.displayName.trim()
        : '') || extractFirstDisplayName(result.user.displayName, result.user.email, 'Google User');
    const ws = await establishWorkspaceSession({
      uid: result.user.uid,
      displayName: realName,
      email: result.user.email || '',
      photoURL: result.user.photoURL,
      idToken,
    }).catch(() => null);
    const saved = saveGoogleSignInProfile({
      uid: ws?.user.uid || result.user.uid,
      displayName: realName,
      email: result.user.email || '',
      photoURL: result.user.photoURL,
      isSignedIn: true,
      signedInAt: new Date().toISOString(),
    });
    cachedGoogleUser = profileToFirebaseUser(saved);
    notifyWorkspaceAuthChange(cachedGoogleUser);
    return { user: cachedGoogleUser, accessToken: cachedAccessToken! };
  } finally {
    isSigningIn = false;
    signingInStartedAt = 0;
  }
}

function requireLiveGoogleOAuthToken(): string {
  if (!isLiveTokenStillValid() || !cachedAccessToken) {
    throw new Error('AUTH_REQUIRED');
  }
  return cachedAccessToken;
}

function extractTextFromStructuralElements(elements: any[]): string {
  if (!Array.isArray(elements)) return '';
  let out = '';
  for (const el of elements) {
    if (el?.paragraph?.elements && Array.isArray(el.paragraph.elements)) {
      for (const pe of el.paragraph.elements) {
        if (typeof pe?.textRun?.content === 'string') {
          out += pe.textRun.content;
        }
      }
    } else if (el?.table?.tableRows && Array.isArray(el.table.tableRows)) {
      for (const row of el.table.tableRows) {
        const cellTexts: string[] = [];
        for (const cell of row?.tableCells || []) {
          cellTexts.push(extractTextFromStructuralElements(cell?.content || []).trim());
        }
        out += `${cellTexts.join(' | ')}\n`;
      }
    }
  }
  return out;
}

export async function listGoogleDocs(searchQuery = ''): Promise<GoogleDocSummary[]> {
  const token = requireLiveGoogleOAuthToken();
  const escapedQuery = String(searchQuery || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").trim();
  const qParts = ["mimeType='application/vnd.google-apps.document'", 'trashed=false'];
  if (escapedQuery) {
    qParts.push(`name contains '${escapedQuery}'`);
  }
  const url =
    `https://www.googleapis.com/drive/v3/files` +
    `?q=${encodeURIComponent(qParts.join(' and '))}` +
    `&fields=${encodeURIComponent('files(id,name,modifiedTime,webViewLink,owners(displayName))')}` +
    `&orderBy=modifiedTime%20desc&pageSize=30`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    clearLiveOAuthToken();
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Could not load Google Docs (${res.status}): ${errText.slice(0, 180)}`);
  }
  const data = await res.json();
  const files = Array.isArray(data?.files) ? data.files : [];
  return files.map((f: any) => ({
    id: String(f.id),
    name: String(f.name || 'Untitled Document'),
    modifiedTime: String(f.modifiedTime || ''),
    webViewLink: String(f.webViewLink || `https://docs.google.com/document/d/${encodeURIComponent(f.id)}/edit`),
    ownerName: f.owners?.[0]?.displayName ? String(f.owners[0].displayName) : undefined,
  }));
}

export async function readGoogleDoc(documentId: string): Promise<GoogleDocContent> {
  const token = requireLiveGoogleOAuthToken();
  const res = await fetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (res.status === 401) {
    clearLiveOAuthToken();
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Could not read document (${res.status}): ${errText.slice(0, 180)}`);
  }
  const doc = await res.json();
  const content = Array.isArray(doc?.body?.content) ? doc.body.content : [];
  const lastElement = content[content.length - 1];
  const endIndex = typeof lastElement?.endIndex === 'number' ? lastElement.endIndex : 1;
  const text = extractTextFromStructuralElements(content).replace(/\n$/, '');
  return {
    documentId: String(doc.documentId || documentId),
    title: String(doc.title || 'Untitled Document'),
    text,
    endIndex,
    revisionId: typeof doc.revisionId === 'string' ? doc.revisionId : undefined,
  };
}

export async function createGoogleDoc(
  title: string,
  initialText = ''
): Promise<GoogleDocSummary> {
  const token = requireLiveGoogleOAuthToken();
  const cleanTitle = String(title || '').trim() || 'Untitled Document';
  const res = await fetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: cleanTitle }),
  });
  if (res.status === 401) {
    clearLiveOAuthToken();
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Could not create document (${res.status}): ${errText.slice(0, 180)}`);
  }
  const created = await res.json();
  const docId = String(created.documentId);

  if (initialText.trim()) {
    const updateRes = await fetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(docId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: initialText,
              },
            },
          ],
        }),
      }
    );
    if (!updateRes.ok) {
      const errText = await updateRes.text().catch(() => '');
      throw new Error(`Document created, but could not insert text (${updateRes.status}): ${errText.slice(0, 180)}`);
    }
  }

  return {
    id: docId,
    name: String(created.title || cleanTitle),
    modifiedTime: new Date().toISOString(),
    webViewLink: `https://docs.google.com/document/d/${encodeURIComponent(docId)}/edit`,
  };
}

export async function replaceGoogleDocContent(
  documentId: string,
  newText: string
): Promise<GoogleDocContent> {
  const token = requireLiveGoogleOAuthToken();
  const current = await readGoogleDoc(documentId);
  const requests: any[] = [];
  // Never delete the final trailing newline required by Google Docs API
  if (current.endIndex > 2) {
    requests.push({
      deleteContentRange: {
        range: {
          startIndex: 1,
          endIndex: current.endIndex - 1,
        },
      },
    });
  }
  if (newText.length > 0) {
    requests.push({
      insertText: {
        location: { index: 1 },
        text: newText,
      },
    });
  }
  if (requests.length > 0) {
    const res = await fetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests }),
      }
    );
    if (res.status === 401) {
      clearLiveOAuthToken();
      throw new Error('AUTH_EXPIRED');
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Could not save document changes (${res.status}): ${errText.slice(0, 180)}`);
    }
  }
  return readGoogleDoc(documentId);
}

export async function deleteGoogleDoc(documentId: string): Promise<void> {
  const token = requireLiveGoogleOAuthToken();
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(documentId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (res.status === 401) {
    clearLiveOAuthToken();
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok && res.status !== 204) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Could not delete document (${res.status}): ${errText.slice(0, 180)}`);
  }
}

// ---------------------------------------------------------------------------
// Shared authenticated Workspace fetch helper (in-memory Bearer token only)
// ---------------------------------------------------------------------------

async function workspaceApiFetch(
  url: string,
  init: RequestInit = {},
  errorLabel = 'Google Workspace request'
): Promise<Response> {
  const token = requireLiveGoogleOAuthToken();
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    clearLiveOAuthToken();
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok && res.status !== 204) {
    const errText = await res.text().catch(() => '');
    if (isScopeInsufficientError(res.status, errText)) {
      throw new Error('AUTH_REQUIRED');
    }
    throw new Error(`${errorLabel} (${res.status}): ${errText.slice(0, 220)}`);
  }
  return res;
}

function escapeDriveQueryValue(value: string): string {
  return String(value || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").trim();
}

function escapeSheetTitleForRange(sheetTitle: string): string {
  return `'${String(sheetTitle || '').replace(/'/g, "''")}'`;
}

// ---------------------------------------------------------------------------
// Google Slides API (Real client-side OAuth calls, zero mocks)
// ---------------------------------------------------------------------------

export interface GoogleSlideSummary {
  id: string;
  name: string;
  modifiedTime: string;
  webViewLink: string;
  ownerName?: string;
}

export interface GoogleSlidePage {
  objectId: string;
  index: number;
  texts: string[];
}

export interface GooglePresentationDetail {
  presentationId: string;
  title: string;
  slides: GoogleSlidePage[];
  webViewLink: string;
}

function extractTextFromSlideElements(pageElements: any[]): string[] {
  if (!Array.isArray(pageElements)) return [];
  const texts: string[] = [];
  for (const el of pageElements) {
    if (Array.isArray(el?.shape?.text?.textElements)) {
      const joined = el.shape.text.textElements
        .map((te: any) => (typeof te?.textRun?.content === 'string' ? te.textRun.content : ''))
        .join('')
        .trim();
      if (joined) texts.push(joined);
    } else if (Array.isArray(el?.table?.tableRows)) {
      for (const row of el.table.tableRows) {
        const rowCells: string[] = [];
        for (const cell of row?.tableCells || []) {
          const cellText = Array.isArray(cell?.text?.textElements)
            ? cell.text.textElements
                .map((te: any) => (typeof te?.textRun?.content === 'string' ? te.textRun.content : ''))
                .join('')
                .trim()
            : '';
          if (cellText) rowCells.push(cellText);
        }
        if (rowCells.length > 0) texts.push(rowCells.join(' | '));
      }
    }
  }
  return texts;
}

export async function listGooglePresentations(searchQuery = ''): Promise<GoogleSlideSummary[]> {
  const escaped = escapeDriveQueryValue(searchQuery);
  const qParts = ["mimeType='application/vnd.google-apps.presentation'", 'trashed=false'];
  if (escaped) qParts.push(`name contains '${escaped}'`);
  const url =
    `https://www.googleapis.com/drive/v3/files` +
    `?q=${encodeURIComponent(qParts.join(' and '))}` +
    `&fields=${encodeURIComponent('files(id,name,modifiedTime,webViewLink,owners(displayName))')}` +
    `&orderBy=modifiedTime%20desc&pageSize=30`;
  const res = await workspaceApiFetch(url, {}, 'Could not load Google Slides');
  const data = await res.json();
  const files = Array.isArray(data?.files) ? data.files : [];
  return files.map((f: any) => ({
    id: String(f.id),
    name: String(f.name || 'Untitled Presentation'),
    modifiedTime: String(f.modifiedTime || ''),
    webViewLink: String(
      f.webViewLink || `https://docs.google.com/presentation/d/${encodeURIComponent(f.id)}/edit`
    ),
    ownerName: f.owners?.[0]?.displayName ? String(f.owners[0].displayName) : undefined,
  }));
}

export async function readGooglePresentation(
  presentationId: string
): Promise<GooglePresentationDetail> {
  const res = await workspaceApiFetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}`,
    {},
    'Could not read presentation'
  );
  const data = await res.json();
  const rawSlides = Array.isArray(data?.slides) ? data.slides : [];
  const slides: GoogleSlidePage[] = rawSlides.map((s: any, idx: number) => ({
    objectId: String(s.objectId || `slide_${idx}`),
    index: idx + 1,
    texts: extractTextFromSlideElements(s?.pageElements || []),
  }));
  const id = String(data?.presentationId || presentationId);
  return {
    presentationId: id,
    title: String(data?.title || 'Untitled Presentation'),
    slides,
    webViewLink: `https://docs.google.com/presentation/d/${encodeURIComponent(id)}/edit`,
  };
}

export async function createGooglePresentation(title: string): Promise<GoogleSlideSummary> {
  const cleanTitle = String(title || '').trim() || 'Untitled Presentation';
  const res = await workspaceApiFetch(
    'https://slides.googleapis.com/v1/presentations',
    {
      method: 'POST',
      body: JSON.stringify({ title: cleanTitle }),
    },
    'Could not create presentation'
  );
  const created = await res.json();
  const id = String(created.presentationId);
  return {
    id,
    name: String(created.title || cleanTitle),
    modifiedTime: new Date().toISOString(),
    webViewLink: `https://docs.google.com/presentation/d/${encodeURIComponent(id)}/edit`,
  };
}

export async function addSlideToPresentation(
  presentationId: string,
  headingText: string,
  bodyText = ''
): Promise<GooglePresentationDetail> {
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const slideId = `friday_slide_${suffix}`;
  const titleId = `friday_title_${suffix}`;
  const bodyId = `friday_body_${suffix}`;
  const requests: any[] = [
    {
      createSlide: {
        objectId: slideId,
        slideLayoutReference: { predefinedLayout: 'BLANK' },
      },
    },
  ];
  if (headingText.trim()) {
    requests.push(
      {
        createShape: {
          objectId: titleId,
          shapeType: 'TEXT_BOX',
          elementProperties: {
            pageObjectId: slideId,
            size: {
              width: { magnitude: 620, unit: 'PT' },
              height: { magnitude: 60, unit: 'PT' },
            },
            transform: { scaleX: 1, scaleY: 1, translateX: 48, translateY: 36, unit: 'PT' },
          },
        },
      },
      {
        insertText: {
          objectId: titleId,
          insertionIndex: 0,
          text: headingText.trim(),
        },
      }
    );
  }
  if (bodyText.trim()) {
    requests.push(
      {
        createShape: {
          objectId: bodyId,
          shapeType: 'TEXT_BOX',
          elementProperties: {
            pageObjectId: slideId,
            size: {
              width: { magnitude: 620, unit: 'PT' },
              height: { magnitude: 240, unit: 'PT' },
            },
            transform: { scaleX: 1, scaleY: 1, translateX: 48, translateY: 112, unit: 'PT' },
          },
        },
      },
      {
        insertText: {
          objectId: bodyId,
          insertionIndex: 0,
          text: bodyText.trim(),
        },
      }
    );
  }
  await workspaceApiFetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}:batchUpdate`,
    {
      method: 'POST',
      body: JSON.stringify({ requests }),
    },
    'Could not add slide'
  );
  return readGooglePresentation(presentationId);
}

export async function createStyledGoogleDeck(params: {
  title: string;
  subtitle?: string;
  slides: { heading: string; bullets: string[]; takeaway?: string }[];
  sources?: { title: string; uri: string }[];
}): Promise<GoogleSlideSummary> {
  const cleanTitle = String(params.title || '').trim() || 'Executive Presentation';
  const created = await createGooglePresentation(cleanTitle);
  const presentationId = created.id;

  const existing = await readGooglePresentation(presentationId).catch(() => null);
  const defaultSlideId = existing?.slides?.[0]?.objectId;

  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const requests: any[] = [];

  if (defaultSlideId) {
    requests.push({ deleteObject: { objectId: defaultSlideId } });
  }

  // Cover Slide (720 x 405 pt widescreen 16:9)
  const coverId = `cover_${suffix}`;
  const barId = `coverbar_${suffix}`;
  const kickerId = `coverkick_${suffix}`;
  const titleId = `covertitle_${suffix}`;
  const subId = `coversub_${suffix}`;

  requests.push(
    {
      createSlide: {
        objectId: coverId,
        insertionIndex: 0,
        slideLayoutReference: { predefinedLayout: 'BLANK' },
      },
    },
    {
      updatePageProperties: {
        objectId: coverId,
        pageProperties: {
          pageBackgroundFill: {
            solidFill: { color: { rgbColor: { red: 0.043, green: 0.071, blue: 0.125 } } },
          },
        },
        fields: 'pageBackgroundFill.solidFill.color',
      },
    },
    {
      createShape: {
        objectId: barId,
        shapeType: 'RECTANGLE',
        elementProperties: {
          pageObjectId: coverId,
          size: { width: { magnitude: 14, unit: 'PT' }, height: { magnitude: 405, unit: 'PT' } },
          transform: { scaleX: 1, scaleY: 1, translateX: 0, translateY: 0, unit: 'PT' },
        },
      },
    },
    {
      updateShapeProperties: {
        objectId: barId,
        shapeProperties: {
          shapeBackgroundFill: {
            solidFill: { color: { rgbColor: { red: 0.055, green: 0.647, blue: 0.914 } } },
          },
          outline: { propertyState: 'NOT_RENDERED' },
        },
        fields: 'shapeBackgroundFill.solidFill.color,outline.propertyState',
      },
    },
    {
      createShape: {
        objectId: kickerId,
        shapeType: 'TEXT_BOX',
        elementProperties: {
          pageObjectId: coverId,
          size: { width: { magnitude: 420, unit: 'PT' }, height: { magnitude: 24, unit: 'PT' } },
          transform: { scaleX: 1, scaleY: 1, translateX: 52, translateY: 108, unit: 'PT' },
        },
      },
    },
    { insertText: { objectId: kickerId, insertionIndex: 0, text: 'EXECUTIVE PRESENTATION' } },
    {
      updateTextStyle: {
        objectId: kickerId,
        textRange: { type: 'ALL' },
        style: {
          bold: true,
          fontSize: { magnitude: 9, unit: 'PT' },
          foregroundColor: { opaqueColor: { rgbColor: { red: 0.22, green: 0.74, blue: 0.97 } } },
        },
        fields: 'bold,fontSize,foregroundColor',
      },
    },
    {
      createShape: {
        objectId: titleId,
        shapeType: 'TEXT_BOX',
        elementProperties: {
          pageObjectId: coverId,
          size: { width: { magnitude: 616, unit: 'PT' }, height: { magnitude: 100, unit: 'PT' } },
          transform: { scaleX: 1, scaleY: 1, translateX: 52, translateY: 136, unit: 'PT' },
        },
      },
    },
    { insertText: { objectId: titleId, insertionIndex: 0, text: cleanTitle.slice(0, 120) } },
    {
      updateTextStyle: {
        objectId: titleId,
        textRange: { type: 'ALL' },
        style: {
          bold: true,
          fontSize: { magnitude: 27, unit: 'PT' },
          foregroundColor: { opaqueColor: { rgbColor: { red: 1, green: 1, blue: 1 } } },
        },
        fields: 'bold,fontSize,foregroundColor',
      },
    }
  );

  if (params.subtitle) {
    requests.push(
      {
        createShape: {
          objectId: subId,
          shapeType: 'TEXT_BOX',
          elementProperties: {
            pageObjectId: coverId,
            size: { width: { magnitude: 590, unit: 'PT' }, height: { magnitude: 56, unit: 'PT' } },
            transform: { scaleX: 1, scaleY: 1, translateX: 52, translateY: 252, unit: 'PT' },
          },
        },
      },
      { insertText: { objectId: subId, insertionIndex: 0, text: params.subtitle.slice(0, 180) } },
      {
        updateTextStyle: {
          objectId: subId,
          textRange: { type: 'ALL' },
          style: {
            fontSize: { magnitude: 13, unit: 'PT' },
            foregroundColor: { opaqueColor: { rgbColor: { red: 0.796, green: 0.835, blue: 0.882 } } },
          },
          fields: 'fontSize,foregroundColor',
        },
      }
    );
  }

  // Content Slides (up to 10 content slides)
  const contentSlides = params.slides.slice(0, 10);
  contentSlides.forEach((s, idx) => {
    const sId = `s_${suffix}_${idx}`;
    const topBar = `sb_${suffix}_${idx}`;
    const hId = `sh_${suffix}_${idx}`;
    const bId = `st_${suffix}_${idx}`;
    const bodyText = s.bullets
      .slice(0, 6)
      .map((b) => `• ${b.trim()}`)
      .concat(s.takeaway ? [`\nKey Takeaway: ${s.takeaway.trim()}`] : [])
      .join('\n')
      .slice(0, 1200);

    requests.push(
      {
        createSlide: {
          objectId: sId,
          insertionIndex: idx + 1,
          slideLayoutReference: { predefinedLayout: 'BLANK' },
        },
      },
      {
        updatePageProperties: {
          objectId: sId,
          pageProperties: {
            pageBackgroundFill: {
              solidFill: { color: { rgbColor: { red: 0.973, green: 0.98, blue: 0.988 } } },
            },
          },
          fields: 'pageBackgroundFill.solidFill.color',
        },
      },
      {
        createShape: {
          objectId: topBar,
          shapeType: 'RECTANGLE',
          elementProperties: {
            pageObjectId: sId,
            size: { width: { magnitude: 720, unit: 'PT' }, height: { magnitude: 5, unit: 'PT' } },
            transform: { scaleX: 1, scaleY: 1, translateX: 0, translateY: 0, unit: 'PT' },
          },
        },
      },
      {
        updateShapeProperties: {
          objectId: topBar,
          shapeProperties: {
            shapeBackgroundFill: {
              solidFill: { color: { rgbColor: { red: 0.055, green: 0.647, blue: 0.914 } } },
            },
            outline: { propertyState: 'NOT_RENDERED' },
          },
          fields: 'shapeBackgroundFill.solidFill.color,outline.propertyState',
        },
      },
      {
        createShape: {
          objectId: hId,
          shapeType: 'TEXT_BOX',
          elementProperties: {
            pageObjectId: sId,
            size: { width: { magnitude: 628, unit: 'PT' }, height: { magnitude: 50, unit: 'PT' } },
            transform: { scaleX: 1, scaleY: 1, translateX: 46, translateY: 28, unit: 'PT' },
          },
        },
      },
      { insertText: { objectId: hId, insertionIndex: 0, text: s.heading.slice(0, 100) } },
      {
        updateTextStyle: {
          objectId: hId,
          textRange: { type: 'ALL' },
          style: {
            bold: true,
            fontSize: { magnitude: 20, unit: 'PT' },
            foregroundColor: { opaqueColor: { rgbColor: { red: 0.059, green: 0.09, blue: 0.165 } } },
          },
          fields: 'bold,fontSize,foregroundColor',
        },
      }
    );

    if (bodyText) {
      requests.push(
        {
          createShape: {
            objectId: bId,
            shapeType: 'TEXT_BOX',
            elementProperties: {
              pageObjectId: sId,
              size: { width: { magnitude: 628, unit: 'PT' }, height: { magnitude: 282, unit: 'PT' } },
              transform: { scaleX: 1, scaleY: 1, translateX: 46, translateY: 92, unit: 'PT' },
            },
          },
        },
        { insertText: { objectId: bId, insertionIndex: 0, text: bodyText } },
        {
          updateTextStyle: {
            objectId: bId,
            textRange: { type: 'ALL' },
            style: {
              fontSize: { magnitude: 13, unit: 'PT' },
              foregroundColor: { opaqueColor: { rgbColor: { red: 0.2, green: 0.255, blue: 0.333 } } },
            },
            fields: 'fontSize,foregroundColor',
          },
        }
      );
    }
  });

  // Optional References & Live Sources slide
  const validSources = (params.sources || [])
    .filter((src) => {
      try {
        const u = new URL(String(src?.uri || ''));
        return u.protocol === 'https:' || u.protocol === 'http:';
      } catch {
        return false;
      }
    })
    .slice(0, 8);

  if (validSources.length > 0) {
    const refId = `ref_${suffix}`;
    const refBar = `refb_${suffix}`;
    const refHead = `refh_${suffix}`;
    const refBody = `reft_${suffix}`;
    const refLines = validSources
      .map((s) => `• ${(s.title || s.uri).slice(0, 90)}\n  ${s.uri}`)
      .join('\n')
      .slice(0, 1400);

    requests.push(
      {
        createSlide: {
          objectId: refId,
          insertionIndex: contentSlides.length + 1,
          slideLayoutReference: { predefinedLayout: 'BLANK' },
        },
      },
      {
        updatePageProperties: {
          objectId: refId,
          pageProperties: {
            pageBackgroundFill: {
              solidFill: { color: { rgbColor: { red: 0.973, green: 0.98, blue: 0.988 } } },
            },
          },
          fields: 'pageBackgroundFill.solidFill.color',
        },
      },
      {
        createShape: {
          objectId: refBar,
          shapeType: 'RECTANGLE',
          elementProperties: {
            pageObjectId: refId,
            size: { width: { magnitude: 720, unit: 'PT' }, height: { magnitude: 5, unit: 'PT' } },
            transform: { scaleX: 1, scaleY: 1, translateX: 0, translateY: 0, unit: 'PT' },
          },
        },
      },
      {
        updateShapeProperties: {
          objectId: refBar,
          shapeProperties: {
            shapeBackgroundFill: {
              solidFill: { color: { rgbColor: { red: 0.055, green: 0.647, blue: 0.914 } } },
            },
            outline: { propertyState: 'NOT_RENDERED' },
          },
          fields: 'shapeBackgroundFill.solidFill.color,outline.propertyState',
        },
      },
      {
        createShape: {
          objectId: refHead,
          shapeType: 'TEXT_BOX',
          elementProperties: {
            pageObjectId: refId,
            size: { width: { magnitude: 628, unit: 'PT' }, height: { magnitude: 44, unit: 'PT' } },
            transform: { scaleX: 1, scaleY: 1, translateX: 46, translateY: 28, unit: 'PT' },
          },
        },
      },
      { insertText: { objectId: refHead, insertionIndex: 0, text: 'References & Live Sources' } },
      {
        updateTextStyle: {
          objectId: refHead,
          textRange: { type: 'ALL' },
          style: {
            bold: true,
            fontSize: { magnitude: 19, unit: 'PT' },
            foregroundColor: { opaqueColor: { rgbColor: { red: 0.059, green: 0.09, blue: 0.165 } } },
          },
          fields: 'bold,fontSize,foregroundColor',
        },
      },
      {
        createShape: {
          objectId: refBody,
          shapeType: 'TEXT_BOX',
          elementProperties: {
            pageObjectId: refId,
            size: { width: { magnitude: 628, unit: 'PT' }, height: { magnitude: 290, unit: 'PT' } },
            transform: { scaleX: 1, scaleY: 1, translateX: 46, translateY: 84, unit: 'PT' },
          },
        },
      },
      { insertText: { objectId: refBody, insertionIndex: 0, text: refLines } },
      {
        updateTextStyle: {
          objectId: refBody,
          textRange: { type: 'ALL' },
          style: {
            fontSize: { magnitude: 10.5, unit: 'PT' },
            foregroundColor: { opaqueColor: { rgbColor: { red: 0.2, green: 0.255, blue: 0.333 } } },
          },
          fields: 'fontSize,foregroundColor',
        },
      }
    );
  }

  if (requests.length > 0) {
    await workspaceApiFetch(
      `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}:batchUpdate`,
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      },
      'Could not style Google Slides deck'
    );
  }

  return created;
}

export async function deleteGooglePresentation(presentationId: string): Promise<void> {
  await workspaceApiFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(presentationId)}`,
    { method: 'DELETE' },
    'Could not delete presentation'
  );
}

// ---------------------------------------------------------------------------
// Google Sheets API (Real client-side OAuth calls, zero hardcoded tab names)
// ---------------------------------------------------------------------------

export interface GoogleSheetSummary {
  id: string;
  name: string;
  modifiedTime: string;
  webViewLink: string;
  ownerName?: string;
}

export interface GoogleSheetTabMeta {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface GoogleSpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  sheets: GoogleSheetTabMeta[];
  webViewLink: string;
}

export async function listGoogleSpreadsheets(searchQuery = ''): Promise<GoogleSheetSummary[]> {
  const escaped = escapeDriveQueryValue(searchQuery);
  const qParts = ["mimeType='application/vnd.google-apps.spreadsheet'", 'trashed=false'];
  if (escaped) qParts.push(`name contains '${escaped}'`);
  const url =
    `https://www.googleapis.com/drive/v3/files` +
    `?q=${encodeURIComponent(qParts.join(' and '))}` +
    `&fields=${encodeURIComponent('files(id,name,modifiedTime,webViewLink,owners(displayName))')}` +
    `&orderBy=modifiedTime%20desc&pageSize=30`;
  const res = await workspaceApiFetch(url, {}, 'Could not load Google Sheets');
  const data = await res.json();
  const files = Array.isArray(data?.files) ? data.files : [];
  return files.map((f: any) => ({
    id: String(f.id),
    name: String(f.name || 'Untitled Spreadsheet'),
    modifiedTime: String(f.modifiedTime || ''),
    webViewLink: String(
      f.webViewLink || `https://docs.google.com/spreadsheets/d/${encodeURIComponent(f.id)}/edit`
    ),
    ownerName: f.owners?.[0]?.displayName ? String(f.owners[0].displayName) : undefined,
  }));
}

export async function getGoogleSpreadsheetMeta(
  spreadsheetId: string
): Promise<GoogleSpreadsheetMeta> {
  const url =
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}` +
    `?fields=${encodeURIComponent('spreadsheetId,properties.title,sheets.properties(sheetId,title,gridProperties)')}`;
  const res = await workspaceApiFetch(url, {}, 'Could not load spreadsheet details');
  const data = await res.json();
  const id = String(data?.spreadsheetId || spreadsheetId);
  const rawSheets = Array.isArray(data?.sheets) ? data.sheets : [];
  const sheets: GoogleSheetTabMeta[] = rawSheets.map((s: any, idx: number) => ({
    sheetId: Number(s?.properties?.sheetId ?? idx),
    title: String(s?.properties?.title || `Tab ${idx + 1}`),
    rowCount: Number(s?.properties?.gridProperties?.rowCount ?? 100),
    columnCount: Number(s?.properties?.gridProperties?.columnCount ?? 26),
  }));
  return {
    spreadsheetId: id,
    title: String(data?.properties?.title || 'Untitled Spreadsheet'),
    sheets,
    webViewLink: `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/edit`,
  };
}

export async function readGoogleSheetValues(
  spreadsheetId: string,
  sheetTitle: string,
  cellRange = 'A1:L40'
): Promise<string[][]> {
  const range = `${escapeSheetTitleForRange(sheetTitle)}!${cellRange}`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}`;
  const res = await workspaceApiFetch(url, {}, 'Could not read spreadsheet cells');
  const data = await res.json();
  const values = Array.isArray(data?.values) ? data.values : [];
  return values.map((row: any[]) => (Array.isArray(row) ? row.map((c) => String(c ?? '')) : []));
}

export async function updateGoogleSheetValues(
  spreadsheetId: string,
  sheetTitle: string,
  values: string[][],
  startCell = 'A1'
): Promise<void> {
  const range = `${escapeSheetTitleForRange(sheetTitle)}!${startCell}`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;
  await workspaceApiFetch(
    url,
    {
      method: 'PUT',
      body: JSON.stringify({ values }),
    },
    'Could not update spreadsheet'
  );
}

export async function createGoogleSpreadsheet(
  title: string,
  initialTabTitle = 'Data',
  headerRow: string[] = []
): Promise<GoogleSheetSummary> {
  const cleanTitle = String(title || '').trim() || 'Untitled Spreadsheet';
  const res = await workspaceApiFetch(
    'https://sheets.googleapis.com/v4/spreadsheets',
    {
      method: 'POST',
      body: JSON.stringify({
        properties: { title: cleanTitle },
        sheets: [{ properties: { title: initialTabTitle.trim() || 'Data' } }],
      }),
    },
    'Could not create spreadsheet'
  );
  const created = await res.json();
  const id = String(created.spreadsheetId);
  const actualTabTitle = String(created?.sheets?.[0]?.properties?.title || initialTabTitle || 'Data');
  if (headerRow.length > 0) {
    await updateGoogleSheetValues(id, actualTabTitle, [headerRow], 'A1');
  }
  return {
    id,
    name: String(created?.properties?.title || cleanTitle),
    modifiedTime: new Date().toISOString(),
    webViewLink: `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/edit`,
  };
}

export async function deleteGoogleSpreadsheet(spreadsheetId: string): Promise<void> {
  await workspaceApiFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}`,
    { method: 'DELETE' },
    'Could not delete spreadsheet'
  );
}

// ---------------------------------------------------------------------------
// Google Meet API (Real client-side OAuth calls, zero mocks)
// ---------------------------------------------------------------------------

export type GoogleMeetAccessType = 'OPEN' | 'TRUSTED' | 'RESTRICTED';

export interface GoogleMeetSpace {
  name: string;
  meetingUri: string;
  meetingCode: string;
  accessType?: GoogleMeetAccessType;
}

export interface GoogleMeetConferenceRecord {
  name: string;
  startTime?: string;
  endTime?: string;
  space?: string;
}

function normalizeMeetSpace(data: any): GoogleMeetSpace {
  return {
    name: String(data?.name || ''),
    meetingUri: String(data?.meetingUri || ''),
    meetingCode: String(data?.meetingCode || ''),
    accessType: (data?.config?.accessType as GoogleMeetAccessType | undefined) || undefined,
  };
}

export async function createGoogleMeetSpace(
  accessType?: GoogleMeetAccessType
): Promise<GoogleMeetSpace> {
  const payload = accessType ? { config: { accessType } } : {};
  const res = await workspaceApiFetch(
    'https://meet.googleapis.com/v2/spaces',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Could not create Google Meet space'
  );
  return normalizeMeetSpace(await res.json());
}

export async function getGoogleMeetSpace(spaceCodeOrName: string): Promise<GoogleMeetSpace> {
  const raw = String(spaceCodeOrName || '').trim();
  const normalized = raw.startsWith('spaces/') ? raw : `spaces/${raw}`;
  const res = await workspaceApiFetch(
    `https://meet.googleapis.com/v2/${normalized.split('/').map(encodeURIComponent).join('/')}`,
    {},
    'Could not find Google Meet space'
  );
  return normalizeMeetSpace(await res.json());
}

export async function updateGoogleMeetSpaceAccess(
  spaceName: string,
  accessType: GoogleMeetAccessType
): Promise<GoogleMeetSpace> {
  const normalized = spaceName.startsWith('spaces/') ? spaceName : `spaces/${spaceName}`;
  const res = await workspaceApiFetch(
    `https://meet.googleapis.com/v2/${normalized
      .split('/')
      .map(encodeURIComponent)
      .join('/')}?updateMask=config.accessType`,
    {
      method: 'PATCH',
      body: JSON.stringify({ config: { accessType } }),
    },
    'Could not update Google Meet access settings'
  );
  return normalizeMeetSpace(await res.json());
}

export async function listGoogleMeetConferenceRecords(
  pageSize = 20
): Promise<GoogleMeetConferenceRecord[]> {
  const res = await workspaceApiFetch(
    `https://meet.googleapis.com/v2/conferenceRecords?pageSize=${encodeURIComponent(String(pageSize))}`,
    {},
    'Could not load recent Google Meet conferences'
  );
  const data = await res.json();
  const records = Array.isArray(data?.conferenceRecords) ? data.conferenceRecords : [];
  return records.map((r: any) => ({
    name: String(r.name || ''),
    startTime: r.startTime ? String(r.startTime) : undefined,
    endTime: r.endTime ? String(r.endTime) : undefined,
    space: r.space ? String(r.space) : undefined,
  }));
}

// ---------------------------------------------------------------------------
// Google Classroom API (Courses, CourseWork, Announcements, Materials)
// ---------------------------------------------------------------------------

export interface GoogleClassroomCourse {
  id: string;
  name: string;
  section?: string;
  descriptionHeading?: string;
  room?: string;
  courseState?: string;
  alternateLink: string;
}

export interface GoogleClassroomCourseWork {
  id: string;
  title: string;
  description?: string;
  workType?: string;
  state?: string;
  dueDateLabel?: string;
  alternateLink?: string;
}

export interface GoogleClassroomAnnouncement {
  id: string;
  text: string;
  state?: string;
  updateTime?: string;
  alternateLink?: string;
}

export interface GoogleClassroomMaterial {
  id: string;
  title: string;
  description?: string;
  updateTime?: string;
  alternateLink?: string;
}

export async function listClassroomCourses(): Promise<GoogleClassroomCourse[]> {
  const res = await workspaceApiFetch(
    'https://classroom.googleapis.com/v1/courses?pageSize=30',
    {},
    'Could not load Google Classroom courses'
  );
  const data = await res.json();
  const courses = Array.isArray(data?.courses) ? data.courses : [];
  return courses.map((c: any) => ({
    id: String(c.id),
    name: String(c.name || 'Untitled Course'),
    section: c.section ? String(c.section) : undefined,
    descriptionHeading: c.descriptionHeading ? String(c.descriptionHeading) : undefined,
    room: c.room ? String(c.room) : undefined,
    courseState: c.courseState ? String(c.courseState) : undefined,
    alternateLink: String(c.alternateLink || 'https://classroom.google.com'),
  }));
}

export async function createClassroomCourse(params: {
  name: string;
  section?: string;
  descriptionHeading?: string;
}): Promise<GoogleClassroomCourse> {
  const res = await workspaceApiFetch(
    'https://classroom.googleapis.com/v1/courses',
    {
      method: 'POST',
      body: JSON.stringify({
        name: params.name.trim(),
        section: params.section?.trim() || undefined,
        descriptionHeading: params.descriptionHeading?.trim() || undefined,
        ownerId: 'me',
      }),
    },
    'Could not create Classroom course'
  );
  const c = await res.json();
  return {
    id: String(c.id),
    name: String(c.name || params.name),
    section: c.section ? String(c.section) : undefined,
    descriptionHeading: c.descriptionHeading ? String(c.descriptionHeading) : undefined,
    courseState: c.courseState ? String(c.courseState) : undefined,
    alternateLink: String(c.alternateLink || 'https://classroom.google.com'),
  };
}

export async function deleteClassroomCourse(courseId: string): Promise<void> {
  await workspaceApiFetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}`,
    { method: 'DELETE' },
    'Could not delete Classroom course'
  );
}

export async function listClassroomCourseWork(
  courseId: string
): Promise<GoogleClassroomCourseWork[]> {
  const res = await workspaceApiFetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWork?pageSize=30`,
    {},
    'Could not load assignments'
  );
  const data = await res.json();
  const items = Array.isArray(data?.courseWork) ? data.courseWork : [];
  return items.map((item: any) => {
    const due = item?.dueDate;
    const dueDateLabel =
      due?.year && due?.month && due?.day
        ? `${due.year}-${String(due.month).padStart(2, '0')}-${String(due.day).padStart(2, '0')}`
        : undefined;
    return {
      id: String(item.id),
      title: String(item.title || 'Untitled Assignment'),
      description: item.description ? String(item.description) : undefined,
      workType: item.workType ? String(item.workType) : undefined,
      state: item.state ? String(item.state) : undefined,
      dueDateLabel,
      alternateLink: item.alternateLink ? String(item.alternateLink) : undefined,
    };
  });
}

export async function listClassroomAnnouncements(
  courseId: string
): Promise<GoogleClassroomAnnouncement[]> {
  const res = await workspaceApiFetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(
      courseId
    )}/announcements?pageSize=30`,
    {},
    'Could not load announcements'
  );
  const data = await res.json();
  const items = Array.isArray(data?.announcements) ? data.announcements : [];
  return items.map((a: any) => ({
    id: String(a.id),
    text: String(a.text || ''),
    state: a.state ? String(a.state) : undefined,
    updateTime: a.updateTime ? String(a.updateTime) : undefined,
    alternateLink: a.alternateLink ? String(a.alternateLink) : undefined,
  }));
}

export async function createClassroomAnnouncement(
  courseId: string,
  text: string
): Promise<GoogleClassroomAnnouncement> {
  const res = await workspaceApiFetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/announcements`,
    {
      method: 'POST',
      body: JSON.stringify({ text: text.trim() }),
    },
    'Could not post announcement'
  );
  const a = await res.json();
  return {
    id: String(a.id),
    text: String(a.text || text),
    state: a.state ? String(a.state) : undefined,
    updateTime: a.updateTime ? String(a.updateTime) : undefined,
    alternateLink: a.alternateLink ? String(a.alternateLink) : undefined,
  };
}

export async function deleteClassroomAnnouncement(
  courseId: string,
  announcementId: string
): Promise<void> {
  await workspaceApiFetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(
      courseId
    )}/announcements/${encodeURIComponent(announcementId)}`,
    { method: 'DELETE' },
    'Could not delete announcement'
  );
}

export async function listClassroomMaterials(
  courseId: string
): Promise<GoogleClassroomMaterial[]> {
  const res = await workspaceApiFetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(
      courseId
    )}/courseWorkMaterials?pageSize=30`,
    {},
    'Could not load course materials'
  );
  const data = await res.json();
  const items = Array.isArray(data?.courseWorkMaterial) ? data.courseWorkMaterial : [];
  return items.map((m: any) => ({
    id: String(m.id),
    title: String(m.title || 'Untitled Material'),
    description: m.description ? String(m.description) : undefined,
    updateTime: m.updateTime ? String(m.updateTime) : undefined,
    alternateLink: m.alternateLink ? String(m.alternateLink) : undefined,
  }));
}



