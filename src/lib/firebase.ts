import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const logOut = () => signOut(auth);

export interface WorkspaceSessionUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  phone?: string;
}

const WS_TOKEN_STORAGE_KEY = 'friday_ws_session_token_v1';

let workspaceSessionToken: string | null = (() => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(WS_TOKEN_STORAGE_KEY);
      if (saved && saved.startsWith('ws1.')) return saved.trim();
    }
  } catch {}
  return null;
})();

export function setWorkspaceSessionToken(token: string | null): void {
  const clean = token && token.trim() ? token.trim() : null;
  workspaceSessionToken = clean;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (clean) {
        window.localStorage.setItem(WS_TOKEN_STORAGE_KEY, clean);
      } else {
        window.localStorage.removeItem(WS_TOKEN_STORAGE_KEY);
      }
    }
  } catch {}
}

export function getWorkspaceSessionToken(): string | null {
  if (workspaceSessionToken) return workspaceSessionToken;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(WS_TOKEN_STORAGE_KEY);
      if (saved && saved.startsWith('ws1.')) {
        workspaceSessionToken = saved.trim();
        return workspaceSessionToken;
      }
    }
  } catch {}
  return null;
}

export async function establishWorkspaceSession(profile: {
  uid?: string;
  email?: string;
  displayName?: string;
  phone?: string;
  photoURL?: string | null;
  idToken?: string | null;
}): Promise<{ user: WorkspaceSessionUser; token: string } | null> {
  try {
    let bearerToken: string | null = profile.idToken?.trim() || null;
    if (!bearerToken) {
      try {
        await auth.authStateReady();
        if (auth.currentUser) {
          bearerToken = await auth.currentUser.getIdToken();
        }
      } catch {
        bearerToken = null;
      }
    }
    if (!bearerToken) {
      bearerToken = getWorkspaceSessionToken();
    }
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (bearerToken) {
      headers.Authorization = `Bearer ${bearerToken}`;
    }
    const res = await fetch('/api/auth/workspace-session', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({
        uid: profile.uid || undefined,
        email: profile.email || '',
        displayName: profile.displayName || '',
        phone: profile.phone || '',
        photoURL: profile.photoURL || null,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok || !data?.user?.uid) return null;
    if (typeof data.token === 'string' && data.token) {
      setWorkspaceSessionToken(data.token);
    }
    return {
      user: {
        uid: String(data.user.uid),
        email: String(data.user.email || ''),
        displayName: String(data.user.displayName || 'Friday User'),
        photoURL: data.user.photoURL ? String(data.user.photoURL) : null,
        phone: data.user.phone ? String(data.user.phone) : '',
      },
      token: String(data.token || ''),
    };
  } catch {
    return null;
  }
}

export async function fetchActiveWorkspaceSession(): Promise<WorkspaceSessionUser | null> {
  try {
    const token = getWorkspaceSessionToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch('/api/auth/me', {
      credentials: 'include',
      headers,
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok || !data?.user?.uid) {
      // Only wipe local token if no active Firebase user can silently refresh the session
      if (!auth.currentUser) {
        setWorkspaceSessionToken(null);
      }
      return null;
    }
    if (typeof data.token === 'string' && data.token) {
      setWorkspaceSessionToken(data.token);
    }
    return {
      uid: String(data.user.uid),
      email: String(data.user.email || ''),
      displayName: String(data.user.displayName || 'Friday User'),
      photoURL: data.user.photoURL ? String(data.user.photoURL) : null,
      phone: data.user.phone ? String(data.user.phone) : '',
    };
  } catch {
    return null;
  }
}

export async function clearWorkspaceSession(): Promise<void> {
  setWorkspaceSessionToken(null);
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
  } catch {}
}

export async function getOptionalIdToken(): Promise<string | null> {
  const wsToken = getWorkspaceSessionToken();
  if (wsToken) return wsToken;
  try {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) return null;
    return await user.getIdToken();
  } catch {
    return null;
  }
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = await getOptionalIdToken();
  const headers = new Headers(init.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(input, { ...init, credentials: 'include', headers });
  if (res.status === 401) {
    try {
      await auth.authStateReady();
      const user = auth.currentUser;
      if (user) {
        const freshIdToken = await user.getIdToken(true);
        const refreshed = await establishWorkspaceSession({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || '',
          photoURL: user.photoURL,
          idToken: freshIdToken,
        });
        const retryToken = refreshed?.token || freshIdToken;
        if (retryToken) {
          const retryHeaders = new Headers(init.headers);
          retryHeaders.set('Authorization', `Bearer ${retryToken}`);
          if (typeof init.body === 'string' && !retryHeaders.has('Content-Type')) {
            retryHeaders.set('Content-Type', 'application/json');
          }
          return fetch(input, { ...init, credentials: 'include', headers: retryHeaders });
        }
      }
    } catch {}
  }
  return res;
}
