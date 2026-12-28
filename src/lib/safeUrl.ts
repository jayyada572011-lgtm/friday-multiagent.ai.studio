/**
 * Client-side URL validation helpers to block javascript:, data:, vbscript:,
 * and untrusted embed origins across links, redirects, and iframes.
 */

export function safeExternalUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function safeActionHref(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('tel:') || lower.startsWith('sms:') || lower.startsWith('mailto:')) {
    return trimmed;
  }
  return safeExternalUrl(trimmed);
}

export function safeYouTubeEmbedUrl(rawUrl: string | null | undefined): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    if (
      host !== 'www.youtube.com' &&
      host !== 'youtube.com' &&
      host !== 'www.youtube-nocookie.com' &&
      host !== 'youtube-nocookie.com'
    ) {
      return '';
    }
    if (!parsed.pathname.startsWith('/embed/')) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}
