import { validateCustomAppTargetUrl } from './customOsApps';

export type RoutineStepKind = 'open-url' | 'open-modal' | 'run-prompt';

export interface RoutineStep {
  id: string;
  kind: RoutineStepKind;
  label: string;
  value: string;
}

export interface FridayRoutine {
  id: string;
  name: string;
  icon: string;
  triggerPhrase: string;
  pinned?: boolean;
  steps: RoutineStep[];
  createdAt: string;
}

export const ROUTINES_STORAGE_KEY = 'friday_routines_v1';
const MAX_ROUTINES = 25;

export const ALLOWED_ROUTINE_MODALS = new Set([
  'schedule',
  'connected-apps',
  'google-docs',
  'google-slides',
  'google-sheets',
  'google-meet',
  'google-keep',
  'deep-research',
  'maps',
  'expenses',
  'quick-notes',
]);

export const DEFAULT_ROUTINES: FridayRoutine[] = [
  {
    id: 'routine-morning-briefing',
    name: 'Morning Briefing',
    icon: '☀️',
    triggerPhrase: 'morning briefing',
    pinned: true,
    steps: [
      {
        id: 'step-mb-1',
        kind: 'run-prompt',
        label: 'News, Weather & Plan',
        value:
          'Give me a crisp morning briefing with today’s top India & global news headlines, 3 focus tips for the day, and one motivating thought.',
      },
    ],
    createdAt: new Date().toISOString(),
  },
  {
    id: 'routine-start-work',
    name: 'Start Work',
    icon: '💼',
    triggerPhrase: 'start work',
    pinned: true,
    steps: [
      {
        id: 'step-sw-1',
        kind: 'open-url',
        label: 'Open Gmail',
        value: 'https://mail.google.com/',
      },
      {
        id: 'step-sw-2',
        kind: 'open-url',
        label: 'Open Calendar',
        value: 'https://calendar.google.com/',
      },
      {
        id: 'step-sw-3',
        kind: 'run-prompt',
        label: 'Priority Check',
        value: 'Help me plan my top 3 focused work priorities for today.',
      },
    ],
    createdAt: new Date().toISOString(),
  },
  {
    id: 'routine-wind-down',
    name: 'Wind Down',
    icon: '🌙',
    triggerPhrase: 'wind down',
    pinned: false,
    steps: [
      {
        id: 'step-wd-1',
        kind: 'open-url',
        label: 'Play Calm Music',
        value: 'https://open.spotify.com/search/calm%20evening%20instrumental',
      },
      {
        id: 'step-wd-2',
        kind: 'open-modal',
        label: 'Open Quick Notes',
        value: 'quick-notes',
      },
    ],
    createdAt: new Date().toISOString(),
  },
];

export const ROUTINE_ICON_PRESETS = ['⚡', '☀️', '💼', '🌙', '🎯', '💪', '📚', '🎵', '🧘', '🚀'];

export function sanitizeRoutineList(raw: unknown): FridayRoutine[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: FridayRoutine[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<FridayRoutine>;
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 48) : '';
    if (!name || !Array.isArray(obj.steps)) continue;

    const steps: RoutineStep[] = [];
    for (const st of obj.steps) {
      if (!st || typeof st !== 'object') continue;
      const s = st as Partial<RoutineStep>;
      const kind: RoutineStepKind =
        s.kind === 'open-url' || s.kind === 'open-modal' || s.kind === 'run-prompt'
          ? s.kind
          : 'run-prompt';
      const rawVal = typeof s.value === 'string' ? s.value.trim() : '';
      if (!rawVal) continue;
      if (kind === 'open-url' && !validateCustomAppTargetUrl(rawVal)) continue;
      if (kind === 'open-modal' && !ALLOWED_ROUTINE_MODALS.has(rawVal)) continue;

      steps.push({
        id:
          typeof s.id === 'string' && s.id.trim()
            ? s.id.trim().slice(0, 64)
            : `step-${Date.now()}-${steps.length}`,
        kind,
        label: (typeof s.label === 'string' ? s.label.trim() : '').slice(0, 48) || rawVal.slice(0, 32),
        value: kind === 'open-url' ? validateCustomAppTargetUrl(rawVal)! : rawVal.slice(0, 400),
      });
      if (steps.length >= 8) break;
    }

    if (steps.length === 0) continue;

    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().slice(0, 64)
        : `routine-${Date.now()}-${cleaned.length}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const triggerPhrase = (
      typeof obj.triggerPhrase === 'string' ? obj.triggerPhrase.trim() : name
    )
      .toLowerCase()
      .slice(0, 60);

    cleaned.push({
      id,
      name,
      icon: (typeof obj.icon === 'string' && obj.icon.trim() ? obj.icon.trim() : '⚡').slice(0, 8),
      triggerPhrase: triggerPhrase || name.toLowerCase(),
      ...(obj.pinned ? { pinned: true } : {}),
      steps,
      createdAt:
        typeof obj.createdAt === 'string' && obj.createdAt.trim()
          ? obj.createdAt
          : new Date().toISOString(),
    });
    if (cleaned.length >= MAX_ROUTINES) break;
  }

  return cleaned;
}

export function loadRoutinesLocal(): FridayRoutine[] {
  if (typeof window === 'undefined') return DEFAULT_ROUTINES;
  try {
    const raw = window.localStorage.getItem(ROUTINES_STORAGE_KEY);
    if (!raw) return DEFAULT_ROUTINES;
    const parsed = sanitizeRoutineList(JSON.parse(raw));
    return parsed.length > 0 ? parsed : DEFAULT_ROUTINES;
  } catch {
    return DEFAULT_ROUTINES;
  }
}

export function saveRoutinesLocal(routines: FridayRoutine[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ROUTINES_STORAGE_KEY, JSON.stringify(routines));
  } catch {
    // ignore storage errors
  }
}

export function matchRoutineCommand(
  input: string,
  routines: FridayRoutine[]
): FridayRoutine | null {
  if (!input || routines.length === 0) return null;
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/g, '')
    .replace(/^(?:run|start|execute|trigger|do)\s+(?:my\s+|the\s+)?/i, '')
    .replace(/\s+routine$/i, '')
    .trim();
  if (!cleaned) return null;

  return (
    routines.find(
      (r) =>
        r.triggerPhrase.trim().toLowerCase() === cleaned ||
        r.name.trim().toLowerCase() === cleaned
    ) || null
  );
}
