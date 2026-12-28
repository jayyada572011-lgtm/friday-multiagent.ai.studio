import type { ChatMessage, ChatThread } from '../data/fridayData';

export interface SharedSnapshotPayload {
  version: 1;
  title: string;
  createdAt: string;
  messages: Array<{
    role: 'user' | 'assistant';
    text: string;
    timestamp: string;
    badge?: string;
    sources?: Array<{ title: string; uri: string }>;
  }>;
}

const MAX_SHARE_HASH_CHARS = 32000;

/**
 * Sorts pinned threads first while preserving relative recency order within each group.
 */
export function sortThreadsPinnedFirst(threads: ChatThread[]): ChatThread[] {
  return [...threads].sort((a, b) => {
    const ap = a.pinned ? 1 : 0;
    const bp = b.pinned ? 1 : 0;
    return bp - ap;
  });
}

/**
 * Filters threads by title or message content (case-insensitive).
 */
export function filterThreadsByQuery(threads: ChatThread[], rawQuery: string): ChatThread[] {
  const ordered = sortThreadsPinnedFirst(threads);
  const query = String(rawQuery || '').trim().toLowerCase();
  if (!query) return ordered;

  return ordered.filter((thread) => {
    if ((thread.title || '').toLowerCase().includes(query)) return true;
    return thread.messages.some((m) => {
      const mainText = (m.text || '').toLowerCase();
      const synth = (m.ceoFinalSynthesis || '').toLowerCase();
      if (mainText.includes(query) || synth.includes(query)) return true;
      return Boolean(
        m.selectedAgents?.some((a) => (a.contribution || '').toLowerCase().includes(query))
      );
    });
  });
}

/**
 * Converts a full chat thread into clean, readable Markdown for download or sharing.
 */
export function formatThreadAsMarkdown(thread: ChatThread): string {
  const lines: string[] = [
    `# ${thread.title || 'Friday Conversation'}`,
    '',
    `*Exported from Friday AI on ${new Date().toLocaleString()}*`,
    '',
    '---',
    '',
  ];

  for (const msg of thread.messages) {
    if (msg.role === 'user') {
      lines.push(`## You (${msg.timestamp || 'Just now'})`);
      lines.push(msg.text || '');
      lines.push('');
    } else {
      lines.push(`## Friday (${msg.timestamp || 'Just now'})`);
      if (msg.verificationBadge) {
        lines.push(`*${msg.verificationBadge}*`);
        lines.push('');
      }
      if (msg.selectedAgents && msg.selectedAgents.length > 0) {
        for (const ag of msg.selectedAgents) {
          lines.push(`### ${ag.agentName} — ${ag.taskFocus}`);
          lines.push(ag.contribution || '');
          lines.push('');
        }
      } else {
        lines.push(msg.text || msg.ceoFinalSynthesis || '');
        lines.push('');
      }
      if (msg.ceoFinalSynthesis && msg.selectedAgents && msg.selectedAgents.length > 1) {
        lines.push(`> **Summary:** ${msg.ceoFinalSynthesis}`);
        lines.push('');
      }
      if (msg.sources && msg.sources.length > 0) {
        lines.push('**Sources:**');
        for (const src of msg.sources) {
          lines.push(`- [${src.title}](${src.uri})`);
        }
        lines.push('');
      }
    }
    lines.push('---', '');
  }

  return lines.join('\n').trim() + '\n';
}

/**
 * Triggers a clean browser download of a Markdown file.
 */
export function downloadThreadMarkdown(thread: ChatThread): void {
  const content = formatThreadAsMarkdown(thread);
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeName =
    (thread.title || 'friday-chat')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'friday-chat';

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeName}.md`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

function extractReadableAssistantText(msg: ChatMessage): string {
  if (msg.selectedAgents && msg.selectedAgents.length > 0) {
    return msg.selectedAgents
      .map((a) => `### ${a.agentName}\n${a.contribution}`)
      .join('\n\n')
      .slice(0, 3200);
  }
  return String(msg.text || msg.ceoFinalSynthesis || '').slice(0, 3200);
}

/**
 * Encodes a compact, read-only share snapshot of a chat thread into a URL-safe hash token.
 */
export function encodeShareSnapshot(thread: ChatThread): string | null {
  const trimmedMessages = thread.messages.slice(-12).map((m) => ({
    role: m.role,
    text: m.role === 'assistant' ? extractReadableAssistantText(m) : String(m.text || '').slice(0, 800),
    timestamp: String(m.timestamp || '').slice(0, 32),
    ...(m.verificationBadge ? { badge: String(m.verificationBadge).slice(0, 60) } : {}),
    ...(m.sources && m.sources.length > 0
      ? {
          sources: m.sources
            .filter((s) => s && /^https?:\/\//i.test(String(s.uri || '')))
            .slice(0, 6)
            .map((s) => ({ title: String(s.title || 'Source').slice(0, 80), uri: String(s.uri).slice(0, 400) })),
        }
      : {}),
  }));

  const payload: SharedSnapshotPayload = {
    version: 1,
    title: String(thread.title || 'Shared Friday Chat').slice(0, 100),
    createdAt: new Date().toISOString(),
    messages: trimmedMessages,
  };

  try {
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    const encoded = bytesToBase64Url(bytes);
    if (encoded.length > MAX_SHARE_HASH_CHARS) {
      // Fallback: share only the most recent exchange if full history exceeds URL hash budget
      const compact: SharedSnapshotPayload = {
        ...payload,
        messages: payload.messages.slice(-4),
      };
      const compactEncoded = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(compact)));
      return compactEncoded.length <= MAX_SHARE_HASH_CHARS ? compactEncoded : null;
    }
    return encoded;
  } catch {
    return null;
  }
}

/**
 * Safely decodes and strictly validates a `#share=...` snapshot token.
 */
export function decodeShareSnapshot(rawHashToken: string): SharedSnapshotPayload | null {
  if (!rawHashToken || typeof rawHashToken !== 'string' || rawHashToken.length > MAX_SHARE_HASH_CHARS) {
    return null;
  }
  if (!/^[A-Za-z0-9\-_]+$/.test(rawHashToken)) return null;

  try {
    const bytes = base64UrlToBytes(rawHashToken);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.messages)) return null;

    const messages = parsed.messages
      .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string')
      .slice(0, 20)
      .map((m: any) => ({
        role: m.role as 'user' | 'assistant',
        text: String(m.text).slice(0, 4000),
        timestamp: String(m.timestamp || '').slice(0, 32),
        badge: typeof m.badge === 'string' ? m.badge.slice(0, 60) : undefined,
        sources: Array.isArray(m.sources)
          ? m.sources
              .filter((s: any) => s && typeof s.uri === 'string' && /^https?:\/\//i.test(s.uri))
              .slice(0, 8)
              .map((s: any) => ({
                title: String(s.title || 'Source').slice(0, 100),
                uri: String(s.uri).slice(0, 400),
              }))
          : undefined,
      }));

    if (messages.length === 0) return null;

    return {
      version: 1,
      title: String(parsed.title || 'Shared Friday Chat').slice(0, 120),
      createdAt: String(parsed.createdAt || new Date().toISOString()).slice(0, 40),
      messages,
    };
  } catch {
    return null;
  }
}

/**
 * Splits a readable message into natural streaming chunks without breaking mid-word.
 */
export function splitIntoStreamChunks(text: string, wordsPerChunk = 3): string[] {
  if (!text) return [];
  const tokens = text.split(/(\s+)/);
  const chunks: string[] = [];
  let buf = '';
  let wordCount = 0;

  for (const tok of tokens) {
    buf += tok;
    if (tok.trim().length > 0) wordCount++;
    if (wordCount >= wordsPerChunk) {
      chunks.push(buf);
      buf = '';
      wordCount = 0;
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}
