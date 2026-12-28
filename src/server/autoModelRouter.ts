export type FreeAutoModelId =
  | 'gemini-3.5-flash-lite'
  | 'gemini-helium'
  | 'gemini-4-hydrogen';

export const FREE_AUTO_MODEL_POOL: FreeAutoModelId[] = [
  'gemini-3.5-flash-lite',
  'gemini-helium',
  'gemini-4-hydrogen',
];

export interface AutoModelSelection {
  primaryModel: FreeAutoModelId;
  orderedPool: FreeAutoModelId[];
  thinkingLevel?: 'low' | 'medium' | 'high';
  badgeLabel: 'Flash Lite' | 'Helium' | 'Hydrogen';
  reason: string;
}

export function formatModelBadgeLabel(modelId?: string | null): 'Flash Lite' | 'Helium' | 'Hydrogen' | undefined {
  const raw = String(modelId || '').toLowerCase();
  if (!raw) return undefined;
  if (raw.includes('flash-lite') || raw.includes('flash lite')) return 'Flash Lite';
  if (raw.includes('helium')) return 'Helium';
  if (raw.includes('hydrogen')) return 'Hydrogen';
  return undefined;
}

const COMPLEX_CODE_STEM_RE =
  /\b(code|debug|refactor|typescript|javascript|python|sql|postgres|drizzle|react|next\.?js|express|api|algorithm|complexity|big[- ]?o|database|schema|architecture|migration|theorem|proof|calculus|integral|derivative|differential|matrix|eigen|physics|chemistry|stoichiometry|equation|regex|compiler|security|vulnerability|audit|stack trace|exception|error:|multi[- ]?step|compare in detail|trade[- ]?offs|business plan|financial model)\b/i;

const BALANCED_WRITING_RE =
  /\b(write|draft|essay|article|blog|email|letter|card|wish|birthday|anniversary|summarize|summary|explain|outline|plan|itinerary|schedule|translate|rewrite|proofread|improve|table|comparison|pros and cons|lesson|study guide|script|speech|caption|bio|story|poem)\b/i;

const DEEP_REASONING_RE =
  /\b(why does|why is|why do|how does|how do|root cause|analyze|analysis|strategy|trade[- ]?offs?|pros and cons|compare|versus|vs\.?|should i|worth it|mistake|deep dive|in depth|psychology|philosophy|history of|economics|finance|invest|health|science|mechanism)\b/i;

const SIMPLE_FAST_RE =
  /^(hi|hello|hey|good morning|good afternoon|good evening|thanks|thank you|ok|okay|yes|no|bye|who is|what is|when is|where is|define|how many|capital of|time in|weather in|convert|calculate)\b/i;

/**
 * Deterministic zero-latency router across Friday's three free Gemini models:
 * - gemini-3.5-flash-lite ("Flash Lite"): quick chat, greetings, short factual lookups
 * - gemini-helium ("Helium"): balanced writing, summarizing, planning, deeper explanations
 * - gemini-4-hydrogen ("Hydrogen"): complex coding, math/STEM, debugging, architecture, vision/attachments
 */
export function selectAutoModel(params: {
  prompt: string;
  routingMode?: string;
  hasAttachment?: boolean;
  historyCount?: number;
}): AutoModelSelection {
  const text = String(params.prompt || '').trim();
  const mode = String(params.routingMode || 'auto').toLowerCase();
  const charLen = text.length;
  const wordCount = text ? text.split(/\s+/).filter(Boolean).length : 0;
  const hasCodeBlock = /```|`[^`]+`|\{\s*\n|function\s+\w+|const\s+\w+\s*=|SELECT\s+.+\s+FROM/i.test(text);
  const questionMarks = (text.match(/\?/g) || []).length;

  // Complex tier -> gemini-4-hydrogen (never pass thinking_level: "minimal"!)
  if (
    mode === 'deep-research' ||
    mode === 'council' ||
    params.hasAttachment ||
    hasCodeBlock ||
    COMPLEX_CODE_STEM_RE.test(text) ||
    wordCount >= 85 ||
    charLen >= 520 ||
    questionMarks >= 3
  ) {
    return {
      primaryModel: 'gemini-4-hydrogen',
      orderedPool: ['gemini-4-hydrogen', 'gemini-helium', 'gemini-3.5-flash-lite'],
      thinkingLevel: wordCount >= 160 || mode === 'deep-research' ? 'high' : 'medium',
      badgeLabel: 'Hydrogen',
      reason: 'Complex reasoning, coding, analysis, or attachment task',
    };
  }

  // Deep-insight balanced tier -> gemini-helium with low thinking (fast start + sharp structured insight)
  if (DEEP_REASONING_RE.test(text) && !SIMPLE_FAST_RE.test(text)) {
    return {
      primaryModel: 'gemini-helium',
      orderedPool: ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
      thinkingLevel: 'low',
      badgeLabel: 'Helium',
      reason: 'Deeper explanation, comparison, or analytical reasoning',
    };
  }

  // Balanced tier -> gemini-helium
  if (
    mode === 'search' ||
    mode === 'allwork' ||
    BALANCED_WRITING_RE.test(text) ||
    wordCount >= 16 ||
    charLen >= 100 ||
    (params.historyCount ?? 0) >= 6
  ) {
    return {
      primaryModel: 'gemini-helium',
      orderedPool: ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
      thinkingLevel: 'low',
      badgeLabel: 'Helium',
      reason: 'Balanced writing, planning, summarization, or multi-turn task',
    };
  }

  // Fast tier -> gemini-3.5-flash-lite
  if (SIMPLE_FAST_RE.test(text) || wordCount <= 12) {
    return {
      primaryModel: 'gemini-3.5-flash-lite',
      orderedPool: ['gemini-3.5-flash-lite', 'gemini-helium', 'gemini-4-hydrogen'],
      badgeLabel: 'Flash Lite',
      reason: 'Quick greeting or short factual question',
    };
  }

  return {
    primaryModel: 'gemini-helium',
    orderedPool: ['gemini-helium', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'],
    thinkingLevel: 'low',
    badgeLabel: 'Helium',
    reason: 'General everyday question',
  };
}
