/**
 * Server-Side Live YouTube Video Resolver & Universal Voice-to-App Redirect Engine
 *
 * When a user speaks or types commands like:
 * - "play Arijit Singh song on YouTube"
 * - "play Kesariya"
 * - "play Believer on Spotify"
 * - "open Instagram" / "open Instagram reels"
 * - "open WhatsApp" / "open Flipkart" / "open Amazon" / "open Netflix" / "open Google Maps"
 * - "navigate to India Gate"
 *
 * This engine resolves the exact playable YouTube videoId (for real autoplay!) or native app deep link
 * so Friday can automatically redirect to the app AND auto-play the requested song immediately.
 */

export interface ResolvedYouTubeVideo {
  videoId: string;
  title: string;
  channel: string;
  watchUrl: string;
  embedUrl: string;
  thumbnailUrl: string;
}

export interface DetectedAppRedirectIntent {
  actionType: 'YOUTUBE' | 'SPOTIFY' | 'MAPS' | 'OPEN_APP' | 'SHOPPING' | 'WHATSAPP';
  appName: string;
  query: string;
  redirectUrl: string;
  buttonLabel: string;
  autoRedirect: boolean;
  autoPlay: boolean;
  spokenReply: string;
  markdownSummary: string;
  videoId?: string;
  videoTitle?: string;
  channelName?: string;
  embedUrl?: string;
}

// Fast in-memory cache so repeated song lookups return in <2ms
const youtubeSearchCache = new Map<string, { video: ResolvedYouTubeVideo; ts: number }>();
const YT_CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes

// Popular fallback catalog only used if live YouTube HTML fetch is unavailable/offline
const FALLBACK_YOUTUBE_TRACKS: Array<{ pattern: RegExp; videoId: string; title: string; channel: string }> = [
  {
    pattern: /arijit\s*singh|kesariya|tum\s*hi\s*ho|channa\s*mereya|chaleya/i,
    videoId: 'O5gwxm3NxFU',
    title: 'Best Of Arijit Singh — Top Hits Jukebox',
    channel: 'T-Series',
  },
  {
    pattern: /shreya\s*ghoshal|sunn\s*raha|teri\s*ore/i,
    videoId: 'I6I2J2e8u-Y',
    title: 'Best Of Shreya Ghoshal — Superhit Songs',
    channel: 'Sony Music India',
  },
  {
    pattern: /hanuman\s*chalisa/i,
    videoId: 'AETFvQonfV8',
    title: 'Shree Hanuman Chalisa — Hariharan',
    channel: 'T-Series Bhakti Sagar',
  },
  {
    pattern: /lofi|lo-?fi|study\s*music|focus\s*music|chill\s*beats/i,
    videoId: 'jfKfPfyJRdk',
    title: 'lofi hip hop radio — beats to relax/study to',
    channel: 'Lofi Girl',
  },
  {
    pattern: /believer|imagine\s*dragons/i,
    videoId: '7wtfhZwyrcc',
    title: 'Imagine Dragons — Believer (Official Music Video)',
    channel: 'ImagineDragons',
  },
];

function decodeJsonUnicodeEscapes(str: string): string {
  return str
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\');
}

/**
 * Resolves the top playable YouTube videoId for any song, singer, podcast, or video query
 * directly from live YouTube search results so the player & app redirect actually AUTO-PLAY the song.
 */
export async function resolveTopYouTubeVideo(rawQuery: string): Promise<ResolvedYouTubeVideo | null> {
  const cleanQuery = String(rawQuery || '').trim();
  if (!cleanQuery) return null;

  const cacheKey = cleanQuery.toLowerCase();
  const cached = youtubeSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < YT_CACHE_TTL_MS) {
    return cached.video;
  }

  try {
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanQuery)}`;
    const res = await fetch(searchUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(4500),
    });

    if (res.ok) {
      const html = await res.text();
      // Extract the first real videoRenderer with videoId + title (+ optional channel)
      const videoMatch = html.match(
        /"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})"[\s\S]{0,1200}?"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)+)"\}/
      );
      if (videoMatch && videoMatch[1]) {
        const videoId = videoMatch[1];
        const title = decodeJsonUnicodeEscapes(videoMatch[2] || cleanQuery);
        const nearbyChunk = html.slice(
          Math.max(0, (videoMatch.index || 0)),
          Math.min(html.length, (videoMatch.index || 0) + 2800)
        );
        const channelMatch = nearbyChunk.match(/"ownerText":\{"runs":\[\{"text":"((?:[^"\\]|\\.)+)"/);
        const channel = channelMatch ? decodeJsonUnicodeEscapes(channelMatch[1]) : 'YouTube';

        const video: ResolvedYouTubeVideo = {
          videoId,
          title,
          channel,
          watchUrl: `https://www.youtube.com/watch?v=${videoId}&autoplay=1`,
          embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`,
          thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        };
        youtubeSearchCache.set(cacheKey, { video, ts: Date.now() });
        return video;
      }

      // Secondary regex if YouTube slightly adjusts JSON key order
      const simpleIdMatch = html.match(/"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})"/);
      if (simpleIdMatch && simpleIdMatch[1]) {
        const videoId = simpleIdMatch[1];
        const video: ResolvedYouTubeVideo = {
          videoId,
          title: cleanQuery,
          channel: 'YouTube',
          watchUrl: `https://www.youtube.com/watch?v=${videoId}&autoplay=1`,
          embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`,
          thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        };
        youtubeSearchCache.set(cacheKey, { video, ts: Date.now() });
        return video;
      }
    }
  } catch {
    // Fall through to curated fallback
  }

  const curated = FALLBACK_YOUTUBE_TRACKS.find((item) => item.pattern.test(cleanQuery));
  if (curated) {
    const video: ResolvedYouTubeVideo = {
      videoId: curated.videoId,
      title: curated.title,
      channel: curated.channel,
      watchUrl: `https://www.youtube.com/watch?v=${curated.videoId}&autoplay=1`,
      embedUrl: `https://www.youtube.com/embed/${curated.videoId}?autoplay=1&rel=0&playsinline=1`,
      thumbnailUrl: `https://i.ytimg.com/vi/${curated.videoId}/hqdefault.jpg`,
    };
    return video;
  }

  return null;
}

interface KnownAppDefinition {
  name: string;
  patterns: RegExp;
  baseUrl: string;
  searchUrl?: (q: string) => string;
  actionType?: 'OPEN_APP' | 'SPOTIFY' | 'MAPS' | 'SHOPPING' | 'WHATSAPP';
}

const KNOWN_APPS: KnownAppDefinition[] = [
  {
    name: 'YouTube Music',
    patterns: /\b(youtube\s*music|yt\s*music)\b/i,
    baseUrl: 'https://music.youtube.com/',
    searchUrl: (q) => `https://music.youtube.com/search?q=${encodeURIComponent(q)}`,
    actionType: 'OPEN_APP',
  },
  {
    name: 'Spotify',
    patterns: /\bspotify\b/i,
    baseUrl: 'https://open.spotify.com/',
    searchUrl: (q) => `https://open.spotify.com/search/${encodeURIComponent(q)}`,
    actionType: 'SPOTIFY',
  },
  {
    name: 'Instagram',
    patterns: /\b(instagram|insta)\b/i,
    baseUrl: 'https://www.instagram.com/',
    searchUrl: (q) => {
      if (/reels?/i.test(q)) return 'https://www.instagram.com/reels/';
      const handle = q.replace(/^@/, '').replace(/\s+/g, '').trim();
      return handle ? `https://www.instagram.com/${encodeURIComponent(handle)}/` : 'https://www.instagram.com/';
    },
    actionType: 'OPEN_APP',
  },
  {
    name: 'WhatsApp',
    patterns: /\bwhatsapp\b/i,
    baseUrl: 'https://web.whatsapp.com/',
    actionType: 'WHATSAPP',
  },
  {
    name: 'Google Maps',
    patterns: /\b(google\s*maps|maps)\b/i,
    baseUrl: 'https://www.google.com/maps',
    searchUrl: (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`,
    actionType: 'MAPS',
  },
  {
    name: 'Gmail',
    patterns: /\bgmail\b/i,
    baseUrl: 'https://mail.google.com/',
    actionType: 'OPEN_APP',
  },
  {
    name: 'Google Calendar',
    patterns: /\b(google\s*calendar)\b/i,
    baseUrl: 'https://calendar.google.com/',
    actionType: 'OPEN_APP',
  },
  {
    name: 'Google Drive',
    patterns: /\b(google\s*drive)\b/i,
    baseUrl: 'https://drive.google.com/',
    actionType: 'OPEN_APP',
  },
  {
    name: 'Amazon',
    patterns: /\bamazon\b/i,
    baseUrl: 'https://www.amazon.in/',
    searchUrl: (q) => `https://www.amazon.in/s?k=${encodeURIComponent(q)}`,
    actionType: 'OPEN_APP',
  },
  {
    name: 'Flipkart',
    patterns: /\bflipkart\b/i,
    baseUrl: 'https://www.flipkart.com/',
    searchUrl: (q) => `https://www.flipkart.com/search?q=${encodeURIComponent(q)}`,
    actionType: 'OPEN_APP',
  },
  {
    name: 'Zepto',
    patterns: /\bzepto\b/i,
    baseUrl: 'https://www.zeptonow.com/',
    searchUrl: (q) => `https://www.zeptonow.com/search?query=${encodeURIComponent(q)}`,
    actionType: 'OPEN_APP',
  },
  {
    name: 'Zomato',
    patterns: /\bzomato\b/i,
    baseUrl: 'https://www.zomato.com/',
    searchUrl: (q) => `https://www.zomato.com/search?q=${encodeURIComponent(q)}`,
    actionType: 'OPEN_APP',
  },
  {
    name: 'Swiggy',
    patterns: /\bswiggy\b/i,
    baseUrl: 'https://www.swiggy.com/',
    searchUrl: (q) => `https://www.swiggy.com/search?query=${encodeURIComponent(q)}`,
    actionType: 'OPEN_APP',
  },
  {
    name: 'Netflix',
    patterns: /\bnetflix\b/i,
    baseUrl: 'https://www.netflix.com/',
    searchUrl: (q) => `https://www.netflix.com/search?q=${encodeURIComponent(q)}`,
    actionType: 'OPEN_APP',
  },
  {
    name: 'Prime Video',
    patterns: /\b(prime\s*video|amazon\s*prime)\b/i,
    baseUrl: 'https://www.primevideo.com/',
    searchUrl: (q) => `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${encodeURIComponent(q)}`,
    actionType: 'OPEN_APP',
  },
  {
    name: 'JioCinema / Hotstar',
    patterns: /\b(hotstar|jiohotstar|jiocinema|disney\+?\s*hotstar)\b/i,
    baseUrl: 'https://www.hotstar.com/',
    actionType: 'OPEN_APP',
  },
  {
    name: 'Telegram',
    patterns: /\btelegram\b/i,
    baseUrl: 'https://web.telegram.org/',
    actionType: 'OPEN_APP',
  },
  {
    name: 'LinkedIn',
    patterns: /\blinkedin\b/i,
    baseUrl: 'https://www.linkedin.com/',
    actionType: 'OPEN_APP',
  },
  {
    name: 'X (Twitter)',
    patterns: /\b(twitter|x\s+app)\b/i,
    baseUrl: 'https://x.com/',
    actionType: 'OPEN_APP',
  },
  {
    name: 'Facebook',
    patterns: /\bfacebook\b/i,
    baseUrl: 'https://www.facebook.com/',
    actionType: 'OPEN_APP',
  },
  {
    name: 'Pinterest',
    patterns: /\bpinterest\b/i,
    baseUrl: 'https://www.pinterest.com/',
    searchUrl: (q) => `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(q)}`,
    actionType: 'OPEN_APP',
  },
  {
    name: 'Canva',
    patterns: /\bcanva\b/i,
    baseUrl: 'https://www.canva.com/',
    actionType: 'OPEN_APP',
  },
  {
    name: 'Notion',
    patterns: /\bnotion\b/i,
    baseUrl: 'https://www.notion.so/',
    actionType: 'OPEN_APP',
  },
  {
    name: 'GitHub',
    patterns: /\bgithub\b/i,
    baseUrl: 'https://github.com/',
    actionType: 'OPEN_APP',
  },
  {
    name: 'Google',
    patterns: /\b(google\s*search|google\s*chrome|open\s+google)\b/i,
    baseUrl: 'https://www.google.com/',
    searchUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
    actionType: 'OPEN_APP',
  },
];

/**
 * Cleanly extracts a song / video query from spoken commands like:
 * - "play Arijit Singh song on YouTube and auto play song"
 * - "hey friday play kesariya song on youtube"
 * - "watch cricket highlights on youtube"
 * - "play some relaxing music"
 */
export function extractMediaQuery(rawPrompt: string): string {
  return String(rawPrompt || '')
    .trim()
    .replace(/^(?:hey\s+friday|ok\s+friday|friday|please|can\s+you|could\s+you)[,\s]+/i, '')
    .replace(/^(?:open|launch|go\s+to)\s+(?:youtube\s*music|yt\s*music|youtube|yt|spotify)\s+(?:and\s+)?/i, '')
    .replace(/^(?:play|watch|listen\s+to|put\s+on|search|stream|start\s+playing)\s+/i, '')
    .replace(/\b(?:on|in|via|using|from)\s+(?:youtube\s*music|yt\s*music|youtube|yt|spotify)\b/gi, '')
    .replace(/\b(?:and\s+)?(?:auto\s*-?\s*play(?:\s+(?:it|song|the\s+song|video|music))?|automatically\s+play(?:\s+it)?)\b/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/^[,\s-]+|[,\s?!.]+$/g, '')
    .trim();
}

/**
 * Detects whether a spoken/typed prompt is an explicit app redirect or media autoplay command.
 * Avoids hijacking general questions like "how to start a YouTube channel" or "what is Spotify".
 */
export function isVoiceAppRedirectPrompt(rawPrompt: string): boolean {
  const clean = String(rawPrompt || '').trim();
  const lower = clean.toLowerCase();

  // Exclude informational / how-to / creator questions
  if (
    /\b(how to start|how to grow|how to make|how to create|how to build|what is|who is|explain|history of|compare|vs|revenue|business model|creator studio|reel script|instagram studio|auto reply|auto read|write a|draft a)\b/i.test(
      lower
    )
  ) {
    return false;
  }

  // 1. Explicit Play / Watch / Listen commands (YouTube, Spotify, general song/music/video)
  if (
    /^(?:hey\s+friday[,\s]+|friday[,\s]+|please\s+|can\s+you\s+)?(?:open\s+(?:youtube|spotify)\s+and\s+)?(?:play|watch|listen\s+to|put\s+on|stream)\s+.+/i.test(
      clean
    ) &&
    !/\b(play\s+a\s+role|play\s+it\s+safe|watch\s+out|game\s+theory)\b/i.test(lower)
  ) {
    return true;
  }

  // 2. Explicit "open / launch / go to / redirect to / take me to <App>" commands
  if (
    /^(?:hey\s+friday[,\s]+|friday[,\s]+|please\s+|can\s+you\s+)?(?:open|launch|start|go\s+to|redirect\s+to|take\s+me\s+to|switch\s+to)\s+(?:the\s+)?(?:youtube\s*music|yt\s*music|youtube|spotify|instagram|insta|whatsapp|google\s*maps|maps|gmail|google\s*calendar|google\s*drive|amazon|flipkart|zepto|zomato|swiggy|netflix|prime\s*video|amazon\s*prime|hotstar|jiohotstar|jiocinema|telegram|linkedin|twitter|x\s+app|facebook|pinterest|canva|notion|github|google)\b/i.test(
      clean
    )
  ) {
    return true;
  }

  // 3. Explicit navigation / directions commands
  if (
    /^(?:hey\s+friday[,\s]+|friday[,\s]+|please\s+)?(?:navigate\s+to|directions\s+to|route\s+to|take\s+me\s+to)\s+.+/i.test(
      clean
    )
  ) {
    return true;
  }

  // 4. Explicit "search <query> on <App>" commands
  if (
    /^(?:hey\s+friday[,\s]+|friday[,\s]+|please\s+)?(?:search|find|look\s+up|order|buy|shop)\s+.+\s+(?:on|in)\s+(?:youtube|spotify|amazon|flipkart|zepto|zomato|swiggy|netflix|instagram|google\s*maps|pinterest)\b/i.test(
      clean
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Resolves a voice/text app redirect command into a full actionable payload,
 * including live YouTube `videoId` resolution for true auto-play!
 */
export async function resolveAppRedirectIntent(rawPrompt: string): Promise<DetectedAppRedirectIntent | null> {
  if (!isVoiceAppRedirectPrompt(rawPrompt)) return null;

  const clean = String(rawPrompt || '').trim();
  const lower = clean.toLowerCase();

  // Case A: Spotify play / search
  if (/\bspotify\b/i.test(lower)) {
    const query = extractMediaQuery(clean).replace(/^(?:open|launch|go\s+to)\s+spotify\s*/i, '').trim();
    const redirectUrl = query
      ? `https://open.spotify.com/search/${encodeURIComponent(query)}`
      : 'https://open.spotify.com/';
    return {
      actionType: 'SPOTIFY',
      appName: 'Spotify',
      query: query || 'Spotify Home',
      redirectUrl,
      buttonLabel: query ? `Open "${query}" on Spotify` : 'Open Spotify',
      autoRedirect: true,
      autoPlay: Boolean(query),
      spokenReply: query
        ? `Opening Spotify and searching for ${query} right now.`
        : 'Opening Spotify for you right now.',
      markdownSummary: query
        ? `### Redirecting to **Spotify**\n- **Track / Artist**: ${query}\n- **Action**: Automatically opening Spotify so you can play **${query}** immediately.`
        : `### Redirecting to **Spotify**\n- Opening Spotify now.`,
    };
  }

  // Case B: YouTube Music explicitly
  if (/\b(youtube\s*music|yt\s*music)\b/i.test(lower)) {
    const query = extractMediaQuery(clean).replace(/^(?:open|launch|go\s+to)\s+(?:youtube|yt)\s*music\s*/i, '').trim();
    const redirectUrl = query
      ? `https://music.youtube.com/search?q=${encodeURIComponent(query)}`
      : 'https://music.youtube.com/';
    return {
      actionType: 'OPEN_APP',
      appName: 'YouTube Music',
      query: query || 'YouTube Music',
      redirectUrl,
      buttonLabel: query ? `Play "${query}" on YouTube Music` : 'Open YouTube Music',
      autoRedirect: true,
      autoPlay: Boolean(query),
      spokenReply: query
        ? `Opening YouTube Music to play ${query} right now.`
        : 'Opening YouTube Music right now.',
      markdownSummary: `### Redirecting to **YouTube Music**\n- **Query**: ${query || 'Home'}\n- Automatically launching YouTube Music now.`,
    };
  }

  // Case C: YouTube OR generic "play <song/artist/video>" (defaults to YouTube with LIVE videoId autoplay!)
  const isPlayOrWatch =
    /^(?:hey\s+friday[,\s]+|friday[,\s]+|please\s+|can\s+you\s+)?(?:open\s+youtube\s+and\s+)?(?:play|watch|listen\s+to|put\s+on|stream)\s+/i.test(
      clean
    );
  const mentionsYouTube = /\b(youtube|yt)\b/i.test(lower);
  const mentionsOtherVideoApp = /\b(netflix|prime\s*video|hotstar|jiohotstar|jiocinema)\b/i.test(lower);

  if ((mentionsYouTube || (isPlayOrWatch && !mentionsOtherVideoApp))) {
    const mediaQuery = extractMediaQuery(clean)
      .replace(/^(?:open|launch|go\s+to|redirect\s+to)\s+(?:youtube|yt)\s*/i, '')
      .trim();

    if (!mediaQuery) {
      return {
        actionType: 'YOUTUBE',
        appName: 'YouTube',
        query: 'YouTube Home',
        redirectUrl: 'https://www.youtube.com/',
        buttonLabel: 'Open YouTube',
        autoRedirect: true,
        autoPlay: false,
        spokenReply: 'Opening YouTube for you right now.',
        markdownSummary: `### Redirecting to **YouTube**\n- Opening the YouTube app automatically now.`,
      };
    }

    const resolved = await resolveTopYouTubeVideo(mediaQuery);
    if (resolved) {
      return {
        actionType: 'YOUTUBE',
        appName: 'YouTube',
        query: mediaQuery,
        redirectUrl: resolved.watchUrl,
        buttonLabel: `Open & Auto-Play on YouTube`,
        autoRedirect: true,
        autoPlay: true,
        videoId: resolved.videoId,
        videoTitle: resolved.title,
        channelName: resolved.channel,
        embedUrl: resolved.embedUrl,
        spokenReply: `Playing ${resolved.title} on YouTube now.`,
        markdownSummary: `### Auto-Playing on **YouTube**\n- **Now Playing**: **${resolved.title}**\n- **Channel**: ${resolved.channel}\n- **Status**: Automatically launching YouTube and starting playback right now.`,
      };
    }

    const fallbackSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(mediaQuery)}`;
    return {
      actionType: 'YOUTUBE',
      appName: 'YouTube',
      query: mediaQuery,
      redirectUrl: fallbackSearchUrl,
      buttonLabel: `Play "${mediaQuery}" on YouTube`,
      autoRedirect: true,
      autoPlay: true,
      spokenReply: `Opening YouTube to play ${mediaQuery} right now.`,
      markdownSummary: `### Redirecting to **YouTube**\n- **Query**: **${mediaQuery}**\n- Automatically opening YouTube for you now.`,
    };
  }

  // Case D: Navigation / Directions -> Google Maps
  if (/^(?:hey\s+friday[,\s]+|friday[,\s]+|please\s+)?(?:navigate\s+to|directions\s+to|route\s+to)\s+/i.test(clean)) {
    const destination = clean
      .replace(/^(?:hey\s+friday[,\s]+|friday[,\s]+|please\s+)?(?:navigate\s+to|directions\s+to|route\s+to)\s+/i, '')
      .replace(/\s+(?:on|in)\s+google\s*maps$/i, '')
      .trim();
    const redirectUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
    return {
      actionType: 'MAPS',
      appName: 'Google Maps',
      query: destination,
      redirectUrl,
      buttonLabel: `Navigate to "${destination}" in Maps`,
      autoRedirect: true,
      autoPlay: false,
      spokenReply: `Opening Google Maps navigation to ${destination}.`,
      markdownSummary: `### Redirecting to **Google Maps**\n- **Destination**: **${destination}**\n- Launching turn-by-turn directions automatically.`,
    };
  }

  // Case E: Any other known app (Instagram, WhatsApp, Amazon, Flipkart, Netflix, Zomato, Swiggy, Gmail, etc.)
  for (const app of KNOWN_APPS) {
    if (app.patterns.test(lower)) {
      // Extract optional search/target phrase (e.g., "search shoes on Amazon", "open Instagram reels", "watch Stranger Things on Netflix")
      const stripped = clean
        .replace(/^(?:hey\s+friday[,\s]+|friday[,\s]+|please\s+|can\s+you\s+)?(?:open|launch|start|go\s+to|redirect\s+to|take\s+me\s+to|switch\s+to|search|find|watch|play|order|buy|shop)\s+(?:the\s+)?/i, '')
        .replace(/\b(?:on|in|via)\s+/i, ' ')
        .replace(app.patterns, '')
        .replace(/\bapp\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();

      const redirectUrl = stripped && app.searchUrl ? app.searchUrl(stripped) : app.baseUrl;
      const actionType = app.actionType || 'OPEN_APP';
      return {
        actionType,
        appName: app.name,
        query: stripped || app.name,
        redirectUrl,
        buttonLabel: stripped ? `Open "${stripped}" in ${app.name}` : `Open ${app.name}`,
        autoRedirect: true,
        autoPlay: false,
        spokenReply: stripped
          ? `Opening ${app.name} for ${stripped} right now.`
          : `Opening ${app.name} for you right now.`,
        markdownSummary: stripped
          ? `### Redirecting to **${app.name}**\n- **Target**: **${stripped}**\n- Automatically launching **${app.name}** now.`
          : `### Redirecting to **${app.name}**\n- Automatically opening **${app.name}** now.`,
      };
    }
  }

  return null;
}
