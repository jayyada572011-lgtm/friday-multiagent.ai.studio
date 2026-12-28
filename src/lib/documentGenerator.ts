import type { GroundingSource } from '../data/fridayData';
import { safeExternalUrl } from './safeUrl';
import {
  deriveSmartWorkspaceTitle,
  extractSheetRowsFromMarkdown,
  stripMarkdownForDoc,
} from './workspaceExport';

export type DeckThemeId = 'midnight' | 'indigo' | 'minimal';

export interface StructuredSlide {
  heading: string;
  subtitle?: string;
  bullets: string[];
  table?: string[][];
  takeaway?: string;
}

export interface DocumentExportOptions {
  promptText?: string;
  answerText: string;
  title?: string;
  subtitle?: string;
  sources?: GroundingSource[];
  theme?: DeckThemeId;
}

interface SlideThemePalette {
  bg: string;
  coverBg: string;
  accent: string;
  accentSoft: string;
  titleColor: string;
  bodyColor: string;
  mutedColor: string;
  tableHeaderBg: string;
  tableStripeBg: string;
  borderColor: string;
  isDark: boolean;
}

const DECK_THEMES: Record<DeckThemeId, SlideThemePalette> = {
  midnight: {
    bg: 'F8FAFC',
    coverBg: '0B1220',
    accent: '0EA5E9',
    accentSoft: 'E0F2FE',
    titleColor: '0F172A',
    bodyColor: '334155',
    mutedColor: '64748B',
    tableHeaderBg: '0F172A',
    tableStripeBg: 'F1F5F9',
    borderColor: 'CBD5E1',
    isDark: false,
  },
  indigo: {
    bg: 'FFFFFF',
    coverBg: '1E1B4B',
    accent: '4F46E5',
    accentSoft: 'EEF2FF',
    titleColor: '1E1B4B',
    bodyColor: '334155',
    mutedColor: '64748B',
    tableHeaderBg: '312E81',
    tableStripeBg: 'F5F3FF',
    borderColor: 'C7D2FE',
    isDark: false,
  },
  minimal: {
    bg: 'FFFFFF',
    coverBg: '111827',
    accent: '0891B2',
    accentSoft: 'ECFEFF',
    titleColor: '111827',
    bodyColor: '374151',
    mutedColor: '6B7280',
    tableHeaderBg: '111827',
    tableStripeBg: 'F9FAFB',
    borderColor: 'D1D5DB',
    isDark: false,
  },
};

function sanitizeFilename(raw: string, ext: string): string {
  const clean = String(raw || 'Friday-Document')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  return `${clean || 'Friday-Document'}.${ext}`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function cleanInlineMarkdown(text: string): string {
  return String(text || '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizePdfText(text: string): string {
  return cleanInlineMarkdown(text)
    .replace(/₹/g, 'INR ')
    .replace(/€/g, 'EUR ')
    .replace(/£/g, 'GBP ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, ' - ')
    .replace(/…/g, '...')
    .replace(/•/g, '-')
    .replace(/→/g, '->')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseMarkdownTable(lines: string[]): string[][] | undefined {
  const rows: string[][] = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t.startsWith('|') || !t.endsWith('|')) continue;
    if (/^\|[\s:|-]+\|$/.test(t)) continue;
    const cells = t
      .slice(1, -1)
      .split('|')
      .map((c) => cleanInlineMarkdown(c).slice(0, 180));
    if (cells.length >= 2) rows.push(cells);
  }
  return rows.length >= 2 ? rows : undefined;
}

/**
 * Turns any Markdown answer or structured deck response into clean,
 * boardroom-ready slides (with headings, bullets, optional tables, and takeaways).
 */
export function parseStructuredDeck(
  promptText: string,
  answerText: string,
  explicitTitle?: string
): { title: string; subtitle: string; slides: StructuredSlide[] } {
  const raw = String(answerText || '').replace(/\r\n/g, '\n').trim();
  const baseTitle =
    explicitTitle?.trim() ||
    cleanInlineMarkdown(raw.match(/^#\s+(.+)$/m)?.[1] || '') ||
    deriveSmartWorkspaceTitle(promptText, raw);

  const lines = raw.split('\n');
  const slides: StructuredSlide[] = [];
  let currentHeading = '';
  let currentLines: string[] = [];

  const flushSection = () => {
    if (!currentHeading && currentLines.length === 0) return;

    const tableLines: string[] = [];
    const bullets: string[] = [];
    let takeaway = '';

    for (const ln of currentLines) {
      const trimmed = ln.trim();
      if (!trimmed || /^---+$/.test(trimmed)) continue;
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        tableLines.push(trimmed);
        continue;
      }
      if (/^>?\s*\*\*(?:key\s+)?takeaway|speaker\s+note|bottom\s+line/i.test(trimmed)) {
        takeaway = cleanInlineMarkdown(trimmed.replace(/^>\s*/, '').replace(/^[^:]+:\s*/i, '')).slice(0, 220);
        continue;
      }
      const cleaned = cleanInlineMarkdown(
        trimmed.replace(/^[-*•]\s+/, '').replace(/^\d+[.)]\s+/, '').replace(/^>\s*/, '')
      );
      if (cleaned) bullets.push(cleaned.slice(0, 260));
    }

    const table = parseMarkdownTable(tableLines);
    const cleanHeading = cleanInlineMarkdown(
      currentHeading.replace(/^slide\s*\d+\s*[:—–-]\s*/i, '')
    ).slice(0, 90);

    // Avoid duplicating the cover title as an empty first slide
    if (bullets.length === 0 && !table && !takeaway) {
      currentHeading = '';
      currentLines = [];
      return;
    }

    // Split overly long bullet lists across continuation slides so text stays legible
    if (bullets.length > 6 && !table) {
      for (let i = 0; i < bullets.length; i += 5) {
        slides.push({
          heading: i === 0 ? cleanHeading || baseTitle : `${cleanHeading || baseTitle} (${Math.floor(i / 5) + 1})`,
          bullets: bullets.slice(i, i + 5),
          takeaway: i + 5 >= bullets.length ? takeaway : undefined,
        });
      }
    } else {
      slides.push({
        heading: cleanHeading || baseTitle,
        bullets: bullets.slice(0, table ? 3 : 6),
        table: table ? table.slice(0, 7) : undefined,
        takeaway: takeaway || undefined,
      });
    }

    currentHeading = '';
    currentLines = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^#\s+/.test(trimmed) && !/^##/.test(trimmed)) {
      flushSection();
      continue;
    }
    const headingMatch = trimmed.match(/^#{2,3}\s+(.+)$/);
    if (headingMatch) {
      flushSection();
      currentHeading = headingMatch[1].trim();
      continue;
    }
    currentLines.push(line);
  }
  flushSection();

  if (slides.length === 0) {
    const plain = stripMarkdownForDoc(raw);
    const sentences = plain
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const groupSize = 4;
    for (let i = 0; i < sentences.length; i += groupSize) {
      slides.push({
        heading: i === 0 ? 'Overview' : `Key Insights (${Math.floor(i / groupSize) + 1})`,
        bullets: sentences.slice(i, i + groupSize).map((s) => s.slice(0, 240)),
      });
    }
  }

  const finalSlides = slides.slice(0, 12);
  const subtitle =
    finalSlides[0]?.bullets[0]?.slice(0, 110) ||
    `Prepared with Friday · ${new Date().toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })}`;

  return {
    title: baseTitle.slice(0, 90),
    subtitle: cleanInlineMarkdown(subtitle),
    slides: finalSlides,
  };
}

/**
 * Generates and downloads a real PowerPoint (.pptx) presentation using pptxgenjs.
 */
export async function downloadPowerPointPptx(opts: DocumentExportOptions): Promise<string> {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const deck = parseStructuredDeck(opts.promptText || '', opts.answerText, opts.title);
  const theme = DECK_THEMES[opts.theme || 'midnight'];
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5 in
  pptx.author = 'Friday Assistant';
  pptx.title = deck.title;
  pptx.subject = deck.subtitle;

  const dateLabel = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // 1. Cover Slide
  const cover = pptx.addSlide();
  cover.background = { color: theme.coverBg };
  cover.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.22,
    h: 7.5,
    fill: { color: theme.accent },
    line: { color: theme.accent },
  });
  cover.addShape(pptx.ShapeType.rect, {
    x: 0.9,
    y: 1.9,
    w: 1.1,
    h: 0.08,
    fill: { color: theme.accent },
    line: { color: theme.accent },
  });
  cover.addText('EXECUTIVE PRESENTATION', {
    x: 0.9,
    y: 2.15,
    w: 10.5,
    h: 0.35,
    fontSize: 11,
    bold: true,
    color: theme.accent,
    charSpacing: 3,
    fontFace: 'Calibri',
  });
  cover.addText(deck.title, {
    x: 0.9,
    y: 2.55,
    w: 11.2,
    h: 1.65,
    fontSize: 38,
    bold: true,
    color: 'FFFFFF',
    fontFace: 'Calibri',
    valign: 'top',
    wrap: true,
  });
  cover.addText(opts.subtitle || deck.subtitle, {
    x: 0.9,
    y: 4.35,
    w: 10.5,
    h: 0.9,
    fontSize: 16,
    color: 'CBD5E1',
    fontFace: 'Calibri',
    wrap: true,
  });
  cover.addText(dateLabel, {
    x: 0.9,
    y: 6.65,
    w: 5.5,
    h: 0.35,
    fontSize: 11,
    color: '94A3B8',
    fontFace: 'Calibri',
  });

  // 2. Content Slides
  const totalSlides = deck.slides.length + (opts.sources && opts.sources.length > 0 ? 2 : 1);
  deck.slides.forEach((s, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: theme.bg };

    // Top accent bar
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.33,
      h: 0.08,
      fill: { color: theme.accent },
      line: { color: theme.accent },
    });

    // Slide kicker
    slide.addText(`SECTION ${String(idx + 1).padStart(2, '0')}`, {
      x: 0.75,
      y: 0.42,
      w: 4,
      h: 0.25,
      fontSize: 9,
      bold: true,
      color: theme.accent,
      charSpacing: 2,
      fontFace: 'Calibri',
    });

    // Slide title
    slide.addText(s.heading, {
      x: 0.75,
      y: 0.68,
      w: 11.8,
      h: 0.72,
      fontSize: 25,
      bold: true,
      color: theme.titleColor,
      fontFace: 'Calibri',
      wrap: true,
    });

    // Subtle divider under title
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.75,
      y: 1.45,
      w: 11.83,
      h: 0.015,
      fill: { color: theme.borderColor },
      line: { color: theme.borderColor },
    });

    let cursorY = 1.72;

    if (s.bullets.length > 0) {
      const bulletItems = s.bullets.map((b) => ({
        text: b,
        options: {
          bullet: { code: '2022', color: theme.accent },
          fontSize: s.table ? 13 : 15,
          color: theme.bodyColor,
          fontFace: 'Calibri',
          breakLine: true,
          paraSpaceAfter: s.table ? 6 : 10,
        },
      }));
      const blockH = s.table ? Math.min(1.6, 0.48 * s.bullets.length + 0.2) : 4.4;
      slide.addText(bulletItems as any, {
        x: 0.85,
        y: cursorY,
        w: 11.6,
        h: blockH,
        valign: 'top',
      });
      cursorY += blockH + 0.22;
    }

    if (s.table && s.table.length >= 2) {
      const colCount = Math.max(...s.table.map((r) => r.length));
      const colW = 11.83 / colCount;
      const tableRows = s.table.map((row, rIdx) =>
        Array.from({ length: colCount }, (_, cIdx) => ({
          text: row[cIdx] || '',
          options: {
            fill: {
              color:
                rIdx === 0
                  ? theme.tableHeaderBg
                  : rIdx % 2 === 0
                  ? theme.tableStripeBg
                  : 'FFFFFF',
            },
            color: rIdx === 0 ? 'FFFFFF' : theme.bodyColor,
            bold: rIdx === 0 || cIdx === 0,
            fontSize: 11,
            fontFace: 'Calibri',
            margin: 6,
            valign: 'middle' as const,
            border: { type: 'solid' as const, pt: 0.5, color: theme.borderColor },
          },
        }))
      );
      const maxTableBottom = s.takeaway ? 5.9 : 6.82;
      const availH = Math.max(1.2, maxTableBottom - cursorY);
      const dynamicRowH = Math.min(0.44, Math.max(0.28, availH / s.table.length));
      slide.addTable(tableRows as any, {
        x: 0.75,
        y: cursorY,
        w: 11.83,
        colW: Array.from({ length: colCount }, () => colW),
        rowH: dynamicRowH,
      });
    }

    if (s.takeaway) {
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.75,
        y: 6.1,
        w: 11.83,
        h: 0.68,
        rectRadius: 0.08,
        fill: { color: theme.accentSoft },
        line: { color: theme.accent, width: 0.75 },
      });
      slide.addText(`KEY TAKEAWAY  ·  ${s.takeaway}`, {
        x: 0.95,
        y: 6.22,
        w: 11.4,
        h: 0.45,
        fontSize: 12,
        bold: true,
        color: theme.titleColor,
        fontFace: 'Calibri',
        valign: 'middle',
        wrap: true,
      });
    }

    // Footer
    slide.addText(deck.title, {
      x: 0.75,
      y: 7.05,
      w: 8.5,
      h: 0.28,
      fontSize: 9,
      color: theme.mutedColor,
      fontFace: 'Calibri',
    });
    slide.addText(`${idx + 2} / ${totalSlides}`, {
      x: 11.2,
      y: 7.05,
      w: 1.38,
      h: 0.28,
      fontSize: 9,
      color: theme.mutedColor,
      align: 'right',
      fontFace: 'Calibri',
    });
  });

  // 3. Optional Sources Slide
  const validSources = (opts.sources || [])
    .map((src) => ({ title: src.title, uri: safeExternalUrl(src.uri) }))
    .filter((s): s is { title: string; uri: string } => Boolean(s.uri))
    .slice(0, 8);

  if (validSources.length > 0) {
    const refSlide = pptx.addSlide();
    refSlide.background = { color: theme.bg };
    refSlide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.33,
      h: 0.08,
      fill: { color: theme.accent },
      line: { color: theme.accent },
    });
    refSlide.addText('REFERENCES & LIVE SOURCES', {
      x: 0.75,
      y: 0.6,
      w: 10,
      h: 0.6,
      fontSize: 22,
      bold: true,
      color: theme.titleColor,
      fontFace: 'Calibri',
    });
    refSlide.addText(
      validSources.map((src) => ({
        text: `${src.title || src.uri}\n${src.uri}`,
        options: {
          bullet: { code: '2022', color: theme.accent },
          fontSize: 11,
          color: theme.bodyColor,
          fontFace: 'Calibri',
          breakLine: true,
          paraSpaceAfter: 8,
        },
      })) as any,
      { x: 0.85, y: 1.45, w: 11.5, h: 5.1, valign: 'top' }
    );
    refSlide.addText(`${totalSlides} / ${totalSlides}`, {
      x: 11.2,
      y: 7.05,
      w: 1.38,
      h: 0.28,
      fontSize: 9,
      color: theme.mutedColor,
      align: 'right',
      fontFace: 'Calibri',
    });
  }

  const filename = sanitizeFilename(deck.title, 'pptx');
  await pptx.writeFile({ fileName: filename });
  return filename;
}

/**
 * Generates and downloads a professionally typeset PDF report using jsPDF.
 */
export async function downloadProfessionalPdf(opts: DocumentExportOptions): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const title =
    opts.title?.trim() ||
    cleanInlineMarkdown(String(opts.answerText || '').match(/^#\s+(.+)$/m)?.[1] || '') ||
    deriveSmartWorkspaceTitle(opts.promptText || '', opts.answerText);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 48;
  const maxW = pageW - marginX * 2;
  const bottomLimit = pageH - 54;

  const isIndigo = opts.theme === 'indigo';
  const headerRgb: [number, number, number] = isIndigo ? [30, 27, 75] : [11, 18, 32];
  const accentRgb: [number, number, number] = isIndigo ? [79, 70, 229] : [14, 165, 233];

  // Header Banner on Page 1
  doc.setFillColor(...headerRgb);
  doc.rect(0, 0, pageW, 118, 'F');
  doc.setFillColor(...accentRgb);
  doc.rect(0, 114, pageW, 4, 'F');

  doc.setTextColor(...accentRgb);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('EXECUTIVE BRIEF', marginX, 38);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  const titleLines = doc.splitTextToSize(sanitizePdfText(title) || 'Executive Report', maxW) as string[];
  doc.text(titleLines.slice(0, 2), marginX, 66);

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const dateStr = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  doc.text(`Prepared with Friday  ·  ${dateStr}`, marginX, 99);

  let y = 148;

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      doc.addPage();
      doc.setFillColor(...accentRgb);
      doc.rect(0, 0, pageW, 3, 'F');
      y = 48;
    }
  };

  const lines = String(opts.answerText || '').replace(/\r\n/g, '\n').split('\n');
  let tableBuf: string[] = [];

  const flushTable = () => {
    if (tableBuf.length < 2) {
      tableBuf = [];
      return;
    }
    const rows = parseMarkdownTable(tableBuf);
    tableBuf = [];
    if (!rows || rows.length === 0) return;
    const cols = Math.max(...rows.map((r) => r.length));
    const colW = maxW / cols;

    y += 4;
    rows.slice(0, 24).forEach((row, rIdx) => {
      const cellLines = Array.from({ length: cols }, (_, cIdx) =>
        doc.splitTextToSize(sanitizePdfText(String(row[cIdx] || '')), colW - 10) as string[]
      );
      const maxLineCount = Math.max(1, ...cellLines.map((cl) => cl.length));
      const rowH = Math.max(20, maxLineCount * 12.5 + 9);
      ensureSpace(rowH + 4);

      if (rIdx === 0) {
        doc.setFillColor(...headerRgb);
        doc.rect(marginX, y, maxW, rowH, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
      } else {
        if (rIdx % 2 === 0) {
          doc.setFillColor(241, 245, 249);
          doc.rect(marginX, y, maxW, rowH, 'F');
        }
        doc.setDrawColor(226, 232, 240);
        doc.rect(marginX, y, maxW, rowH, 'S');
        doc.setTextColor(30, 41, 59);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
      }

      cellLines.forEach((cl, cIdx) => {
        doc.text(cl, marginX + cIdx * colW + 5, y + 13);
      });
      y += rowH;
    });
    y += 10;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      tableBuf.push(trimmed);
      continue;
    }
    flushTable();

    if (!trimmed || /^---+$/.test(trimmed)) {
      y += 5;
      continue;
    }

    // Section Headings
    const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const text = sanitizePdfText(hMatch[2]);
      if (!text || (level === 1 && text.toLowerCase() === sanitizePdfText(title).toLowerCase())) continue;
      ensureSpace(34);
      y += level === 1 ? 10 : 8;
      doc.setFillColor(...accentRgb);
      doc.rect(marginX, y - 10, 3, level === 1 ? 16 : 13, 'F');
      doc.setTextColor(...headerRgb);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(level === 1 ? 14 : 12);
      const wrapped = doc.splitTextToSize(text, maxW - 12) as string[];
      doc.text(wrapped, marginX + 10, y);
      y += wrapped.length * (level === 1 ? 17 : 15) + 4;
      continue;
    }

    // Callout / blockquote / takeaway
    if (/^>/.test(trimmed)) {
      const note = sanitizePdfText(trimmed.replace(/^>\s*/, ''));
      if (!note) continue;
      const wrapped = doc.splitTextToSize(note, maxW - 22) as string[];
      const boxH = wrapped.length * 13.5 + 14;
      ensureSpace(boxH + 6);
      doc.setFillColor(240, 249, 255);
      doc.rect(marginX, y - 8, maxW, boxH, 'F');
      doc.setFillColor(...accentRgb);
      doc.rect(marginX, y - 8, 3, boxH, 'F');
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9.8);
      doc.text(wrapped, marginX + 12, y + 5);
      y += boxH + 6;
      continue;
    }

    // Bullet / numbered list
    const bulletMatch = trimmed.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
    if (bulletMatch) {
      const content = sanitizePdfText(bulletMatch[1]);
      if (!content) continue;
      const wrapped = doc.splitTextToSize(content, maxW - 16) as string[];
      ensureSpace(wrapped.length * 14 + 4);
      doc.setFillColor(...accentRgb);
      doc.circle(marginX + 5, y - 3, 2, 'F');
      doc.setTextColor(51, 65, 85);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.2);
      doc.text(wrapped, marginX + 14, y);
      y += wrapped.length * 14 + 3;
      continue;
    }

    // Regular paragraph
    const para = sanitizePdfText(trimmed);
    if (!para) continue;
    const wrapped = doc.splitTextToSize(para, maxW) as string[];
    ensureSpace(wrapped.length * 14.5 + 4);
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.3);
    doc.text(wrapped, marginX, y);
    y += wrapped.length * 14.5 + 5;
  }
  flushTable();

  // References section
  const validSources = (opts.sources || [])
    .map((src) => ({ title: src.title, uri: safeExternalUrl(src.uri) }))
    .filter((s): s is { title: string; uri: string } => Boolean(s.uri))
    .slice(0, 10);

  if (validSources.length > 0) {
    ensureSpace(46);
    y += 10;
    doc.setFillColor(...accentRgb);
    doc.rect(marginX, y - 10, 3, 13, 'F');
    doc.setTextColor(...headerRgb);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('References & Live Sources', marginX + 10, y);
    y += 18;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    validSources.forEach((src, i) => {
      const refLines = doc.splitTextToSize(
        `${i + 1}. ${sanitizePdfText(src.title || 'Source')} - ${src.uri}`,
        maxW
      ) as string[];
      ensureSpace(refLines.length * 12 + 4);
      doc.setTextColor(71, 85, 105);
      doc.text(refLines, marginX, y);
      y += refLines.length * 12 + 3;
    });
  }

  // Page numbers & footer on every page
  const pageCount = doc.getNumberOfPages();
  const safeFooterTitle = (sanitizePdfText(title) || 'Executive Report').slice(0, 68);
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageH - 36, pageW - marginX, pageH - 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(safeFooterTitle, marginX, pageH - 22);
    doc.text(`Page ${p} of ${pageCount}`, pageW - marginX, pageH - 22, { align: 'right' });
  }

  const filename = sanitizeFilename(title, 'pdf');
  doc.save(filename);
  return filename;
}

/**
 * Generates and downloads a styled Word / Google Docs compatible .doc file.
 */
export function downloadWordDocument(opts: DocumentExportOptions): string {
  const title =
    opts.title?.trim() || deriveSmartWorkspaceTitle(opts.promptText || '', opts.answerText);

  const escapeHtml = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const lines = String(opts.answerText || '').replace(/\r\n/g, '\n').split('\n');
  const htmlParts: string[] = [];
  let inList = false;
  let tableBuf: string[] = [];

  const closeList = () => {
    if (inList) {
      htmlParts.push('</ul>');
      inList = false;
    }
  };
  const flushTable = () => {
    if (tableBuf.length >= 2) {
      const rows = parseMarkdownTable(tableBuf);
      if (rows) {
        htmlParts.push(
          '<table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:10.5pt;">'
        );
        rows.forEach((r, idx) => {
          const tag = idx === 0 ? 'th' : 'td';
          const style =
            idx === 0
              ? 'background:#0f172a;color:#fff;font-weight:bold;padding:8px 10px;border:1px solid #cbd5e1;text-align:left;'
              : `background:${idx % 2 === 0 ? '#f8fafc' : '#ffffff'};padding:7px 10px;border:1px solid #cbd5e1;`;
          htmlParts.push(`<tr>${r.map((c) => `<${tag} style="${style}">${escapeHtml(c)}</${tag}>`).join('')}</tr>`);
        });
        htmlParts.push('</table>');
      }
    }
    tableBuf = [];
  };

  for (const raw of lines) {
    const t = raw.trim();
    if (t.startsWith('|') && t.endsWith('|')) {
      closeList();
      tableBuf.push(t);
      continue;
    }
    flushTable();
    if (!t) {
      closeList();
      continue;
    }
    const h = t.match(/^(#{1,3})\s+(.+)$/);
    if (h) {
      closeList();
      const lvl = h[1].length + 1;
      htmlParts.push(
        `<h${lvl} style="color:#0f172a;border-left:3px solid #0ea5e9;padding-left:10px;margin:18px 0 8px;">${escapeHtml(
          cleanInlineMarkdown(h[2])
        )}</h${lvl}>`
      );
      continue;
    }
    const b = t.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
    if (b) {
      if (!inList) {
        htmlParts.push('<ul style="margin:6px 0 12px 20px;">');
        inList = true;
      }
      htmlParts.push(`<li style="margin-bottom:5px;color:#334155;">${escapeHtml(cleanInlineMarkdown(b[1]))}</li>`);
      continue;
    }
    closeList();
    htmlParts.push(`<p style="margin:8px 0;color:#334155;line-height:1.55;">${escapeHtml(cleanInlineMarkdown(t))}</p>`);
  }
  closeList();
  flushTable();

  const validSources = (opts.sources || [])
    .map((s) => ({ title: s.title, uri: safeExternalUrl(s.uri) }))
    .filter((s): s is { title: string; uri: string } => Boolean(s.uri));
  if (validSources.length > 0) {
    htmlParts.push('<h2 style="color:#0f172a;border-left:3px solid #0ea5e9;padding-left:10px;margin:20px 0 8px;">References</h2><ul>');
    validSources.forEach((s) => {
      htmlParts.push(
        `<li style="font-size:9.5pt;color:#475569;"><a href="${escapeHtml(s.uri)}">${escapeHtml(
          s.title || s.uri
        )}</a></li>`
      );
    });
    htmlParts.push('</ul>');
  }

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(
    title
  )}</title></head><body style="font-family:Calibri,Arial,sans-serif;max-width:720px;margin:32px auto;color:#0f172a;">
  <div style="background:#0b1220;color:#fff;padding:22px 26px;border-bottom:4px solid #0ea5e9;margin-bottom:20px;">
    <div style="font-size:9pt;color:#38bdf8;letter-spacing:2px;font-weight:bold;">EXECUTIVE REPORT</div>
    <h1 style="margin:6px 0 4px;font-size:20pt;color:#fff;">${escapeHtml(title)}</h1>
    <div style="font-size:9.5pt;color:#cbd5e1;">Prepared with Friday · ${escapeHtml(
      new Date().toLocaleDateString()
    )}</div>
  </div>
  ${htmlParts.join('\n')}
  </body></html>`;

  const filename = sanitizeFilename(title, 'doc');
  triggerBlobDownload(new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' }), filename);
  return filename;
}

/**
 * Generates and downloads an Excel / Google Sheets compatible CSV spreadsheet (UTF-8 with BOM).
 */
export function downloadExcelCsv(opts: DocumentExportOptions): string {
  const title =
    opts.title?.trim() || deriveSmartWorkspaceTitle(opts.promptText || '', opts.answerText);
  const rows = extractSheetRowsFromMarkdown(opts.answerText);
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const safe = String(cell ?? '').replace(/"/g, '""');
          return /[",\n\r]/.test(safe) ? `"${safe}"` : safe;
        })
        .join(',')
    )
    .join('\r\n');
  const filename = sanitizeFilename(title, 'csv');
  triggerBlobDownload(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), filename);
  return filename;
}

/**
 * Downloads the raw executive report as a clean Markdown (.md) file.
 */
export function downloadMarkdownFile(opts: DocumentExportOptions): string {
  const title =
    opts.title?.trim() || deriveSmartWorkspaceTitle(opts.promptText || '', opts.answerText);
  const refs = (opts.sources || [])
    .map((s) => ({ title: s.title, uri: safeExternalUrl(s.uri) }))
    .filter((s): s is { title: string; uri: string } => Boolean(s.uri));
  const refSection =
    refs.length > 0
      ? `\n\n## References\n${refs.map((s) => `- [${s.title || s.uri}](${s.uri})`).join('\n')}`
      : '';
  const body = `# ${title}\n\n${opts.answerText.trim()}${refSection}\n`;
  const filename = sanitizeFilename(title, 'md');
  triggerBlobDownload(new Blob([body], { type: 'text/markdown;charset=utf-8' }), filename);
  return filename;
}
