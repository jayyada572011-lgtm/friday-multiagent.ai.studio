import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import {
  extractWorkspaceCookie,
  verifyWorkspaceToken,
  type WorkspaceSessionClaims,
} from '../server/workspaceSession.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

function claimsToDecodedToken(claims: WorkspaceSessionClaims): DecodedIdToken {
  return {
    uid: claims.uid,
    email: claims.email,
    name: claims.name,
    picture: claims.picture || undefined,
    phone_number: claims.phone || undefined,
    email_verified: Boolean(claims.email),
    aud: 'friday-workspace',
    auth_time: Math.floor(claims.iat / 1000),
    exp: Math.floor(claims.exp / 1000),
    iat: Math.floor(claims.iat / 1000),
    iss: 'friday-workspace',
    sub: claims.uid,
    firebase: {
      identities: {},
      sign_in_provider: 'custom',
    },
  } as unknown as DecodedIdToken;
}

async function resolveRequestUser(req: Request): Promise<DecodedIdToken | null> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      // 1. Check HMAC-signed Cloud SQL workspace session token
      const wsClaims = verifyWorkspaceToken(token);
      if (wsClaims) {
        return claimsToDecodedToken(wsClaims);
      }
      // 2. Check Firebase ID token when valid Firebase Auth is active
      try {
        return await adminAuth.verifyIdToken(token);
      } catch {
        // Fall through to check HttpOnly cookie
      }
    }
  }

  // 3. Check HttpOnly workspace session cookie (survives reloads even without bearer header)
  const cookieToken = extractWorkspaceCookie(req);
  if (cookieToken) {
    const wsClaims = verifyWorkspaceToken(cookieToken);
    if (wsClaims) {
      return claimsToDecodedToken(wsClaims);
    }
  }

  return null;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const user = await resolveRequestUser(req);
  if (!user) {
    res.status(401).json({ error: 'Unauthorized: Please sign in to access your workspace.' });
    return;
  }
  req.user = user;
  next();
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const user = await resolveRequestUser(req);
  if (user) {
    req.user = user;
  }
  next();
};
