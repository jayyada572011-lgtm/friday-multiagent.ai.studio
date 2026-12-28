import type { Response } from 'express';

/**
 * Sets standard Server-Sent Events headers and flushes immediately.
 */
export function initSseStream(res: Response): void {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof (res as any).flushHeaders === 'function') {
    (res as any).flushHeaders();
  }
}

/**
 * Writes a typed SSE event frame cleanly.
 */
export function sendSseEvent(res: Response, event: string, data: unknown): void {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

/**
 * Splits a text response into natural word-level chunks for smooth SSE streaming.
 */
export function chunkTextForStreaming(text: string, wordsPerChunk = 4): string[] {
  if (!text) return [];
  const tokens = text.split(/(\s+)/);
  const out: string[] = [];
  let buf = '';
  let count = 0;
  for (const tok of tokens) {
    buf += tok;
    if (tok.trim().length > 0) count++;
    if (count >= wordsPerChunk) {
      out.push(buf);
      buf = '';
      count = 0;
    }
  }
  if (buf) out.push(buf);
  return out;
}

export function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
