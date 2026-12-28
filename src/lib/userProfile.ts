export type ThemePreference = 'auto' | 'light' | 'dark' | 'system';
export type ResponseTone = 'balanced' | 'concise' | 'friendly' | 'detailed';

export const AUTO_THEME_DAY_START_HOUR = 6; // 6:00 AM -> Light theme
export const AUTO_THEME_NIGHT_START_HOUR = 18; // 6:00 PM -> Dark theme
export const DEFAULT_PINNED_TOOL_IDS = [
  'google-docs',
  'google-sheets',
  'google-slides',
  'google-meet',
];

export interface UserProfilePreferences {
  displayName: string;
  email: string;
  phone: string;
  signature: string;
  themePreference: ThemePreference;
  autoThemeDayStartHour: number;
  autoThemeNightStartHour: number;
  defaultVoiceRate: number;
  preferredVoiceName: string;
  responseTone: ResponseTone;
  pinnedToolIds: string[];
  updatedAt: string;
}

export const USER_PROFILE_STORAGE_KEY = 'friday_user_profile_v1';

export const DEFAULT_USER_PROFILE: UserProfilePreferences = {
  displayName: '',
  email: '',
  phone: '',
  signature: '',
  themePreference: 'auto',
  autoThemeDayStartHour: AUTO_THEME_DAY_START_HOUR,
  autoThemeNightStartHour: AUTO_THEME_NIGHT_START_HOUR,
  defaultVoiceRate: 1.0,
  preferredVoiceName: '',
  responseTone: 'balanced',
  pinnedToolIds: [...DEFAULT_PINNED_TOOL_IDS],
  updatedAt: new Date(0).toISOString(),
};

let inMemoryUserProfile: UserProfilePreferences = { ...DEFAULT_USER_PROFILE };

export function isValidThemePreference(value: unknown): value is ThemePreference {
  return value === 'auto' || value === 'light' || value === 'dark' || value === 'system';
}

export function isValidResponseTone(value: unknown): value is ResponseTone {
  return value === 'balanced' || value === 'concise' || value === 'friendly' || value === 'detailed';
}

function clampHour(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  const rounded = Math.round(num);
  return rounded >= min && rounded <= max ? rounded : fallback;
}

function sanitizePinnedToolIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_PINNED_TOOL_IDS];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = item.trim().slice(0, 48);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= 4) break;
  }
  return out;
}

export function hydrateUserProfile(raw: Partial<UserProfilePreferences> | null | undefined): UserProfilePreferences {
  if (!raw || typeof raw !== 'object') {
    inMemoryUserProfile = { ...DEFAULT_USER_PROFILE, pinnedToolIds: [...DEFAULT_PINNED_TOOL_IDS] };
    return inMemoryUserProfile;
  }
  inMemoryUserProfile = {
    displayName: typeof raw.displayName === 'string' ? raw.displayName.slice(0, 80) : '',
    email: typeof raw.email === 'string' ? raw.email.slice(0, 120) : '',
    phone: typeof raw.phone === 'string' ? raw.phone.slice(0, 32) : '',
    signature: typeof raw.signature === 'string' ? raw.signature.slice(0, 240) : '',
    themePreference: isValidThemePreference(raw.themePreference) ? raw.themePreference : 'auto',
    autoThemeDayStartHour: clampHour(raw.autoThemeDayStartHour, 4, 11, AUTO_THEME_DAY_START_HOUR),
    autoThemeNightStartHour: clampHour(raw.autoThemeNightStartHour, 15, 23, AUTO_THEME_NIGHT_START_HOUR),
    defaultVoiceRate:
      typeof raw.defaultVoiceRate === 'number' &&
      Number.isFinite(raw.defaultVoiceRate) &&
      raw.defaultVoiceRate >= 0.7 &&
      raw.defaultVoiceRate <= 1.5
        ? raw.defaultVoiceRate
        : 1.0,
    preferredVoiceName:
      typeof raw.preferredVoiceName === 'string' ? raw.preferredVoiceName.slice(0, 120) : '',
    responseTone: isValidResponseTone(raw.responseTone) ? raw.responseTone : 'balanced',
    pinnedToolIds: sanitizePinnedToolIds(raw.pinnedToolIds),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
  return { ...inMemoryUserProfile };
}

export function loadUserProfile(): UserProfilePreferences {
  return { ...inMemoryUserProfile };
}

export function saveUserProfile(partial: Partial<UserProfilePreferences>): UserProfilePreferences {
  const current = inMemoryUserProfile;
  const next: UserProfilePreferences = {
    ...current,
    ...partial,
    displayName: (partial.displayName ?? current.displayName).trim().slice(0, 80),
    email: (partial.email ?? current.email).trim().slice(0, 120),
    phone: (partial.phone ?? current.phone).trim().slice(0, 32),
    signature: (partial.signature ?? current.signature).trim().slice(0, 240),
    autoThemeDayStartHour: clampHour(
      partial.autoThemeDayStartHour ?? current.autoThemeDayStartHour,
      4,
      11,
      AUTO_THEME_DAY_START_HOUR
    ),
    autoThemeNightStartHour: clampHour(
      partial.autoThemeNightStartHour ?? current.autoThemeNightStartHour,
      15,
      23,
      AUTO_THEME_NIGHT_START_HOUR
    ),
    preferredVoiceName: (partial.preferredVoiceName ?? current.preferredVoiceName).slice(0, 120),
    responseTone: isValidResponseTone(partial.responseTone)
      ? partial.responseTone
      : current.responseTone,
    pinnedToolIds:
      partial.pinnedToolIds !== undefined
        ? sanitizePinnedToolIds(partial.pinnedToolIds)
        : current.pinnedToolIds,
    updatedAt: new Date().toISOString(),
  };
  inMemoryUserProfile = next;
  return { ...next };
}

export function formatHourLabel(hour24: number): string {
  const h = ((Math.round(hour24) % 24) + 24) % 24;
  if (h === 0) return '12:00 AM';
  if (h < 12) return `${h}:00 AM`;
  if (h === 12) return '12:00 PM';
  return `${h - 12}:00 PM`;
}

export function getTimeBasedTheme(
  now: Date = new Date(),
  dayStartHour = AUTO_THEME_DAY_START_HOUR,
  nightStartHour = AUTO_THEME_NIGHT_START_HOUR
): 'light' | 'dark' {
  const hour = now.getHours();
  return hour >= dayStartHour && hour < nightStartHour ? 'light' : 'dark';
}

export function getNextThemeTransitionDelayMs(
  now: Date = new Date(),
  dayStartHour = AUTO_THEME_DAY_START_HOUR,
  nightStartHour = AUTO_THEME_NIGHT_START_HOUR
): number {
  const next = new Date(now.getTime());
  const hour = now.getHours();
  if (hour < dayStartHour) {
    next.setHours(dayStartHour, 0, 0, 150);
  } else if (hour < nightStartHour) {
    next.setHours(nightStartHour, 0, 0, 150);
  } else {
    next.setDate(next.getDate() + 1);
    next.setHours(dayStartHour, 0, 0, 150);
  }
  const diff = next.getTime() - now.getTime();
  return Math.max(1000, Math.min(diff, 24 * 60 * 60 * 1000));
}

export function resolveEffectiveTheme(
  pref: ThemePreference,
  now: Date = new Date(),
  dayStartHour = AUTO_THEME_DAY_START_HOUR,
  nightStartHour = AUTO_THEME_NIGHT_START_HOUR
): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref;
  if (pref === 'auto') return getTimeBasedTheme(now, dayStartHour, nightStartHour);
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return getTimeBasedTheme(now, dayStartHour, nightStartHour);
}
