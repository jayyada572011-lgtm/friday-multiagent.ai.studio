import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';

export const WORKSPACE_COOKIE_NAME = 'friday_ws_session';
const TOKEN_PREFIX = 'ws1.';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// Stable secret across server restarts (uses env secret/SQL_PASSWORD, or persists a generated random key in gitignored .friday-data/).
let cachedSigningKey: Buffer | null = null;
function loadOrCreatePersistedSecret(): string {
  const dir = path.join(process.cwd(), '.friday-data');
  const keyFile = path.join(dir, 'session-key.secret');
  try {
    if (fs.existsSync(keyFile)) {
      const existing = fs.readFileSync(keyFile, 'utf8').trim();
      if (existing.length >= 32) {
        return existing;
      }
    }
  } catch {}
  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(keyFile, generated, { encoding: 'utf8', mode: 0o600 });
  } catch {}
  return generated;
}

function getSigningKey(): Buffer {
  const configured =
    process.env.SESSION_SECRET?.trim() ||
    process.env.APP_SESSION_SECRET?.trim() ||
    process.env.SQL_PASSWORD?.trim() ||
    process.env.PGPASSWORD?.trim() ||
    '';
  if (configured) {
    return crypto.createHash('sha256').update(`friday-ws:${configured}`).digest();
  }
  if (!cachedSigningKey) {
    const persisted = loadOrCreatePersistedSecret();
    cachedSigningKey = crypto.createHash('sha256').update(`friday-ws:${persisted}`).digest();
  }
  return cachedSigningKey;
}

export interface WorkspaceSessionClaims {
  uid: string;
  email: string;
  name: string;
  picture?: string | null;
  phone?: string;
  iat: number;
  exp: number;
}

export function deriveWorkspaceUid(email: string, requestedUid?: string): string {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail) {
    const hash = crypto.createHash('sha256').update(cleanEmail).digest('hex').slice(0, 24);
    return `ws-${hash}`;
  }
  const cleanUid = String(requestedUid || '').trim();
  if (cleanUid && /^[a-zA-Z0-9_-]{4,80}$/.test(cleanUid)) {
    return cleanUid;
  }
  return 'google-workspace-direct';
}

export function signWorkspaceToken(input: {
  uid?: string;
  email: string;
  name?: string;
  picture?: string | null;
  phone?: string;
}): { token: string; claims: WorkspaceSessionClaims } {
  const now = Date.now();
  const cleanEmail = String(input.email || '').trim().toLowerCase().slice(0, 160);
  const cleanName =
    String(input.name || '').trim().slice(0, 100) ||
    (cleanEmail ? cleanEmail.split('@')[0] : 'Friday User');
  let safePicture: string | null = null;
  if (typeof input.picture === 'string' && input.picture.trim()) {
    try {
      const parsed = new URL(input.picture.trim().slice(0, 500));
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        safePicture = parsed.toString().slice(0, 500);
      }
    } catch {
      safePicture = null;
    }
  }
  const claims: WorkspaceSessionClaims = {
    uid: deriveWorkspaceUid(cleanEmail, input.uid),
    email: cleanEmail,
    name: cleanName,
    picture: safePicture,
    phone: input.phone ? String(input.phone).slice(0, 40) : '',
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningKey())
    .update(payload)
    .digest('base64url');
  return {
    token: `${TOKEN_PREFIX}${payload}.${sig}`,
    claims,
  };
}

export function verifyWorkspaceToken(rawToken: string | null | undefined): WorkspaceSessionClaims | null {
  const token = String(rawToken || '').trim();
  if (!token.startsWith(TOKEN_PREFIX)) return null;
  const body = token.slice(TOKEN_PREFIX.length);
  const dotIdx = body.indexOf('.');
  if (dotIdx <= 0) return null;
  const payload = body.slice(0, dotIdx);
  const providedSig = body.slice(dotIdx + 1);
  if (!payload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as WorkspaceSessionClaims;
    if (!parsed || typeof parsed.uid !== 'string' || !parsed.uid) return null;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function extractWorkspaceCookie(req: Request): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  const parts = header.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === WORKSPACE_COOKIE_NAME) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function setWorkspaceCookie(req: Request, res: Response, token: string): void {
  const isSecure =
    Boolean(req.secure) ||
    String(req.headers['x-forwarded-proto'] || '').toLowerCase().includes('https') ||
    process.env.NODE_ENV === 'production';
  const attrs = [
    `${WORKSPACE_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    isSecure ? 'SameSite=None' : 'SameSite=Lax',
    ...(isSecure ? ['Secure', 'Partitioned'] : []),
  ];
  res.append('Set-Cookie', attrs.join('; '));
}

export function clearWorkspaceCookie(req: Request, res: Response): void {
  const isSecure =
    Boolean(req.secure) ||
    String(req.headers['x-forwarded-proto'] || '').toLowerCase().includes('https') ||
    process.env.NODE_ENV === 'production';
  const attrs = [
    `${WORKSPACE_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isSecure ? 'SameSite=None' : 'SameSite=Lax',
    ...(isSecure ? ['Secure', 'Partitioned'] : []),
  ];
  res.append('Set-Cookie', attrs.join('; '));
}
