import { sanitizeSvg } from './sanitizeSvg';

export type ShareTargetApp = 'whatsapp' | 'telegram' | 'email' | 'sms' | 'instagram';

export interface FallbackCardMeta {
  title?: string;
  caption?: string;
  occasion?: string;
  senderName?: string;
  themeId?: string;
  aspectRatio?: '1:1' | '9:16' | '16:9';
}

function parseSvgViewBox(svgCode: string): { w: number; h: number } {
  const vb = svgCode.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (vb) {
    const w = Math.max(200, Math.round(Number(vb[1]) || 800));
    const h = Math.max(200, Math.round(Number(vb[2]) || 800));
    return { w, h };
  }
  const wm = svgCode.match(/\bwidth=["'](\d+(?:\.\d+)?)/i);
  const hm = svgCode.match(/\bheight=["'](\d+(?:\.\d+)?)/i);
  if (wm && hm) {
    return {
      w: Math.max(200, Math.round(Number(wm[1]) || 800)),
      h: Math.max(200, Math.round(Number(hm[1]) || 800)),
    };
  }
  return { w: 800, h: 800 };
}

function ensureSvgDimensionsAndXmlns(rawSvg: string): { svg: string; w: number; h: number } {
  const safe = sanitizeSvg(rawSvg);
  const { w, h } = parseSvgViewBox(safe);
  let out = safe;
  if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(out)) {
    out = out.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/\bwidth\s*=/i.test(out.slice(0, 220))) {
    out = out.replace(/^<svg\b/i, `<svg width="${w}"`);
  }
  if (!/\bheight\s*=/i.test(out.slice(0, 240))) {
    out = out.replace(/^<svg\b/i, `<svg height="${h}"`);
  }
  return { svg: out, w, h };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    // Never set crossOrigin on data: or blob: URLs — strict browsers/WebViews can taint or fail them
    if (/^https?:\/\//i.test(src) && !src.startsWith(window.location.origin)) {
      el.crossOrigin = 'anonymous';
    }
    el.decoding = 'async';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not load image'));
    el.src = src;
  });
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob && blob.size > 0) resolve(blob);
      else reject(new Error('PNG export returned empty blob'));
    }, 'image/png');
  });
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = String(text || '').split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/**
 * Direct Canvas 2D fallback renderer so card PNG export ALWAYS succeeds
 * even in strict WebViews/iframes where SVG-to-Canvas loading is blocked.
 */
async function renderFallbackCardPngBlob(
  meta: FallbackCardMeta | undefined,
  w: number,
  h: number,
  scale: number
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.scale(scale, scale);

  const palettes: Record<string, { bg1: string; bg2: string; accent: string; title: string; body: string }> = {
    'rose-blush': { bg1: '#311022', bg2: '#1a0b19', accent: '#f472b6', title: '#fdf2f8', body: '#fbcfe8' },
    'midnight-neon': { bg1: '#0b1024', bg2: '#1e1136', accent: '#38bdf8', title: '#f8fafc', body: '#dbeafe' },
    'botanical-sage': { bg1: '#0d2219', bg2: '#163326', accent: '#34d399', title: '#ecfdf5', body: '#d1fae5' },
    'ocean-breeze': { bg1: '#082032', bg2: '#0f3c5c', accent: '#22d3ee', title: '#ecfeff', body: '#cffafe' },
    'minimal-cream': { bg1: '#f8f3e9', bg2: '#ede3d1', accent: '#b48a5a', title: '#1f1a14', body: '#43382c' },
    'festive-gold': { bg1: '#1f1609', bg2: '#3b240b', accent: '#fbbf24', title: '#fef3c7', body: '#fde68a' },
  };
  const pal = palettes[meta?.themeId || 'festive-gold'] || palettes['festive-gold'];

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, pal.bg1);
  grad.addColorStop(1, pal.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const pad = Math.round(Math.min(w, h) * 0.08);
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  ctx.textAlign = 'center';
  ctx.fillStyle = pal.accent;
  ctx.font = '700 18px sans-serif';
  ctx.fillText((meta?.occasion || 'WARM WISHES').toUpperCase(), w / 2, pad + 62);

  ctx.fillStyle = pal.title;
  ctx.font = '700 42px Georgia, serif';
  const titleLines = wrapCanvasText(ctx, meta?.title || 'Special Card', w - pad * 3.2).slice(0, 2);
  let y = h * 0.34;
  for (const line of titleLines) {
    ctx.fillText(line, w / 2, y);
    y += 52;
  }

  ctx.fillStyle = pal.accent;
  ctx.fillRect(w / 2 - 56, y - 16, 112, 3);
  y += 38;

  ctx.fillStyle = pal.body;
  ctx.font = '400 24px sans-serif';
  const bodyLines = wrapCanvasText(ctx, meta?.caption || '', w - pad * 3.2).slice(0, 8);
  for (const line of bodyLines) {
    if (line) ctx.fillText(line, w / 2, y);
    y += 36;
  }

  if (meta?.senderName) {
    ctx.fillStyle = pal.accent;
    ctx.font = 'italic 600 22px Georgia, serif';
    ctx.fillText(`— ${meta.senderName}`, w / 2, h - pad - 48);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '600 11px sans-serif';
  ctx.fillText('CREATED WITH FRIDAY IMAGE STUDIO', w / 2, h - pad - 18);

  return canvasToPngBlob(canvas);
}

/**
 * Renders an SVG string into a crisp high-resolution PNG Blob suitable for
 * WhatsApp, Instagram, Telegram, Gmail, SMS/MMS, and native Web Share API.
 * Uses data URL rasterization first (most reliable on Android WebView/iframes),
 * then Blob URL, then a direct Canvas 2D fallback renderer.
 */
export async function svgToPngBlob(
  svgCode: string,
  scale = 1.5,
  fallbackMeta?: FallbackCardMeta
): Promise<Blob> {
  const { svg, w, h } = ensureSvgDimensionsAndXmlns(svgCode);
  const outW = Math.round(w * scale);
  const outH = Math.round(h * scale);

  const drawImgToBlob = async (img: HTMLImageElement): Promise<Blob> => {
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0, outW, outH);
    return canvasToPngBlob(canvas);
  };

  // Attempt 1: UTF-8 SVG data URL (reliable in Android Chrome & sandboxed iframes)
  try {
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    const img = await loadImage(dataUrl);
    return await drawImgToBlob(img);
  } catch {}

  // Attempt 2: Blob object URL
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);
  try {
    const img = await loadImage(svgUrl);
    return await drawImgToBlob(img);
  } catch {
    // Attempt 3: Direct Canvas 2D fallback so PNG image export never fails silently
    return await renderFallbackCardPngBlob(fallbackMeta, w, h, scale);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export async function dataUrlToPngBlob(imageDataUrl: string): Promise<Blob> {
  try {
    const res = await fetch(imageDataUrl);
    const rawBlob = await res.blob();
    if (rawBlob.type === 'image/png' && rawBlob.size > 0) return rawBlob;
    const img = await loadImage(imageDataUrl);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width || 768;
    canvas.height = img.naturalHeight || img.height || 768;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawBlob;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await canvasToPngBlob(canvas);
  } catch {
    const res = await fetch(imageDataUrl);
    return await res.blob();
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        resolve(reader.result);
      } else {
        reject(new Error('Could not encode image data URL'));
      }
    };
    reader.onerror = () => reject(new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

async function compressBlobToDataUrl(blob: Blob, maxDim = 1280, maxChars = 1_800_000): Promise<{
  dataUrl: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
}> {
  const rawUrl = await blobToDataUrl(blob);
  if (rawUrl.length <= maxChars && /^data:image\/(png|jpeg|webp);base64,/.test(rawUrl)) {
    const mime = (rawUrl.match(/^data:(image\/(?:png|jpeg|webp));/)?.[1] || 'image/png') as
      | 'image/png'
      | 'image/jpeg'
      | 'image/webp';
    return { dataUrl: rawUrl, mimeType: mime };
  }

  const img = await loadImage(rawUrl);
  const srcW = img.naturalWidth || img.width || 800;
  const srcH = img.naturalHeight || img.height || 800;
  const ratio = Math.min(1, maxDim / Math.max(srcW, srcH));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(srcW * ratio));
  canvas.height = Math.max(1, Math.round(srcH * ratio));
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: rawUrl, mimeType: 'image/png' };
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  for (const quality of [0.88, 0.78, 0.66]) {
    const jpegUrl = canvas.toDataURL('image/jpeg', quality);
    if (jpegUrl.length <= maxChars) {
      return { dataUrl: jpegUrl, mimeType: 'image/jpeg' };
    }
  }
  return { dataUrl: canvas.toDataURL('image/jpeg', 0.6), mimeType: 'image/jpeg' };
}

export async function compressImageFileToDataUrl(
  file: File,
  maxDim = 1280,
  maxChars = 1_800_000
): Promise<{ dataUrl: string; mimeType: 'image/png' | 'image/jpeg' | 'image/webp' }> {
  return compressBlobToDataUrl(file, maxDim, maxChars);
}

export async function svgToPngDataUrl(
  svgCode: string,
  scale = 1.0,
  fallbackMeta?: FallbackCardMeta
): Promise<string> {
  const blob = await svgToPngBlob(svgCode, scale, fallbackMeta);
  const compressed = await compressBlobToDataUrl(blob, 1280, 1_800_000);
  return compressed.dataUrl;
}

/**
 * Guaranteed card/image data-URL resolver for Auto-Send scheduling.
 * Never silently returns undefined: tries existing raster image, SVG-to-Canvas,
 * and direct Canvas 2D fallback renderer so card images are always attached.
 */
export async function resolveCardImageForAutoSend(opts: {
  imageDataUrl?: string;
  svgCode?: string;
  scale?: number;
  fallbackMeta?: FallbackCardMeta;
}): Promise<{ dataUrl: string; mimeType: 'image/png' | 'image/jpeg' | 'image/webp' }> {
  const rawInput = typeof opts.imageDataUrl === 'string' ? opts.imageDataUrl.trim() : '';

  // 1. Existing valid raster base64 data URL
  if (rawInput && /^data:image\/(png|jpeg|webp);base64,/i.test(rawInput)) {
    const compact = rawInput.replace(/\s+/g, '');
    if (compact.length <= 1_800_000) {
      const mime = (compact.match(/^data:(image\/(?:png|jpeg|webp));/i)?.[1].toLowerCase() || 'image/png') as
        | 'image/png'
        | 'image/jpeg'
        | 'image/webp';
      return { dataUrl: compact, mimeType: mime };
    }
    try {
      const blob = await dataUrlToPngBlob(compact);
      return await compressBlobToDataUrl(blob, 1280, 1_800_000);
    } catch {}
  }

  // 2. Existing SVG data URL or image URL (/api/... or https://...)
  if (rawInput && (/^data:image\/svg\+xml/i.test(rawInput) || /^https?:\/\//i.test(rawInput) || rawInput.startsWith('/'))) {
    try {
      const img = await loadImage(rawInput);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(200, img.naturalWidth || img.width || 800);
      canvas.height = Math.max(200, img.naturalHeight || img.height || 800);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const blob = await canvasToPngBlob(canvas);
        return await compressBlobToDataUrl(blob, 1280, 1_800_000);
      }
    } catch {}
  }

  // 3. Render SVG code to PNG via Canvas (includes built-in Canvas 2D fallback)
  if (opts.svgCode && opts.svgCode.trim()) {
    try {
      const blob = await svgToPngBlob(opts.svgCode, opts.scale ?? 1.0, opts.fallbackMeta);
      return await compressBlobToDataUrl(blob, 1280, 1_800_000);
    } catch {}
  }

  // 4. Final guaranteed pure Canvas 2D card render (zero SVG dependency)
  const dims =
    opts.fallbackMeta?.aspectRatio === '9:16'
      ? { w: 720, h: 1280 }
      : opts.fallbackMeta?.aspectRatio === '16:9'
      ? { w: 1280, h: 720 }
      : { w: 800, h: 800 };
  const fallbackBlob = await renderFallbackCardPngBlob(opts.fallbackMeta, dims.w, dims.h, 1.0);
  return await compressBlobToDataUrl(fallbackBlob, 1280, 1_800_000);
}

function triggerDownloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildSafeImageFile(blob: Blob, baseName: string): File {
  const mime =
    blob.type === 'image/jpeg' || blob.type === 'image/webp' ? blob.type : 'image/png';
  const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
  const slug =
    String(baseName || 'friday-card')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 36) || 'friday-card';
  return new File([blob], `${slug}.${ext}`, { type: mime });
}

async function tryCopyImageToClipboard(blob: Blob): Promise<boolean> {
  try {
    const ClipboardItemCtor = (window as any).ClipboardItem;
    if (navigator.clipboard && typeof navigator.clipboard.write === 'function' && ClipboardItemCtor) {
      await navigator.clipboard.write([new ClipboardItemCtor({ 'image/png': blob })]);
      return true;
    }
  } catch {}
  return false;
}

export function downloadCardSvg(svgCode: string, baseName = 'friday-card'): void {
  const slug = baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'friday-card';
  const blob = new Blob([sanitizeSvg(svgCode)], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownloadBlob(blob, `${slug}-${Date.now()}.svg`);
}

export async function downloadCardPng(
  svgCode: string,
  baseName = 'friday-card',
  fallbackMeta?: FallbackCardMeta,
  imageDataUrl?: string
): Promise<boolean> {
  const slug = baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'friday-card';
  try {
    const pngBlob = imageDataUrl
      ? await dataUrlToPngBlob(imageDataUrl)
      : await svgToPngBlob(svgCode, 1.5, fallbackMeta);
    triggerDownloadBlob(pngBlob, `${slug}-${Date.now()}.png`);
    return true;
  } catch {
    if (svgCode) downloadCardSvg(svgCode, slug);
    return false;
  }
}

function openExternalSafe(url: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function buildAppShareUrl(
  app: ShareTargetApp,
  opts: { recipientTarget?: string; title?: string; message?: string }
): string {
  const msg = String(opts.message || opts.title || '').trim();
  const title = String(opts.title || 'Message from Friday Studio').trim();
  const rawTarget = String(opts.recipientTarget || '').trim();
  const digits = rawTarget.replace(/[^\d]/g, '');

  if (app === 'whatsapp') {
    const prefix = digits.length >= 8 ? `https://wa.me/${digits}` : 'https://wa.me/';
    return `${prefix}?text=${encodeURIComponent(msg)}`;
  }
  if (app === 'telegram') {
    return `https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${encodeURIComponent(msg)}`;
  }
  if (app === 'email') {
    const to = rawTarget.includes('@') ? rawTarget : '';
    return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(title)}&body=${encodeURIComponent(msg)}`;
  }
  if (app === 'sms') {
    const to = digits.length >= 6 ? digits : '';
    return `sms:${to}?body=${encodeURIComponent(msg)}`;
  }
  return 'https://www.instagram.com/';
}

/**
 * Shares a PNG image Blob + message directly to any app via Web Share API,
 * falling back cleanly to image download + clipboard image copy.
 */
async function sharePngBlobWithText(
  pngBlob: Blob,
  opts: {
    title: string;
    message: string;
    fallbackApp?: ShareTargetApp;
    recipientTarget?: string;
  }
): Promise<{ status: string; usedNativeShare: boolean }> {
  const safeText = String(opts.message || opts.title || '').trim();
  const file = buildSafeImageFile(pngBlob, opts.title || 'friday-card');
  const ext = file.name.split('.').pop() || 'png';

  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
  };
  if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
    try {
      await nav.share({
        title: opts.title,
        text: safeText,
        files: [file],
      });
      return {
        status: 'Shared card image + message directly via your device share sheet.',
        usedNativeShare: true,
      };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return { status: 'Share cancelled.', usedNativeShare: false };
      }
    }
  }

  // Desktop / browsers without file-sharing: copy image to clipboard + download file + open app
  const copiedImage = await tryCopyImageToClipboard(pngBlob);
  if (!copiedImage) {
    try {
      await navigator.clipboard?.writeText(safeText);
    } catch {}
  }
  triggerDownloadBlob(pngBlob, `${file.name.replace(/\.(png|jpg|webp)$/i, '')}-${Date.now()}.${ext}`);

  if (opts.fallbackApp) {
    openExternalSafe(
      buildAppShareUrl(opts.fallbackApp, {
        recipientTarget: opts.recipientTarget,
        title: opts.title,
        message: safeText,
      })
    );
  }

  return {
    status: copiedImage
      ? 'Card image copied & downloaded — WhatsApp/SMS links only carry text, so press Ctrl+V (or attach the file) in the opened app.'
      : 'Card image downloaded — WhatsApp/SMS links only carry text, so attach the downloaded card image in the opened app.',
    usedNativeShare: false,
  };
}

/**
 * Shares the rendered PNG card + message to any installed app using the native Web Share API,
 * falling back cleanly to PNG download + clipboard copy.
 */
export async function shareCardToAllApps(opts: {
  title: string;
  message: string;
  svgCode: string;
  imageDataUrl?: string;
  occasion?: string;
  senderName?: string;
  themeId?: string;
}): Promise<{ status: string; usedNativeShare: boolean }> {
  const pngBlob = opts.imageDataUrl
    ? await dataUrlToPngBlob(opts.imageDataUrl)
    : await svgToPngBlob(opts.svgCode, 1.5, {
        title: opts.title,
        caption: opts.message,
        occasion: opts.occasion,
        senderName: opts.senderName,
        themeId: opts.themeId,
      });
  return sharePngBlobWithText(pngBlob, {
    title: opts.title,
    message: opts.message,
  });
}

/**
 * Shares a scheduled card PNG stored on the server (/api/friday/media/:id)
 * directly as an image file + caption text.
 */
export async function shareRemoteImageWithText(opts: {
  imageUrl: string;
  title: string;
  message: string;
  fallbackApp?: ShareTargetApp;
  recipientTarget?: string;
}): Promise<string> {
  try {
    const res = await fetch(opts.imageUrl);
    if (!res.ok) throw new Error('Image not found');
    let blob = await res.blob();
    const contentType = String(blob.type || res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('svg')) {
      const svgText = await blob.text();
      blob = await svgToPngBlob(svgText, 1.5, {
        title: opts.title,
        caption: opts.message,
      });
    }
    const resShare = await sharePngBlobWithText(blob, {
      title: opts.title,
      message: opts.message,
      fallbackApp: opts.fallbackApp,
      recipientTarget: opts.recipientTarget,
    });
    return resShare.status;
  } catch {
    const safeText = String(opts.message || opts.title || '').trim();
    if (opts.fallbackApp) {
      openExternalSafe(
        buildAppShareUrl(opts.fallbackApp, {
          recipientTarget: opts.recipientTarget,
          title: opts.title,
          message: safeText,
        })
      );
    }
    return 'Could not load stored image; opened app with message text.';
  }
}

/**
 * Called automatically at the scheduled send time for WhatsApp jobs (non-gesture timer).
 * Best-effort copies + downloads the attached card PNG (converting SVG→PNG if needed)
 * and attempts to open WhatsApp with the recipient number + pre-filled message ready to send.
 * Note: browsers may block automatic tab opens without a tap, so the UI always keeps a 1-tap button ready.
 */
export async function autoOpenWhatsAppWithCard(opts: {
  imageUrl?: string;
  hasMedia?: boolean;
  title: string;
  message: string;
  recipientTarget?: string;
}): Promise<{
  status: string;
  whatsappUrl: string;
  copiedImage: boolean;
  downloadedImage: boolean;
}> {
  const safeText = String(opts.message || opts.title || '').trim();
  const whatsappUrl = buildAppShareUrl('whatsapp', {
    recipientTarget: opts.recipientTarget,
    title: opts.title,
    message: safeText,
  });

  let copiedImage = false;
  let downloadedImage = false;

  if (opts.hasMedia && opts.imageUrl) {
    try {
      const res = await fetch(opts.imageUrl);
      if (res.ok) {
        let blob = await res.blob();
        const contentType = String(blob.type || res.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('svg')) {
          const svgText = await blob.text();
          blob = await svgToPngBlob(svgText, 1.5, {
            title: opts.title,
            caption: safeText,
          });
        }
        const file = buildSafeImageFile(blob, opts.title || 'friday-card');
        const ext = file.name.split('.').pop() || 'png';
        copiedImage = await tryCopyImageToClipboard(blob);
        triggerDownloadBlob(
          blob,
          `${file.name.replace(/\.(png|jpg|webp)$/i, '')}-${Date.now()}.${ext}`
        );
        downloadedImage = true;
      }
    } catch {
      // Still open WhatsApp with the pre-filled message even if the image download failed
    }
  }

  try {
    openExternalSafe(whatsappUrl);
  } catch {
    // Browser blocked automatic open; Due Now banner handles 1-tap fallback
  }

  const status = downloadedImage
    ? copiedImage
      ? 'Time reached! Opened WhatsApp with your message and copied/downloaded the card PNG — attach or paste the card and tap Send. (If blocked, tap below.)'
      : 'Time reached! Opened WhatsApp with your message and downloaded the card PNG — attach the card and tap Send. (If blocked, tap below.)'
    : 'Time reached! Opened WhatsApp with your message ready — tap Send. (If blocked, tap below.)';

  return { status, whatsappUrl, copiedImage, downloadedImage };
}

/**
 * Dispatches a card PNG image + message directly to a specific app (WhatsApp, Telegram, Gmail, SMS, Instagram).
 * Uses native device file-sharing first so mobile users actually send the IMAGE (not text only!).
 * On desktop browsers without file Web Share, copies & downloads the PNG and opens the target app.
 */
export async function sendCardToSpecificApp(
  app: ShareTargetApp,
  opts: {
    title: string;
    message: string;
    svgCode: string;
    imageDataUrl?: string;
    recipientTarget?: string;
    occasion?: string;
    senderName?: string;
    themeId?: string;
  }
): Promise<string> {
  const pngBlob = opts.imageDataUrl
    ? await dataUrlToPngBlob(opts.imageDataUrl)
    : await svgToPngBlob(opts.svgCode, 1.5, {
        title: opts.title,
        caption: opts.message,
        occasion: opts.occasion,
        senderName: opts.senderName,
        themeId: opts.themeId,
      });
  const result = await sharePngBlobWithText(pngBlob, {
    title: opts.title,
    message: opts.message,
    fallbackApp: app,
    recipientTarget: opts.recipientTarget,
  });
  return result.status;
}
