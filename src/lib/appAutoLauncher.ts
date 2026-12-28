import type { DeviceAction } from '../data/fridayData';
import { safeActionHref, safeExternalUrl } from './safeUrl';

/**
 * Resolves the exact target URL for any DeviceAction so Friday can automatically
 * redirect to YouTube (with exact videoId autoplay!), Spotify, Instagram, Maps,
 * WhatsApp, Gmail, Amazon, Flipkart, Phone Dialer, SMS, or any supported app.
 */
export function resolveActionTargetUrl(action: DeviceAction): string | null {
  if (!action || action.type === 'NONE') return null;

  const validatedRedirect = safeExternalUrl(action.redirectUrl);
  if (validatedRedirect) {
    return validatedRedirect;
  }

  switch (action.type) {
    case 'YOUTUBE': {
      if (action.videoId) {
        return `https://www.youtube.com/watch?v=${encodeURIComponent(action.videoId)}&autoplay=1`;
      }
      const q = (action.target || action.payload || '').trim();
      return q
        ? `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
        : 'https://www.youtube.com/';
    }
    case 'SPOTIFY': {
      const q = (action.target || action.payload || '').trim();
      return q
        ? `https://open.spotify.com/search/${encodeURIComponent(q)}`
        : 'https://open.spotify.com/';
    }
    case 'MAPS': {
      const q = (action.target || action.payload || '').trim();
      return q
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
        : 'https://www.google.com/maps';
    }
    case 'WHATSAPP': {
      const cleanNum = (action.target || '').replace(/[^0-9]/g, '');
      const text = encodeURIComponent(action.payload || '');
      if (cleanNum) {
        return `https://wa.me/${cleanNum}${text ? `?text=${text}` : ''}`;
      }
      return 'https://web.whatsapp.com/';
    }
    case 'CALL': {
      const cleanNum = (action.target || '').replace(/[^0-9+]/g, '');
      return cleanNum ? safeActionHref(`tel:${cleanNum}`) : null;
    }
    case 'SMS': {
      const cleanNum = (action.target || '').replace(/[^0-9+]/g, '');
      const body = encodeURIComponent(action.payload || '');
      return cleanNum ? safeActionHref(`sms:${cleanNum}${body ? `?body=${body}` : ''}`) : null;
    }
    case 'EMAIL': {
      if (action.target && action.target.includes('@')) {
        const subject = encodeURIComponent(`Message for ${action.contactName || 'you'}`);
        const body = encodeURIComponent(action.payload || '');
        return safeActionHref(`mailto:${action.target}?subject=${subject}&body=${body}`);
      }
      return 'https://mail.google.com/';
    }
    case 'OPEN_APP': {
      return validatedRedirect;
    }
    default:
      return null;
  }
}

/**
 * Triggers automatic redirect to the target app cleanly (without using window.open).
 * - For native URI schemes (tel:, sms:, mailto:), navigates via window.location.href.
 * - For web / Universal App Links (YouTube, Spotify, Instagram, Maps, WhatsApp, Amazon, etc.),
 *   programmatically clicks an anchor element with target="_blank" and rel="noopener noreferrer",
 *   which opens the native mobile app on Android/iOS via App Links or a new tab on desktop
 *   while keeping Friday running smoothly in the background.
 */
export function launchAppRedirect(action: DeviceAction): {
  launched: boolean;
  url: string | null;
  label: string;
} {
  const url = resolveActionTargetUrl(action);
  const label = action.videoTitle || action.contactName || action.target || action.type;
  if (!url) {
    return { launched: false, url: null, label };
  }

  try {
    if (url.startsWith('tel:') || url.startsWith('sms:') || url.startsWith('mailto:')) {
      window.location.href = url;
      return { launched: true, url, label };
    }

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    setTimeout(() => {
      try {
        anchor.remove();
      } catch {
        // ignore
      }
    }, 150);

    return { launched: true, url, label };
  } catch {
    return { launched: false, url, label };
  }
}
