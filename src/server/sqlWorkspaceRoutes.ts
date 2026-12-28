import type { Express } from 'express';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { isSqlConfigured } from '../db/index.ts';
import {
  clearWorkspaceCookie,
  deriveWorkspaceUid,
  setWorkspaceCookie,
  signWorkspaceToken,
} from './workspaceSession.ts';
import { sanitizeErrorMessage } from './security.ts';
import {
  adoptDirectWorkspaceData,
  findUserByEmailOrUid,
  getOrCreateUser,
  listUserBackgroundTasks,
  loadUserWorkspace,
  replaceUserContacts,
  replaceUserLogs,
  replaceUserMemories,
  replaceUserThreads,
  upsertSqlScheduledJob,
  upsertStudioState,
  upsertUserSettings,
} from '../db/repository.ts';

const STUDIO_KEY_ALIASES: Record<string, string> = {
  code_studio_project: 'code_studio_project',
  code_studio: 'code_studio_project',
  instagram_studio: 'instagram_studio',
  instagram: 'instagram_studio',
  wish_history: 'wish_history',
  auto_opened_wa_ids: 'auto_opened_wa_ids',
  tasks_habits: 'tasks_habits',
  custom_os_apps: 'custom_os_apps',
  routines: 'routines',
  expenses_budget: 'expenses_budget',
  quick_notes: 'quick_notes',
};

async function resolveAuthenticatedSqlUser(req: AuthRequest) {
  const user = req.user!;
  return getOrCreateUser({
    uid: user.uid,
    email: user.email || '',
    displayName: typeof user.name === 'string' ? user.name : '',
    photoUrl: typeof user.picture === 'string' ? user.picture : null,
  });
}

function handleSqlRouteError(res: any, err: unknown, fallbackMessage: string) {
  console.error(fallbackMessage, sanitizeErrorMessage(err, fallbackMessage));
  if (!isSqlConfigured()) {
    return res.status(503).json({ error: 'Database service is not configured yet.' });
  }
  return res.status(500).json({ error: fallbackMessage });
}

export function registerSqlWorkspaceRoutes(app: Express): void {
  // Restore active signed-in session from HttpOnly cookie or Bearer token
  app.get('/api/auth/me', optionalAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user?.uid) {
        return res.json({ ok: false, user: null });
      }
      if (isSqlConfigured()) {
        const dbUser = await resolveAuthenticatedSqlUser(req);
        const { token } = signWorkspaceToken({
          uid: dbUser.uid,
          email: dbUser.email || '',
          name: dbUser.displayName || 'Friday User',
          picture: dbUser.photoUrl ?? null,
          phone: typeof req.user.phone_number === 'string' ? req.user.phone_number : '',
        });
        setWorkspaceCookie(req, res, token);
        return res.json({
          ok: true,
          token,
          user: {
            uid: dbUser.uid,
            email: dbUser.email,
            displayName: dbUser.displayName,
            photoURL: dbUser.photoUrl,
            phone: typeof req.user.phone_number === 'string' ? req.user.phone_number : '',
          },
        });
      }
      const { token } = signWorkspaceToken({
        uid: req.user.uid,
        email: req.user.email || '',
        name: typeof req.user.name === 'string' ? req.user.name : 'Friday User',
        picture: typeof req.user.picture === 'string' ? req.user.picture : null,
        phone: typeof req.user.phone_number === 'string' ? req.user.phone_number : '',
      });
      setWorkspaceCookie(req, res, token);
      return res.json({
        ok: true,
        token,
        user: {
          uid: req.user.uid,
          email: req.user.email || '',
          displayName: typeof req.user.name === 'string' ? req.user.name : 'Friday User',
          photoURL: typeof req.user.picture === 'string' ? req.user.picture : null,
          phone: typeof req.user.phone_number === 'string' ? req.user.phone_number : '',
        },
      });
    } catch (err) {
      return handleSqlRouteError(res, err, 'Failed to check active session');
    }
  });

  // Establish a durable Cloud SQL workspace session while blocking unverified claiming of existing accounts
  app.post('/api/auth/workspace-session', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const incomingEmail =
        typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
      const incomingName =
        typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 100) : '';
      const existingEmail =
        typeof req.user?.email === 'string' ? req.user.email.trim().toLowerCase() : '';
      const existingName =
        typeof req.user?.name === 'string' ? req.user.name.trim() : '';

      const isVerifiedFirebaseAuth =
        Boolean(req.user?.uid) && req.user?.firebase?.sign_in_provider !== 'custom';
      const isExistingWorkspaceSession =
        Boolean(req.user?.uid) && req.user?.firebase?.sign_in_provider === 'custom';

      let email = '';
      let requestedUid: string | undefined;

      if (isVerifiedFirebaseAuth) {
        // Lock identity strictly to the verified Firebase ID token
        email = existingEmail;
        requestedUid = req.user!.uid;
      } else if (isExistingWorkspaceSession) {
        // Existing signed workspace session cannot switch to a different account email without Firebase Auth
        if (incomingEmail && existingEmail && incomingEmail !== existingEmail) {
          return res.status(401).json({
            error: 'Please sign in with Google to switch accounts.',
          });
        }
        email = existingEmail || incomingEmail;
        if (!existingEmail && incomingEmail) {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(incomingEmail)) {
            return res.status(400).json({ error: 'Invalid email address.' });
          }
          if (isSqlConfigured()) {
            const existing = await findUserByEmailOrUid(
              incomingEmail,
              deriveWorkspaceUid(incomingEmail)
            );
            if (existing && existing.uid !== req.user!.uid) {
              return res.status(401).json({
                error: 'Please sign in with Google to access this existing workspace.',
              });
            }
          }
        }
        requestedUid = email ? deriveWorkspaceUid(email) : req.user!.uid;
      } else {
        // Unauthenticated fallback: never allow claiming an already-existing account or supplying an arbitrary UID
        if (incomingEmail) {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(incomingEmail)) {
            return res.status(400).json({ error: 'Invalid email address.' });
          }
          if (isSqlConfigured()) {
            const existing = await findUserByEmailOrUid(
              incomingEmail,
              deriveWorkspaceUid(incomingEmail)
            );
            if (existing) {
              return res.status(401).json({
                error: 'Please sign in with Google to access this existing workspace.',
              });
            }
          }
          email = incomingEmail;
          requestedUid = deriveWorkspaceUid(incomingEmail);
        } else {
          email = '';
          requestedUid = 'google-workspace-direct';
        }
      }

      const displayName =
        isVerifiedFirebaseAuth && existingName && existingName !== 'Friday User'
          ? existingName
          : incomingName && incomingName !== 'Friday User'
          ? incomingName
          : existingName && existingName !== 'Friday User'
          ? existingName
          : email
          ? email.split('@')[0]
          : incomingName || 'Friday User';

      const phone =
        typeof body.phone === 'string' && body.phone.trim()
          ? body.phone.trim().slice(0, 40)
          : typeof req.user?.phone_number === 'string'
          ? req.user.phone_number.slice(0, 40)
          : '';

      const rawPhoto =
        isVerifiedFirebaseAuth && typeof req.user?.picture === 'string' && req.user.picture
          ? req.user.picture
          : typeof body.photoURL === 'string'
          ? body.photoURL
          : typeof req.user?.picture === 'string'
          ? req.user.picture
          : '';
      const photoURL =
        rawPhoto && (rawPhoto.startsWith('https://') || rawPhoto.startsWith('http://'))
          ? rawPhoto.slice(0, 500)
          : null;

      const { token, claims } = signWorkspaceToken({
        uid: requestedUid,
        email,
        name: displayName,
        phone,
        picture: photoURL,
      });

      if (isSqlConfigured()) {
        const dbUser = await getOrCreateUser({
          uid: claims.uid,
          email: claims.email,
          displayName: claims.name,
          photoUrl: claims.picture ?? null,
        });
        if (isVerifiedFirebaseAuth && claims.uid !== 'google-workspace-direct' && claims.email) {
          await adoptDirectWorkspaceData(dbUser.id);
        }
        const existingWorkspace = await loadUserWorkspace(dbUser.id);
        const existingProfile: Record<string, any> =
          existingWorkspace?.settings?.profile && typeof existingWorkspace.settings.profile === 'object'
            ? (existingWorkspace.settings.profile as Record<string, any>)
            : {};
        await upsertUserSettings(dbUser.id, {
          profile: {
            ...existingProfile,
            displayName: claims.name || existingProfile.displayName || 'Friday User',
            email: claims.email || existingProfile.email || '',
            phone: claims.phone || existingProfile.phone || '',
            updatedAt: new Date().toISOString(),
          },
        });
      }

      setWorkspaceCookie(req, res, token);
      return res.json({
        ok: true,
        token,
        user: {
          uid: claims.uid,
          email: claims.email,
          displayName: claims.name,
          photoURL: claims.picture ?? null,
          phone: claims.phone || '',
        },
      });
    } catch (err) {
      return handleSqlRouteError(res, err, 'Failed to create workspace session');
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    clearWorkspaceCookie(req, res);
    return res.json({ ok: true });
  });

  app.get('/api/db/workspace', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!isSqlConfigured()) {
        return res.status(503).json({ error: 'Database service is not configured yet.' });
      }
      const dbUser = await resolveAuthenticatedSqlUser(req);
      const workspace = await loadUserWorkspace(dbUser.id);
      return res.json({
        ok: true,
        user: {
          uid: dbUser.uid,
          email: dbUser.email,
          displayName: dbUser.displayName,
          photoUrl: dbUser.photoUrl,
        },
        ...workspace,
      });
    } catch (err) {
      return handleSqlRouteError(res, err, 'Failed to load workspace from database');
    }
  });

  app.put('/api/db/threads', requireAuth, async (req: AuthRequest, res) => {
    try {
      const threads = Array.isArray(req.body?.threads) ? req.body.threads : [];
      const dbUser = await resolveAuthenticatedSqlUser(req);
      await replaceUserThreads(dbUser.id, threads);
      return res.json({ ok: true, count: threads.length });
    } catch (err) {
      return handleSqlRouteError(res, err, 'Failed to save threads');
    }
  });

  app.put('/api/db/contacts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const list = Array.isArray(req.body?.contacts) ? req.body.contacts : [];
      const dbUser = await resolveAuthenticatedSqlUser(req);
      await replaceUserContacts(dbUser.id, list);
      return res.json({ ok: true, count: list.length });
    } catch (err) {
      return handleSqlRouteError(res, err, 'Failed to save contacts');
    }
  });

  app.put('/api/db/memories', requireAuth, async (req: AuthRequest, res) => {
    try {
      const list = Array.isArray(req.body?.memories) ? req.body.memories : [];
      const dbUser = await resolveAuthenticatedSqlUser(req);
      await replaceUserMemories(dbUser.id, list);
      return res.json({ ok: true, count: list.length });
    } catch (err) {
      return handleSqlRouteError(res, err, 'Failed to save memories');
    }
  });

  app.put('/api/db/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveAuthenticatedSqlUser(req);
      const body = req.body || {};
      await upsertUserSettings(dbUser.id, {
        language: typeof body.language === 'string' ? body.language.slice(0, 60) : undefined,
        voicePreset: typeof body.voicePreset === 'string' ? body.voicePreset.slice(0, 40) : undefined,
        theme:
          body.theme === 'auto' ||
          body.theme === 'light' ||
          body.theme === 'dark' ||
          body.theme === 'system'
            ? body.theme
            : undefined,
        autoOpenWhatsapp:
          typeof body.autoOpenWhatsapp === 'boolean' ? body.autoOpenWhatsapp : undefined,
        welcomeDismissed:
          typeof body.welcomeDismissed === 'boolean' ? body.welcomeDismissed : undefined,
        profile: body.profile !== undefined ? body.profile : undefined,
        autoSystemSettings:
          body.autoSystemSettings !== undefined ? body.autoSystemSettings : undefined,
        coderParams: body.coderParams !== undefined ? body.coderParams : undefined,
      });
      return res.json({ ok: true });
    } catch (err) {
      return handleSqlRouteError(res, err, 'Failed to save settings');
    }
  });

  app.put('/api/db/studio/:key', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rawKey = String(req.params.key || '').trim();
      const stateKey = STUDIO_KEY_ALIASES[rawKey];
      if (!stateKey) {
        return res.status(400).json({ error: 'Invalid studio state key.' });
      }
      const dbUser = await resolveAuthenticatedSqlUser(req);
      await upsertStudioState(dbUser.id, stateKey, req.body?.data ?? null);
      return res.json({ ok: true, key: stateKey });
    } catch (err) {
      return handleSqlRouteError(res, err, 'Failed to save studio state');
    }
  });

  app.get('/api/db/background-tasks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveAuthenticatedSqlUser(req);
      const tasks = await listUserBackgroundTasks(dbUser.id);
      return res.json({ ok: true, tasks });
    } catch (err) {
      return handleSqlRouteError(res, err, 'Failed to load background tasks');
    }
  });

  app.put('/api/db/logs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const logs = Array.isArray(req.body?.logs) ? req.body.logs : [];
      const dbUser = await resolveAuthenticatedSqlUser(req);
      await replaceUserLogs(dbUser.id, logs);
      return res.json({ ok: true, count: logs.length });
    } catch (err) {
      return handleSqlRouteError(res, err, 'Failed to save activity logs');
    }
  });

  app.post('/api/db/migrate-local', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveAuthenticatedSqlUser(req);
      const body = req.body || {};
      if (Array.isArray(body.threads) && body.threads.length > 0) {
        await replaceUserThreads(dbUser.id, body.threads);
      }
      if (Array.isArray(body.contacts) && body.contacts.length > 0) {
        await replaceUserContacts(dbUser.id, body.contacts);
      }
      if (Array.isArray(body.memories) && body.memories.length > 0) {
        await replaceUserMemories(dbUser.id, body.memories);
      }
      if (Array.isArray(body.repairLogs) && body.repairLogs.length > 0) {
        await replaceUserLogs(dbUser.id, body.repairLogs);
      }
      if (Array.isArray(body.scheduleItems) && body.scheduleItems.length > 0) {
        for (const item of body.scheduleItems.slice(0, 100)) {
          if (!item?.id) continue;
          await upsertSqlScheduledJob(dbUser.id, item);
        }
      }
      if (body.settings && typeof body.settings === 'object') {
        await upsertUserSettings(dbUser.id, body.settings);
      }
      if (body.studioState && typeof body.studioState === 'object') {
        for (const [k, v] of Object.entries(body.studioState)) {
          const canonical = STUDIO_KEY_ALIASES[k];
          if (canonical) {
            await upsertStudioState(dbUser.id, canonical, v);
          }
        }
      }
      const workspace = await loadUserWorkspace(dbUser.id);
      return res.json({ ok: true, ...workspace });
    } catch (err) {
      return handleSqlRouteError(res, err, 'Failed to migrate local data into database');
    }
  });
}
