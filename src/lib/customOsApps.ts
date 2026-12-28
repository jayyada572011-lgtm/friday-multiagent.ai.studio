export type CustomOsAppLaunchType = 'url' | 'prompt';

export interface CustomOsApp {
  id: string;
  name: string;
  subtitle: string;
  icon: string;
  iconUrl?: string;
  pinned?: boolean;
  launchType: CustomOsAppLaunchType;
  target: string;
  createdAt: string;
}

export const CUSTOM_OS_APPS_STORAGE_KEY = 'friday_custom_os_apps_v1';
const MAX_CUSTOM_APPS = 40;

const BLOCKED_SCHEMES = new Set([
  'javascript',
  'vbscript',
  'data',
  'file',
  'blob',
  'about',
  'chrome',
  'chrome-extension',
  'edge',
  'view-source',
  'jar',
  'filesystem',
  'ftp',
]);

const CUSTOM_SCHEME_RE = /^([a-z][a-z0-9+.-]{1,24}):\/\//i;
const SIMPLE_URI_RE = /^(tel|sms|mailto):/i;
const BARE_DOMAIN_RE = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/:?#].*)?$/i;

export const CUSTOM_APP_ICON_PRESETS = [
  '🔗',
  '⚡',
  '💬',
  '📝',
  '🎧',
  '🛒',
  '💼',
  '📷',
  '🎮',
  '🏦',
  '🚗',
  '📅',
];

export const CUSTOM_APP_TEMPLATES: Array<{
  name: string;
  subtitle: string;
  icon: string;
  launchType: CustomOsAppLaunchType;
  target: string;
}> = [
  {
    name: 'Telegram',
    subtitle: 'Messaging & Channels',
    icon: '✈️',
    launchType: 'url',
    target: 'https://web.telegram.org/',
  },
  {
    name: 'Slack',
    subtitle: 'Work Chat',
    icon: '💼',
    launchType: 'url',
    target: 'https://app.slack.com/',
  },
  {
    name: 'Notion',
    subtitle: 'Notes & Workspace',
    icon: '📝',
    launchType: 'url',
    target: 'https://www.notion.so/',
  },
  {
    name: 'Discord',
    subtitle: 'Communities & Voice',
    icon: '🎮',
    launchType: 'url',
    target: 'https://discord.com/app',
  },
  {
    name: 'X',
    subtitle: 'Posts & Trends',
    icon: '⚡',
    launchType: 'url',
    target: 'https://x.com/',
  },
  {
    name: 'LinkedIn',
    subtitle: 'Network & Jobs',
    icon: '🔗',
    launchType: 'url',
    target: 'https://www.linkedin.com/',
  },
  {
    name: 'Amazon',
    subtitle: 'Shopping',
    icon: '🛒',
    launchType: 'url',
    target: 'https://www.amazon.in/',
  },
  {
    name: 'Swiggy',
    subtitle: 'Food & Delivery',
    icon: '🍔',
    launchType: 'url',
    target: 'https://www.swiggy.com/',
  },
];

/**
 * Validates optional custom brand icon image URLs (strictly https:// only).
 */
export function validateCustomIconUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 400) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Validates and normalizes a user-provided custom OS Bridge target URL.
 * Allows http/https URLs (auto-prefixing https:// for bare domains),
 * tel:/sms:/mailto: actions, and safe native app deep-link schemes (e.g. slack://, notion://, tg://).
 * Explicitly rejects dangerous schemes (javascript:, data:, vbscript:, file:, etc.).
 */
export function validateCustomAppTargetUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  // Reject ASCII control characters
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return null;
  }

  // Handle tel:, sms:, mailto:
  if (SIMPLE_URI_RE.test(trimmed)) {
    const rest = trimmed.slice(trimmed.indexOf(':') + 1).trim();
    return rest ? trimmed : null;
  }

  // Reject bare javascript:/data:/etc. even without //
  const colonIdx = trimmed.indexOf(':');
  if (colonIdx > 0 && !trimmed.startsWith('http')) {
    const scheme = trimmed.slice(0, colonIdx).toLowerCase();
    if (BLOCKED_SCHEMES.has(scheme)) return null;
  }

  // Explicit scheme:// (http, https, or custom OS app scheme like slack://, notion://, tg://)
  const schemeMatch = CUSTOM_SCHEME_RE.exec(trimmed);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (BLOCKED_SCHEMES.has(scheme)) return null;
    if (scheme === 'http' || scheme === 'https') {
      try {
        const parsed = new URL(trimmed);
        if (!parsed.hostname) return null;
        return parsed.toString();
      } catch {
        return null;
      }
    }
    // Native OS deep-link scheme (disallow spaces before query/path tricks)
    if (/\s/.test(trimmed)) return null;
    return trimmed;
  }

  // Auto-prefix https:// for bare domains (e.g. "notion.so" or "web.telegram.org/k")
  if (BARE_DOMAIN_RE.test(trimmed)) {
    try {
      const parsed = new URL(`https://${trimmed}`);
      if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
      return parsed.toString();
    } catch {
      return null;
    }
  }

  return null;
}

export function isWebHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

export function sanitizeCustomOsAppList(raw: unknown): CustomOsApp[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: CustomOsApp[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<CustomOsApp>;
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 48) : '';
    const rawTarget = typeof obj.target === 'string' ? obj.target.trim() : '';
    const launchType: CustomOsAppLaunchType = obj.launchType === 'prompt' ? 'prompt' : 'url';
    if (!name || !rawTarget) continue;

    const target =
      launchType === 'url'
        ? validateCustomAppTargetUrl(rawTarget)
        : rawTarget.slice(0, 400);
    if (!target) continue;

    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().slice(0, 64)
        : `capp-${Date.now()}-${cleaned.length}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const subtitle =
      typeof obj.subtitle === 'string' ? obj.subtitle.trim().slice(0, 60) : '';
    const icon =
      typeof obj.icon === 'string' && obj.icon.trim()
        ? obj.icon.trim().slice(0, 8)
        : launchType === 'prompt'
        ? '⚡'
        : '🔗';
    const iconUrl = validateCustomIconUrl(obj.iconUrl) || undefined;
    const pinned = Boolean(obj.pinned);
    const createdAt =
      typeof obj.createdAt === 'string' && obj.createdAt.trim()
        ? obj.createdAt
        : new Date().toISOString();

    cleaned.push({
      id,
      name,
      subtitle,
      icon,
      ...(iconUrl ? { iconUrl } : {}),
      ...(pinned ? { pinned: true } : {}),
      launchType,
      target,
      createdAt,
    });
    if (cleaned.length >= MAX_CUSTOM_APPS) break;
  }

  return cleaned;
}

export function loadCustomOsAppsLocal(): CustomOsApp[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_OS_APPS_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeCustomOsAppList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveCustomOsAppsLocal(apps: CustomOsApp[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_OS_APPS_STORAGE_KEY, JSON.stringify(apps));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Safely launches a custom OS Bridge app without using window.open.
 * - http/https URLs open in a new tab / Universal App Link via rel="noopener noreferrer".
 * - Native OS schemes (tel:, sms:, mailto:, slack://, notion://, etc.) hand off to the OS.
 */
export function launchCustomOsApp(app: CustomOsApp): {
  launched: boolean;
  url: string | null;
  error?: string;
} {
  if (app.launchType !== 'url') {
    return { launched: false, url: null, error: 'Prompt app runs inside Friday chat.' };
  }
  const safeUrl = validateCustomAppTargetUrl(app.target);
  if (!safeUrl) {
    return {
      launched: false,
      url: null,
      error: 'Invalid or blocked app link. Use https:// or a safe app scheme like slack://.',
    };
  }

  try {
    if (isWebHttpUrl(safeUrl)) {
      const anchor = document.createElement('a');
      anchor.href = safeUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      setTimeout(() => {
        try {
          anchor.remove();
        } catch {
          // ignore
        }
      }, 150);
    } else {
      window.location.href = safeUrl;
    }
    return { launched: true, url: safeUrl };
  } catch {
    return {
      launched: false,
      url: safeUrl,
      error: `Could not launch ${app.name} on this device.`,
    };
  }
}

/**
 * Checks whether a chat prompt explicitly asks to open/launch one of the user's custom OS apps.
 */
export function matchCustomOsAppCommand(
  input: string,
  apps: CustomOsApp[]
): CustomOsApp | null {
  if (!input || apps.length === 0) return null;
  const trimmed = input.trim();
  const match = /^(?:open|launch|go\s+to|start)\s+(?:the\s+|my\s+)?(.+?)(?:\s+app)?[.!?]*$/i.exec(
    trimmed
  );
  if (!match) return null;
  const requested = match[1].trim().toLowerCase();
  if (!requested) return null;
  return apps.find((a) => a.name.trim().toLowerCase() === requested) || null;
}
