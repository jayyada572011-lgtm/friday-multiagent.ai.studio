import { buildSubjectArtworkSvg } from './subjectArtEngine.ts';

export type CardAspectRatio = '1:1' | '9:16' | '16:9';

export type CardThemeId =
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

export interface CardTheme {
  id: CardThemeId;
  label: string;
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  surface: string;
  border: string;
  accent: string;
  accentSoft: string;
  glowA: string;
  glowB: string;
  foilStart: string;
  foilEnd: string;
  badgeBg: string;
  titleColor: string;
  textColor: string;
  mutedColor: string;
  swatch: string;
  isLight?: boolean;
}

export const CARD_THEMES: CardTheme[] = [
  {
    id: 'festive-gold',
    label: 'Festive Gold',
    bgStart: '#170f06',
    bgMid: '#2d1b08',
    bgEnd: '#120a04',
    surface: 'rgba(26, 17, 7, 0.72)',
    border: '#f59e0b',
    accent: '#fcd34d',
    accentSoft: 'rgba(251, 191, 36, 0.16)',
    glowA: '#f59e0b',
    glowB: '#ea580c',
    foilStart: '#fef08a',
    foilEnd: '#d97706',
    badgeBg: 'rgba(245, 158, 11, 0.16)',
    titleColor: '#fef9c3',
    textColor: '#fde68a',
    mutedColor: '#d6b472',
    swatch: 'linear-gradient(135deg, #fde047, #b45309)',
  },
  {
    id: 'rose-blush',
    label: 'Rose Blush',
    bgStart: '#260b1c',
    bgMid: '#44132e',
    bgEnd: '#160718',
    surface: 'rgba(38, 12, 28, 0.70)',
    border: '#f472b6',
    accent: '#fbcfe8',
    accentSoft: 'rgba(244, 114, 182, 0.18)',
    glowA: '#ec4899',
    glowB: '#a855f7',
    foilStart: '#fce7f3',
    foilEnd: '#db2777',
    badgeBg: 'rgba(244, 114, 182, 0.18)',
    titleColor: '#fdf2f8',
    textColor: '#fce7f3',
    mutedColor: '#e2a3c4',
    swatch: 'linear-gradient(135deg, #f9a8d4, #9d174d)',
  },
  {
    id: 'midnight-neon',
    label: 'Midnight Neon',
    bgStart: '#060b1d',
    bgMid: '#131d47',
    bgEnd: '#240f40',
    surface: 'rgba(11, 17, 42, 0.72)',
    border: '#60a5fa',
    accent: '#7dd3fc',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
    glowA: '#38bdf8',
    glowB: '#a855f7',
    foilStart: '#bae6fd',
    foilEnd: '#818cf8',
    badgeBg: 'rgba(56, 189, 248, 0.16)',
    titleColor: '#f8fafc',
    textColor: '#dbeafe',
    mutedColor: '#9db4d8',
    swatch: 'linear-gradient(135deg, #38bdf8, #7c3aed)',
  },
  {
    id: 'botanical-sage',
    label: 'Botanical Sage',
    bgStart: '#081b14',
    bgMid: '#113325',
    bgEnd: '#0a201b',
    surface: 'rgba(10, 29, 21, 0.74)',
    border: '#34d399',
    accent: '#a7f3d0',
    accentSoft: 'rgba(52, 211, 153, 0.16)',
    glowA: '#10b981',
    glowB: '#84cc16',
    foilStart: '#d1fae5',
    foilEnd: '#059669',
    badgeBg: 'rgba(52, 211, 153, 0.15)',
    titleColor: '#ecfdf5',
    textColor: '#d1fae5',
    mutedColor: '#8fc2ac',
    swatch: 'linear-gradient(135deg, #34d399, #064e3b)',
  },
  {
    id: 'ocean-breeze',
    label: 'Ocean Breeze',
    bgStart: '#04192a',
    bgMid: '#0b3556',
    bgEnd: '#062038',
    surface: 'rgba(6, 26, 44, 0.72)',
    border: '#22d3ee',
    accent: '#a5f3fc',
    accentSoft: 'rgba(34, 211, 238, 0.16)',
    glowA: '#06b6d4',
    glowB: '#3b82f6',
    foilStart: '#cffafe',
    foilEnd: '#0284c7',
    badgeBg: 'rgba(34, 211, 238, 0.15)',
    titleColor: '#ecfeff',
    textColor: '#cffafe',
    mutedColor: '#8cc1cf',
    swatch: 'linear-gradient(135deg, #22d3ee, #1d4ed8)',
  },
  {
    id: 'minimal-cream',
    label: 'Minimal Cream',
    bgStart: '#fbf7ef',
    bgMid: '#f2e8d5',
    bgEnd: '#e6d7bd',
    surface: 'rgba(255, 252, 245, 0.88)',
    border: '#b48a5a',
    accent: '#9a6835',
    accentSoft: 'rgba(180, 138, 90, 0.14)',
    glowA: '#f5d08a',
    glowB: '#d9a773',
    foilStart: '#d6a96e',
    foilEnd: '#8c5e34',
    badgeBg: 'rgba(180, 138, 90, 0.14)',
    titleColor: '#231b12',
    textColor: '#433627',
    mutedColor: '#826b52',
    swatch: 'linear-gradient(135deg, #faf3e4, #b48a5a)',
    isLight: true,
  },
  {
    id: 'royal-plum',
    label: 'Royal Plum',
    bgStart: '#180927',
    bgMid: '#31114c',
    bgEnd: '#1a0a24',
    surface: 'rgba(26, 10, 42, 0.72)',
    border: '#d8b4fe',
    accent: '#fde68a',
    accentSoft: 'rgba(216, 180, 254, 0.16)',
    glowA: '#c084fc',
    glowB: '#f59e0b',
    foilStart: '#fef08a',
    foilEnd: '#c084fc',
    badgeBg: 'rgba(192, 132, 252, 0.18)',
    titleColor: '#faf5ff',
    textColor: '#f3e8ff',
    mutedColor: '#c9aedf',
    swatch: 'linear-gradient(135deg, #e879f9, #4c1d95)',
  },
  {
    id: 'sunset-coral',
    label: 'Sunset Coral',
    bgStart: '#2d0f18',
    bgMid: '#5c1f24',
    bgEnd: '#3b152a',
    surface: 'rgba(42, 14, 22, 0.68)',
    border: '#fb923c',
    accent: '#fed7aa',
    accentSoft: 'rgba(251, 146, 60, 0.18)',
    glowA: '#fb7185',
    glowB: '#f59e0b',
    foilStart: '#fde68a',
    foilEnd: '#f43f5e',
    badgeBg: 'rgba(251, 146, 60, 0.18)',
    titleColor: '#fff7ed',
    textColor: '#ffedd5',
    mutedColor: '#eab39c',
    swatch: 'linear-gradient(135deg, #fb923c, #be123c)',
  },
  {
    id: 'aurora-emerald',
    label: 'Aurora Emerald',
    bgStart: '#04171c',
    bgMid: '#0b2d34',
    bgEnd: '#1a1238',
    surface: 'rgba(7, 26, 33, 0.72)',
    border: '#2dd4bf',
    accent: '#99f6e4',
    accentSoft: 'rgba(45, 212, 191, 0.16)',
    glowA: '#14b8a6',
    glowB: '#8b5cf6',
    foilStart: '#99f6e4',
    foilEnd: '#a78bfa',
    badgeBg: 'rgba(45, 212, 191, 0.16)',
    titleColor: '#f0fdfa',
    textColor: '#ccfbf1',
    mutedColor: '#8dc4c7',
    swatch: 'linear-gradient(135deg, #2dd4bf, #6d28d9)',
  },
  {
    id: 'pearl-ivory',
    label: 'Pearl Ivory',
    bgStart: '#fcf9fb',
    bgMid: '#f3edf5',
    bgEnd: '#e8e2ef',
    surface: 'rgba(255, 255, 255, 0.90)',
    border: '#c08497',
    accent: '#9d4edd',
    accentSoft: 'rgba(192, 132, 151, 0.14)',
    glowA: '#f9a8d4',
    glowB: '#c4b5fd',
    foilStart: '#db2777',
    foilEnd: '#7c3aed',
    badgeBg: 'rgba(192, 132, 151, 0.14)',
    titleColor: '#251a2e',
    textColor: '#453552',
    mutedColor: '#806b8f',
    swatch: 'linear-gradient(135deg, #fce7f3, #a78bfa)',
    isLight: true,
  },
];

export const IMAGE_STUDIO_STYLES = [
  'Auto (Best Match)',
  'Photorealistic',
  'Anime & Manga',
  '3D Render',
  'Digital Art',
  'Oil Painting',
  'Watercolor',
  'Minimalist Logo',
  'Cyberpunk Neon',
  'Fantasy Concept',
  'Pencil Sketch',
  'Vector Art (SVG)',
] as const;

export function buildEnhancedImagePrompt(prompt: string, style = 'Auto (Best Match)'): string {
  const cleanPrompt = String(prompt || '').trim();
  const s = String(style || '').toLowerCase();

  if (s.includes('photoreal') || s.includes('photo')) {
    return `${cleanPrompt}, photorealistic photography, ultra detailed, natural lighting, sharp focus, 8k, DSLR depth of field`;
  }
  if (s.includes('anime') || s.includes('manga')) {
    return `${cleanPrompt}, vibrant anime illustration, Studio Ghibli and Makoto Shinkai inspired, crisp linework, luminous skies, rich colors`;
  }
  if (s.includes('3d')) {
    return `${cleanPrompt}, high quality 3D render, Pixar style, soft studio global illumination, octane render, crisp textures, adorable depth`;
  }
  if (s.includes('oil')) {
    return `${cleanPrompt}, classic oil painting on canvas, expressive brushstrokes, rich museum-grade color palette, chiaroscuro lighting`;
  }
  if (s.includes('watercolor') || s.includes('botanical')) {
    return `${cleanPrompt}, delicate watercolor illustration on textured paper, soft luminous washes, artistic pigment bleeds, dreamy pastel details`;
  }
  if (s.includes('logo')) {
    return `${cleanPrompt}, clean minimalist professional logo icon design, balanced vector geometry, centered on crisp solid background, modern branding, no messy clutter`;
  }
  if (s.includes('cyber') || s.includes('neon')) {
    return `${cleanPrompt}, cyberpunk neon digital artwork, glowing cyan and magenta reflections, futuristic atmosphere, dramatic volumetric lighting`;
  }
  if (s.includes('fantasy')) {
    return `${cleanPrompt}, epic fantasy concept art, cinematic atmosphere, ethereal volumetric rays, intricate painterly detail, breathtaking scale`;
  }
  if (s.includes('sketch') || s.includes('pencil')) {
    return `${cleanPrompt}, detailed graphite pencil sketch on cream sketchbook paper, fine crosshatching, expressive shading, hand-drawn artistry`;
  }
  if (s.includes('digital')) {
    return `${cleanPrompt}, polished modern digital art illustration, cinematic lighting, vibrant harmonious colors, ultra detailed`;
  }
  // Auto (Best Match): let the model naturally interpret the exact prompt with a light polish
  return `${cleanPrompt}, high quality, crisp detail, balanced composition, gorgeous lighting`;
}

export function getRasterDimensions(aspectRatio: CardAspectRatio = '1:1'): { w: number; h: number } {
  if (aspectRatio === '16:9') return { w: 1024, h: 576 };
  if (aspectRatio === '9:16') return { w: 576, h: 1024 };
  return { w: 768, h: 768 };
}

export const CARD_OCCASIONS = [
  { id: 'Birthday', label: 'Birthday', icon: '🎂', defaultTheme: 'rose-blush' as CardThemeId },
  { id: 'Anniversary', label: 'Anniversary', icon: '💍', defaultTheme: 'royal-plum' as CardThemeId },
  { id: 'New Year', label: 'New Year', icon: '🎆', defaultTheme: 'festive-gold' as CardThemeId },
  { id: 'Festival', label: 'Festival / Diwali', icon: '🪔', defaultTheme: 'festive-gold' as CardThemeId },
  { id: 'Thank You', label: 'Thank You', icon: '🙏', defaultTheme: 'botanical-sage' as CardThemeId },
  { id: 'Congratulations', label: 'Congrats', icon: '🎉', defaultTheme: 'sunset-coral' as CardThemeId },
  { id: 'Good Morning', label: 'Good Morning', icon: '☀️', defaultTheme: 'minimal-cream' as CardThemeId },
  { id: 'Love & Care', label: 'Love & Care', icon: '❤️', defaultTheme: 'pearl-ivory' as CardThemeId },
  { id: 'Invitation', label: 'Invitation', icon: '✉️', defaultTheme: 'ocean-breeze' as CardThemeId },
  { id: 'Apology', label: 'Sorry', icon: '🤝', defaultTheme: 'aurora-emerald' as CardThemeId },
  { id: 'Custom', label: 'Custom', icon: '✨', defaultTheme: 'midnight-neon' as CardThemeId },
] as const;

export function inferCardIconAndTheme(occasionOrPrompt: string): {
  icon: string;
  themeId: CardThemeId;
} {
  const lower = String(occasionOrPrompt || '').toLowerCase();
  if (/\b(new year|happy new year|202\d|nye|new year's)\b/.test(lower)) {
    return { icon: '🎆', themeId: 'festive-gold' };
  }
  if (/\b(birthday|bday|janamdin|born day)\b/.test(lower)) {
    return { icon: '🎂', themeId: 'rose-blush' };
  }
  if (/\b(anniversary|anniv)\b/.test(lower)) {
    return { icon: '💍', themeId: 'royal-plum' };
  }
  if (/\b(wedding|marriage|shaadi|engagement|bride|groom)\b/.test(lower)) {
    return { icon: '💒', themeId: 'pearl-ivory' };
  }
  if (/\b(diwali|deepawali|navratri|durga|dhanteras|karwa|rakhi|raksha|festival|festive)\b/.test(lower)) {
    return { icon: '🪔', themeId: 'festive-gold' };
  }
  if (/\b(christmas|xmas|santa)\b/.test(lower)) {
    return { icon: '🎄', themeId: 'botanical-sage' };
  }
  if (/\b(eid|ramadan|ramzan)\b/.test(lower)) {
    return { icon: '🌙', themeId: 'aurora-emerald' };
  }
  if (/\b(holi|colors|colours)\b/.test(lower)) {
    return { icon: '🎨', themeId: 'sunset-coral' };
  }
  if (/\b(housewarming|new home|griha pravesh|new house)\b/.test(lower)) {
    return { icon: '🏡', themeId: 'minimal-cream' };
  }
  if (/\b(graduation|graduate|degree|exam|exams|passed|result|college|school|study)\b/.test(lower)) {
    return { icon: '🎓', themeId: 'midnight-neon' };
  }
  if (/\b(promotion|new job|career|offer|business|launch|opening|success|milestone|achievement|award|won|win)\b/.test(lower)) {
    return { icon: '🏆', themeId: 'festive-gold' };
  }
  if (/\b(retirement|retire)\b/.test(lower)) {
    return { icon: '🌅', themeId: 'sunset-coral' };
  }
  if (/\b(baby|shower|newborn|expecting|welcome baby)\b/.test(lower)) {
    return { icon: '🍼', themeId: 'pearl-ivory' };
  }
  if (/\b(get well|recover|recovery|heal|healing|hospital|health)\b/.test(lower)) {
    return { icon: '🌿', themeId: 'botanical-sage' };
  }
  if (/\b(thank|thanks|grateful|gratitude|appreciat)\b/.test(lower)) {
    return { icon: '🙏', themeId: 'botanical-sage' };
  }
  if (/\b(congrat|bravo|kudos|cheers|proud|well done|marathon)\b/.test(lower)) {
    return { icon: '🎉', themeId: 'sunset-coral' };
  }
  if (/\b(good morning|morning|sunrise)\b/.test(lower)) {
    return { icon: '☀️', themeId: 'minimal-cream' };
  }
  if (/\b(good night|sweet dreams|night)\b/.test(lower)) {
    return { icon: '🌙', themeId: 'midnight-neon' };
  }
  if (/\b(mother'?s day|father'?s day|teacher'?s day|women'?s day|parent)\b/.test(lower)) {
    return { icon: '💐', themeId: 'rose-blush' };
  }
  if (/\b(valentine|love|miss you|romantic|heart|care)\b/.test(lower)) {
    return { icon: '❤️', themeId: 'rose-blush' };
  }
  if (/\b(friendship|friend|bff|bestie)\b/.test(lower)) {
    return { icon: '🤗', themeId: 'sunset-coral' };
  }
  if (/\b(invit|party|dinner|celebration|rsvp|gathering|event|meetup)\b/.test(lower)) {
    return { icon: '✉️', themeId: 'ocean-breeze' };
  }
  if (/\b(sorry|apolog|forgive)\b/.test(lower)) {
    return { icon: '🤝', themeId: 'aurora-emerald' };
  }
  if (/\b(farewell|goodbye|bye|moving away|send off)\b/.test(lower)) {
    return { icon: '👋', themeId: 'ocean-breeze' };
  }
  if (/\b(good luck|best of luck|all the best|best wishes|journey|trip|travel|vacation)\b/.test(lower)) {
    return { icon: '🍀', themeId: 'aurora-emerald' };
  }
  if (/\b(welcome|homecoming)\b/.test(lower)) {
    return { icon: '🌟', themeId: 'festive-gold' };
  }
  if (/\b(easter|spring)\b/.test(lower)) {
    return { icon: '🌸', themeId: 'pearl-ivory' };
  }
  if (/\b(halloween)\b/.test(lower)) {
    return { icon: '🎃', themeId: 'sunset-coral' };
  }
  if (/\b(thanksgiving)\b/.test(lower)) {
    return { icon: '🍂', themeId: 'minimal-cream' };
  }
  return { icon: '✨', themeId: 'royal-plum' };
}

function toTitleCasePhrase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .map((word) => {
      if (!word) return '';
      if (/^(of|and|the|to|in|on|at|with|by)$/i.test(word)) return word.toLowerCase();
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ')
    .replace(/^[a-z]/, (c) => c.toUpperCase());
}

export function extractOccasionFromPrompt(raw: string, recipientName = ''): string {
  const text = String(raw || '').trim();
  const lower = text.toLowerCase();
  if (!text) return 'Special Occasion';

  const namedPatterns: Array<[RegExp, string]> = [
    [/\bnew\s*year(?:'?s)?(?:\s+(202\d))?\b/i, 'New Year'],
    [/\b(birthday|bday|janamdin)\b/i, 'Birthday'],
    [/\banniversary\b/i, 'Anniversary'],
    [/\b(diwali|deepawali)\b/i, 'Diwali'],
    [/\bchristmas|xmas\b/i, 'Christmas'],
    [/\bholi\b/i, 'Holi'],
    [/\beid\b/i, 'Eid'],
    [/\braksha\s*bandhan|rakhi\b/i, 'Raksha Bandhan'],
    [/\bnavratri\b/i, 'Navratri'],
    [/\bpongal\b/i, 'Pongal'],
    [/\bonam\b/i, 'Onam'],
    [/\bmother'?s\s*day\b/i, "Mother's Day"],
    [/\bfather'?s\s*day\b/i, "Father's Day"],
    [/\bteacher'?s\s*day\b/i, "Teacher's Day"],
    [/\bwomen'?s\s*day\b/i, "Women's Day"],
    [/\bvalentine(?:'?s)?(?:\s*day)?\b/i, "Valentine's Day"],
    [/\bfriendship\s*day\b/i, 'Friendship Day'],
    [/\bhouse\s*warming|griha\s*pravesh|new\s*home\b/i, 'Housewarming'],
    [/\bbaby\s*shower|new\s*baby|welcome\s*baby\b/i, 'Baby Shower'],
    [/\bgraduation|graduating\b/i, 'Graduation'],
    [/\bretirement|retiring\b/i, 'Retirement'],
    [/\bpromotion|new\s*job\b/i, 'Promotion'],
    [/\bget\s*well(?:\s*soon)?|speedy\s*recovery\b/i, 'Get Well Soon'],
    [/\bfarewell|send\s*-?\s*off|goodbye\b/i, 'Farewell'],
    [/\bgood\s*luck|best\s*of\s*luck|all\s*the\s*best\b/i, 'Good Luck'],
    [/\bwelcome\s*home\b/i, 'Welcome Home'],
    [/\bengagement\b/i, 'Engagement'],
    [/\bwedding|marriage|shaadi\b/i, 'Wedding'],
    [/\bthank\s*you|thanks|grateful|gratitude\b/i, 'Thank You'],
    [/\bcongrat(?:s|ulations)\b/i, 'Congratulations'],
    [/\bgood\s*morning\b/i, 'Good Morning'],
    [/\bgood\s*night\b/i, 'Good Night'],
    [/\b(?:sorry|apology|apologize)\b/i, 'Apology'],
    [/\b(?:invitation|invite|party)\b/i, 'Invitation'],
    [/\b(?:love|miss you)\b/i, 'Love & Care'],
    [/\bfestiv(?:al|e)\b/i, 'Festival'],
    [/\beaster\b/i, 'Easter'],
    [/\bthanksgiving\b/i, 'Thanksgiving'],
    [/\bhalloween\b/i, 'Halloween'],
  ];

  for (const [regex, label] of namedPatterns) {
    const match = text.match(regex);
    if (match) {
      if (label === 'New Year' && match[1]) return `New Year ${match[1]}`;
      return label;
    }
  }

  // Extract custom occasion directly from the user's free-form prompt
  let cleaned = text
    .replace(/^(?:please\s+)?(?:can\s+you\s+)?(?:make|create|generate|design|craft|write|build|prepare|send)\s+(?:me\s+)?(?:a|an|some|the)?\s*(?:beautiful|nice|cute|sweet|warm|heartfelt|festive|luxury|unique|custom|short|funny|cool|special|happy|greeting|message|wish|personalized)?\s*(?:greeting|message|wish)?\s*cards?\s*/i, '')
    .replace(/^(?:for|about|on|celebrating|to celebrate|saying|with)\s+/i, '')
    .replace(/\b(?:and\s+)?(?:send|auto.?send|share|deliver|schedule)\b[\s\S]*$/i, '')
    .replace(/\b(?:on|via|through)\s+(?:whatsapp|instagram|telegram|email|gmail|sms)\b[\s\S]*$/i, '')
    .replace(/\b(?:in\s+)?(?:9:16|16:9|1:1|story|reel|status|banner|landscape|portrait|square|vertical)(?:\s+format)?\b[\s\S]*$/i, '')
    .replace(/\b(?:in\s+)?(?:festive gold|rose blush|midnight neon|botanical sage|ocean breeze|minimal cream|royal plum|sunset coral|aurora emerald|pearl ivory)(?:\s+theme)?\b[\s\S]*$/i, '')
    .replace(/\b(?:in\s+)?(?:hinglish|hindi|english|funny tone|warm tone|formal tone|poetic tone)\b[\s\S]*$/i, '')
    .replace(/[.!?]+$/g, '')
    .trim();

  if (recipientName) {
    const escName = recipientName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(`\\s*(?:for|to)\\s+${escName}\\s*$`, 'i'), '').trim();
  }

  cleaned = cleaned.replace(/^(?:a|an|the|my|our|their)\s+/i, '').trim();

  if (cleaned.length >= 2 && cleaned.length <= 48 && !/^(custom|card|greeting|message|note|me)$/i.test(lower)) {
    return toTitleCasePhrase(cleaned);
  }
  if (cleaned.length > 48) {
    const words = cleaned.split(/\s+/).slice(0, 5).join(' ');
    return toTitleCasePhrase(words);
  }

  return 'Special Occasion';
}

export function getCardDimensions(aspectRatio: CardAspectRatio = '1:1'): { w: number; h: number } {
  if (aspectRatio === '9:16') return { w: 540, h: 960 };
  if (aspectRatio === '16:9') return { w: 960, h: 540 };
  return { w: 800, h: 800 };
}

export function getCardTheme(themeId?: string): CardTheme {
  return CARD_THEMES.find((t) => t.id === themeId) || CARD_THEMES[0];
}

export function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function createPrng(seed: number): () => number {
  let state = seed || 123456789;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function wrapTextLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const paragraphs = String(text || '')
    .replace(/\r/g, '')
    .split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const clean = para.trim();
    if (!clean) {
      if (lines.length > 0 && lines.length < maxLines) lines.push('');
      continue;
    }
    const words = clean.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if ((current + ' ' + word).length <= maxCharsPerLine) {
        current += ' ' + word;
      } else {
        lines.push(current);
        current = word;
        if (lines.length >= maxLines) break;
      }
    }
    if (lines.length < maxLines && current) {
      lines.push(current);
    }
    if (lines.length >= maxLines) break;
  }

  return lines.slice(0, maxLines);
}

export function buildDefaultCardCopy(occasion: string, recipientName?: string): {
  headline: string;
  messageText: string;
} {
  const name = recipientName?.trim();
  const addressee = name ? `, ${name}` : '';
  const cleanOccasion = String(occasion || '').trim() || 'Special Occasion';
  const lower = cleanOccasion.toLowerCase();

  if (lower.includes('new year')) {
    const yearMatch = cleanOccasion.match(/\b(202\d)\b/);
    const yearSuffix = yearMatch ? ` ${yearMatch[1]}` : '';
    return {
      headline: `Happy New Year${yearSuffix}${addressee}!`,
      messageText:
        `Wishing you a sparkling New Year${yearSuffix} filled with fresh beginnings, vibrant health, joyful moments, and exciting milestones. May every chapter ahead bring peace, laughter, and success!`,
    };
  }
  if (lower.includes('birth')) {
    return {
      headline: `Happy Birthday${addressee}!`,
      messageText:
        'Wishing you a joyful day filled with laughter, good health, warm memories, and everything that makes you smile. May this new year bring you bright moments and lasting happiness!',
    };
  }
  if (lower.includes('anniv')) {
    return {
      headline: `Happy Anniversary${addressee}!`,
      messageText:
        'Celebrating the love, trust, and beautiful journey you share. May every year ahead bring deeper joy, shared adventures, and countless cherished moments together.',
    };
  }
  if (lower.includes('wedding') || lower.includes('marriage') || lower.includes('engagement')) {
    return {
      headline: lower.includes('engagement')
        ? `Happy Engagement${addressee}!`
        : `Congratulations on Your Wedding${addressee}!`,
      messageText:
        'Wishing you both a lifetime filled with love, laughter, partnership, and unforgettable memories together. May every season ahead grow even brighter!',
    };
  }
  if (lower.includes('house') || lower.includes('new home') || lower.includes('griha')) {
    return {
      headline: `Happy Housewarming${addressee}!`,
      messageText:
        'May your new home be filled with warmth, laughter, peace, and countless happy memories. Wishing you bright mornings and cozy evenings in your beautiful new space!',
    };
  }
  if (lower.includes('graduat') || lower.includes('exam') || lower.includes('degree')) {
    return {
      headline: `Congrats on Your Achievement${addressee}!`,
      messageText:
        'Your dedication and hard work truly shone through. Wishing you confidence, curiosity, and extraordinary opportunities in this exciting next chapter!',
    };
  }
  if (lower.includes('retire')) {
    return {
      headline: `Happy Retirement${addressee}!`,
      messageText:
        'Celebrating all you have accomplished and the wonderful years of dedication behind you. May this next chapter bring relaxed mornings, new adventures, and pure joy!',
    };
  }
  if (lower.includes('baby')) {
    return {
      headline: `Welcome Little One${addressee}!`,
      messageText:
        'Warmest congratulations on your precious new arrival! Wishing your family endless cuddles, sweet giggles, good health, and a lifetime of happy memories together.',
    };
  }
  if (lower.includes('get well') || lower.includes('recover')) {
    return {
      headline: `Get Well Soon${addressee}`,
      messageText:
        'Sending warm thoughts, healing energy, and gentle wishes your way. Take all the rest you need and hope you feel stronger and brighter with every passing day!',
    };
  }
  if (lower.includes('farewell') || lower.includes('goodbye')) {
    return {
      headline: `Warmest Farewell${addressee}`,
      messageText:
        'Thank you for all the kindness, laughter, and unforgettable memories along the way. Wishing you bright horizons and amazing adventures wherever you go next!',
    };
  }
  if (lower.includes('good luck') || lower.includes('best of luck') || lower.includes('all the best')) {
    return {
      headline: `Best of Luck${addressee}!`,
      messageText:
        'Believe in yourself and everything you have prepared for. Sending positive energy your way and cheering you on every step of the journey!',
    };
  }
  if (lower.includes('diwali') || lower.includes('festiv') || lower.includes('eid') || lower.includes('holi') || lower.includes('christmas') || lower.includes('rakhi') || lower.includes('raksha') || lower.includes('navratri') || lower.includes('pongal') || lower.includes('onam')) {
    return {
      headline: lower.includes('diwali')
        ? `Happy Diwali${addressee}!`
        : lower.includes('christmas')
        ? `Merry Christmas${addressee}!`
        : lower.includes('holi')
        ? `Happy Holi${addressee}!`
        : lower.includes('eid')
        ? `Eid Mubarak${addressee}!`
        : lower.includes('rakhi') || lower.includes('raksha')
        ? `Happy Raksha Bandhan${addressee}!`
        : lower.includes('navratri')
        ? `Happy Navratri${addressee}!`
        : `Happy ${cleanOccasion}${addressee}!`,
      messageText:
        'May this season bring light, peace, abundance, and unforgettable joy to you and your loved ones. Sending warmest greetings for happiness and success all year round!',
    };
  }
  if (lower.includes('thank')) {
    return {
      headline: `Thank You So Much${addressee}!`,
      messageText:
        'I truly appreciate your kindness, time, and support. Your thoughtfulness made a real difference, and I am genuinely grateful to have you in my corner.',
    };
  }
  if (lower.includes('congrat') || lower.includes('promot') || lower.includes('new job') || lower.includes('win')) {
    return {
      headline: `Congratulations${addressee}!`,
      messageText:
        'So proud of your hard work and dedication paying off in such a big way. Wishing you continued momentum, exciting milestones, and every success ahead!',
    };
  }
  if (lower.includes('morning')) {
    return {
      headline: `Good Morning${addressee}!`,
      messageText:
        'May today start with calm energy, clear focus, and small moments that brighten your mood. Wishing you a productive and wonderful day ahead!',
    };
  }
  if (lower.includes('night')) {
    return {
      headline: `Good Night${addressee}`,
      messageText:
        'May tonight bring peaceful rest, gentle dreams, and quiet calm after a full day. Wake up refreshed and ready for bright new moments tomorrow!',
    };
  }
  if (lower.includes('love') || lower.includes('valentine')) {
    return {
      headline: lower.includes('valentine') ? `Happy Valentine's Day${addressee}` : `Thinking of You${addressee}`,
      messageText:
        'Just a gentle reminder of how deeply valued and appreciated you are. Sending warmth, care, and bright energy your way today and always.',
    };
  }
  if (lower.includes('invit')) {
    return {
      headline: `You Are Invited${addressee}!`,
      messageText:
        'We would love to have you join us for a memorable celebration full of great company, laughter, and shared moments. Please let us know if you can make it!',
    };
  }
  if (lower.includes('apolog') || lower.includes('sorry')) {
    return {
      headline: `I Am Truly Sorry${addressee}`,
      messageText:
        'I value our bond and regret the inconvenience caused. Thank you for your patience and understanding—I appreciate the chance to make things right.',
    };
  }
  if (lower.includes('friend')) {
    return {
      headline: `Happy ${cleanOccasion}${addressee}!`,
      messageText:
        'So grateful for your laughter, support, and every memory we have shared. Here is to many more conversations, adventures, and smiles ahead!',
    };
  }
  if (!/^custom$|^special occasion$|^greeting$/i.test(lower)) {
    return {
      headline: `Warm Wishes for ${cleanOccasion}${addressee}!`.slice(0, 56),
      messageText:
        `Sending heartfelt wishes on ${cleanOccasion}! May this special moment bring joy, warm memories, good health, and bright opportunities in the days ahead.`,
    };
  }
  return {
    headline: name ? `Special Note for ${name}` : 'Warm Wishes',
    messageText:
      'Sending you a thoughtful note to brighten your day. Wishing you happiness, clarity, and wonderful moments ahead!',
  };
}

function buildFourPointStar(cx: number, cy: number, rOuter: number, rInner: number, fill: string, opacity: number): string {
  const pts = [
    `${cx},${cy - rOuter}`,
    `${cx + rInner},${cy - rInner}`,
    `${cx + rOuter},${cy}`,
    `${cx + rInner},${cy + rInner}`,
    `${cx},${cy + rOuter}`,
    `${cx - rInner},${cy + rInner}`,
    `${cx - rOuter},${cy}`,
    `${cx - rInner},${cy - rInner}`,
  ].join(' ');
  return `<polygon points="${pts}" fill="${fill}" fill-opacity="${opacity.toFixed(2)}"/>`;
}

function buildOccasionBackdrop(occasionLower: string, theme: CardTheme, w: number, h: number): string {
  const parts: string[] = [];
  const opacityBase = theme.isLight ? 0.24 : 0.28;

  if (occasionLower.includes('new year')) {
    // Sparkling midnight fireworks starbursts in outer corners + champagne bokeh
    const bursts = [
      { cx: Math.round(w * 0.14), cy: Math.round(h * 0.18), r: Math.round(Math.min(w, h) * 0.16), rays: 12 },
      { cx: Math.round(w * 0.86), cy: Math.round(h * 0.16), r: Math.round(Math.min(w, h) * 0.18), rays: 14 },
      { cx: Math.round(w * 0.82), cy: Math.round(h * 0.84), r: Math.round(Math.min(w, h) * 0.13), rays: 10 },
      { cx: Math.round(w * 0.17), cy: Math.round(h * 0.83), r: Math.round(Math.min(w, h) * 0.12), rays: 10 },
    ];
    for (const b of bursts) {
      for (let i = 0; i < b.rays; i += 1) {
        const ang = (i * Math.PI * 2) / b.rays;
        const x1 = b.cx + Math.cos(ang) * (b.r * 0.28);
        const y1 = b.cy + Math.sin(ang) * (b.r * 0.28);
        const x2 = b.cx + Math.cos(ang) * b.r;
        const y2 = b.cy + Math.sin(ang) * b.r;
        parts.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${i % 2 === 0 ? theme.foilStart : theme.accent}" stroke-width="${i % 2 === 0 ? '2' : '1.2'}" stroke-linecap="round" stroke-opacity="0.48"/>`);
        parts.push(`<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="${i % 2 === 0 ? '2.4' : '1.6'}" fill="${theme.foilStart}" fill-opacity="0.65"/>`);
      }
      parts.push(`<circle cx="${b.cx}" cy="${b.cy}" r="${Math.round(b.r * 0.2)}" fill="${theme.foilStart}" fill-opacity="0.24"/>`);
    }
  } else if (occasionLower.includes('diwali') || occasionLower.includes('festiv') || occasionLower.includes('eid') || occasionLower.includes('holi') || occasionLower.includes('christmas')) {
    // Ornate mandala / lotus halo at top center & bottom corners
    const cx = Math.round(w * 0.5);
    const cy = Math.round(h * 0.24);
    const rays: string[] = [];
    for (let i = 0; i < 16; i += 1) {
      const ang = (i * Math.PI * 2) / 16;
      const x1 = cx + Math.cos(ang) * 44;
      const y1 = cy + Math.sin(ang) * 44;
      const x2 = cx + Math.cos(ang) * (Math.min(w, h) * 0.34);
      const y2 = cy + Math.sin(ang) * (Math.min(w, h) * 0.34);
      rays.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${theme.foilStart}" stroke-width="1" stroke-opacity="${(opacityBase * 0.55).toFixed(2)}"/>`);
    }
    parts.push(`<g>${rays.join('')}</g>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${Math.round(Math.min(w, h) * 0.22)}" fill="none" stroke="${theme.foilStart}" stroke-width="1.2" stroke-opacity="${(opacityBase * 0.7).toFixed(2)}" stroke-dasharray="6 8"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${Math.round(Math.min(w, h) * 0.28)}" fill="none" stroke="${theme.accent}" stroke-width="0.9" stroke-opacity="${(opacityBase * 0.5).toFixed(2)}"/>`);
    // Subtle corner petal arches
    const petalR = Math.round(Math.min(w, h) * 0.19);
    parts.push(`<circle cx="0" cy="${h}" r="${petalR}" fill="none" stroke="${theme.foilStart}" stroke-width="1.5" stroke-opacity="${(opacityBase * 0.65).toFixed(2)}"/>`);
    parts.push(`<circle cx="${w}" cy="${h}" r="${petalR}" fill="none" stroke="${theme.foilStart}" stroke-width="1.5" stroke-opacity="${(opacityBase * 0.65).toFixed(2)}"/>`);
    parts.push(`<circle cx="0" cy="0" r="${Math.round(petalR * 0.7)}" fill="none" stroke="${theme.foilEnd}" stroke-width="1.2" stroke-opacity="${(opacityBase * 0.5).toFixed(2)}"/>`);
    parts.push(`<circle cx="${w}" cy="0" r="${Math.round(petalR * 0.7)}" fill="none" stroke="${theme.foilEnd}" stroke-width="1.2" stroke-opacity="${(opacityBase * 0.5).toFixed(2)}"/>`);
  } else if (occasionLower.includes('birth') || occasionLower.includes('congrat')) {
    // Festive floating bokeh orbs + angled confetti streamers
    const orbs = [
      { x: 0.1, y: 0.22, r: 34, c: theme.glowA, o: 0.22 },
      { x: 0.89, y: 0.18, r: 42, c: theme.glowB, o: 0.20 },
      { x: 0.13, y: 0.78, r: 28, c: theme.foilStart, o: 0.18 },
      { x: 0.88, y: 0.82, r: 36, c: theme.accent, o: 0.20 },
      { x: 0.24, y: 0.1, r: 16, c: theme.foilStart, o: 0.24 },
      { x: 0.76, y: 0.9, r: 18, c: theme.glowA, o: 0.22 },
    ];
    for (const orb of orbs) {
      parts.push(`<circle cx="${Math.round(w * orb.x)}" cy="${Math.round(h * orb.y)}" r="${orb.r}" fill="${orb.c}" fill-opacity="${orb.o}"/>`);
    }
    // Delicate confetti capsules in edges
    const confetti = [
      { x: 0.08, y: 0.34, rot: -25, c: theme.foilStart },
      { x: 0.92, y: 0.38, rot: 32, c: theme.foilStart },
      { x: 0.06, y: 0.62, rot: 42, c: theme.accent },
      { x: 0.93, y: 0.66, rot: -36, c: theme.glowA },
      { x: 0.18, y: 0.06, rot: 18, c: theme.glowB },
      { x: 0.82, y: 0.08, rot: -22, c: theme.accent },
      { x: 0.22, y: 0.94, rot: -28, c: theme.glowA },
      { x: 0.78, y: 0.93, rot: 25, c: theme.foilStart },
    ];
    for (const cf of confetti) {
      const cx = Math.round(w * cf.x);
      const cy = Math.round(h * cf.y);
      parts.push(`<rect x="${cx - 10}" y="${cy - 3}" width="20" height="6" rx="3" fill="${cf.c}" fill-opacity="0.42" transform="rotate(${cf.rot} ${cx} ${cy})"/>`);
    }
  } else if (occasionLower.includes('anniv') || occasionLower.includes('love')) {
    // Soft floating petals and subtle interlocking rings
    const cx = Math.round(w * 0.5);
    const cy = Math.round(h * 0.5);
    parts.push(`<circle cx="${cx - 32}" cy="${Math.round(h * 0.16)}" r="54" fill="none" stroke="${theme.foilStart}" stroke-width="1.2" stroke-opacity="${(opacityBase * 0.65).toFixed(2)}"/>`);
    parts.push(`<circle cx="${cx + 32}" cy="${Math.round(h * 0.16)}" r="54" fill="none" stroke="${theme.foilEnd}" stroke-width="1.2" stroke-opacity="${(opacityBase * 0.65).toFixed(2)}"/>`);
    // Delicate edge hearts
    const hearts = [
      { x: w * 0.09, y: h * 0.2, s: 0.75 },
      { x: w * 0.91, y: h * 0.24, s: 0.65 },
      { x: w * 0.08, y: h * 0.82, s: 0.6 },
      { x: w * 0.9, y: h * 0.78, s: 0.8 },
    ];
    for (const ht of hearts) {
      parts.push(`<path d="M ${ht.x} ${ht.y + 8 * ht.s} C ${ht.x - 16 * ht.s} ${ht.y - 6 * ht.s}, ${ht.x - 20 * ht.s} ${ht.y - 20 * ht.s}, ${ht.x - 8 * ht.s} ${ht.y - 20 * ht.s} C ${ht.x - 2 * ht.s} ${ht.y - 20 * ht.s}, ${ht.x} ${ht.y - 14 * ht.s}, ${ht.x} ${ht.y - 12 * ht.s} C ${ht.x} ${ht.y - 14 * ht.s}, ${ht.x + 2 * ht.s} ${ht.y - 20 * ht.s}, ${ht.x + 8 * ht.s} ${ht.y - 20 * ht.s} C ${ht.x + 20 * ht.s} ${ht.y - 20 * ht.s}, ${ht.x + 16 * ht.s} ${ht.y - 6 * ht.s}, ${ht.x} ${ht.y + 8 * ht.s} Z" fill="${theme.glowA}" fill-opacity="0.28"/>`);
    }
    // Diagonal silk sheen
    parts.push(`<path d="M 0 ${h * 0.72} Q ${w * 0.5} ${cy * 1.15} ${w} ${h * 0.55} L ${w} ${h} L 0 ${h} Z" fill="${theme.glowB}" fill-opacity="0.08"/>`);
  } else if (occasionLower.includes('thank')) {
    // Graceful botanical leaf sprigs in opposite corners
    parts.push(`<path d="M ${w * 0.02} ${h * 0.96} Q ${w * 0.14} ${h * 0.78} ${w * 0.19} ${h * 0.58}" fill="none" stroke="${theme.foilStart}" stroke-width="1.6" stroke-opacity="${(opacityBase * 0.85).toFixed(2)}"/>`);
    parts.push(`<ellipse cx="${w * 0.09}" cy="${h * 0.86}" rx="22" ry="9" transform="rotate(-35 ${w * 0.09} ${h * 0.86})" fill="${theme.accent}" fill-opacity="${(opacityBase * 0.75).toFixed(2)}"/>`);
    parts.push(`<ellipse cx="${w * 0.13}" cy="${h * 0.75}" rx="20" ry="8" transform="rotate(28 ${w * 0.13} ${h * 0.75})" fill="${theme.glowA}" fill-opacity="${(opacityBase * 0.65).toFixed(2)}"/>`);
    parts.push(`<ellipse cx="${w * 0.16}" cy="${h * 0.66}" rx="17" ry="7" transform="rotate(-28 ${w * 0.16} ${h * 0.66})" fill="${theme.foilStart}" fill-opacity="${(opacityBase * 0.6).toFixed(2)}"/>`);

    parts.push(`<path d="M ${w * 0.98} ${h * 0.04} Q ${w * 0.86} ${h * 0.22} ${w * 0.81} ${h * 0.42}" fill="none" stroke="${theme.foilStart}" stroke-width="1.6" stroke-opacity="${(opacityBase * 0.85).toFixed(2)}"/>`);
    parts.push(`<ellipse cx="${w * 0.91}" cy="${h * 0.14}" rx="22" ry="9" transform="rotate(-35 ${w * 0.91} ${h * 0.14})" fill="${theme.accent}" fill-opacity="${(opacityBase * 0.75).toFixed(2)}"/>`);
    parts.push(`<ellipse cx="${w * 0.87}" cy="${h * 0.25}" rx="20" ry="8" transform="rotate(28 ${w * 0.87} ${h * 0.25})" fill="${theme.glowA}" fill-opacity="${(opacityBase * 0.65).toFixed(2)}"/>`);
    parts.push(`<ellipse cx="${w * 0.84}" cy="${h * 0.34}" rx="17" ry="7" transform="rotate(-28 ${w * 0.84} ${h * 0.34})" fill="${theme.foilStart}" fill-opacity="${(opacityBase * 0.6).toFixed(2)}"/>`);
  } else if (occasionLower.includes('morning')) {
    // Radiant sunrise arcs at horizon
    const cx = Math.round(w * 0.5);
    parts.push(`<circle cx="${cx}" cy="${h}" r="${Math.round(Math.min(w, h) * 0.48)}" fill="${theme.glowA}" fill-opacity="0.16"/>`);
    parts.push(`<circle cx="${cx}" cy="${h}" r="${Math.round(Math.min(w, h) * 0.36)}" fill="none" stroke="${theme.foilStart}" stroke-width="1.4" stroke-opacity="0.28"/>`);
    parts.push(`<circle cx="${cx}" cy="${h}" r="${Math.round(Math.min(w, h) * 0.58)}" fill="none" stroke="${theme.foilEnd}" stroke-width="1" stroke-opacity="0.2" stroke-dasharray="10 10"/>`);
  } else {
    // Layered serene wave ribbons + celestial halos
    parts.push(`<path d="M 0 ${Math.round(h * 0.78)} C ${Math.round(w * 0.28)} ${Math.round(h * 0.66)}, ${Math.round(w * 0.7)} ${Math.round(h * 0.88)}, ${w} ${Math.round(h * 0.7)} L ${w} ${h} L 0 ${h} Z" fill="${theme.glowA}" fill-opacity="0.12"/>`);
    parts.push(`<path d="M 0 ${Math.round(h * 0.84)} C ${Math.round(w * 0.35)} ${Math.round(h * 0.76)}, ${Math.round(w * 0.65)} ${Math.round(h * 0.94)}, ${w} ${Math.round(h * 0.8)} L ${w} ${h} L 0 ${h} Z" fill="${theme.glowB}" fill-opacity="0.12"/>`);
    parts.push(`<circle cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.14)}" r="${Math.round(Math.min(w, h) * 0.26)}" fill="none" stroke="${theme.foilStart}" stroke-width="1" stroke-opacity="0.18"/>`);
  }

  return parts.join('\n  ');
}

function buildCornerFiligree(x: number, y: number, sx: number, sy: number, color: string, opacity: number): string {
  // Draws an ornate L-shaped corner bracket with a tiny diamond accent
  return `<g transform="translate(${x}, ${y}) scale(${sx}, ${sy})" fill="none" stroke="${color}" stroke-opacity="${opacity.toFixed(2)}">
    <path d="M 0 36 L 0 12 Q 0 0 12 0 L 36 0" stroke-width="2" stroke-linecap="round"/>
    <path d="M 7 24 L 7 14 Q 7 7 14 7 L 24 7" stroke-width="1" stroke-linecap="round"/>
    <polygon points="12,12 16,12 12,16" fill="${color}" stroke="none" fill-opacity="${opacity.toFixed(2)}"/>
  </g>`;
}

export interface MessageCardSvgOptions {
  occasion?: string;
  recipientName?: string;
  headline: string;
  messageText: string;
  senderName?: string;
  themeId?: string;
  aspectRatio?: CardAspectRatio;
}

export function buildMessageCardSvg(opts: MessageCardSvgOptions): string {
  const aspectRatio: CardAspectRatio = opts.aspectRatio || '1:1';
  const { w, h } = getCardDimensions(aspectRatio);
  const theme = getCardTheme(opts.themeId);
  const occasionLower = `${opts.occasion || ''} ${opts.headline || ''}`.toLowerCase();
  const occasionMeta = inferCardIconAndTheme(occasionLower);
  const padX = Math.round(w * 0.068);
  const padY = Math.round(h * 0.068);
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const cx = Math.round(w / 2);

  const isWide = aspectRatio === '16:9';
  const isTall = aspectRatio === '9:16';

  const headlineFont = isWide ? 38 : isTall ? 40 : 44;
  const bodyFont = isWide ? 20 : isTall ? 23 : 24;
  const lineH = Math.round(bodyFont * 1.52);

  const headlineLines = wrapTextLines(opts.headline || 'Warm Wishes', isWide ? 30 : 21, 2);
  const bodyLines = wrapTextLines(
    opts.messageText || 'Wishing you happiness and bright moments ahead!',
    isWide ? 54 : isTall ? 28 : 36,
    isWide ? 5 : isTall ? 10 : 7
  );

  const recipientLabel = opts.recipientName?.trim()
    ? `FOR ${opts.recipientName.trim().toUpperCase()}`
    : `${(opts.occasion || 'GREETING').toUpperCase()}`;
  const pillText = escapeXml(recipientLabel.slice(0, 30));
  const pillW = Math.max(132, Math.min(innerW - 72, recipientLabel.length * 10 + 48));
  const pillH = isWide ? 28 : 32;
  const pillY = padY + (isWide ? 28 : isTall ? 54 : 44);

  const iconY = pillY + pillH + (isWide ? 42 : isTall ? 72 : 58);
  const headlineStartY = iconY + (isWide ? 52 : isTall ? 76 : 68);

  const headlineTspans = headlineLines
    .map(
      (line, i) =>
        `<tspan x="${cx}" dy="${i === 0 ? 0 : Math.round(headlineFont * 1.18)}">${escapeXml(line)}</tspan>`
    )
    .join('');

  const dividerY = headlineStartY + headlineLines.length * Math.round(headlineFont * 1.18) + (isWide ? 10 : 20);
  const bodyStartY = dividerY + (isWide ? 36 : isTall ? 56 : 48);

  let pendingBlankLines = 0;
  let emittedBodyCount = 0;
  const bodyTspans = bodyLines
    .map((line) => {
      if (!line) {
        pendingBlankLines += 1;
        return '';
      }
      const dy = emittedBodyCount === 0 ? 0 : lineH * (1 + pendingBlankLines);
      pendingBlankLines = 0;
      emittedBodyCount += 1;
      return `<tspan x="${cx}" dy="${dy}">${escapeXml(line)}</tspan>`;
    })
    .filter(Boolean)
    .join('');

  const senderTag = opts.senderName?.trim()
    ? `&#8212; ${escapeXml(opts.senderName.trim())}`
    : '';
  const footerY = h - padY - (isWide ? 32 : 56);

  // Subtle decorative sparkles positioned tastefully around the frame perimeter
  const sparkles = [
    buildFourPointStar(Math.round(w * 0.12), Math.round(h * 0.14), 11, 2.4, theme.foilStart, 0.72),
    buildFourPointStar(Math.round(w * 0.88), Math.round(h * 0.16), 9, 2, theme.accent, 0.65),
    buildFourPointStar(Math.round(w * 0.86), Math.round(h * 0.85), 11, 2.4, theme.foilStart, 0.68),
    buildFourPointStar(Math.round(w * 0.14), Math.round(h * 0.86), 8, 1.8, theme.accent, 0.58),
    buildFourPointStar(Math.round(w * 0.24), Math.round(h * 0.24), 5, 1.2, theme.foilStart, 0.45),
    buildFourPointStar(Math.round(w * 0.77), Math.round(h * 0.74), 6, 1.4, theme.foilStart, 0.45),
  ].join('\n  ');

  const filigreeInset = padX + 20;
  const filigrees = [
    buildCornerFiligree(filigreeInset, padY + 20, 1, 1, theme.foilStart, theme.isLight ? 0.62 : 0.78),
    buildCornerFiligree(w - filigreeInset, padY + 20, -1, 1, theme.foilStart, theme.isLight ? 0.62 : 0.78),
    buildCornerFiligree(filigreeInset, h - padY - 20, 1, -1, theme.foilStart, theme.isLight ? 0.62 : 0.78),
    buildCornerFiligree(w - filigreeInset, h - padY - 20, -1, -1, theme.foilStart, theme.isLight ? 0.62 : 0.78),
  ].join('\n  ');

  const iconR = isWide ? 28 : 36;
  const medallionCy = iconY - 10;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <linearGradient id="cardBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.bgStart}"/>
      <stop offset="52%" stop-color="${theme.bgMid}"/>
      <stop offset="100%" stop-color="${theme.bgEnd}"/>
    </linearGradient>
    <linearGradient id="foilGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.foilStart}"/>
      <stop offset="50%" stop-color="${theme.border}"/>
      <stop offset="100%" stop-color="${theme.foilEnd}"/>
    </linearGradient>
    <linearGradient id="dividerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${theme.foilStart}" stop-opacity="0"/>
      <stop offset="42%" stop-color="${theme.foilStart}" stop-opacity="0.9"/>
      <stop offset="58%" stop-color="${theme.foilEnd}" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="${theme.foilEnd}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="beamGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.foilStart}" stop-opacity="${theme.isLight ? '0.16' : '0.09'}"/>
      <stop offset="60%" stop-color="${theme.glowA}" stop-opacity="0.02"/>
      <stop offset="100%" stop-color="${theme.glowA}" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="glowTop" cx="18%" cy="14%" r="58%">
      <stop offset="0%" stop-color="${theme.glowA}" stop-opacity="${theme.isLight ? '0.32' : '0.38'}"/>
      <stop offset="100%" stop-color="${theme.glowA}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowBot" cx="84%" cy="86%" r="58%">
      <stop offset="0%" stop-color="${theme.glowB}" stop-opacity="${theme.isLight ? '0.28' : '0.34'}"/>
      <stop offset="100%" stop-color="${theme.glowB}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="medallionHalo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${theme.foilStart}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="${theme.foilStart}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vignette" cx="50%" cy="50%" r="72%">
      <stop offset="55%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="${theme.isLight ? '0.12' : '0.42'}"/>
    </radialGradient>
    <filter id="softGlow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="8" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#cardBg)"/>
  <rect width="${w}" height="${h}" fill="url(#glowTop)"/>
  <rect width="${w}" height="${h}" fill="url(#glowBot)"/>
  <polygon points="0,0 ${Math.round(w * 0.55)},0 ${Math.round(w * 0.25)},${h} 0,${h}" fill="url(#beamGrad)"/>

  ${buildOccasionBackdrop(occasionLower, theme, w, h)}

  <rect width="${w}" height="${h}" fill="url(#vignette)"/>

  <rect x="${padX + 4}" y="${padY + 10}" width="${innerW}" height="${innerH}" rx="34" fill="#000000" fill-opacity="${theme.isLight ? '0.12' : '0.36'}"/>
  <rect x="${padX}" y="${padY}" width="${innerW}" height="${innerH}" rx="34" fill="${theme.surface}" stroke="url(#foilGrad)" stroke-width="2.5"/>
  <rect x="${padX + 12}" y="${padY + 12}" width="${innerW - 24}" height="${innerH - 24}" rx="24" fill="none" stroke="url(#foilGrad)" stroke-width="1" stroke-opacity="0.45"/>

  ${filigrees}
  ${sparkles}

  <rect x="${Math.round(cx - pillW / 2)}" y="${pillY}" width="${pillW}" height="${pillH}" rx="${Math.round(pillH / 2)}" fill="${theme.badgeBg}" stroke="url(#foilGrad)" stroke-width="1"/>
  <text x="${cx}" y="${pillY + Math.round(pillH * 0.65)}" text-anchor="middle" fill="${theme.accent}" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="${isWide ? 11 : 12.5}" font-weight="700" letter-spacing="2.8">${pillText}</text>

  <circle cx="${cx}" cy="${medallionCy}" r="${iconR + 26}" fill="url(#medallionHalo)"/>
  <circle cx="${cx}" cy="${medallionCy}" r="${iconR + 8}" fill="none" stroke="url(#foilGrad)" stroke-width="1" stroke-opacity="0.5" stroke-dasharray="4 5"/>
  <circle cx="${cx}" cy="${medallionCy}" r="${iconR}" fill="${theme.accentSoft}" stroke="url(#foilGrad)" stroke-width="1.8" filter="url(#softGlow)"/>
  <text x="${cx}" y="${medallionCy + (isWide ? 10 : 12)}" text-anchor="middle" font-size="${isWide ? 28 : 34}">${occasionMeta.icon}</text>

  <text x="${cx}" y="${headlineStartY}" text-anchor="middle" fill="${theme.titleColor}" font-family="Georgia, Playfair Display, serif" font-size="${headlineFont}" font-weight="700">${headlineTspans}</text>

  <line x1="${cx - 110}" y1="${dividerY}" x2="${cx - 14}" y2="${dividerY}" stroke="url(#dividerGrad)" stroke-width="2"/>
  <line x1="${cx + 14}" y1="${dividerY}" x2="${cx + 110}" y2="${dividerY}" stroke="url(#dividerGrad)" stroke-width="2"/>
  ${buildFourPointStar(cx, dividerY, 7.5, 2, theme.foilStart, 0.95)}

  <text x="${cx}" y="${bodyStartY}" text-anchor="middle" fill="${theme.textColor}" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="${bodyFont}" font-weight="400">${bodyTspans}</text>

  ${
    senderTag
      ? `<text x="${cx}" y="${footerY}" text-anchor="middle" fill="${theme.accent}" font-family="Georgia, serif" font-style="italic" font-size="${isWide ? 21 : 24}" font-weight="600">${senderTag}</text>`
      : ''
  }
  <text x="${cx}" y="${h - padY - 14}" text-anchor="middle" fill="${theme.mutedColor}" fill-opacity="0.62" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="9.5" font-weight="600" letter-spacing="2.4">FRIDAY IMAGE STUDIO</text>
</svg>`;
}

/**
 * Generates rich, layered scenic vector artwork SVG keyed by artistic style and prompt keywords.
 * Used as the starter showcase artwork and high-craft server/client fallback renderer.
 * 100% strict XML safe (no &nbsp;, no <style>/<animate>/<foreignObject>).
 */
export function buildScenicArtworkSvg(
  prompt: string,
  style = 'Cyberpunk Neon',
  w = 960,
  h = 540
): string {
  const rawPrompt = String(prompt || 'Dreamscape Horizon').trim();
  const pLower = rawPrompt.toLowerCase();
  const sLower = String(style || '').toLowerCase();
  const subjectSvg = buildSubjectArtworkSvg(rawPrompt, style, w, h);
  if (subjectSvg) return subjectSvg;
  const rand = createPrng(hashSeed(`${rawPrompt}|${style}|${w}x${h}`));

  const isCyber = sLower.includes('cyber') || sLower.includes('neon');
  const isAnime = sLower.includes('anime') || sLower.includes('sunset') || pLower.includes('sunset') || pLower.includes('dusk');
  const isAurora = sLower.includes('aurora') || sLower.includes('night') || pLower.includes('aurora') || pLower.includes('northern lights');
  const isWatercolor = sLower.includes('watercolor') || sLower.includes('botanical') || pLower.includes('flower') || pLower.includes('garden') || pLower.includes('forest');
  const isLuxury = sLower.includes('luxury') || sLower.includes('gold') || sLower.includes('velvet') || pLower.includes('gold') || pLower.includes('royal');
  const isCosmic = sLower.includes('cosmic') || sLower.includes('sci-fi') || sLower.includes('blueprint') || pLower.includes('space') || pLower.includes('galaxy') || pLower.includes('planet') || pLower.includes('nebula');
  const isArch = sLower.includes('minimal') || sLower.includes('arch');

  const wantsCity = /\b(city|mumbai|tokyo|skyline|tower|street|citadel|neon|rain|building)\b/.test(pLower) || isCyber;
  const wantsOcean = /\b(ocean|sea|beach|wave|lake|water|river|island)\b/.test(pLower);
  const wantsStars = isAurora || isCosmic || isCyber || isAnime || /\b(night|moon|star|sky|space|galaxy)\b/.test(pLower);

  const starField = (count: number, maxYRatio: number, color: string) => {
    const out: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const sx = Math.round(rand() * w);
      const sy = Math.round(rand() * h * maxYRatio);
      const sr = (0.7 + rand() * 1.9).toFixed(1);
      const so = (0.35 + rand() * 0.6).toFixed(2);
      out.push(`<circle cx="${sx}" cy="${sy}" r="${sr}" fill="${color}" fill-opacity="${so}"/>`);
    }
    return out.join('');
  };

  if (isWatercolor && !isCyber) {
    // Lush Watercolor Botanical layered blooms, translucent washes, curved stems & leaves
    const blooms = [
      { x: w * 0.22, y: h * 0.32, r: Math.min(w, h) * 0.26, c: '#f9a8d4' },
      { x: w * 0.78, y: h * 0.28, r: Math.min(w, h) * 0.28, c: '#c4b5fd' },
      { x: w * 0.5, y: h * 0.44, r: Math.min(w, h) * 0.32, c: '#fde68a' },
      { x: w * 0.68, y: h * 0.72, r: Math.min(w, h) * 0.24, c: '#86efac' },
      { x: w * 0.28, y: h * 0.75, r: Math.min(w, h) * 0.25, c: '#93c5fd' },
    ];
    const petals = Array.from({ length: 16 }).map((_, i) => {
      const px = Math.round(w * (0.1 + rand() * 0.8));
      const py = Math.round(h * (0.12 + rand() * 0.76));
      const rx = Math.round(14 + rand() * 28);
      const ry = Math.round(7 + rand() * 13);
      const rot = Math.round(rand() * 360);
      const palette = ['#f472b6', '#fb7185', '#a78bfa', '#34d399', '#fbbf24', '#38bdf8'];
      return `<ellipse cx="${px}" cy="${py}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${px} ${py})" fill="${palette[i % palette.length]}" fill-opacity="0.32"/>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <linearGradient id="wcBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fdfbf7"/>
      <stop offset="50%" stop-color="#f5f0e6"/>
      <stop offset="100%" stop-color="#ece6f2"/>
    </linearGradient>
    <filter id="wcBlur" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="24"/>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#wcBg)"/>
  <g filter="url(#wcBlur)">
    ${blooms.map((b) => `<circle cx="${Math.round(b.x)}" cy="${Math.round(b.y)}" r="${Math.round(b.r)}" fill="${b.c}" fill-opacity="0.52"/>`).join('\n    ')}
  </g>
  <path d="M ${w * 0.12} ${h * 1.02} Q ${w * 0.25} ${h * 0.62} ${w * 0.34} ${h * 0.24}" fill="none" stroke="#15803d" stroke-width="3.2" stroke-opacity="0.55" stroke-linecap="round"/>
  <path d="M ${w * 0.88} ${h * 1.02} Q ${w * 0.74} ${h * 0.56} ${w * 0.66} ${h * 0.18}" fill="none" stroke="#0f766e" stroke-width="3.2" stroke-opacity="0.55" stroke-linecap="round"/>
  <ellipse cx="${w * 0.22}" cy="${h * 0.72}" rx="48" ry="18" transform="rotate(-38 ${w * 0.22} ${h * 0.72})" fill="#22c55e" fill-opacity="0.42"/>
  <ellipse cx="${w * 0.28}" cy="${h * 0.52}" rx="44" ry="16" transform="rotate(24 ${w * 0.28} ${h * 0.52})" fill="#10b981" fill-opacity="0.38"/>
  <ellipse cx="${w * 0.77}" cy="${h * 0.68}" rx="52" ry="19" transform="rotate(34 ${w * 0.77} ${h * 0.68})" fill="#14b8a6" fill-opacity="0.40"/>
  <ellipse cx="${w * 0.71}" cy="${h * 0.44}" rx="42" ry="16" transform="rotate(-26 ${w * 0.71} ${h * 0.44})" fill="#84cc16" fill-opacity="0.36"/>
  ${petals}
  <circle cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.5)}" r="${Math.round(Math.min(w, h) * 0.18)}" fill="#ffffff" fill-opacity="0.28"/>
  <circle cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.5)}" r="${Math.round(Math.min(w, h) * 0.24)}" fill="none" stroke="#be185d" stroke-width="1.2" stroke-opacity="0.28"/>
  ${buildFourPointStar(Math.round(w * 0.5), Math.round(h * 0.5), 26, 6, '#f59e0b', 0.45)}
</svg>`;
  }

  if (isLuxury) {
    // Velvet obsidian & champagne gold Art-Deco geometric arches
    const cx = Math.round(w * 0.5);
    const cy = Math.round(h * 0.52);
    const arches = [0.42, 0.34, 0.26, 0.18].map((ratio, idx) => {
      const rw = Math.round(Math.min(w, h) * ratio * 1.1);
      const rh = Math.round(h * (ratio + 0.34));
      return `<rect x="${cx - rw}" y="${h - rh}" width="${rw * 2}" height="${rh + 40}" rx="${rw}" fill="none" stroke="url(#goldLine)" stroke-width="${idx === 0 ? 3 : 1.6}" stroke-opacity="${(0.85 - idx * 0.14).toFixed(2)}"/>`;
    }).join('\n  ');
    const goldDust = starField(52, 0.95, '#fde68a');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <radialGradient id="velvetBg" cx="50%" cy="42%" r="72%">
      <stop offset="0%" stop-color="#3b2611"/>
      <stop offset="48%" stop-color="#1d130a"/>
      <stop offset="100%" stop-color="#090604"/>
    </radialGradient>
    <linearGradient id="goldLine" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a"/>
      <stop offset="45%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#b45309"/>
    </linearGradient>
    <radialGradient id="goldOrb" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fde047" stop-opacity="0.72"/>
      <stop offset="45%" stop-color="#f59e0b" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#090604" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#velvetBg)"/>
  <circle cx="${cx}" cy="${cy - 40}" r="${Math.round(Math.min(w, h) * 0.48)}" fill="url(#goldOrb)"/>
  ${goldDust}
  ${arches}
  <line x1="0" y1="${Math.round(h * 0.82)}" x2="${w}" y2="${Math.round(h * 0.82)}" stroke="url(#goldLine)" stroke-width="1.5" stroke-opacity="0.55"/>
  ${buildFourPointStar(cx, Math.round(h * 0.46), Math.round(Math.min(w, h) * 0.14), Math.round(Math.min(w, h) * 0.025), '#fef08a', 0.9)}
  ${buildFourPointStar(Math.round(w * 0.2), Math.round(h * 0.26), 14, 3, '#fde68a', 0.72)}
  ${buildFourPointStar(Math.round(w * 0.8), Math.round(h * 0.24), 16, 3.4, '#fde68a', 0.75)}
  <rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="18" fill="none" stroke="url(#goldLine)" stroke-width="1.5" stroke-opacity="0.55"/>
</svg>`;
  }

  if (isCosmic) {
    // Deep-space nebula, glowing ringed planet, orbital ellipses, starfield
    const px = Math.round(w * (0.46 + (rand() - 0.5) * 0.14));
    const py = Math.round(h * 0.48);
    const pr = Math.round(Math.min(w, h) * 0.21);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <linearGradient id="spaceBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#030617"/>
      <stop offset="50%" stop-color="#11103a"/>
      <stop offset="100%" stop-color="#220b3a"/>
    </linearGradient>
    <radialGradient id="nebulaA" cx="25%" cy="30%" r="55%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#030617" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="nebulaB" cx="78%" cy="72%" r="55%">
      <stop offset="0%" stop-color="#ec4899" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="#030617" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="planetFill" cx="32%" cy="28%" r="72%">
      <stop offset="0%" stop-color="#e0f2fe"/>
      <stop offset="40%" stop-color="#60a5fa"/>
      <stop offset="78%" stop-color="#6366f1"/>
      <stop offset="100%" stop-color="#1e1b4b"/>
    </radialGradient>
    <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.25"/>
      <stop offset="48%" stop-color="#fde68a" stop-opacity="0.88"/>
      <stop offset="100%" stop-color="#ec4899" stop-opacity="0.35"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#spaceBg)"/>
  <rect width="${w}" height="${h}" fill="url(#nebulaA)"/>
  <rect width="${w}" height="${h}" fill="url(#nebulaB)"/>
  ${starField(95, 1, '#f8fafc')}
  <ellipse cx="${px}" cy="${py}" rx="${Math.round(pr * 2.15)}" ry="${Math.round(pr * 0.48)}" transform="rotate(-16 ${px} ${py})" fill="none" stroke="url(#ringGrad)" stroke-width="14" stroke-opacity="0.38"/>
  <ellipse cx="${px}" cy="${py}" rx="${Math.round(pr * 2.55)}" ry="${Math.round(pr * 0.62)}" transform="rotate(-16 ${px} ${py})" fill="none" stroke="#93c5fd" stroke-width="1.2" stroke-opacity="0.42" stroke-dasharray="8 8"/>
  <circle cx="${px}" cy="${py}" r="${pr}" fill="url(#planetFill)"/>
  <path d="M ${px - pr * 1.95} ${py + pr * 0.44} A ${pr * 2.15} ${pr * 0.48} -16 0 0 ${px + pr * 1.95} ${py - pr * 0.44}" fill="none" stroke="url(#ringGrad)" stroke-width="11" stroke-linecap="round"/>
  <circle cx="${Math.round(w * 0.8)}" cy="${Math.round(h * 0.24)}" r="${Math.round(pr * 0.24)}" fill="#fef08a" fill-opacity="0.9"/>
  ${buildFourPointStar(Math.round(w * 0.16), Math.round(h * 0.22), 18, 3.2, '#ffffff', 0.85)}
  ${buildFourPointStar(Math.round(w * 0.84), Math.round(h * 0.78), 14, 2.5, '#7dd3fc', 0.8)}
</svg>`;
  }

  if (isArch) {
    // Minimalist architectural warm travertine arches & sunlit shadow geometry
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <linearGradient id="archSky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#e8d5c4"/>
      <stop offset="55%" stop-color="#f6ebe0"/>
      <stop offset="100%" stop-color="#fcf8f3"/>
    </linearGradient>
    <linearGradient id="wallLeft" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#d8b59b"/>
      <stop offset="100%" stop-color="#b78a6a"/>
    </linearGradient>
    <linearGradient id="sunArch" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#fef3c7"/>
      <stop offset="100%" stop-color="#fb923c"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#archSky)"/>
  <circle cx="${Math.round(w * 0.68)}" cy="${Math.round(h * 0.28)}" r="${Math.round(Math.min(w, h) * 0.2)}" fill="url(#sunArch)" fill-opacity="0.72"/>
  <rect x="${Math.round(w * 0.08)}" y="${Math.round(h * 0.22)}" width="${Math.round(w * 0.48)}" height="${Math.round(h * 0.78)}" fill="url(#wallLeft)"/>
  <path d="M ${Math.round(w * 0.16)} ${h} L ${Math.round(w * 0.16)} ${Math.round(h * 0.56)} A ${Math.round(w * 0.16)} ${Math.round(w * 0.16)} 0 0 1 ${Math.round(w * 0.48)} ${Math.round(h * 0.56)} L ${Math.round(w * 0.48)} ${h} Z" fill="#f7efe6"/>
  <path d="M ${Math.round(w * 0.24)} ${h} L ${Math.round(w * 0.24)} ${Math.round(h * 0.62)} A ${Math.round(w * 0.12)} ${Math.round(w * 0.12)} 0 0 1 ${Math.round(w * 0.48)} ${Math.round(h * 0.62)} L ${Math.round(w * 0.48)} ${h} Z" fill="#3a2c24" fill-opacity="0.18"/>
  <rect x="${Math.round(w * 0.56)}" y="${Math.round(h * 0.66)}" width="${Math.round(w * 0.44)}" height="${Math.round(h * 0.34)}" fill="#8b6f5c"/>
  <rect x="${Math.round(w * 0.62)}" y="${Math.round(h * 0.74)}" width="${Math.round(w * 0.38)}" height="${Math.round(h * 0.26)}" fill="#c8a88d"/>
  <rect x="${Math.round(w * 0.68)}" y="${Math.round(h * 0.82)}" width="${Math.round(w * 0.32)}" height="${Math.round(h * 0.18)}" fill="#ead8c8"/>
</svg>`;
  }

  if (isAurora) {
    // Flowing glowing emerald/violet aurora ribbons over pine ridges and reflective lake
    const ridgeY = Math.round(h * 0.66);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <linearGradient id="auSky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#030712"/>
      <stop offset="55%" stop-color="#0b1b2b"/>
      <stop offset="100%" stop-color="#0f2936"/>
    </linearGradient>
    <linearGradient id="ribbon1" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#34d399" stop-opacity="0"/>
      <stop offset="35%" stop-color="#2dd4bf" stop-opacity="0.72"/>
      <stop offset="70%" stop-color="#a78bfa" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#ec4899" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="lake" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0f3443"/>
      <stop offset="100%" stop-color="#040b14"/>
    </linearGradient>
    <filter id="auGlow" x="-20%" y="-40%" width="140%" height="180%">
      <feGaussianBlur stdDeviation="14"/>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#auSky)"/>
  ${starField(72, 0.58, '#e2e8f0')}
  <g filter="url(#auGlow)">
    <path d="M ${-w * 0.1} ${h * 0.42} Q ${w * 0.25} ${h * 0.14} ${w * 0.52} ${h * 0.34} T ${w * 1.1} ${h * 0.18} L ${w * 1.1} ${h * 0.46} Q ${w * 0.72} ${h * 0.34} ${w * 0.45} ${h * 0.5} T ${-w * 0.1} ${h * 0.56} Z" fill="url(#ribbon1)"/>
    <path d="M ${-w * 0.1} ${h * 0.3} Q ${w * 0.34} ${h * 0.04} ${w * 0.62} ${h * 0.26} T ${w * 1.1} ${h * 0.12} L ${w * 1.1} ${h * 0.32} Q ${w * 0.72} ${h * 0.2} ${w * 0.38} ${h * 0.38} T ${-w * 0.1} ${h * 0.4} Z" fill="url(#ribbon1)" fill-opacity="0.72"/>
  </g>
  <circle cx="${Math.round(w * 0.78)}" cy="${Math.round(h * 0.18)}" r="${Math.round(Math.min(w, h) * 0.06)}" fill="#fef9c3" fill-opacity="0.92"/>
  <path d="M 0 ${ridgeY} L ${Math.round(w * 0.18)} ${Math.round(h * 0.46)} L ${Math.round(w * 0.36)} ${ridgeY} L ${Math.round(w * 0.54)} ${Math.round(h * 0.42)} L ${Math.round(w * 0.74)} ${ridgeY} L ${Math.round(w * 0.88)} ${Math.round(h * 0.5)} L ${w} ${ridgeY} L ${w} ${h} L 0 ${h} Z" fill="#07131e"/>
  <rect x="0" y="${ridgeY}" width="${w}" height="${h - ridgeY}" fill="url(#lake)"/>
  <ellipse cx="${Math.round(w * 0.5)}" cy="${Math.round(ridgeY + (h - ridgeY) * 0.38)}" rx="${Math.round(w * 0.32)}" ry="26" fill="#2dd4bf" fill-opacity="0.22" filter="url(#auGlow)"/>
  <ellipse cx="${Math.round(w * 0.78)}" cy="${Math.round(ridgeY + 46)}" rx="42" ry="6" fill="#fef08a" fill-opacity="0.4"/>
</svg>`;
  }

  if (isAnime || (sLower.includes('warm') && !wantsCity)) {
    // Vibrant anime sunset sky, sculpted clouds, glowing sun disc, silhouettes, ocean shimmer
    const horizonY = Math.round(h * 0.66);
    const sunX = Math.round(w * 0.52);
    const sunY = Math.round(h * 0.56);
    const sunR = Math.round(Math.min(w, h) * 0.16);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <linearGradient id="sunSky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1e1b4b"/>
      <stop offset="32%" stop-color="#7e22ce"/>
      <stop offset="62%" stop-color="#f43f5e"/>
      <stop offset="86%" stop-color="#fb923c"/>
      <stop offset="100%" stop-color="#fde047"/>
    </linearGradient>
    <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fef9c3" stop-opacity="1"/>
      <stop offset="45%" stop-color="#fb923c" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#f43f5e" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="seaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#fb7185"/>
      <stop offset="40%" stop-color="#5b21b6"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${horizonY + 8}" fill="url(#sunSky)"/>
  ${wantsStars ? starField(42, 0.36, '#fef9c3') : ''}
  <circle cx="${sunX}" cy="${sunY}" r="${sunR * 2.2}" fill="url(#sunGlow)"/>
  <circle cx="${sunX}" cy="${sunY}" r="${sunR}" fill="#fef08a"/>
  <ellipse cx="${Math.round(w * 0.22)}" cy="${Math.round(h * 0.28)}" rx="115" ry="22" fill="#fda4af" fill-opacity="0.55"/>
  <ellipse cx="${Math.round(w * 0.26)}" cy="${Math.round(h * 0.25)}" rx="68" ry="26" fill="#fecdd3" fill-opacity="0.65"/>
  <ellipse cx="${Math.round(w * 0.78)}" cy="${Math.round(h * 0.32)}" rx="135" ry="24" fill="#fdba74" fill-opacity="0.55"/>
  <ellipse cx="${Math.round(w * 0.74)}" cy="${Math.round(h * 0.28)}" rx="76" ry="28" fill="#fef08a" fill-opacity="0.6"/>
  <path d="M 0 ${horizonY} Q ${Math.round(w * 0.16)} ${Math.round(h * 0.44)} ${Math.round(w * 0.38)} ${horizonY} Z" fill="#311042"/>
  <path d="M ${Math.round(w * 0.6)} ${horizonY} Q ${Math.round(w * 0.8)} ${Math.round(h * 0.42)} ${w} ${horizonY} Z" fill="#311042"/>
  <rect x="0" y="${horizonY}" width="${w}" height="${h - horizonY}" fill="url(#seaGrad)"/>
  ${
    wantsOcean || true
      ? Array.from({ length: 8 }).map((_, i) => {
          const ry = horizonY + 14 + i * 20;
          const rw = Math.max(24, Math.round(sunR * 1.4 - i * 10));
          return `<rect x="${sunX - rw}" y="${ry}" width="${rw * 2}" height="5" rx="2.5" fill="#fef08a" fill-opacity="${(0.85 - i * 0.09).toFixed(2)}"/>`;
        }).join('\n  ')
      : ''
  }
</svg>`;
  }

  // Default signature Cyberpunk Neon cityscape (Neo-Mumbai AI Citadel vibe)
  const horizonY = Math.round(h * 0.68);
  const cx = Math.round(w * 0.5);
  const buildings: string[] = [];
  const towerCount = 13;
  for (let i = 0; i < towerCount; i += 1) {
    const bw = Math.round(w / towerCount + 4);
    const bx = i * Math.round(w / towerCount) - 2;
    const centerDist = Math.abs(i - (towerCount - 1) / 2) / ((towerCount - 1) / 2);
    const bh = Math.round(h * (0.18 + (1 - centerDist) * 0.34 + rand() * 0.14));
    const by = horizonY - bh;
    const accent = i % 3 === 0 ? '#38bdf8' : i % 3 === 1 ? '#f472b6' : '#a855f7';
    buildings.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="4" fill="#0c1229" stroke="${accent}" stroke-width="1.4" stroke-opacity="0.72"/>`);
    // Subtle window lights
    const cols = Math.max(2, Math.floor(bw / 18));
    for (let r = 0; r < 6; r += 1) {
      const wy = by + 18 + r * 26;
      if (wy + 10 >= horizonY) break;
      for (let c = 0; c < cols; c += 1) {
        if (rand() > 0.45) {
          buildings.push(`<rect x="${bx + 9 + c * 16}" y="${wy}" width="7" height="10" rx="1" fill="${accent}" fill-opacity="${(0.28 + rand() * 0.52).toFixed(2)}"/>`);
        }
      }
    }
  }
  const gridLines: string[] = [];
  for (let i = 1; i <= 6; i += 1) {
    const gy = horizonY + Math.round(((h - horizonY) * i * i) / 36);
    gridLines.push(`<line x1="0" y1="${gy}" x2="${w}" y2="${gy}" stroke="#38bdf8" stroke-width="1" stroke-opacity="0.34"/>`);
  }
  for (let i = -6; i <= 6; i += 1) {
    gridLines.push(`<line x1="${cx}" y1="${horizonY}" x2="${cx + i * Math.round(w * 0.14)}" y2="${h}" stroke="#a855f7" stroke-width="1" stroke-opacity="0.32"/>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <linearGradient id="cySky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#050816"/>
      <stop offset="48%" stop-color="#1e1b4b"/>
      <stop offset="82%" stop-color="#581c87"/>
      <stop offset="100%" stop-color="#be185d"/>
    </linearGradient>
    <radialGradient id="cySun" cx="50%" cy="62%" r="42%">
      <stop offset="0%" stop-color="#fde047" stop-opacity="0.92"/>
      <stop offset="35%" stop-color="#fb7185" stop-opacity="0.65"/>
      <stop offset="72%" stop-color="#818cf8" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#050816" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="cyFloor" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1e1040"/>
      <stop offset="100%" stop-color="#050816"/>
    </linearGradient>
    <filter id="neonGlow" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="6" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="${w}" height="${horizonY}" fill="url(#cySky)"/>
  ${starField(58, 0.48, '#e0f2fe')}
  <circle cx="${cx}" cy="${Math.round(h * 0.56)}" r="${Math.round(Math.min(w, h) * 0.45)}" fill="url(#cySun)"/>
  <circle cx="${cx}" cy="${Math.round(h * 0.5)}" r="${Math.round(Math.min(w, h) * 0.2)}" fill="#fb7185" fill-opacity="0.82"/>
  <rect x="${cx - 120}" y="${Math.round(h * 0.53)}" width="240" height="5" fill="#1e1b4b" fill-opacity="0.55"/>
  <rect x="${cx - 120}" y="${Math.round(h * 0.57)}" width="240" height="7" fill="#1e1b4b" fill-opacity="0.65"/>
  <rect x="${cx - 120}" y="${Math.round(h * 0.62)}" width="240" height="9" fill="#1e1b4b" fill-opacity="0.72"/>
  ${buildings.join('\n  ')}
  <rect x="0" y="${horizonY}" width="${w}" height="${h - horizonY}" fill="url(#cyFloor)"/>
  ${gridLines.join('\n  ')}
  <line x1="0" y1="${horizonY}" x2="${w}" y2="${horizonY}" stroke="#38bdf8" stroke-width="3" filter="url(#neonGlow)"/>
</svg>`;
}

export function isImageOrCardPrompt(prompt: string): boolean {
  const lower = String(prompt || '').trim().toLowerCase();
  if (!lower) return false;

  // Do not intercept app/code building, math, writing, or image-analysis/upload questions
  if (
    /\b(build an app|create an app|make an app|write an app|code an app|react|html|css|python|javascript|typescript|sql|algorithm|function to|code for|debug|fix error|write a story|write an essay|write an email|write a poem|write a message|draft a reply|what is in this image|explain this image|analyze this image|uploaded image|read text|ocr|transcribe|solve question|calculate|list of|plan for|routine for|schedule for)\b/i.test(
      lower
    )
  ) {
    return false;
  }

  return (
    /\b(create|generate|make|design|draw|craft|render|prepare|build|paint|sketch)\b[\s\S]{0,45}\b(image|picture|pic|photo|photograph|portrait|artwork|art|illustration|poster|banner|wallpaper|logo|icon|sticker|avatar|drawing|painting|sketch|3d render|3d|cartoon|anime|manga|concept art|photorealistic|hyperrealistic|realistic|oil painting|watercolor|pixel art|isometric|cyberpunk|greeting card|message card|wish card|birthday card|anniversary card|invitation card|thank you card|diwali card|eid card|christmas card|holi card|congrats card|congratulations card|sorry card|love card|wedding card|new year card|good morning card|good night card|get well card|card)\b/i.test(
      lower
    ) ||
    /^(?:please\s+)?(?:draw|paint|sketch|render|illustrate)\s+(?:me\s+)?(?:a|an|the|some)?\s*[a-z0-9]/i.test(
      lower
    ) ||
    /^(?:please\s+)?(?:anime|photorealistic|hyperrealistic|watercolor|oil painting|pencil sketch|pixel art|3d render|fantasy art|digital art|cyberpunk|isometric|portrait of|close-?up of)\s+[a-z0-9]/i.test(
      lower
    ) ||
    /\b(image studio|open image studio|message card|greeting card|wish card|birthday card|anniversary card|festival card|diwali card|eid card|holi card|christmas card|invitation card|thank you card|congrats card|sorry card|love card|wedding card|new year card|good morning card|good night card|card for|happy birthday card|happy anniversary card|diwali wish card)\b/i.test(
      lower
    ) ||
    /\b(photo of|photograph of|image of|picture of|pic of|portrait of|illustration of|wallpaper of|poster of|poster for|logo for|logo of|icon for|sticker of|avatar of|banner for|artwork of|drawing of|painting of|sketch of|3d render of|anime art of|concept art of)\b/i.test(
      lower
    )
  );
}

export interface ParsedCardIntent {
  kind: 'message-card' | 'image';
  occasion: string;
  recipientName: string;
  recipientTarget: string;
  channel: 'WHATSAPP' | 'SMS' | 'EMAIL';
  themeId: CardThemeId;
  aspectRatio: CardAspectRatio;
  style: string;
  wantsAutoSend: boolean;
}

export function parseCardRequestFromPrompt(
  prompt: string,
  contacts: { name: string; phone?: string; email?: string }[] = []
): ParsedCardIntent {
  const raw = String(prompt || '').trim();
  const lower = raw.toLowerCase();

  const isMessageCard =
    /\b(card|wish|greeting|birthday|anniversary|diwali|holi|eid|christmas|new year|thank you|thanks|congrat|invitation|invite|wedding|sorry|apology|good morning|good night|get well|love|housewarming|graduation|retirement|promotion|baby shower|farewell|good luck|send to|auto.?send)\b/i.test(
      lower
    );

  let recipientName = '';
  let recipientTarget = '';
  for (const c of contacts) {
    if (!c?.name) continue;
    const first = c.name.trim().split(/\s+/)[0].toLowerCase();
    if (
      lower.includes(c.name.trim().toLowerCase()) ||
      (first.length >= 2 && new RegExp(`\\b${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower))
    ) {
      recipientName = c.name.trim();
      recipientTarget = (/\b(email|gmail|mail)\b/i.test(lower) ? c.email : c.phone || c.email) || '';
      break;
    }
  }
  if (!recipientName) {
    const forMatch = raw.match(/\b(?:for|to)\s+([a-zA-Z]{2,20}(?:\s+[a-zA-Z]{2,20})?)/i);
    if (forMatch) {
      const candidate = forMatch[1].trim();
      const words = candidate.split(/\s+/);
      const nonNameFull =
        /^(whatsapp|email|gmail|instagram|telegram|sms|me|my|the|a|an|this|story|post|sale|party|diwali|eid|holi|christmas|birthday|anniversary|wedding|new year|new year'?s|housewarming|graduation|retirement|promotion|farewell|baby shower|get well|good luck|friendship|valentine|engagement|celebration|success|recovery|exam|exams|rakhi|navratri|pongal|onam|easter|thanksgiving|halloween|welcome|new home|new job|new baby|mother'?s day|father'?s day|teacher'?s day|women'?s day|festival|festive|thank you|sorry|love|good morning|good night|congrats|congratulations|marathon|trip|vacation|opening|launch|finishing|passing|winning|starting)$/i;
      const nonNameWord =
        /^(my|our|their|your|his|her|the|a|an|this|that|first|last|new|next|big|great|happy|good|best|warm|cute|nice|sweet|funny|short|long|finishing|passing|winning|opening|starting|celebrating|moving|buying|getting|running|reaching|joining|graduating|retiring|launching|making|completing|achieving|entering|leaving|doing|having|being|in|on|at|with|and|or|to|for|of|from|by|day|night|year|home|job|baby|exam|exams|life|party|card|wish|note|message|whatsapp|email|gmail|instagram|telegram|sms)$/i;
      if (!nonNameFull.test(candidate) && !words.some((w) => nonNameWord.test(w))) {
        recipientName = words
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(' ');
      }
    }
  }

  const occasion = isMessageCard ? extractOccasionFromPrompt(raw, recipientName) : 'Custom';
  let themeId: CardThemeId = isMessageCard ? inferCardIconAndTheme(occasion).themeId : 'midnight-neon';

  const channel: 'WHATSAPP' | 'SMS' | 'EMAIL' = /\b(email|gmail|mail)\b/i.test(lower)
    ? 'EMAIL'
    : /\b(sms|text message)\b/i.test(lower)
    ? 'SMS'
    : 'WHATSAPP';

  const aspectRatio: CardAspectRatio = /\b(story|status|reel|vertical|portrait|9:16)\b/i.test(lower)
    ? '9:16'
    : /\b(banner|landscape|wide|wallpaper|16:9|email header)\b/i.test(lower)
    ? '16:9'
    : '1:1';

  let style = 'Auto (Best Match)';
  if (/\b(svg|vector)\b/i.test(lower)) {
    style = 'Vector Art (SVG)';
  } else if (/\b(photoreal|realistic|photo|photograph|dslr|portrait)\b/i.test(lower)) {
    style = 'Photorealistic';
  } else if (/\b(anime|manga|ghibli|cartoon)\b/i.test(lower)) {
    style = 'Anime & Manga';
  } else if (/\b(3d|pixar|octane|isometric)\b/i.test(lower)) {
    style = '3D Render';
  } else if (/\b(oil paint|oil painting|canvas)\b/i.test(lower)) {
    style = 'Oil Painting';
  } else if (/\b(watercolor|watercolour|pastel|botanical|floral)\b/i.test(lower)) {
    style = 'Watercolor';
    if (isMessageCard) themeId = 'botanical-sage';
  } else if (/\b(logo|icon|emblem|monogram)\b/i.test(lower)) {
    style = 'Minimalist Logo';
    if (isMessageCard) themeId = 'minimal-cream';
  } else if (/\b(cyberpunk|neon|synthwave)\b/i.test(lower)) {
    style = 'Cyberpunk Neon';
  } else if (/\b(fantasy|dragon|magic|castle|mythical)\b/i.test(lower)) {
    style = 'Fantasy Concept';
  } else if (/\b(sketch|pencil|charcoal|line art)\b/i.test(lower)) {
    style = 'Pencil Sketch';
  } else if (/\b(minimal|clean|simple|cream)\b/i.test(lower)) {
    if (isMessageCard) themeId = 'minimal-cream';
  } else if (/\b(gold|royal|luxury|festiv)\b/i.test(lower)) {
    if (isMessageCard) themeId = 'festive-gold';
  } else if (/\b(aurora|northern)\b/i.test(lower)) {
    if (isMessageCard) themeId = 'aurora-emerald';
  } else if (/\b(sunset|warm|coral)\b/i.test(lower)) {
    if (isMessageCard) themeId = 'sunset-coral';
  } else if (/\b(ocean|blue|calm|water)\b/i.test(lower)) {
    if (isMessageCard) themeId = 'ocean-breeze';
  } else if (/\b(rose|pink|romantic|pearl)\b/i.test(lower)) {
    if (isMessageCard) themeId = 'rose-blush';
  } else if (/\b(plum|purple|violet)\b/i.test(lower)) {
    if (isMessageCard) themeId = 'royal-plum';
  }

  const wantsAutoSend = /\b(auto.?send|send|share|schedule|deliver|whatsapp|telegram|email|sms|instagram)\b/i.test(
    lower
  );

  return {
    kind: isMessageCard ? 'message-card' : 'image',
    occasion,
    recipientName,
    recipientTarget,
    channel,
    themeId,
    aspectRatio,
    style,
    wantsAutoSend,
  };
}
