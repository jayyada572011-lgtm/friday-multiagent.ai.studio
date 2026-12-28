export interface QuickNote {
  id: string;
  title: string;
  body: string;
  tag: string;
  pinned?: boolean;
  source?: 'text' | 'voice' | 'live';
  updatedAt: string;
  createdAt: string;
}

export const QUICK_NOTES_STORAGE_KEY = 'friday_quick_notes_v1';
const MAX_QUICK_NOTES = 200;

export const NOTE_TAGS = ['Personal', 'Work', 'Idea', 'Shopping', 'Voice'];

export function sanitizeQuickNoteList(raw: unknown): QuickNote[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: QuickNote[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const n = item as Partial<QuickNote>;
    const body = typeof n.body === 'string' ? n.body.trim().slice(0, 2000) : '';
    const title = typeof n.title === 'string' ? n.title.trim().slice(0, 80) : '';
    if (!body && !title) continue;
    const id =
      typeof n.id === 'string' && n.id.trim()
        ? n.id.trim().slice(0, 64)
        : `note-${Date.now()}-${cleaned.length}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const nowIso = new Date().toISOString();
    cleaned.push({
      id,
      title: title || body.slice(0, 40),
      body: body || title,
      tag: (typeof n.tag === 'string' ? n.tag.trim() : 'Personal').slice(0, 24) || 'Personal',
      ...(n.pinned ? { pinned: true } : {}),
      source: n.source === 'voice' || n.source === 'live' ? n.source : 'text',
      createdAt: typeof n.createdAt === 'string' && n.createdAt.trim() ? n.createdAt : nowIso,
      updatedAt: typeof n.updatedAt === 'string' && n.updatedAt.trim() ? n.updatedAt : nowIso,
    });
    if (cleaned.length >= MAX_QUICK_NOTES) break;
  }

  return cleaned;
}

export function loadQuickNotesLocal(): QuickNote[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(QUICK_NOTES_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeQuickNoteList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveQuickNotesLocal(notes: QuickNote[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(QUICK_NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // ignore storage errors
  }
}

/**
 * Parses quick note commands from chat or Live voice mode:
 * - "note: call dentist tomorrow"
 * - "save note buy coffee beans"
 * - "voice memo: finish slides by 5 pm"
 * - "take a note about project deadline"
 */
export function parseQuickNoteCommand(
  input: string
): { title: string; body: string; tag: string } | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  const m =
    /^(?:note|quick\s+note|save\s+(?:a\s+)?note|take\s+(?:a\s+)?note|add\s+(?:a\s+)?note|voice\s+(?:note|memo)|memo|jot\s+down)(?:\s*[:\-]\s*|\s+(?:that|saying|about)?\s*)(.+)$/i.exec(
      trimmed
    );
  if (!m) return null;
  const body = m[1].trim();
  if (!body || body.length < 2) return null;
  const lower = trimmed.toLowerCase();
  const tag = lower.startsWith('voice') || lower.startsWith('memo') ? 'Voice' : 'Personal';
  const title = body.split(/[.!?\n]/)[0].trim().slice(0, 48) || body.slice(0, 48);
  return { title, body, tag };
}
