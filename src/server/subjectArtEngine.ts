/**
 * Subject-aware multi-layer vector illustrator.
 * Produces charming, rich, strict-XML SVG artwork for a wide variety of prompts
 * (animals, robots, vehicles, food/drinks, castles, cakes, logos, blossoms, etc.).
 * Strictly XML-safe: no &nbsp;, no <style>/<animate>/<foreignObject>.
 */

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function createPrng(seed: number): () => number {
  let state = seed || 987654321;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

interface StylePalette {
  bgTop: string;
  bgMid: string;
  bgBot: string;
  glow: string;
  accentA: string;
  accentB: string;
  isLight: boolean;
  isSketch: boolean;
}

function resolveStylePalette(style: string, pLower: string): StylePalette {
  const s = String(style || '').toLowerCase();
  if (s.includes('sketch') || s.includes('pencil')) {
    return {
      bgTop: '#faf6ee',
      bgMid: '#f2eadc',
      bgBot: '#e8dcc8',
      glow: '#d6c5a9',
      accentA: '#334155',
      accentB: '#64748b',
      isLight: true,
      isSketch: true,
    };
  }
  if (s.includes('watercolor') || pLower.includes('watercolor') || pLower.includes('pastel')) {
    return {
      bgTop: '#fdf7f9',
      bgMid: '#eef4ff',
      bgBot: '#f3f7ee',
      glow: '#fbcfe8',
      accentA: '#ec4899',
      accentB: '#8b5cf6',
      isLight: true,
      isSketch: false,
    };
  }
  if (s.includes('cyber') || s.includes('neon') || pLower.includes('neon') || pLower.includes('cyberpunk')) {
    return {
      bgTop: '#070b1f',
      bgMid: '#1e1b4b',
      bgBot: '#4c1d95',
      glow: '#38bdf8',
      accentA: '#22d3ee',
      accentB: '#f472b6',
      isLight: false,
      isSketch: false,
    };
  }
  if (s.includes('anime') || pLower.includes('anime') || pLower.includes('sakura') || pLower.includes('cherry blossom')) {
    return {
      bgTop: '#312e81',
      bgMid: '#be185d',
      bgBot: '#fb923c',
      glow: '#fde68a',
      accentA: '#f9a8d4',
      accentB: '#fde047',
      isLight: false,
      isSketch: false,
    };
  }
  if (s.includes('fantasy') || pLower.includes('fantasy') || pLower.includes('castle') || pLower.includes('magic')) {
    return {
      bgTop: '#17153b',
      bgMid: '#2e236c',
      bgBot: '#6b21a8',
      glow: '#fcd34d',
      accentA: '#f59e0b',
      accentB: '#67e8f9',
      isLight: false,
      isSketch: false,
    };
  }
  if (s.includes('oil') || pLower.includes('oil paint')) {
    return {
      bgTop: '#1c1917',
      bgMid: '#3b2517',
      bgBot: '#7c2d12',
      glow: '#f59e0b',
      accentA: '#fbbf24',
      accentB: '#fb7185',
      isLight: false,
      isSketch: false,
    };
  }
  if (s.includes('3d') || pLower.includes('3d') || pLower.includes('pixar')) {
    return {
      bgTop: '#0f172a',
      bgMid: '#1e3a5f',
      bgBot: '#0e7490',
      glow: '#67e8f9',
      accentA: '#38bdf8',
      accentB: '#fbbf24',
      isLight: false,
      isSketch: false,
    };
  }
  // Warm vibrant editorial default
  return {
    bgTop: '#0f172a',
    bgMid: '#2d1b4e',
    bgBot: '#134e4a',
    glow: '#fde68a',
    accentA: '#fbbf24',
    accentB: '#34d399',
    isLight: false,
    isSketch: false,
  };
}

function wrapScene(w: number, h: number, pal: StylePalette, inner: string, rand: () => number): string {
  const dots: string[] = [];
  for (let i = 0; i < 36; i += 1) {
    const x = Math.round(rand() * w);
    const y = Math.round(rand() * h * 0.85);
    const r = (0.9 + rand() * 2.2).toFixed(1);
    const o = (pal.isLight ? 0.14 + rand() * 0.2 : 0.2 + rand() * 0.55).toFixed(2);
    dots.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${pal.isSketch ? '#64748b' : i % 2 === 0 ? '#ffffff' : pal.glow}" fill-opacity="${o}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <linearGradient id="sBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${pal.bgTop}"/>
      <stop offset="52%" stop-color="${pal.bgMid}"/>
      <stop offset="100%" stop-color="${pal.bgBot}"/>
    </linearGradient>
    <radialGradient id="sGlow" cx="50%" cy="46%" r="52%">
      <stop offset="0%" stop-color="${pal.glow}" stop-opacity="${pal.isLight ? '0.45' : '0.38'}"/>
      <stop offset="100%" stop-color="${pal.bgMid}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="sVig" cx="50%" cy="50%" r="72%">
      <stop offset="58%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="${pal.isLight ? '0.08' : '0.34'}"/>
    </radialGradient>
    <filter id="sBlur" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="8" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#sBg)"/>
  <rect width="${w}" height="${h}" fill="url(#sGlow)"/>
  ${dots.join('')}
  ${inner}
  <rect width="${w}" height="${h}" fill="url(#sVig)"/>
</svg>`;
}

/**
 * Returns a tailored subject SVG if the prompt names a recognizable subject, or null to let
 * scenic landscape generators handle pure scenery prompts.
 */
export function buildSubjectArtworkSvg(
  prompt: string,
  style: string,
  w: number,
  h: number
): string | null {
  const p = String(prompt || '').toLowerCase();
  const s = String(style || '').toLowerCase();
  const rand = createPrng(hashSeed(`${prompt}|${style}|${w}x${h}`));
  const cx = Math.round(w / 2);
  const cy = Math.round(h / 2);
  const unit = Math.min(w, h);
  const pal = resolveStylePalette(style, p);

  // 1. Minimalist Logo / Icon / Emblem
  if (s.includes('logo') || /\b(logo|emblem|monogram|badge icon|app icon)\b/.test(p)) {
    const r = Math.round(unit * 0.32);
    const hasSun = /\b(sun|dawn|sunrise|solar|gold)\b/.test(p);
    const hasMountain = /\b(mountain|peak|hik|camp|nature|alpine|trek)\b/.test(p);
    const hasWave = /\b(ocean|sea|wave|water|surf|flow)\b/.test(p);
    const innerMark = hasMountain
      ? `<circle cx="${cx}" cy="${cy - Math.round(r * 0.24)}" r="${Math.round(r * 0.22)}" fill="#fbbf24"/>
         <polygon points="${cx - Math.round(r * 0.62)},${cy + Math.round(r * 0.42)} ${cx - Math.round(r * 0.14)},${cy - Math.round(r * 0.18)} ${cx + Math.round(r * 0.24)},${cy + Math.round(r * 0.42)}" fill="#f8fafc"/>
         <polygon points="${cx - Math.round(r * 0.08)},${cy + Math.round(r * 0.42)} ${cx + Math.round(r * 0.28)},${cy - Math.round(r * 0.02)} ${cx + Math.round(r * 0.62)},${cy + Math.round(r * 0.42)}" fill="#38bdf8"/>`
      : hasWave
      ? `<path d="M ${cx - Math.round(r * 0.6)} ${cy + 10} Q ${cx - Math.round(r * 0.3)} ${cy - 42} ${cx} ${cy + 10} T ${cx + Math.round(r * 0.6)} ${cy + 10}" fill="none" stroke="#38bdf8" stroke-width="18" stroke-linecap="round"/>
         <path d="M ${cx - Math.round(r * 0.5)} ${cy + 44} Q ${cx - Math.round(r * 0.22)} ${cy + 4} ${cx + 8} ${cy + 44} T ${cx + Math.round(r * 0.52)} ${cy + 44}" fill="none" stroke="#a78bfa" stroke-width="12" stroke-linecap="round"/>`
      : `<polygon points="${cx},${cy - Math.round(r * 0.62)} ${cx + Math.round(r * 0.55)},${cy} ${cx},${cy + Math.round(r * 0.62)} ${cx - Math.round(r * 0.55)},${cy}" fill="none" stroke="${hasSun ? '#fbbf24' : '#38bdf8'}" stroke-width="16" stroke-linejoin="round"/>
         <circle cx="${cx}" cy="${cy}" r="${Math.round(r * 0.2)}" fill="#f8fafc"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <linearGradient id="lgBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0b1020"/>
      <stop offset="100%" stop-color="#17203a"/>
    </linearGradient>
    <linearGradient id="lgRing" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fde68a"/>
      <stop offset="50%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#a855f7"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#lgBg)"/>
  <circle cx="${cx}" cy="${cy}" r="${r + 22}" fill="none" stroke="url(#lgRing)" stroke-width="10"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="#111827" stroke="#ffffff" stroke-opacity="0.14" stroke-width="2"/>
  ${innerMark}
</svg>`;
  }

  // 2. Cat / Kitten (with optional sunglasses!)
  if (/\b(cat|kitten|kitty|neko)\b/.test(p)) {
    const sc = unit / 540;
    const sunglasses = /\b(sunglass|glass|shades|cool)\b/.test(p);
    const fur = p.includes('black')
      ? '#1e293b'
      : p.includes('white')
      ? '#f1f5f9'
      : p.includes('orange') || p.includes('ginger')
      ? '#f59e0b'
      : p.includes('gray') || p.includes('grey')
      ? '#94a3b8'
      : '#fb923c';
    const furDark = p.includes('white') ? '#cbd5e1' : p.includes('black') ? '#0f172a' : '#c2410c';
    return wrapScene(
      w,
      h,
      { ...pal, bgTop: pal.isSketch ? pal.bgTop : '#311042', bgMid: pal.isSketch ? pal.bgMid : '#5b21b6', bgBot: pal.isSketch ? pal.bgBot : '#db2777', glow: '#fde68a' },
      `<g transform="translate(${cx}, ${cy + Math.round(18 * sc)}) scale(${sc.toFixed(3)})">
    <circle cx="0" cy="-16" r="188" fill="#fef08a" fill-opacity="0.14"/>
    <ellipse cx="0" cy="185" rx="125" ry="18" fill="#000000" fill-opacity="0.28"/>
    <ellipse cx="0" cy="118" rx="92" ry="74" fill="${fur}" stroke="${furDark}" stroke-width="3"/>
    <path d="M -98 -68 L -116 -178 L -28 -122 Z" fill="${fur}" stroke="${furDark}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M 98 -68 L 116 -178 L 28 -122 Z" fill="${fur}" stroke="${furDark}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M -84 -86 L -94 -150 L -42 -118 Z" fill="#fda4af"/>
    <path d="M 84 -86 L 94 -150 L 42 -118 Z" fill="#fda4af"/>
    <ellipse cx="0" cy="-32" rx="118" ry="102" fill="${fur}" stroke="${furDark}" stroke-width="3"/>
    <ellipse cx="-24" cy="-118" rx="14" ry="8" fill="${furDark}" fill-opacity="0.45"/>
    <ellipse cx="0" cy="-120" rx="12" ry="7" fill="${furDark}" fill-opacity="0.45"/>
    <ellipse cx="24" cy="-118" rx="14" ry="8" fill="${furDark}" fill-opacity="0.45"/>
    ${
      sunglasses
        ? `<rect x="-86" y="-76" width="76" height="48" rx="14" fill="#0f172a" stroke="#f8fafc" stroke-width="3.5"/>
           <rect x="10" y="-76" width="76" height="48" rx="14" fill="#0f172a" stroke="#f8fafc" stroke-width="3.5"/>
           <line x1="-10" y1="-58" x2="10" y2="-58" stroke="#f8fafc" stroke-width="6"/>
           <line x1="-112" y1="-64" x2="-86" y2="-58" stroke="#f8fafc" stroke-width="4"/>
           <line x1="86" y1="-58" x2="112" y2="-64" stroke="#f8fafc" stroke-width="4"/>
           <polygon points="-76,-68 -48,-68 -66,-36 -78,-36" fill="#38bdf8" fill-opacity="0.65"/>
           <polygon points="20,-68 48,-68 30,-36 18,-36" fill="#f472b6" fill-opacity="0.65"/>`
        : `<ellipse cx="-44" cy="-48" rx="22" ry="24" fill="#0f172a"/>
           <ellipse cx="44" cy="-48" rx="22" ry="24" fill="#0f172a"/>
           <circle cx="-36" cy="-55" r="8" fill="#ffffff"/>
           <circle cx="52" cy="-55" r="8" fill="#ffffff"/>
           <circle cx="-50" cy="-40" r="3.5" fill="#ffffff" fill-opacity="0.8"/>
           <circle cx="38" cy="-40" r="3.5" fill="#ffffff" fill-opacity="0.8"/>`
    }
    <ellipse cx="-68" cy="-16" rx="18" ry="10" fill="#fb7185" fill-opacity="0.4"/>
    <ellipse cx="68" cy="-16" rx="18" ry="10" fill="#fb7185" fill-opacity="0.4"/>
    <polygon points="-14,-14 14,-14 0,2" fill="#f43f5e"/>
    <path d="M 0 2 Q -12 18 -26 10 M 0 2 Q 12 18 26 10" fill="none" stroke="#1e293b" stroke-width="4" stroke-linecap="round"/>
    <line x1="-142" y1="-16" x2="-88" y2="-10" stroke="#f8fafc" stroke-width="2.6" stroke-opacity="0.85" stroke-linecap="round"/>
    <line x1="-146" y1="6" x2="-90" y2="2" stroke="#f8fafc" stroke-width="2.6" stroke-opacity="0.85" stroke-linecap="round"/>
    <line x1="142" y1="-16" x2="88" y2="-10" stroke="#f8fafc" stroke-width="2.6" stroke-opacity="0.85" stroke-linecap="round"/>
    <line x1="146" y1="6" x2="90" y2="2" stroke="#f8fafc" stroke-width="2.6" stroke-opacity="0.85" stroke-linecap="round"/>
    <rect x="-56" y="54" width="112" height="18" rx="9" fill="#ef4444"/>
    <circle cx="0" cy="70" r="12" fill="#fbbf24" stroke="#b45309" stroke-width="2.5"/>
  </g>`,
      rand
    );
  }

  // 3. Dog / Puppy / Golden Retriever
  if (/\b(dog|puppy|pup|retriever|corgi|poodle|husky|labrador)\b/.test(p)) {
    const sc = unit / 540;
    const fur = p.includes('white') ? '#f8fafc' : p.includes('black') ? '#334155' : p.includes('brown') ? '#92400e' : '#eab308';
    const ear = p.includes('white') ? '#e2e8f0' : p.includes('black') ? '#0f172a' : '#b45309';
    return wrapScene(
      w,
      h,
      { ...pal, bgTop: '#0284c7', bgMid: '#38bdf8', bgBot: '#86efac', glow: '#fef08a' },
      `<ellipse cx="${cx}" cy="${Math.round(h * 0.92)}" rx="${Math.round(w * 0.72)}" ry="${Math.round(h * 0.24)}" fill="#22c55e" fill-opacity="0.72"/>
  <circle cx="${Math.round(w * 0.82)}" cy="${Math.round(h * 0.2)}" r="${Math.round(unit * 0.1)}" fill="#fef08a"/>
  <g transform="translate(${cx}, ${cy + Math.round(14 * sc)}) scale(${sc.toFixed(3)})">
    <ellipse cx="0" cy="182" rx="135" ry="20" fill="#14532d" fill-opacity="0.32"/>
    <ellipse cx="0" cy="122" rx="102" ry="70" fill="${fur}"/>
    <ellipse cx="-116" cy="-12" rx="38" ry="86" transform="rotate(14 -116 -12)" fill="${ear}"/>
    <ellipse cx="116" cy="-12" rx="38" ry="86" transform="rotate(-14 116 -12)" fill="${ear}"/>
    <ellipse cx="0" cy="-34" rx="112" ry="102" fill="${fur}"/>
    <ellipse cx="0" cy="10" rx="56" ry="44" fill="#fef3c7"/>
    <circle cx="-42" cy="-56" r="18" fill="#1e293b"/>
    <circle cx="42" cy="-56" r="18" fill="#1e293b"/>
    <circle cx="-36" cy="-62" r="6" fill="#ffffff"/>
    <circle cx="48" cy="-62" r="6" fill="#ffffff"/>
    <ellipse cx="0" cy="-8" rx="22" ry="15" fill="#0f172a"/>
    <ellipse cx="-6" cy="-13" rx="6" ry="3.5" fill="#64748b"/>
    <path d="M -28 20 Q 0 42 28 20" fill="none" stroke="#1e293b" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M -12 30 Q 0 64 12 30 Z" fill="#fb7185"/>
    <rect x="-58" y="64" width="116" height="18" rx="9" fill="#0284c7"/>
    <circle cx="0" cy="80" r="11" fill="#fde047"/>
  </g>`,
      rand
    );
  }

  // 4. Robot / AI Bot / Android
  if (/\b(robot|bot|android|cyborg|mech)\b/.test(p)) {
    const sc = unit / 540;
    const hasCoffee = /\b(coffee|tea|chai|cup|mug)\b/.test(p);
    return wrapScene(
      w,
      h,
      { ...pal, bgTop: '#0f172a', bgMid: '#1e3a8a', bgBot: '#0e7490', glow: '#67e8f9' },
      `<g transform="translate(${cx}, ${cy + Math.round(18 * sc)}) scale(${sc.toFixed(3)})">
    <ellipse cx="0" cy="186" rx="135" ry="20" fill="#000000" fill-opacity="0.35"/>
    <line x1="0" y1="-130" x2="0" y2="-178" stroke="#94a3b8" stroke-width="8" stroke-linecap="round"/>
    <circle cx="0" cy="-188" r="15" fill="#38bdf8" filter="url(#sBlur)"/>
    <rect x="-126" y="-64" width="24" height="58" rx="12" fill="#64748b"/>
    <rect x="102" y="-64" width="24" height="58" rx="12" fill="#64748b"/>
    <rect x="-106" y="-128" width="212" height="154" rx="44" fill="#e2e8f0" stroke="#94a3b8" stroke-width="4"/>
    <rect x="-82" y="-98" width="164" height="86" rx="28" fill="#0f172a"/>
    <circle cx="-36" cy="-55" r="19" fill="#38bdf8" filter="url(#sBlur)"/>
    <circle cx="36" cy="-55" r="19" fill="#38bdf8" filter="url(#sBlur)"/>
    <circle cx="-30" cy="-61" r="6" fill="#ffffff"/>
    <circle cx="42" cy="-61" r="6" fill="#ffffff"/>
    <path d="M -26 -24 Q 0 -8 26 -24" fill="none" stroke="#67e8f9" stroke-width="5" stroke-linecap="round"/>
    <rect x="-78" y="42" width="156" height="118" rx="34" fill="#cbd5e1" stroke="#64748b" stroke-width="4"/>
    <circle cx="0" cy="96" r="24" fill="#0ea5e9" filter="url(#sBlur)"/>
    <circle cx="0" cy="96" r="12" fill="#e0f2fe"/>
    ${
      hasCoffee
        ? `<rect x="86" y="76" width="54" height="56" rx="10" fill="#fef3c7" stroke="#d97706" stroke-width="3"/>
           <path d="M 140 88 C 162 88, 162 118, 140 118" fill="none" stroke="#fef3c7" stroke-width="7"/>
           <path d="M 102 64 Q 94 46 106 32" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-opacity="0.7" stroke-linecap="round"/>
           <path d="M 122 64 Q 114 44 126 28" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-opacity="0.7" stroke-linecap="round"/>`
        : ''
    }
  </g>`,
      rand
    );
  }

  // 5. Coffee / Masala Chai / Tea Cup
  if (/\b(chai|coffee|tea|latte|espresso|matcha|cocoa|cup|mug)\b/.test(p)) {
    const sc = unit / 540;
    const isRain = /\brain|monsoon|storm\b/.test(p);
    const rainLines = isRain
      ? Array.from({ length: 28 }).map(() => {
          const rx = Math.round(rand() * w);
          const ry = Math.round(rand() * h * 0.72);
          return `<line x1="${rx}" y1="${ry}" x2="${rx - 8}" y2="${ry + 28}" stroke="#bae6fd" stroke-width="1.6" stroke-opacity="0.35" stroke-linecap="round"/>`;
        }).join('')
      : '';
    return wrapScene(
      w,
      h,
      { ...pal, bgTop: '#1c1917', bgMid: isRain ? '#1e3a4c' : '#451a03', bgBot: '#0f172a', glow: '#fbbf24' },
      `${rainLines}
  <rect x="0" y="${Math.round(h * 0.72)}" width="${w}" height="${Math.round(h * 0.28)}" fill="#291d16"/>
  <g transform="translate(${cx}, ${cy + Math.round(28 * sc)}) scale(${sc.toFixed(3)})">
    <ellipse cx="0" cy="112" rx="158" ry="30" fill="#e7e5e4"/>
    <ellipse cx="0" cy="108" rx="116" ry="20" fill="#a8a29e" fill-opacity="0.4"/>
    <path d="M 96 -14 C 158 -14, 158 68, 86 68" fill="none" stroke="#fef3c7" stroke-width="18" stroke-linecap="round"/>
    <path d="M -98 -30 L 98 -30 L 76 92 C 70 112, -70 112, -76 92 Z" fill="#fef3c7"/>
    <ellipse cx="0" cy="-30" rx="98" ry="24" fill="#d6d3d1"/>
    <ellipse cx="0" cy="-28" rx="84" ry="18" fill="#78350f"/>
    <ellipse cx="-18" cy="-32" rx="28" ry="5" fill="#fde68a" fill-opacity="0.32"/>
    <path d="M -32 -66 Q -56 -110 -22 -148 T -28 -206" fill="none" stroke="#fef3c7" stroke-width="8" stroke-opacity="0.55" stroke-linecap="round"/>
    <path d="M 10 -66 Q 36 -112 4 -150 T 12 -210" fill="none" stroke="#fef3c7" stroke-width="7" stroke-opacity="0.48" stroke-linecap="round"/>
    <path d="M 48 -62 Q 26 -98 54 -134" fill="none" stroke="#fef3c7" stroke-width="5.5" stroke-opacity="0.4" stroke-linecap="round"/>
  </g>`,
      rand
    );
  }

  // 6. Sports Car / Car / Vehicle on scenic road
  if (/\b(car|ferrari|lamborghini|porsche|sports car|supercar|sedan|suv|bike|motorcycle)\b/.test(p)) {
    const sc = unit / 540;
    const body = p.includes('blue') ? '#2563eb' : p.includes('black') ? '#1e293b' : p.includes('yellow') ? '#eab308' : p.includes('green') ? '#16a34a' : '#ef4444';
    const bodyDark = p.includes('blue') ? '#1e3a8a' : p.includes('black') ? '#020617' : p.includes('yellow') ? '#a16207' : '#991b1b';
    const hy = Math.round(h * 0.66);
    return wrapScene(
      w,
      h,
      { ...pal, bgTop: '#1e1b4b', bgMid: '#9d174d', bgBot: '#fb923c', glow: '#fde047' },
      `<circle cx="${cx}" cy="${Math.round(hy - unit * 0.14)}" r="${Math.round(unit * 0.18)}" fill="#fde047" fill-opacity="0.88"/>
  <path d="M 0 ${hy} L ${Math.round(w * 0.22)} ${Math.round(h * 0.42)} L ${Math.round(w * 0.46)} ${hy} L ${Math.round(w * 0.72)} ${Math.round(h * 0.46)} L ${w} ${hy} Z" fill="#1e1b4b" fill-opacity="0.85"/>
  <rect x="0" y="${hy}" width="${w}" height="${h - hy}" fill="#0f172a"/>
  <polygon points="${cx - 60},${hy} ${cx + 60},${hy} ${w},${h} 0,${h}" fill="#1e293b"/>
  <line x1="${cx}" y1="${hy}" x2="${cx}" y2="${h}" stroke="#fde047" stroke-width="5" stroke-dasharray="18 16" stroke-opacity="0.65"/>
  <g transform="translate(${cx}, ${Math.round(hy + 42 * sc)}) scale(${sc.toFixed(3)})">
    <ellipse cx="0" cy="54" rx="220" ry="22" fill="#000000" fill-opacity="0.5"/>
    <path d="M -204 28 L -196 -14 Q -174 -36 -110 -38 L -52 -88 Q 20 -96 92 -82 L 154 -34 Q 198 -28 206 4 L 204 34 L -204 34 Z" fill="${body}" stroke="${bodyDark}" stroke-width="3"/>
    <path d="M -88 -34 L -40 -76 Q 22 -82 78 -72 L 122 -34 Z" fill="#0f172a"/>
    <line x1="-18" y1="-74" x2="10" y2="-34" stroke="#38bdf8" stroke-width="4" stroke-opacity="0.45"/>
    <ellipse cx="192" cy="-6" rx="18" ry="9" fill="#fef08a" filter="url(#sBlur)"/>
    <ellipse cx="-196" cy="-8" rx="12" ry="8" fill="#fca5a5" filter="url(#sBlur)"/>
    <circle cx="-116" cy="36" r="42" fill="#0f172a" stroke="#475569" stroke-width="8"/>
    <circle cx="-116" cy="36" r="18" fill="#e2e8f0"/>
    <circle cx="116" cy="36" r="42" fill="#0f172a" stroke="#475569" stroke-width="8"/>
    <circle cx="116" cy="36" r="18" fill="#e2e8f0"/>
  </g>`,
      rand
    );
  }

  // 7. Fantasy Castle / Palace
  if (/\b(castle|palace|kingdom|fort|citadel|tower)\b/.test(p) && !/\b(cyber|neon|mumbai|tokyo|skyline)\b/.test(p)) {
    const sc = unit / 540;
    return wrapScene(
      w,
      h,
      { ...pal, bgTop: '#1e1b4b', bgMid: '#6d28d9', bgBot: '#f59e0b', glow: '#fef08a' },
      `<ellipse cx="${Math.round(w * 0.2)}" cy="${Math.round(h * 0.78)}" rx="${Math.round(w * 0.28)}" ry="48" fill="#f8fafc" fill-opacity="0.28"/>
  <ellipse cx="${Math.round(w * 0.82)}" cy="${Math.round(h * 0.8)}" rx="${Math.round(w * 0.3)}" ry="52" fill="#fef3c7" fill-opacity="0.28"/>
  <g transform="translate(${cx}, ${cy + Math.round(28 * sc)}) scale(${sc.toFixed(3)})">
    <rect x="-132" y="-20" width="264" height="175" rx="8" fill="#312e81"/>
    <rect x="-42" y="-128" width="84" height="280" fill="#4338ca"/>
    <polygon points="0,-212 -52,-126 52,-126" fill="#f59e0b"/>
    <rect x="-148" y="-76" width="54" height="228" fill="#4338ca"/>
    <polygon points="-121,-148 -156,-74 -86,-74" fill="#f472b6"/>
    <rect x="94" y="-76" width="54" height="228" fill="#4338ca"/>
    <polygon points="121,-148 86,-74 156,-74" fill="#f472b6"/>
    <path d="M -32 155 L -32 82 A 32 32 0 0 1 32 82 L 32 155 Z" fill="#fef08a" filter="url(#sBlur)"/>
    <rect x="-12" y="-88" width="24" height="36" rx="12" fill="#fef08a"/>
    <rect x="-132" y="-44" width="20" height="28" rx="10" fill="#fef08a"/>
    <rect x="112" y="-44" width="20" height="28" rx="10" fill="#fef08a"/>
    <ellipse cx="0" cy="158" rx="220" ry="34" fill="#f8fafc" fill-opacity="0.82"/>
  </g>`,
      rand
    );
  }

  // 8. Astronaut / Rocket
  if (/\b(astronaut|rocket|spaceship|mars|moonwalk)\b/.test(p)) {
    const sc = unit / 540;
    const isRocket = /\brocket|spaceship\b/.test(p);
    return wrapScene(
      w,
      h,
      { ...pal, bgTop: '#020617', bgMid: '#1e1b4b', bgBot: '#7c2d12', glow: '#38bdf8' },
      `<circle cx="${Math.round(w * 0.78)}" cy="${Math.round(h * 0.24)}" r="${Math.round(unit * 0.1)}" fill="#60a5fa"/>
  <path d="M 0 ${Math.round(h * 0.8)} Q ${cx} ${Math.round(h * 0.68)} ${w} ${Math.round(h * 0.84)} L ${w} ${h} L 0 ${h} Z" fill="#9a3412"/>
  <g transform="translate(${cx}, ${cy}) scale(${sc.toFixed(3)})">
    ${
      isRocket
        ? `<path d="M 0 -175 C 58 -108, 66 -12, 54 92 L -54 92 C -66 -12, -58 -108, 0 -175 Z" fill="#f8fafc"/>
           <path d="M -54 44 L -102 112 L -46 98 Z" fill="#ef4444"/>
           <path d="M 54 44 L 102 112 L 46 98 Z" fill="#ef4444"/>
           <circle cx="0" cy="-42" r="28" fill="#38bdf8" stroke="#475569" stroke-width="6"/>
           <polygon points="-32,96 32,96 0,204" fill="#fbbf24" filter="url(#sBlur)"/>
           <polygon points="-16,96 16,96 0,164" fill="#fef9c3"/>`
        : `<ellipse cx="0" cy="112" rx="96" ry="86" fill="#f8fafc"/>
           <circle cx="0" cy="-28" r="96" fill="#f8fafc"/>
           <ellipse cx="0" cy="-26" rx="70" ry="56" fill="#0f172a" stroke="#38bdf8" stroke-width="4"/>
           <ellipse cx="-24" cy="-42" rx="22" ry="11" transform="rotate(-24 -24 -42)" fill="#60a5fa" fill-opacity="0.72"/>
           <circle cx="24" cy="-14" r="10" fill="#34d399" fill-opacity="0.8"/>
           <rect x="-32" y="76" width="64" height="44" rx="12" fill="#cbd5e1"/>
           <circle cx="-14" cy="98" r="6" fill="#ef4444"/>
           <circle cx="14" cy="98" r="6" fill="#22c55e"/>`
    }
  </g>`,
      rand
    );
  }

  // 9. Birthday Cake / Dessert
  if (/\b(cake|cupcake|dessert|pastry)\b/.test(p)) {
    const sc = unit / 540;
    return wrapScene(
      w,
      h,
      { ...pal, bgTop: '#2e1038', bgMid: '#6b215e', bgBot: '#1f1030', glow: '#fde68a' },
      `<g transform="translate(${cx}, ${cy + Math.round(28 * sc)}) scale(${sc.toFixed(3)})">
    <ellipse cx="0" cy="134" rx="178" ry="26" fill="#f8fafc"/>
    <rect x="-128" y="34" width="256" height="96" rx="20" fill="#f472b6"/>
    <rect x="-92" y="-44" width="184" height="82" rx="18" fill="#fef3c7"/>
    <path d="M -92 -28 Q -64 -2 -36 -28 T 20 -28 T 92 -28 L 92 -44 Q 92 -58 76 -58 L -76 -58 Q -92 -58 -92 -44 Z" fill="#fb7185"/>
    <rect x="-46" y="-114" width="14" height="58" rx="4" fill="#38bdf8"/>
    <rect x="-7" y="-126" width="14" height="70" rx="4" fill="#a855f7"/>
    <rect x="32" y="-114" width="14" height="58" rx="4" fill="#34d399"/>
    <ellipse cx="-39" cy="-126" rx="9" ry="15" fill="#fde047" filter="url(#sBlur)"/>
    <ellipse cx="0" cy="-138" rx="10" ry="16" fill="#fde047" filter="url(#sBlur)"/>
    <ellipse cx="39" cy="-126" rx="9" ry="15" fill="#fde047" filter="url(#sBlur)"/>
  </g>`,
      rand
    );
  }

  // 10. Floral / Sakura / Cherry Blossom / Heart
  if (/\b(sakura|cherry blossom|rose|lotus|tulip|sunflower|bouquet)\b/.test(p)) {
    const sc = unit / 540;
    const petalColor = p.includes('sunflower') ? '#fbbf24' : p.includes('rose') ? '#f43f5e' : '#f9a8d4';
    const centerColor = p.includes('sunflower') ? '#451a03' : '#fde047';
    const petals: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      const ang = i * 45;
      petals.push(`<ellipse cx="0" cy="-76" rx="34" ry="62" transform="rotate(${ang})" fill="${petalColor}" fill-opacity="0.88" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1.5"/>`);
    }
    return wrapScene(
      w,
      h,
      { ...pal, bgTop: pal.isLight ? '#fdf2f8' : '#311042', bgMid: pal.isLight ? '#fce7f3' : '#6b215e', bgBot: pal.isLight ? '#ede9fe' : '#1e1b4b', glow: '#fde68a' },
      `<g transform="translate(${cx}, ${cy}) scale(${sc.toFixed(3)})">
    <ellipse cx="-92" cy="110" rx="54" ry="22" transform="rotate(-32 -92 110)" fill="#10b981" fill-opacity="0.72"/>
    <ellipse cx="92" cy="110" rx="54" ry="22" transform="rotate(32 92 110)" fill="#10b981" fill-opacity="0.72"/>
    ${petals.join('')}
    <circle cx="0" cy="0" r="34" fill="${centerColor}"/>
  </g>`,
      rand
    );
  }

  return null;
}
