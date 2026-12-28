import type { ChatThread, ScheduleItem, SmartContact } from '../data/fridayData.ts';
import type { SavedMemory } from './selfHealingStore.ts';
import type { UserProfilePreferences } from './userProfile.ts';

export const WISH_HISTORY_STORAGE_KEY = 'friday_wish_history_v1';

export interface WishHistoryEntry {
  occasion: string;
  contactName: string;
  text: string;
  createdAt: string;
}

export interface GeneratedContactWish {
  contactId: string;
  name: string;
  target: string;
  relation: string;
  headline: string;
  messageText: string;
  caption: string;
  themeId:
    | 'festive-gold'
    | 'rose-blush'
    | 'midnight-neon'
    | 'botanical-sage'
    | 'ocean-breeze'
    | 'minimal-cream'
    | 'royal-plum'
    | 'sunset-coral'
    | 'aurora-emerald'
    | 'pearl-ivory';
}

export interface RoutineBlock {
  id: string;
  time: string;
  endTime?: string;
  title: string;
  category: 'Focus' | 'Meeting' | 'Health' | 'Work' | 'Personal';
  notes: string;
  reason?: string;
  selected?: boolean;
}

const CARD_THEME_CYCLE: GeneratedContactWish['themeId'][] = [
  'festive-gold',
  'rose-blush',
  'royal-plum',
  'sunset-coral',
  'midnight-neon',
  'botanical-sage',
  'aurora-emerald',
  'ocean-breeze',
  'minimal-cream',
  'pearl-ivory',
];

function cleanSnippet(raw: string, maxLen = 140): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/[.!?,;:\s]+$/, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Scans user messages across ALL chat threads to learn personal facts, habits,
 * schedule times, goals, preferences, and relationships without overwriting user-edited facts.
 */
export function extractInsightsFromChatHistory(
  threads: ChatThread[],
  existingMemories: SavedMemory[]
): Omit<SavedMemory, 'id' | 'updatedAt'>[] {
  const existingNorm = new Set(
    existingMemories.map(
      (m) =>
        `${String(m?.key || (m as any)?.title || '').toLowerCase()}::${String(m?.content || '')
          .toLowerCase()
          .trim()}`
    )
  );
  const existingContents = new Set(
    existingMemories.map((m) => String(m?.content || '').toLowerCase().replace(/\s+/g, ' ').trim())
  );
  const discovered: Omit<SavedMemory, 'id' | 'updatedAt'>[] = [];
  const seenLocal = new Set<string>();

  const pushUnique = (entry: Omit<SavedMemory, 'id' | 'updatedAt'>) => {
    const normContent = String(entry?.content || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!normContent || normContent.length < 4) return;
    const sig = `${String(entry?.key || '').toLowerCase()}::${normContent}`;
    if (existingNorm.has(sig) || existingContents.has(normContent) || seenLocal.has(sig)) return;
    seenLocal.add(sig);
    existingContents.add(normContent);
    discovered.push(entry);
  };

  for (const thread of threads || []) {
    for (const msg of thread?.messages || []) {
      if (msg?.role !== 'user' || typeof msg?.text !== 'string') continue;
      const text = msg.text.trim();
      if (text.length < 6) continue;

      const nameMatch = text.match(/\b(?:[Mm]y name is|[Cc]all me|[Ii] am)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/);
      if (
        nameMatch &&
        !/^(looking|trying|going|making|building|working|starting|planning|happy|sad|tired|asking|here|interested|studying|a|an|the|not|very|just|really|ready|done|fine|good)$/i.test(
          nameMatch[1].split(/\s+/)[0]
        )
      ) {
        pushUnique({
          key: 'User Name',
          content: `Name is ${cleanSnippet(nameMatch[1], 48)}`,
          category: 'Fact',
          source: 'auto-learned',
        });
      }

      const roleMatch = text.match(
        /\bi (?:am a|am an|work as a|work as an)\s+([a-zA-Z][a-zA-Z\s&-]{2,48})(?:[.,!]|$|\s+and\s|\s+in\s)/i
      );
      if (roleMatch && !/^(bit|little|lot|fan|big|new|quick|small)/i.test(roleMatch[1].trim())) {
        pushUnique({
          key: 'Role / Profession',
          content: `Works as / is a ${cleanSnippet(roleMatch[1], 60)}`,
          category: 'Fact',
          source: 'auto-learned',
        });
      }

      const cityMatch = text.match(/\bi (?:live|stay|am based|work) in\s+([A-Za-z][A-Za-z\s,-]{2,42})/i);
      if (cityMatch) {
        pushUnique({
          key: 'Location',
          content: `Based in ${cleanSnippet(cityMatch[1], 48)}`,
          category: 'Fact',
          source: 'auto-learned',
        });
      }

      const wakeMatch = text.match(
        /\b(?:i\s+)?wake(?:\s+up)?\s+(?:at|around)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i
      );
      if (wakeMatch) {
        pushUnique({
          key: 'Wake Time',
          content: `Usually wakes up around ${cleanSnippet(wakeMatch[1], 20)}`,
          category: 'Auto-Learned',
          source: 'auto-learned',
        });
      }

      const sleepMatch = text.match(
        /\b(?:i\s+)?(?:sleep|go to bed)\s+(?:at|around)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i
      );
      if (sleepMatch) {
        pushUnique({
          key: 'Sleep Time',
          content: `Usually sleeps around ${cleanSnippet(sleepMatch[1], 20)}`,
          category: 'Auto-Learned',
          source: 'auto-learned',
        });
      }

      const habitMatch = text.match(
        /\b(?:my\s+(?:goal|focus|routine)|i want to|i need to|i am trying to|i'?m trying to)\s+([^.!?\n]{6,110})/i
      );
      if (habitMatch) {
        const snippet = cleanSnippet(habitMatch[1], 110);
        if (!/^(send|make a card|generate an image|open|find|search|show|create a card)/i.test(snippet)) {
          pushUnique({
            key: 'Goal & Focus',
            content: snippet,
            category: 'Project',
            source: 'auto-learned',
          });
        }
      }

      const hobbyMatch = text.match(
        /\bi (?:love|enjoy|really like)\s+([^.!?\n]{4,90})/i
      );
      if (hobbyMatch) {
        pushUnique({
          key: 'Interest & Preference',
          content: `Enjoys ${cleanSnippet(hobbyMatch[1], 90)}`,
          category: 'Preference',
          source: 'auto-learned',
        });
      }

      const familyMatch = text.match(
        /\bmy\s+(mom|mother|dad|father|wife|husband|sister|brother|daughter|son|partner|best friend)\s+(?:is|name is|called)\s+([A-Z][a-zA-Z]{1,24})/i
      );
      if (familyMatch) {
        pushUnique({
          key: `Family (${familyMatch[1]})`,
          content: `My ${familyMatch[1].toLowerCase()} is ${cleanSnippet(familyMatch[2], 32)}`,
          category: 'Fact',
          source: 'auto-learned',
        });
      }

      const langMatch = text.match(
        /\b(?:reply|answer|write|talk|speak)\s+(?:in|to me in)\s+(hindi|hinglish|english|marathi|gujarati|tamil|telugu|bengali|kannada|punjabi|spanish|french)/i
      );
      if (langMatch) {
        pushUnique({
          key: 'Language Preference',
          content: `Prefers responses in ${langMatch[1]}`,
          category: 'Preference',
          source: 'auto-learned',
        });
      }
    }
  }

  return discovered.slice(0, 25);
}

/**
 * Builds a concise personal context block from profile, learned memories,
 * upcoming schedule, and contacts so Friday tailors every response on demand.
 */
export function buildPersonalProfileDigest(params: {
  memories: SavedMemory[];
  userProfile?: Partial<UserProfilePreferences>;
  threads?: ChatThread[];
  scheduleItems?: ScheduleItem[];
  contacts?: SmartContact[];
}): string {
  const lines: string[] = [];
  if (params.userProfile?.displayName) {
    lines.push(`User Name: ${params.userProfile.displayName}`);
  }
  if (params.userProfile?.signature) {
    lines.push(`Preferred Sign-off: ${params.userProfile.signature}`);
  }

  const memSlice = (params.memories || []).slice(0, 30);
  if (memSlice.length > 0) {
    lines.push('Known Facts, Preferences & Habits:');
    for (const m of memSlice) {
      lines.push(`- ${m.key} (${m.category}): ${m.content}`);
    }
  }

  const recentTopics = (params.threads || [])
    .slice(0, 6)
    .map((t) => t.title)
    .filter((title) => title && title !== 'New Chat' && title !== 'Chat');
  if (recentTopics.length > 0) {
    lines.push(`Recent Chat Topics: ${recentTopics.join(' | ')}`);
  }

  const upcomingSchedule = (params.scheduleItems || [])
    .filter((s) => !s.completed)
    .slice(0, 8)
    .map((s) => `${s.dateLabel || s.date || 'Today'} ${s.time}: ${s.title}`);
  if (upcomingSchedule.length > 0) {
    lines.push(`Upcoming Schedule: ${upcomingSchedule.join('; ')}`);
  }

  if (Array.isArray(params.contacts) && params.contacts.length > 0) {
    lines.push(
      `Contacts (${params.contacts.length}): ${params.contacts
        .slice(0, 12)
        .map((c) => `${c.name}${c.relation ? ` (${c.relation})` : ''}`)
        .join(', ')}`
    );
  }

  return lines.join('\n').trim();
}

let inMemoryWishHistory: WishHistoryEntry[] = [];

export function hydrateWishHistory(entries: WishHistoryEntry[]): void {
  inMemoryWishHistory = Array.isArray(entries) ? entries.slice(0, 200) : [];
}

export function loadWishHistory(): WishHistoryEntry[] {
  return inMemoryWishHistory.slice(0, 200);
}

export function recordWishHistory(entries: Omit<WishHistoryEntry, 'createdAt'>[]): void {
  if (!entries.length) return;
  const now = new Date().toISOString();
  inMemoryWishHistory = [
    ...entries.map((e) => ({ ...e, createdAt: now })),
    ...inMemoryWishHistory,
  ].slice(0, 200);
}

const OCCASION_WISH_OPENINGS: Record<string, string[]> = {
  birthday: [
    'Happy Birthday, {name}!',
    'Wishing you the brightest birthday, {name}!',
    'Cheers to another amazing year, {name}!',
    'Sending big birthday smiles your way, {name}!',
    'Warmest birthday wishes to you, {name}!',
    'May this birthday sparkle with joy, {name}!',
  ],
  anniversary: [
    'Happy Anniversary, {name}!',
    'Celebrating your wonderful journey, {name}!',
    'Warmest anniversary wishes to you, {name}!',
    'Cheers to love and togetherness, {name}!',
    'Wishing you endless harmony, {name}!',
  ],
  festival: [
    'Warm festive wishes to you, {name}!',
    'Sending light and joy your way, {name}!',
    'May this celebration brighten your home, {name}!',
    'Wishing you peace and prosperity, {name}!',
    'Happy festivities to you and yours, {name}!',
    'Heartfelt seasonal greetings, {name}!',
  ],
  'new year': [
    'Happy New Year, {name}!',
    'Here is to fresh beginnings, {name}!',
    'Wishing you a brilliant year ahead, {name}!',
    'May the new year bring breakthroughs, {name}!',
    'Cheers to health and happiness this year, {name}!',
  ],
  congratulations: [
    'Huge congratulations, {name}!',
    'So thrilled for your success, {name}!',
    'Bravo on this wonderful milestone, {name}!',
    'Way to go, {name}!',
    'Celebrating your big win, {name}!',
  ],
  'thank you': [
    'Heartfelt thanks, {name}!',
    'Grateful for you today and always, {name}!',
    'Thank you so much, {name}!',
    'Really appreciate your kindness, {name}!',
    'Sending a big thank you, {name}!',
  ],
  default: [
    'Warm wishes to you, {name}!',
    'Thinking of you on this special occasion, {name}!',
    'Sending good energy your way, {name}!',
    'Celebrating {occasion} with warm thoughts, {name}!',
    'Hope today brings you extra smiles, {name}!',
  ],
};

const OCCASION_WISH_BODIES: string[] = [
  'May every moment bring laughter, peace of mind, and bright new possibilities.',
  'Wishing you vibrant health, genuine happiness, and unforgettable memories with loved ones.',
  'May good fortune follow your plans and fill your days with calm and confidence.',
  'Here is to meaningful moments, kind surprises, and everything that makes you smile.',
  'May this chapter reward your efforts and surround you with warmth and encouragement.',
  'Hope the days ahead feel lighter, joyful, and full of reasons to celebrate.',
  'Sending sincere gratitude for having you in my life and wishing you the very best.',
  'May every small dream you are working toward bloom into something wonderful.',
];

const OCCASION_WISH_CLOSINGS: string[] = [
  'Have a truly wonderful day!',
  'Celebrate big and enjoy every minute!',
  'Wishing you all the very best ahead!',
  'Sending warm hugs and cheers!',
  'May happiness stay close all year round!',
  'Enjoy this special moment to the fullest!',
];

/**
 * Generates guaranteed-unique wishes per contact (avoiding previously used wishes)
 * using varied templates and rotating visual card themes.
 */
export function buildUniqueFallbackWishes(params: {
  occasion: string;
  contacts: SmartContact[];
  channel: 'WHATSAPP' | 'SMS' | 'EMAIL';
  senderName?: string;
  usedWishes?: string[];
  seed?: number;
}): GeneratedContactWish[] {
  const occasionLabel = (params.occasion || 'Special Occasion').trim();
  const occLower = occasionLabel.toLowerCase();
  const bucketKey = occLower.includes('birth')
    ? 'birthday'
    : occLower.includes('anniv') || occLower.includes('wedding')
    ? 'anniversary'
    : occLower.includes('new year')
    ? 'new year'
    : occLower.includes('diwali') ||
      occLower.includes('holi') ||
      occLower.includes('eid') ||
      occLower.includes('christmas') ||
      occLower.includes('festival') ||
      occLower.includes('navratri') ||
      occLower.includes('rakhi')
    ? 'festival'
    : occLower.includes('congrat') || occLower.includes('promot') || occLower.includes('graduat')
    ? 'congratulations'
    : occLower.includes('thank')
    ? 'thank you'
    : 'default';

  const openings = OCCASION_WISH_OPENINGS[bucketKey] || OCCASION_WISH_OPENINGS.default;
  const usedSet = new Set((params.usedWishes || []).map((w) => w.toLowerCase().replace(/\s+/g, ' ').trim()));
  const baseSeed = Number.isFinite(params.seed) ? Number(params.seed) : Date.now();
  const results: GeneratedContactWish[] = [];

  params.contacts.forEach((contact, idx) => {
    const firstName = (contact.name || 'Friend').trim().split(/\s+/)[0] || 'Friend';
    const target =
      params.channel === 'EMAIL'
        ? contact.email || contact.phone || ''
        : contact.phone || contact.email || '';

    let pickedMessage = '';
    for (let attempt = 0; attempt < 24; attempt++) {
      const oIdx = (baseSeed + idx * 3 + attempt) % openings.length;
      const bIdx = (baseSeed + idx * 5 + attempt * 2) % OCCASION_WISH_BODIES.length;
      const cIdx = (baseSeed + idx * 7 + attempt * 3) % OCCASION_WISH_CLOSINGS.length;
      const opening = openings[oIdx]
        .replace('{name}', firstName)
        .replace('{occasion}', occasionLabel);
      const body = OCCASION_WISH_BODIES[bIdx];
      const closing = OCCASION_WISH_CLOSINGS[cIdx];
      const candidate = `${opening} ${body} ${closing}`;
      const norm = candidate.toLowerCase().replace(/\s+/g, ' ').trim();
      if (!usedSet.has(norm)) {
        usedSet.add(norm);
        pickedMessage = candidate;
        break;
      }
    }

    if (!pickedMessage) {
      pickedMessage = `Warm ${occasionLabel} wishes, ${firstName}! Hope your day brings fresh joy, good health, and memorable moments (#${idx + 1}).`;
    }

    const themeId = CARD_THEME_CYCLE[(baseSeed + idx) % CARD_THEME_CYCLE.length];
    const headline =
      bucketKey === 'birthday'
        ? `Happy Birthday, ${firstName}`
        : bucketKey === 'anniversary'
        ? `Happy Anniversary, ${firstName}`
        : bucketKey === 'new year'
        ? `Happy New Year, ${firstName}`
        : bucketKey === 'thank you'
        ? `Thank You, ${firstName}`
        : bucketKey === 'congratulations'
        ? `Congrats, ${firstName}`
        : `${occasionLabel} · ${firstName}`;

    results.push({
      contactId: contact.id,
      name: contact.name,
      target,
      relation: contact.relation || 'Contact',
      headline,
      messageText: pickedMessage,
      caption: params.senderName
        ? `Warm wishes for ${occasionLabel} from ${params.senderName}`
        : `Personal ${occasionLabel} card for ${firstName}`,
      themeId,
    });
  });

  return results;
}
