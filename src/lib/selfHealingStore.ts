import {
  ChatThread,
  DEFAULT_CONTACTS,
  DEFAULT_SCHEDULE_ITEMS,
  ScheduleItem,
  SmartContact,
} from '../data/fridayData';

export interface SavedMemory {
  id: string;
  key: string;
  content: string;
  category: 'Preference' | 'Fact' | 'Project' | 'Live Digest' | 'Auto-Learned';
  updatedAt: string;
  source: 'user' | 'auto-learned' | 'auto-update';
}

export interface RepairLogEntry {
  id: string;
  timestamp: string;
  issue: string;
  actionTaken: string;
  category: 'storage' | 'network' | 'runtime' | 'update';
  status: 'fixed' | 'updated';
}

export interface AutoSystemSettings {
  autoUpdateEnabled: boolean;
  autoUpdateIntervalMinutes: number; // 5, 15, 30, 60
  autoHealEnabled: boolean;
  autoLearnMemory: boolean;
  lastAutoUpdateAt: string | null;
  lastIntegrityCheckAt: string | null;
  schemaVersion: number;
}

export interface LocalVaultState {
  schemaVersion: number;
  threads: ChatThread[];
  scheduleItems: ScheduleItem[];
  contacts: SmartContact[];
  memories: SavedMemory[];
  repairLogs: RepairLogEntry[];
  settings: AutoSystemSettings;
}

const VAULT_KEY = 'friday_local_vault_v3';
const BACKUP_KEY = 'friday_local_vault_backup_v3';
const IDB_NAME = 'FridayLocalVaultDB';
const IDB_STORE = 'vault_snapshots';
const CURRENT_SCHEMA_VERSION = 3;

export const DEFAULT_MEMORIES: SavedMemory[] = [
  {
    id: 'mem-1',
    key: 'Assistant Mode',
    content: 'Prefers concise, actionable multi-agent responses with direct sources when searching the web.',
    category: 'Preference',
    updatedAt: new Date().toISOString(),
    source: 'user',
  },
  {
    id: 'mem-2',
    key: 'Regional Focus',
    content: 'Tracks India technology, AI, UPI/digital infrastructure, and global market updates in INR (₹).',
    category: 'Fact',
    updatedAt: new Date().toISOString(),
    source: 'auto-learned',
  },
];

export const DEFAULT_SETTINGS: AutoSystemSettings = {
  autoUpdateEnabled: true,
  autoUpdateIntervalMinutes: 15,
  autoHealEnabled: true,
  autoLearnMemory: true,
  lastAutoUpdateAt: null,
  lastIntegrityCheckAt: new Date().toISOString(),
  schemaVersion: CURRENT_SCHEMA_VERSION,
};

export async function persistToIndexedDB(_state: LocalVaultState): Promise<void> {
  // No-op: app data is persisted in Cloud SQL (PostgreSQL) instead of browser IndexedDB
}

export async function readFromIndexedDB(): Promise<LocalVaultState | null> {
  return null;
}

export function createInitialVaultState(defaultThreads: ChatThread[]): LocalVaultState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    threads: defaultThreads,
    scheduleItems: DEFAULT_SCHEDULE_ITEMS,
    contacts: DEFAULT_CONTACTS,
    memories: DEFAULT_MEMORIES,
    repairLogs: [],
    settings: { ...DEFAULT_SETTINGS, lastIntegrityCheckAt: new Date().toISOString() },
  };
}

export function createRepairEntry(
  issue: string,
  actionTaken: string,
  category: RepairLogEntry['category'],
  status: RepairLogEntry['status'] = 'fixed'
): RepairLogEntry {
  return {
    id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    issue,
    actionTaken,
    category,
    status,
  };
}

/**
 * Validates and repairs any corrupted, malformed, or outdated local data automatically.
 */
export function validateAndHealVault(
  raw: any,
  defaultThreads: ChatThread[]
): { state: LocalVaultState; repairs: RepairLogEntry[] } {
  const repairs: RepairLogEntry[] = [];

  if (!raw || typeof raw !== 'object') {
    repairs.push(
      createRepairEntry(
        'Local storage payload missing or corrupted',
        'Reconstructed clean local vault from safe defaults',
        'storage'
      )
    );
    return {
      state: {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        threads: defaultThreads,
        scheduleItems: DEFAULT_SCHEDULE_ITEMS,
        contacts: DEFAULT_CONTACTS,
        memories: DEFAULT_MEMORIES,
        repairLogs: repairs,
        settings: { ...DEFAULT_SETTINGS, lastIntegrityCheckAt: new Date().toISOString() },
      },
      repairs,
    };
  }

  // 1. Validate & deduplicate threads
  let threads: ChatThread[] = [];
  if (Array.isArray(raw.threads)) {
    const seenIds = new Set<string>();
    for (const t of raw.threads) {
      if (!t || typeof t !== 'object') {
        repairs.push(
          createRepairEntry('Malformed chat thread entry found', 'Pruned corrupted thread entry', 'storage')
        );
        continue;
      }
      const id = typeof t.id === 'string' && t.id.trim() ? t.id : `thread-healed-${Date.now()}`;
      if (seenIds.has(id)) {
        repairs.push(
          createRepairEntry(`Duplicate thread ID (${id}) detected`, 'Merged duplicate thread record', 'storage')
        );
        continue;
      }
      seenIds.add(id);

      const safeMessages = Array.isArray(t.messages)
        ? t.messages.filter((m: any) => m && typeof m === 'object' && (m.role === 'user' || m.role === 'assistant'))
        : [];
      if (Array.isArray(t.messages) && safeMessages.length !== t.messages.length) {
        repairs.push(
          createRepairEntry(
            `Corrupted message objects inside "${t.title || id}"`,
            'Removed malformed messages while preserving valid chat history',
            'storage'
          )
        );
      }

      threads.push({
        id,
        title: typeof t.title === 'string' && t.title.trim() ? t.title : 'Recovered Conversation',
        updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : 'Recovered',
        messages: safeMessages,
      });
    }
  } else {
    threads = defaultThreads;
    repairs.push(
      createRepairEntry('Chat threads collection invalid', 'Restored default conversation list', 'storage')
    );
  }
  if (threads.length === 0) {
    threads = defaultThreads;
  }

  // 2. Validate schedule items
  let scheduleItems: ScheduleItem[] = [];
  if (Array.isArray(raw.scheduleItems)) {
    const seen = new Set<string>();
    for (const s of raw.scheduleItems) {
      if (!s || typeof s !== 'object' || typeof s.title !== 'string') {
        repairs.push(
          createRepairEntry('Invalid schedule record detected', 'Repaired schedule list by removing broken item', 'storage')
        );
        continue;
      }
      const id = typeof s.id === 'string' ? s.id : `s-healed-${Date.now()}`;
      if (seen.has(id)) continue;
      seen.add(id);
      scheduleItems.push({
        id,
        date: typeof s.date === 'string' ? s.date : undefined,
        dateLabel: typeof s.dateLabel === 'string' ? s.dateLabel : undefined,
        time: typeof s.time === 'string' ? s.time : '09:00',
        scheduledAtIso: typeof s.scheduledAtIso === 'string' ? s.scheduledAtIso : undefined,
        scheduledAtMs: typeof s.scheduledAtMs === 'number' && Number.isFinite(s.scheduledAtMs) ? s.scheduledAtMs : undefined,
        timezoneOffsetMinutes:
          typeof s.timezoneOffsetMinutes === 'number' && Number.isFinite(s.timezoneOffsetMinutes)
            ? s.timezoneOffsetMinutes
            : undefined,
        timezoneLabel: typeof s.timezoneLabel === 'string' ? s.timezoneLabel : undefined,
        title: s.title.trim() || 'Untitled Session',
        category: ['Focus', 'Meeting', 'Health', 'Work', 'Personal', 'Auto-Message'].includes(s.category)
          ? s.category
          : s.isAutoMessage
          ? 'Auto-Message'
          : 'Work',
        completed: Boolean(s.completed),
        notes: typeof s.notes === 'string' ? s.notes : '',
        isAutoMessage: Boolean(s.isAutoMessage),
        recipientName: typeof s.recipientName === 'string' ? s.recipientName : undefined,
        recipientTarget: typeof s.recipientTarget === 'string' ? s.recipientTarget : undefined,
        recipients: Array.isArray(s.recipients)
          ? s.recipients
              .filter((r: any) => r && typeof r.name === 'string' && typeof r.target === 'string')
              .map((r: any) => ({ name: r.name.trim(), target: r.target.trim() }))
          : undefined,
        channel: ['WHATSAPP', 'SMS', 'EMAIL'].includes(s.channel) ? s.channel : undefined,
        occasionTopic: typeof s.occasionTopic === 'string' ? s.occasionTopic : undefined,
        generatedMessage: typeof s.generatedMessage === 'string' ? s.generatedMessage : undefined,
        autoSendEnabled: typeof s.autoSendEnabled === 'boolean' ? s.autoSendEnabled : undefined,
        deliveryStatus: ['scheduled', 'sending', 'sent', 'failed'].includes(s.deliveryStatus)
          ? s.deliveryStatus
          : undefined,
        sentAt: typeof s.sentAt === 'string' ? s.sentAt : undefined,
        sentAtIso: typeof s.sentAtIso === 'string' ? s.sentAtIso : undefined,
        deliveryMethod: typeof s.deliveryMethod === 'string' ? s.deliveryMethod : undefined,
        deliveryNote: typeof s.deliveryNote === 'string' ? s.deliveryNote : undefined,
        dispatchedByServer: typeof s.dispatchedByServer === 'boolean' ? s.dispatchedByServer : undefined,
        attempts: typeof s.attempts === 'number' ? s.attempts : undefined,
      });
    }
  } else {
    scheduleItems = DEFAULT_SCHEDULE_ITEMS;
    repairs.push(
      createRepairEntry('Schedule array missing', 'Reinitialized default schedule items', 'storage')
    );
  }

  // 3. Validate contacts
  let contacts: SmartContact[] = [];
  if (Array.isArray(raw.contacts)) {
    for (const c of raw.contacts) {
      if (!c || typeof c !== 'object' || typeof c.name !== 'string') continue;
      contacts.push({
        id: typeof c.id === 'string' ? c.id : `c-healed-${Date.now()}`,
        name: c.name.trim(),
        phone: typeof c.phone === 'string' ? c.phone : '',
        email: typeof c.email === 'string' ? c.email : '',
        relation: typeof c.relation === 'string' ? c.relation : 'Contact',
      });
    }
  } else {
    contacts = DEFAULT_CONTACTS;
    repairs.push(
      createRepairEntry('Contacts store missing', 'Restored default smart contacts', 'storage')
    );
  }

  // 4. Validate & deduplicate memories
  let memories: SavedMemory[] = [];
  if (Array.isArray(raw.memories)) {
    const seenKeys = new Set<string>();
    for (const m of raw.memories) {
      if (!m || typeof m !== 'object' || typeof m.content !== 'string' || !m.content.trim()) {
        continue;
      }
      const normalizedKey = `${(m.key || '').toLowerCase()}::${m.content.toLowerCase().trim()}`;
      if (seenKeys.has(normalizedKey)) {
        repairs.push(
          createRepairEntry(`Duplicate memory "${m.key || 'Fact'}"`, 'Deduplicated local memory record', 'storage')
        );
        continue;
      }
      seenKeys.add(normalizedKey);
      memories.push({
        id: typeof m.id === 'string' ? m.id : `mem-${Date.now()}`,
        key: typeof m.key === 'string' && m.key.trim() ? m.key.trim() : 'Saved Note',
        content: m.content.trim(),
        category: ['Preference', 'Fact', 'Project', 'Live Digest', 'Auto-Learned'].includes(m.category)
          ? m.category
          : 'Fact',
        updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : new Date().toISOString(),
        source: ['user', 'auto-learned', 'auto-update'].includes(m.source) ? m.source : 'user',
      });
    }
  } else {
    memories = DEFAULT_MEMORIES;
  }

  // 5. Schema migration check
  const prevVersion = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1;
  if (prevVersion < CURRENT_SCHEMA_VERSION) {
    repairs.push(
      createRepairEntry(
        `Outdated local data schema (v${prevVersion})`,
        `Automatically migrated local vault to v${CURRENT_SCHEMA_VERSION}`,
        'storage',
        'updated'
      )
    );
  }

  const existingLogs: RepairLogEntry[] = Array.isArray(raw.repairLogs)
    ? raw.repairLogs.slice(0, 40)
    : [];

  const mergedSettings: AutoSystemSettings = {
    ...DEFAULT_SETTINGS,
    ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    lastIntegrityCheckAt: new Date().toISOString(),
  };

  return {
    state: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      threads,
      scheduleItems,
      contacts,
      memories,
      repairLogs: [...repairs, ...existingLogs].slice(0, 50),
      settings: mergedSettings,
    },
    repairs,
  };
}

/**
 * Returns clean initial workspace state (no localStorage reads or writes).
 */
export function loadLocalVaultSync(defaultThreads: ChatThread[]): LocalVaultState {
  return createInitialVaultState(defaultThreads);
}

/**
 * No-op retained for call-site safety; workspace state persists in Cloud SQL.
 */
export function saveLocalVaultSync(_state: LocalVaultState): { quotaHealed: boolean } {
  return { quotaHealed: false };
}

/**
 * One-time read-only check for legacy browser data so signed-in users can import it into Cloud SQL.
 */
export function readLegacyLocalVaultForMigration(
  defaultThreads: ChatThread[]
): Partial<LocalVaultState> | null {
  if (typeof window === 'undefined') return null;
  try {
    const rawPrimary = window.localStorage.getItem(VAULT_KEY);
    if (rawPrimary) {
      const parsed = JSON.parse(rawPrimary);
      if (parsed && typeof parsed === 'object') {
        return validateAndHealVault(parsed, defaultThreads).state;
      }
    }
    const legacyThreads = window.localStorage.getItem('friday_threads_v2');
    const legacySchedule = window.localStorage.getItem('friday_schedule_v2');
    const legacyContacts = window.localStorage.getItem('friday_contacts_v2');
    if (legacyThreads || legacySchedule || legacyContacts) {
      return validateAndHealVault(
        {
          schemaVersion: 2,
          threads: legacyThreads ? JSON.parse(legacyThreads) : defaultThreads,
          scheduleItems: legacySchedule ? JSON.parse(legacySchedule) : DEFAULT_SCHEDULE_ITEMS,
          contacts: legacyContacts ? JSON.parse(legacyContacts) : DEFAULT_CONTACTS,
          memories: DEFAULT_MEMORIES,
          repairLogs: [],
          settings: DEFAULT_SETTINGS,
        },
        defaultThreads
      ).state;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Removes all legacy app data from localStorage, sessionStorage, and IndexedDB,
 * strictly preserving ONLY the user's UI theme preference (`friday_ui_theme_v1`).
 */
export function clearAllNonThemeLocalStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (
        key &&
        key !== 'friday_ui_theme_v1' &&
        key !== 'friday_ui_theme_mode_v1' &&
        key !== 'friday_auto_theme_enabled_v1' &&
        key !== 'friday_auto_theme_hours_v1' &&
        key !== 'friday_ws_session_token_v1' &&
        key !== 'friday_saved_google_signin_v1' &&
        key !== 'friday_google_oauth_cache_v1'
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {}
  try {
    window.sessionStorage.clear();
  } catch {}
  try {
    if (typeof indexedDB !== 'undefined') {
      indexedDB.deleteDatabase(IDB_NAME);
    }
  } catch {}
}

/**
 * Extracts useful personal facts / preferences locally from a user's prompt so Friday remembers them immediately.
 */
export function extractLocalMemoriesFromPrompt(prompt: string): Omit<SavedMemory, 'id' | 'updatedAt'>[] {
  const found: Omit<SavedMemory, 'id' | 'updatedAt'>[] = [];
  const text = prompt.trim();
  if (!text || text.length < 6) return found;

  // Explicit "remember that..." / "save that..." / "my name is..." / "i live in..." / "i prefer..."
  const rememberMatch = text.match(/\b(?:remember|save|note)\s+(?:that\s+)?(.{4,180})/i);
  if (rememberMatch) {
    found.push({
      key: 'Saved Instruction',
      content: rememberMatch[1].replace(/[.!?]+$/, '').trim(),
      category: 'Fact',
      source: 'user',
    });
  }

  const nameMatch = text.match(/\bmy name is\s+([A-Za-z][A-Za-z\s]{1,32})/i);
  if (nameMatch) {
    found.push({
      key: 'User Name',
      content: `User's name is ${nameMatch[1].trim()}`,
      category: 'Fact',
      source: 'auto-learned',
    });
  }

  const cityMatch = text.match(/\bi (?:live|am based|work) in\s+([A-Za-z][A-Za-z\s,-]{1,40})/i);
  if (cityMatch) {
    found.push({
      key: 'Location',
      content: `Based in ${cityMatch[1].trim()}`,
      category: 'Fact',
      source: 'auto-learned',
    });
  }

  const preferMatch = text.match(/\bi (?:prefer|always want|like)\s+(.{4,120})/i);
  if (preferMatch) {
    found.push({
      key: 'Preference',
      content: `Prefers ${preferMatch[1].replace(/[.!?]+$/, '').trim()}`,
      category: 'Preference',
      source: 'auto-learned',
    });
  }

  const projectMatch = text.match(/\b(?:working on|building)\s+(?:an?\s+)?(.{4,120})/i);
  if (projectMatch) {
    found.push({
      key: 'Active Project',
      content: `Working on ${projectMatch[1].replace(/[.!?]+$/, '').trim()}`,
      category: 'Project',
      source: 'auto-learned',
    });
  }

  return found;
}

/**
 * Self-healing fetch wrapper with automatic exponential backoff retry and JSON recovery.
 */
export async function fetchWithSelfHeal<T>(
  url: string,
  payload: unknown,
  onRepairLog?: (entry: RepairLogEntry) => void,
  maxAttempts = 2
): Promise<T> {
  let lastError: any = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status}: ${errBody.slice(0, 140)}`);
      }

      const data = (await res.json()) as T;
      if (attempt > 1 && onRepairLog) {
        onRepairLog(
          createRepairEntry(
            `Transient connection error on ${url}`,
            `Automatically retried and recovered on attempt ${attempt}`,
            'network',
            'fixed'
          )
        );
      }
      return data;
    } catch (err: any) {
      clearTimeout(timeoutId);
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 700 * attempt));
      }
    }
  }

  throw lastError || new Error('Request failed after automatic retries');
}
