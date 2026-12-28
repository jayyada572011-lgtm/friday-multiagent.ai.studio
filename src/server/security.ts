import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

/**
 * Constant-time string comparison to avoid timing leaks on secret/token checks.
 */
export function timingSafeSecretMatch(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Emits structured JSON logs with request ID, route, status, and duration.
 */
export function structuredRequestLogger(req: Request, res: Response, next: NextFunction): void {
  if (!req.path.startsWith('/api/')) {
    next();
    return;
  }
  const incomingId = req.headers['x-request-id'];
  const requestId =
    typeof incomingId === 'string' && incomingId.trim().length > 0 && incomingId.length <= 64
      ? incomingId.trim()
      : crypto.randomUUID();

  res.setHeader('x-request-id', requestId);
  const start = Date.now();

  res.on('finish', () => {
    const entry = {
      level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
      requestId,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      durationMs: Date.now() - start,
      timestamp: new Date().toISOString(),
    };
    if (res.statusCode >= 500) {
      console.error(JSON.stringify(entry));
    } else if (process.env.NODE_ENV === 'production' || res.statusCode >= 400) {
      console.log(JSON.stringify(entry));
    }
  });

  next();
}

/**
 * Verifies the Origin header on mutating API calls matches the host or configured APP_URL.
 * Helps block cross-site request forgery without breaking same-origin previews or server-to-server calls without Origin.
 */
export function buildOriginGuard() {
  const configuredOrigin = (() => {
    const raw = process.env.APP_URL?.trim();
    if (!raw) return null;
    try {
      return new URL(raw).origin.toLowerCase();
    } catch {
      return null;
    }
  })();

  return (req: Request, res: Response, next: NextFunction): void => {
    const isMutating =
      req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE';
    if (!isMutating || !req.path.startsWith('/api/') || req.path === '/api/internal/dispatch-due') {
      next();
      return;
    }

    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (!originHeader) {
      // Non-browser / same-origin CLI or server-to-server call
      next();
      return;
    }

    let originLower = '';
    try {
      originLower = new URL(originHeader).origin.toLowerCase();
    } catch {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }

    const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
    const hostWithoutPort = hostHeader.replace(/:\d+$/, '');
    const isHostLocal = hostWithoutPort === 'localhost' || hostWithoutPort === '127.0.0.1' || hostWithoutPort === '::1';
    const isLocalOrigin =
      originLower.startsWith('http://localhost:') ||
      originLower.startsWith('http://127.0.0.1:') ||
      originLower === 'http://localhost' ||
      originLower === 'http://127.0.0.1';
    const matchesHost = Boolean(hostHeader && originLower.endsWith(`//${hostHeader}`));
    const matchesConfigured = Boolean(configuredOrigin && originLower === configuredOrigin);
    const allowLocal = isLocalOrigin && (process.env.NODE_ENV !== 'production' || isHostLocal);

    if (matchesHost || matchesConfigured || allowLocal) {
      next();
      return;
    }

    res.status(403).json({ error: 'Cross-origin mutation blocked.' });
  };
}

/**
 * Validates that an external URL is http(s) and does not point to loopback,
 * link-local metadata, private RFC1918, CGNAT, or IPv6-private addresses.
 */
export function isSafeExternalHttpUrl(rawUrl: string, requireHttps = true): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (requireHttps ? parsed.protocol !== 'https:' : parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return false;
  }
  if (parsed.username || parsed.password) return false;

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return false;

  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::' ||
    host === 'metadata.google.internal' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return false;
  }

  // Normalize IPv4-mapped IPv6 addresses — Node URL normalizes ::ffff:127.0.0.1 to ::ffff:7f00:1
  let ipv4Candidate = host.startsWith('::ffff:') ? host.slice(7) : host;
  const hexMappedMatch = ipv4Candidate.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (host.startsWith('::ffff:') && hexMappedMatch) {
    const hi = parseInt(hexMappedMatch[1], 16);
    const lo = parseInt(hexMappedMatch[2], 16);
    ipv4Candidate = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ipv4Candidate)) {
    const octets = ipv4Candidate.split('.').map(Number);
    if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
    const [a, b] = octets;
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return false;
    }
  } else if (host.startsWith('::ffff:')) {
    return false;
  }

  // Block private / link-local / multicast IPv6 ranges (fc00::/7, fe80::/10, ff00::/8)
  if (host.includes(':') && !host.startsWith('::ffff:')) {
    if (/^(fc|fd|fe8|fe9|fea|feb|ff)/i.test(host)) return false;
  }

  return true;
}

/**
 * Strips potential API keys or bearer/OAuth tokens from upstream error messages.
 */
export function sanitizeErrorMessage(raw: unknown, fallback = 'Request failed.'): string {
  const text = typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : '';
  if (!text) return fallback;
  return text
    .replace(/(access_token|token|key|secret|password)=([^&\s]+)/gi, '$1=[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, 'Bearer [REDACTED]')
    .replace(/AIza[0-9A-Za-z_\-]{20,}/g, '[REDACTED_KEY]')
    .replace(/(sk|ghp|EAA|IGQ)[0-9A-Za-z_\-]{12,}/g, '[REDACTED_TOKEN]')
    .slice(0, 200);
}

/**
 * Optional Bearer token gate for sensitive API mutations when APP_API_SECRET is configured in env.
 */
export function requireOptionalAppSecret(req: Request, res: Response, next: NextFunction): void {
  const configured = process.env.APP_API_SECRET?.trim();
  if (!configured) {
    next();
    return;
  }
  const authHeader = String(req.headers.authorization || '');
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  if (!timingSafeSecretMatch(bearer, configured)) {
    res.status(401).json({ error: 'Unauthorized: valid API secret required.' });
    return;
  }
  next();
}

/**
 * Zod schemas for high-risk API endpoints.
 */
export const ChatRequestSchema = z
  .object({
    prompt: z.string().max(12000).optional().default(''),
    mode: z.enum(['auto', 'fast', 'search', 'deep-research', 'council', 'allwork']).optional().default('auto'),
    language: z.string().max(40).optional().default('Auto'),
    searchEnabled: z.boolean().optional().default(false),
    mapsEnabled: z.boolean().optional().default(false),
    deepResearchEnabled: z.boolean().optional(),
    lens: z.string().max(40).optional(),
    userLocation: z
      .object({
        latitude: z.number().finite().min(-90).max(90),
        longitude: z.number().finite().min(-180).max(180),
      })
      .nullable()
      .optional(),
    contacts: z.array(z.any()).max(200).optional(),
    scheduleItems: z.array(z.any()).max(200).optional(),
    memories: z.array(z.any()).max(200).optional(),
    history: z.array(z.any()).max(40).optional(),
    attachment: z.any().nullable().optional(),
    coderParams: z.any().nullable().optional(),
    timezoneOffsetMinutes: z.number().finite().min(-840).max(840).optional(),
    userProfile: z
      .object({
        displayName: z.string().max(80).optional(),
        email: z.string().max(120).optional(),
        phone: z.string().max(32).optional(),
        signature: z.string().max(240).optional(),
      })
      .optional(),
    bgThreadId: z.string().max(120).optional(),
    bgThreadTitle: z.string().max(200).optional(),
    bgUserMessageId: z.string().max(120).optional(),
    bgAssistantMessageId: z.string().max(120).optional(),
    bgUserTimestamp: z.string().max(60).optional(),
  })
  .refine((val) => val.prompt.trim().length > 0 || Boolean(val.attachment), {
    message: 'Prompt or attachment is required.',
  });

export const ScheduledMessageCreateSchema = z.object({
  id: z.string().max(120).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
  dateLabel: z.string().max(40).optional(),
  time: z.string().min(3).max(16).optional(),
  title: z.string().max(200).optional(),
  notes: z.string().max(500).optional(),
  recipientName: z.string().max(120).optional(),
  recipientTarget: z.string().max(200).optional(),
  recipients: z
    .array(
      z.object({
        name: z.string().max(120),
        target: z.string().max(200),
      })
    )
    .max(50)
    .optional(),
  channel: z.enum(['WHATSAPP', 'SMS', 'EMAIL']).optional().default('WHATSAPP'),
  occasionTopic: z.string().max(300).optional(),
  generatedMessage: z.string().min(1, 'generatedMessage is required').max(4000),
  autoSendEnabled: z.boolean().optional(),
  timezoneOffsetMinutes: z.number().finite().min(-840).max(840).optional(),
  scheduledAtMs: z.number().finite().optional(),
  isAutoMessage: z.boolean().optional(),
  category: z.string().max(40).optional(),
  completed: z.boolean().optional(),
  mediaDataUrl: z
    .string()
    .max(6_200_000)
    .regex(/^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/, 'Invalid image data URL')
    .optional(),
  mediaMimeType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']).optional(),
  mediaTitle: z.string().max(120).optional(),
  mediaUrl: z
    .string()
    .max(600)
    .refine(
      (v) => /^\/api\/friday\/media\/[A-Za-z0-9_-]{1,100}(?:\.(?:png|jpg|jpeg|webp|svg))?$/i.test(v) || /^https?:\/\//i.test(v),
      'Invalid media URL'
    )
    .optional(),
});

export const DeepResearchRequestSchema = z.object({
  query: z.string().min(1, 'Research query is required.').max(1000),
  mode: z.enum(['smart-search', 'deep-research']).optional().default('deep-research'),
  depth: z.enum(['standard', 'exhaustive']).optional().default('exhaustive'),
  lens: z.string().max(60).optional().default('All-Around'),
});

export const ImageStudioRequestSchema = z.object({
  prompt: z.string().max(1200).optional().default(''),
  customPrompt: z.string().max(600).optional().default(''),
  mode: z.enum(['image', 'message-card']).optional().default('image'),
  style: z.string().max(80).optional().default('Cyberpunk Neon'),
  aspectRatio: z.enum(['16:9', '1:1', '9:16']).optional().default('16:9'),
  occasion: z.string().max(120).optional(),
  recipientName: z.string().max(100).optional(),
  headline: z.string().max(160).optional(),
  messageText: z.string().max(1000).optional(),
  senderName: z.string().max(80).optional(),
  themeId: z.string().max(40).optional(),
  usedWishes: z.array(z.string().max(600)).max(40).optional().default([]),
  variationSeed: z.number().finite().optional(),
  forceUnique: z.boolean().optional().default(false),
});

export const CoderRequestSchema = z.object({
  prompt: z.string().min(1, 'Coding prompt is required.').max(6000),
  params: z.record(z.string(), z.any()).optional(),
  existingFiles: z.array(z.any()).max(40).optional(),
});

export const ScheduledMessageSyncSchema = z.object({
  items: z.array(z.record(z.string(), z.any())).max(200).optional().default([]),
});

export const ScheduledMessagePatchSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
  dateLabel: z.string().max(40).optional(),
  time: z.string().min(3).max(16).optional(),
  title: z.string().max(200).optional(),
  notes: z.string().max(500).optional(),
  recipientName: z.string().max(120).optional(),
  recipientTarget: z.string().max(200).optional(),
  recipients: z
    .array(
      z.object({
        name: z.string().max(120),
        target: z.string().max(200),
      })
    )
    .max(50)
    .optional(),
  channel: z.enum(['WHATSAPP', 'SMS', 'EMAIL']).optional(),
  occasionTopic: z.string().max(300).optional(),
  generatedMessage: z.string().max(4000).optional(),
  autoSendEnabled: z.boolean().optional(),
  timezoneOffsetMinutes: z.number().finite().min(-840).max(840).optional(),
  scheduledAtMs: z.number().finite().optional(),
  completed: z.boolean().optional(),
  mediaDataUrl: z
    .string()
    .max(6_200_000)
    .regex(/^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/, 'Invalid image data URL')
    .optional(),
  mediaMimeType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']).optional(),
  mediaTitle: z.string().max(120).optional(),
  deliveryStatus: z.enum(['scheduled', 'ready_to_send', 'sent', 'failed']).optional(),
  deliveryMethod: z.enum(['gmail_oauth', 'device_automation']).optional(),
  deliveryNote: z.string().max(300).optional(),
});

export const GenerateScheduledMessageSchema = z.object({
  recipientName: z.string().max(120).optional().default('My Friend'),
  occasionTopic: z.string().max(300).optional().default('Birthday wishes'),
  dateLabel: z.string().max(40).optional().default('Soon'),
  channel: z.enum(['WHATSAPP', 'SMS', 'EMAIL']).optional().default('WHATSAPP'),
});

export const LearnProfileRequestSchema = z.object({
  chatDigest: z.string().max(12000).optional().default(''),
  existingMemories: z
    .array(
      z.object({
        key: z.string().max(120),
        content: z.string().max(600),
        category: z.string().max(40).optional(),
      })
    )
    .max(60)
    .optional()
    .default([]),
  userProfile: z
    .object({
      displayName: z.string().max(80).optional(),
      email: z.string().max(120).optional(),
    })
    .optional(),
});

export const BuildRoutineRequestSchema = z.object({
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  userGoal: z.string().max(500).optional().default(''),
  profileDigest: z.string().max(6000).optional().default(''),
  calendarEvents: z
    .array(
      z.object({
        summary: z.string().max(200),
        startDate: z.string().max(20),
        startTime: z.string().max(16).optional(),
        endTime: z.string().max(16).optional(),
        isAllDay: z.boolean().optional(),
      })
    )
    .max(40)
    .optional()
    .default([]),
  existingSchedule: z
    .array(
      z.object({
        time: z.string().max(16),
        title: z.string().max(160),
      })
    )
    .max(40)
    .optional()
    .default([]),
});

export const UniqueWishesRequestSchema = z.object({
  occasion: z.string().min(1).max(160),
  occasionDetails: z.string().max(400).optional().default(''),
  dateLabel: z.string().max(60).optional().default('Today'),
  channel: z.enum(['WHATSAPP', 'SMS', 'EMAIL']).optional().default('WHATSAPP'),
  tone: z.string().max(80).optional().default('Warm & heartfelt'),
  senderName: z.string().max(80).optional().default(''),
  profileDigest: z.string().max(3000).optional().default(''),
  usedWishes: z.array(z.string().max(500)).max(60).optional().default([]),
  contacts: z
    .array(
      z.object({
        id: z.string().max(120),
        name: z.string().min(1).max(120),
        phone: z.string().max(60).optional().default(''),
        email: z.string().max(160).optional().default(''),
        relation: z.string().max(120).optional().default(''),
      })
    )
    .min(1)
    .max(60),
});

export const InstagramProfileSchema = z.object({
  accessToken: z.string().max(600).optional(),
  igUserId: z.string().regex(/^[A-Za-z0-9._-]{1,64}$/, 'Invalid Instagram user ID.').optional(),
});

export const InstagramPublishSchema = z.object({
  accessToken: z.string().min(10).max(600),
  igUserId: z.string().regex(/^[A-Za-z0-9._-]{1,64}$/, 'Invalid Instagram user ID.'),
  imageUrl: z.string().min(8).max(2000),
  caption: z.string().max(2200).optional().default(''),
});

export function validateBody<T>(schema: z.ZodType<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid request payload.',
        details: parsed.error.issues.slice(0, 5).map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      });
      return;
    }
    req.body = parsed.data;
    next();
  };
}
