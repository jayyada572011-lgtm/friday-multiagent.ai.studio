import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  isAppBuildRequest,
  isCodingOrAppPrompt,
  normalizeCoderParameters,
} from '../src/server/codingAgentEngine.ts';
import {
  isIdeaOrActionPrompt,
  isWikipediaMatchRelevant,
} from '../src/server/ideaAndSearchEngine.ts';
import {
  isAllWorkDirectRequest,
  isMeaningfulUserRequest,
  runIndependentAllWorkAgent,
} from '../src/server/allWorkAgentEngine.ts';
import { detectShoppingIntent } from '../src/server/shoppingSearchEngine.ts';
import {
  BackgroundAutoSendEngine,
  computeServerScheduledAtUtc,
  formatIsoDateLabel,
  SENT_JOB_RETENTION_MS,
} from '../src/server/autoSendEngine.ts';
import {
  FREE_AUTO_MODEL_POOL,
  formatModelBadgeLabel,
  selectAutoModel,
} from '../src/server/autoModelRouter.ts';
import {
  buildOriginGuard,
  ChatRequestSchema,
  DeepResearchRequestSchema,
  InstagramPublishSchema,
  isSafeExternalHttpUrl,
  sanitizeErrorMessage,
  ScheduledMessageCreateSchema,
  timingSafeSecretMatch,
} from '../src/server/security.ts';
import {
  buildMessageCardSvg,
  isImageOrCardPrompt,
  parseCardRequestFromPrompt,
} from '../src/server/messageCardEngine.ts';
import { filterSlashCommands, parseChatCommand } from '../src/lib/chatCommandRouter.ts';
import { safeActionHref, safeExternalUrl, safeYouTubeEmbedUrl } from '../src/lib/safeUrl.ts';
import {
  buildAdaptiveFollowUps,
  buildClarityAndAccuracyDirective,
  detectRequestedAnswerStyle,
  pickOptimalThinkingLevel,
  polishAnswerClarity,
} from '../src/server/answerClarityEngine.ts';
import {
  decodeShareSnapshot,
  encodeShareSnapshot,
  filterThreadsByQuery,
  formatThreadAsMarkdown,
  sortThreadsPinnedFirst,
} from '../src/lib/chatUtils.ts';
import {
  getHealthMetrics,
  recordApiRequest,
  recordServerError,
} from '../src/server/healthMonitor.ts';
import {
  isSentScheduleItemExpired,
  pruneExpiredSentScheduleItems,
} from '../src/data/fridayData.ts';
import { chunkTextForStreaming } from '../src/server/streamHelper.ts';
import { NEW_CHAT_IDEAS, pickNextNewChatIdeas } from '../src/lib/newChatIdeas.ts';
import { normalizeSvgXmlEntities } from '../src/lib/sanitizeSvg.ts';
import {
  buildPersonalProfileDigest,
  buildUniqueFallbackWishes,
  extractInsightsFromChatHistory,
} from '../src/lib/personalMemoryEngine.ts';

test('timingSafeSecretMatch handles exact, mismatched, and empty inputs', () => {
  assert.equal(timingSafeSecretMatch('secret-123', 'secret-123'), true);
  assert.equal(timingSafeSecretMatch('secret-123', 'secret-124'), false);
  assert.equal(timingSafeSecretMatch('short', 'much-longer-secret'), false);
  assert.equal(timingSafeSecretMatch('', 'secret'), false);
  assert.equal(timingSafeSecretMatch('secret', ''), false);
});

test('Zod request validation schemas accept valid payloads and reject invalid ones', () => {
  assert.equal(ChatRequestSchema.safeParse({ prompt: 'What is React?', mode: 'fast' }).success, true);
  assert.equal(ChatRequestSchema.safeParse({ prompt: '', mode: 'fast' }).success, false);
  assert.equal(
    ChatRequestSchema.safeParse({ prompt: 'Hi', mode: 'invalid-mode' }).success,
    false
  );

  assert.equal(
    ScheduledMessageCreateSchema.safeParse({
      date: '2026-12-25',
      time: '09:00',
      channel: 'WHATSAPP',
      generatedMessage: 'Merry Christmas!',
    }).success,
    true
  );
  assert.equal(
    ScheduledMessageCreateSchema.safeParse({
      date: '25-12-2026',
      generatedMessage: 'Bad date format',
    }).success,
    false
  );
  assert.equal(
    ScheduledMessageCreateSchema.safeParse({
      generatedMessage: '',
    }).success,
    false
  );

  assert.equal(DeepResearchRequestSchema.safeParse({ query: 'Quantum computing' }).success, true);
  assert.equal(DeepResearchRequestSchema.safeParse({ query: '' }).success, false);
});

test('codingAgentEngine classifies coding and app build prompts accurately', () => {
  assert.equal(isCodingOrAppPrompt('Build a Pomodoro timer app in HTML'), true);
  assert.equal(isAppBuildRequest('Create an interactive todo tracker app'), true);
  assert.equal(isCodingOrAppPrompt('Write a birthday message for Mom'), false);
  assert.equal(isAppBuildRequest('Write a heartfelt apology letter'), false);

  const normalized = normalizeCoderParameters({
    stack: 'react-tailwind',
    thinkingLevel: 'xhigh',
    seed: 42,
  });
  assert.equal(normalized.stack, 'react-tailwind');
  assert.equal(normalized.thinkingLevel, 'xhigh');
  assert.equal(normalized.seed, 42);
});

test('ideaAndSearchEngine detects idea prompts and filters irrelevant Wikipedia titles', () => {
  assert.equal(isIdeaOrActionPrompt('I have an idea to start a homemade snack business'), true);
  assert.equal(isIdeaOrActionPrompt('Help me plan a small homemade bakery idea'), true);
  assert.equal(isIdeaOrActionPrompt('plan a mini coffee shop'), true);
  assert.equal(isIdeaOrActionPrompt('help me start a home-based tiffin service'), true);
  assert.equal(isIdeaOrActionPrompt('what is the main idea of Hamlet'), false);
  assert.equal(isIdeaOrActionPrompt('cheapest diary under 100 on Amazon'), false);
  assert.equal(
    isWikipediaMatchRelevant(
      'homemade snack startup idea',
      "List of Dragons' Den episodes",
      'This is a list of television episodes.'
    ),
    false
  );
  assert.equal(
    isWikipediaMatchRelevant(
      'What is React?',
      'React (software)',
      'React is a free and open-source front-end JavaScript library.'
    ),
    true
  );
});

test('detectShoppingIntent parses budget and store preference', () => {
  const result = detectShoppingIntent('cheapest diary under 100 and open flipkart');
  assert.equal(result.isShopping, true);
  assert.equal(result.maxPriceInr, 100);
  assert.equal(result.wantsOpenSite, true);
  assert.equal(result.preferredStore, 'flipkart');
});

test('autoSendEngine computes UTC timestamps and human labels accurately', () => {
  const res = computeServerScheduledAtUtc('2026-12-25', '09:30', -330); // IST UTC+5:30
  assert.equal(res.normalizedTime, '09:30');
  assert.equal(res.scheduledAtIso, '2026-12-25T04:00:00.000Z');
  assert.equal(formatIsoDateLabel('2026-12-25'), '25 Dec');
});

test('messageCardEngine detects image & card prompts and escapes SVG safely', () => {
  assert.equal(isImageOrCardPrompt('Make a birthday message card for Mom and send on WhatsApp'), true);
  assert.equal(isImageOrCardPrompt('Generate an image of a glowing futuristic city'), true);
  assert.equal(isImageOrCardPrompt('Build a React todo app with Tailwind CSS'), false);

  const parsed = parseCardRequestFromPrompt(
    'Make a birthday card for Mom in 9:16 story format and send on WhatsApp',
    [{ name: 'Mom', phone: '+919800000001' }]
  );
  assert.equal(parsed.kind, 'message-card');
  assert.equal(parsed.occasion, 'Birthday');
  assert.equal(parsed.recipientName, 'Mom');
  assert.equal(parsed.recipientTarget, '+919800000001');
  assert.equal(parsed.aspectRatio, '9:16');
  assert.equal(parsed.wantsAutoSend, true);

  const svg = buildMessageCardSvg({
    occasion: 'Birthday',
    recipientName: 'Mom',
    headline: 'Happy <Birthday> & Joy!',
    messageText: 'Love & warm wishes <script>alert(1)</script>',
    senderName: 'Alex',
    themeId: 'festive-gold',
    aspectRatio: '1:1',
  });
  assert.equal(svg.includes('<svg'), true);
  assert.equal(svg.includes('<script>'), false);
  assert.equal(svg.includes('&lt;script&gt;'), true);

  // Casual phrasings & negative guards
  assert.equal(isImageOrCardPrompt('happy birthday card for rahul'), true);
  assert.equal(isImageOrCardPrompt('card for mom'), true);
  assert.equal(isImageOrCardPrompt('photo of a calm beach at sunset'), true);
  assert.equal(isImageOrCardPrompt('poster for coffee shop opening'), true);
  assert.equal(isImageOrCardPrompt('explain this image carefully'), false);

  const lowerName = parseCardRequestFromPrompt('happy birthday card for rahul');
  assert.equal(lowerName.recipientName, 'Rahul');
  assert.equal(lowerName.occasion, 'Birthday');

  // Prompt-driven arbitrary card occasions (e.g. New Year, Housewarming, custom)
  assert.equal(isImageOrCardPrompt('make a card for new year'), true);
  const newYearParsed = parseCardRequestFromPrompt('make a card for new year');
  assert.equal(newYearParsed.kind, 'message-card');
  assert.equal(newYearParsed.occasion, 'New Year');
  assert.equal(newYearParsed.recipientName, '');

  const newYearSvg = buildMessageCardSvg({
    occasion: newYearParsed.occasion,
    headline: 'Happy New Year!',
    messageText: 'Wishing you a sparkling year ahead!',
    themeId: newYearParsed.themeId,
    aspectRatio: '1:1',
  });
  assert.equal(newYearSvg.includes('🎆'), true);
  assert.equal(/&nbsp;/i.test(newYearSvg), false);

  const houseParsed = parseCardRequestFromPrompt('make a card for housewarming');
  assert.equal(houseParsed.occasion, 'Housewarming');
  assert.equal(houseParsed.recipientName, '');

  const customParsed = parseCardRequestFromPrompt('make a card for finishing my first marathon');
  assert.equal(customParsed.kind, 'message-card');
  assert.equal(customParsed.occasion.toLowerCase().includes('marathon'), true);
  assert.equal(customParsed.recipientName, '');
});

test('chatCommandRouter parses slash commands and natural-language tool launchers', () => {
  assert.deepEqual(parseChatCommand('/tools'), { kind: 'open-tools-grid', tab: 'tools' });
  assert.deepEqual(parseChatCommand('/card'), { kind: 'open-tools-grid', tab: 'card' });
  assert.deepEqual(parseChatCommand('/card Birthday wish for Rahul'), {
    kind: 'generate-card',
    prompt: 'Make a message card: Birthday wish for Rahul',
  });
  assert.deepEqual(parseChatCommand('/image glowing lotus pond'), {
    kind: 'generate-image',
    prompt: 'Generate an image of glowing lotus pond',
  });
  assert.deepEqual(parseChatCommand('/code'), {
    kind: 'open-modal',
    modal: 'code-studio',
    label: 'Code Studio',
  });
  assert.deepEqual(parseChatCommand('open price compare'), {
    kind: 'open-modal',
    modal: 'price-compare',
    label: 'Price Compare',
  });
  assert.deepEqual(parseChatCommand('show all tools'), { kind: 'open-tools-grid', tab: 'tools' });
  assert.deepEqual(parseChatCommand('/docs'), {
    kind: 'open-modal',
    modal: 'google-docs',
    label: 'Google Docs',
  });
  assert.deepEqual(parseChatCommand('/docs quarterly report'), {
    kind: 'open-modal',
    modal: 'google-docs',
    label: 'Google Docs',
    initialQuery: 'quarterly report',
  });
  assert.deepEqual(parseChatCommand('/slides pitch'), {
    kind: 'open-modal',
    modal: 'google-slides',
    label: 'Google Slides',
    initialQuery: 'pitch',
  });
  assert.deepEqual(parseChatCommand('/sheets expenses'), {
    kind: 'open-modal',
    modal: 'google-sheets',
    label: 'Google Sheets',
    initialQuery: 'expenses',
  });
  assert.deepEqual(parseChatCommand('/meet abc-defg-hij'), {
    kind: 'open-modal',
    modal: 'google-meet',
    label: 'Google Meet',
    initialQuery: 'abc-defg-hij',
  });
  assert.deepEqual(parseChatCommand('/classroom'), {
    kind: 'open-modal',
    modal: 'google-classroom',
    label: 'Google Classroom',
  });
  assert.deepEqual(parseChatCommand('/keep'), {
    kind: 'open-modal',
    modal: 'google-keep',
    label: 'Google Keep',
  });
  assert.deepEqual(parseChatCommand('/occasions'), {
    kind: 'open-modal',
    modal: 'occasion-blast',
    label: 'Occasion Cards',
  });
  assert.deepEqual(parseChatCommand('open google docs'), {
    kind: 'open-modal',
    modal: 'google-docs',
    label: 'Google Docs',
  });
  assert.deepEqual(parseChatCommand('create a meet link'), {
    kind: 'open-modal',
    modal: 'google-meet',
    label: 'Google Meet',
  });
  assert.deepEqual(parseChatCommand('show my classes'), {
    kind: 'open-modal',
    modal: 'google-classroom',
    label: 'Google Classroom',
  });
  assert.equal(parseChatCommand('What is the price of milk today?'), null);
  assert.equal(parseChatCommand('How do I use VLOOKUP in Google Sheets?'), null);

  const filtered = filterSlashCommands('/ca');
  assert.equal(filtered.some((item) => item.command === '/card'), true);
  assert.equal(filterSlashCommands('/sl').some((item) => item.command === '/slides'), true);
  assert.equal(filterSlashCommands('/card birthday').length, 0);
});

test('security helpers block SSRF targets, unsafe URL schemes, cross-origin spoofing, and token leaks', () => {
  // SSRF URL filtering
  assert.equal(isSafeExternalHttpUrl('https://example.com/photo.jpg', true), true);
  assert.equal(isSafeExternalHttpUrl('http://example.com/photo.jpg', true), false);
  assert.equal(isSafeExternalHttpUrl('http://169.254.169.254/latest/meta-data/', false), false);
  assert.equal(isSafeExternalHttpUrl('https://127.0.0.1/secret', true), false);
  assert.equal(isSafeExternalHttpUrl('https://10.0.0.5/internal', true), false);
  assert.equal(isSafeExternalHttpUrl('https://192.168.1.1/admin', true), false);
  assert.equal(isSafeExternalHttpUrl('https://100.64.0.1/cgnat', true), false);
  assert.equal(isSafeExternalHttpUrl('https://[::ffff:127.0.0.1]/loop', true), false);
  assert.equal(isSafeExternalHttpUrl('https://metadata.google.internal/computeMetadata/v1/', true), false);
  assert.equal(isSafeExternalHttpUrl('https://user:pass@example.com/x', true), false);

  // Error sanitization
  const leaked = sanitizeErrorMessage('Failed: access_token=EAA1234567890abcdefg&foo=bar Bearer abcdefghijklm AIzaSyDummyTestKey1234567890123');
  assert.equal(leaked.includes('EAA1234567890abcdefg'), false);
  assert.equal(leaked.includes('abcdefghijklm'), false);
  assert.equal(leaked.includes('AIzaSyDummyTestKey1234567890123'), false);
  assert.equal(leaked.includes('[REDACTED'), true);

  // Client URL & embed helpers
  assert.equal(safeExternalUrl('javascript:alert(1)'), null);
  assert.equal(safeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(safeExternalUrl('https://www.google.com/search?q=test'), 'https://www.google.com/search?q=test');
  assert.equal(safeActionHref('javascript:alert(1)'), null);
  assert.equal(safeActionHref('tel:+919800000001'), 'tel:+919800000001');
  assert.equal(safeYouTubeEmbedUrl('https://evil.example.com/embed/abc'), '');
  assert.equal(
    safeYouTubeEmbedUrl('https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1'),
    'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1'
  );

  // Instagram publish schema validation
  assert.equal(
    InstagramPublishSchema.safeParse({
      accessToken: 'valid_token_12345',
      igUserId: '../evil',
      imageUrl: 'https://example.com/img.png',
    }).success,
    false
  );

  // Origin guard blocks untrusted .run.app cross-origin mutation
  const guard = buildOriginGuard();
  let blockedStatus = 0;
  let calledNext = false;
  guard(
    {
      method: 'POST',
      path: '/api/friday/chat',
      headers: {
        origin: 'https://evil-attacker.run.app',
        host: 'my-real-app.run.app',
      },
    } as any,
    {
      status: (code: number) => {
        blockedStatus = code;
        return { json: () => {} };
      },
    } as any,
    () => {
      calledNext = true;
    }
  );
  assert.equal(calledNext, false);
  assert.equal(blockedStatus, 403);
});

test('answerClarityEngine selects readable styles, optimal thinking depth, and strips robotic filler', () => {
  assert.equal(detectRequestedAnswerStyle('Explain inflation in simple words'), 'simple');
  assert.equal(detectRequestedAnswerStyle('Give me step by step guide to bake bread'), 'steps');
  assert.equal(detectRequestedAnswerStyle('Compare React vs Vue for beginners'), 'compare');
  assert.equal(detectRequestedAnswerStyle('Give me a short answer on photosynthesis'), 'short');

  assert.equal(
    pickOptimalThinkingLevel({ mode: 'fast', prompt: 'Hi Friday' }),
    'low'
  );
  assert.equal(
    pickOptimalThinkingLevel({ mode: 'fast', prompt: 'Compare mutual funds vs fixed deposits and calculate tax impact?' }),
    'medium'
  );
  assert.equal(
    pickOptimalThinkingLevel({ mode: 'deep-research', prompt: 'Climate policy' }),
    'high'
  );

  const polished = polishAnswerClarity(
    "Great question!\n\nCertainly! Gravity pulls objects toward each other.\n\n\n\nExample: an apple falling."
  );
  assert.equal(polished.startsWith('Gravity pulls objects'), true);
  assert.equal(polished.includes('\n\n\n'), false);

  const directive = buildClarityAndAccuracyDirective('simple');
  assert.equal(directive.includes('ULTRA-SIMPLE'), true);
  assert.equal(buildAdaptiveFollowUps('gravity', 'simple').length, 3);
});

test('chatUtils handles pinning, search filtering, Markdown export, and safe share snapshots', () => {
  const threads: any[] = [
    {
      id: 't1',
      title: 'Weekly grocery list',
      pinned: false,
      messages: [
        { id: 'm1', role: 'user', text: 'Buy milk and apples', timestamp: '10:00' },
        { id: 'm2', role: 'assistant', text: 'Added milk and apples to your list.', timestamp: '10:01' },
      ],
    },
    {
      id: 't2',
      title: 'Inflation explainer',
      pinned: true,
      messages: [
        { id: 'm3', role: 'user', text: 'Explain inflation simply', timestamp: '09:00' },
        {
          id: 'm4',
          role: 'assistant',
          text: 'Inflation means prices rise over time.',
          timestamp: '09:01',
          verificationBadge: 'Verified',
          sources: [
            { title: 'Wikipedia', uri: 'https://en.wikipedia.org/wiki/Inflation' },
            { title: 'Bad Link', uri: 'javascript:alert(1)' },
          ],
        },
      ],
    },
  ];

  const sorted = sortThreadsPinnedFirst(threads);
  assert.equal(sorted[0].id, 't2');
  assert.equal(sorted[1].id, 't1');

  assert.equal(filterThreadsByQuery(threads, 'apples').length, 1);
  assert.equal(filterThreadsByQuery(threads, 'apples')[0].id, 't1');
  assert.equal(filterThreadsByQuery(threads, 'nonexistent-xyz').length, 0);
  assert.equal(filterThreadsByQuery(threads, '')[0].id, 't2');

  const md = formatThreadAsMarkdown(threads[1]);
  assert.equal(md.includes('# Inflation explainer'), true);
  assert.equal(md.includes('## You (09:00)'), true);
  assert.equal(md.includes('## Friday (09:01)'), true);
  assert.equal(md.includes('https://en.wikipedia.org/wiki/Inflation'), true);

  const token = encodeShareSnapshot(threads[1]);
  assert.equal(typeof token, 'string');
  assert.ok(token && token.length > 10);

  const decoded = decodeShareSnapshot(token!);
  assert.ok(decoded);
  assert.equal(decoded!.version, 1);
  assert.equal(decoded!.title, 'Inflation explainer');
  assert.equal(decoded!.messages.length, 2);
  // Unsafe javascript: source link must be stripped
  assert.equal(decoded!.messages[1].sources?.length, 1);
  assert.equal(decoded!.messages[1].sources?.[0].uri, 'https://en.wikipedia.org/wiki/Inflation');

  // Reject tampered or invalid tokens
  assert.equal(decodeShareSnapshot('not valid base64!!!'), null);
  assert.equal(decodeShareSnapshot(''), null);
  const badPayload = Buffer.from(JSON.stringify({ version: 2, messages: [] })).toString('base64url');
  assert.equal(decodeShareSnapshot(badPayload), null);
});

test('healthMonitor tracks requests, errors, and error rate accurately', () => {
  const before = getHealthMetrics();
  recordApiRequest();
  recordApiRequest();
  recordServerError('/api/test', 500, 'Simulated boom');
  const after = getHealthMetrics();

  assert.equal(after.totalRequests, before.totalRequests + 2);
  assert.equal(after.totalErrors, before.totalErrors + 1);
  assert.equal(after.uptimeSeconds >= 0, true);
  assert.equal(after.errorRatePct >= 0 && after.errorRatePct <= 100, true);
  assert.ok(after.lastErrorAt);
});

test('streamHelper chunkTextForStreaming preserves full text without breaking words', () => {
  assert.deepEqual(chunkTextForStreaming(''), []);
  const text = 'Inflation simply means the general rise in prices over time.';
  const chunks = chunkTextForStreaming(text, 3);
  assert.ok(chunks.length >= 3);
  assert.equal(chunks.join(''), text);
});

test('newChatIdeas rotates fresh unique ideas across consecutive new chats', () => {
  assert.ok(NEW_CHAT_IDEAS.length >= 12);
  const store = new Map<string, string>();
  const origLS = (globalThis as any).localStorage;
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
  };
  try {
    const first = pickNextNewChatIdeas(3);
    const second = pickNextNewChatIdeas(3);
    assert.equal(first.length, 3);
    assert.equal(second.length, 3);
    const firstPrompts = new Set(first.map((i) => i.prompt));
    assert.equal(firstPrompts.size, 3);
    assert.equal(
      second.some((i) => firstPrompts.has(i.prompt)),
      false
    );
  } finally {
    if (origLS === undefined) {
      delete (globalThis as any).localStorage;
    } else {
      (globalThis as any).localStorage = origLS;
    }
  }
});

test('message cards and SVG entity normalization emit strict XML without &nbsp;', () => {
  const cardSvg = buildMessageCardSvg({
    occasion: 'Festival',
    recipientName: 'Everyone',
    headline: 'Happy New Year',
    messageText: 'Warmest wishes for a joyous New Year,\n\nEveryone! Cheers & peace.',
    senderName: 'Alex',
    themeId: 'festive-gold',
    aspectRatio: '1:1',
  });
  assert.equal(cardSvg.includes('&nbsp;'), false);
  assert.equal(cardSvg.includes('&#160;'), false);
  assert.equal(cardSvg.includes('xmlns="http://www.w3.org/2000/svg"'), true);

  const normalized = normalizeSvgXmlEntities(
    '<svg><text>A&nbsp;B &copy; 2026 &mdash; Hello&hellip; &ldquo;Hi&rdquo; &bull; &times;</text></svg>'
  );
  assert.equal(normalized.includes('&nbsp;'), false);
  assert.equal(normalized.includes('&#160;'), true);
  assert.equal(normalized.includes('&#169;'), true);
  assert.equal(normalized.includes('&#8212;'), true);
  assert.equal(normalized.includes('&#8230;'), true);
  assert.equal(normalized.includes('&#8220;'), true);
  assert.equal(normalized.includes('&#8221;'), true);
  assert.equal(normalized.includes('&#8226;'), true);
  assert.equal(normalized.includes('&#215;'), true);
});

test('ScheduledMessageCreateSchema validates optional image mediaDataUrl strictly', () => {
  const tinyPngDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  assert.equal(
    ScheduledMessageCreateSchema.safeParse({
      date: '2026-12-31',
      time: '23:59',
      channel: 'WHATSAPP',
      generatedMessage: 'Happy New Year!',
      mediaDataUrl: tinyPngDataUrl,
      mediaMimeType: 'image/png',
      mediaTitle: 'Happy New Year Card',
    }).success,
    true
  );
  assert.equal(
    ScheduledMessageCreateSchema.safeParse({
      date: '2026-12-31',
      time: '23:59',
      channel: 'WHATSAPP',
      generatedMessage: 'Bad media payload',
      mediaDataUrl: 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
    }).success,
    false
  );
  assert.equal(
    ScheduledMessageCreateSchema.safeParse({
      date: '2026-12-31',
      time: '23:59',
      channel: 'WHATSAPP',
      generatedMessage: 'Malformed data URL',
      mediaDataUrl: 'javascript:alert(1)',
    }).success,
    false
  );
});

test('personalMemoryEngine learns from full chat history and writes distinct wishes per contact', () => {
  const threads: any[] = [
    {
      id: 't-learn',
      title: 'Daily planning',
      messages: [
        {
          id: 'u1',
          role: 'user',
          text: 'My name is Asha and I wake up at 6:30 am. I sleep at 11 pm. I work as a home baker in Pune.',
          timestamp: '09:00',
        },
        {
          id: 'u2',
          role: 'user',
          text: 'My goal is to launch weekend cake boxes. Reply in Hinglish please. My mom is Sunita.',
          timestamp: '09:05',
        },
      ],
    },
  ];
  const learned = extractInsightsFromChatHistory(threads, []);
  const keys = learned.map((m) => m.key);
  assert.equal(keys.includes('User Name'), true);
  assert.equal(keys.includes('Wake Time'), true);
  assert.equal(keys.includes('Sleep Time'), true);
  assert.equal(keys.includes('Goal & Focus'), true);
  assert.equal(keys.includes('Language Preference'), true);

  const digest = buildPersonalProfileDigest({
    memories: learned.map((m, i) => ({ ...m, id: `m-${i}`, updatedAt: '' })),
    userProfile: { displayName: 'Asha' },
    threads,
  });
  assert.equal(digest.includes('Asha'), true);
  assert.equal(digest.includes('Wake Time'), true);

  const contacts = [
    { id: 'c1', name: 'Mom', phone: '+919800000001', email: '', relation: 'Family' },
    { id: 'c2', name: 'Rahul', phone: '+919800000002', email: '', relation: 'Friend' },
    { id: 'c3', name: 'Priya', phone: '+919800000003', email: '', relation: 'Colleague' },
  ];
  const batch1 = buildUniqueFallbackWishes({
    occasion: 'Diwali',
    contacts,
    channel: 'WHATSAPP',
    senderName: 'Asha',
    seed: 10,
  });
  assert.equal(batch1.length, 3);
  assert.equal(new Set(batch1.map((w) => w.messageText)).size, 3);

  const batch2 = buildUniqueFallbackWishes({
    occasion: 'Diwali',
    contacts,
    channel: 'WHATSAPP',
    senderName: 'Asha',
    usedWishes: batch1.map((w) => w.messageText),
    seed: 11,
  });
  assert.equal(batch2.length, 3);
  assert.equal(new Set(batch2.map((w) => w.messageText)).size, 3);
  const firstSet = new Set(batch1.map((w) => w.messageText));
  assert.equal(
    batch2.some((w) => firstSet.has(w.messageText)),
    false
  );
});

test('BackgroundAutoSendEngine never fakes sent status and persists media & carrier errors honestly', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-autosend-test-'));
  const carrierKeys = [
    'APP_URL',
    'WHATSAPP_ACCESS_TOKEN',
    'WHATSAPP_PHONE_NUMBER_ID',
    'TWILIO_ACCOUNT_SID',
    'TWILIO_AUTH_TOKEN',
    'TWILIO_WHATSAPP_FROM',
    'TWILIO_SMS_FROM',
    'RESEND_API_KEY',
    'RESEND_FROM_EMAIL',
    'AUTO_SEND_WEBHOOK_URL',
  ];
  const savedEnv = Object.fromEntries(carrierKeys.map((k) => [k, process.env[k]]));
  const originalFetch = globalThis.fetch;

  try {
    for (const k of carrierKeys) delete process.env[k];
    const engine = new BackgroundAutoSendEngine(tmpRoot);
    const tinyPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    // 1. Due job with image & no carriers configured -> honest ready_to_send (NOT sent)
    const job1 = engine.upsertJob({
      id: 'test-honest-job-1',
      date: '2026-01-01',
      time: '00:01',
      channel: 'WHATSAPP',
      recipientName: 'Mom',
      recipientTarget: '+919800000001',
      generatedMessage: 'Happy New Year with love!',
      mediaDataUrl: tinyPng,
      mediaMimeType: 'image/png',
      mediaTitle: 'New Year Card',
      publicOrigin: 'https://example-app.run.app',
    });
    assert.equal(job1.hasMedia, true);
    assert.equal(
      job1.mediaUrl,
      'https://example-app.run.app/api/friday/media/test-honest-job-1'
    );
    assert.ok(engine.getMediaFilePath('test-honest-job-1'));

    const sentResult = await engine.sendJobNow('test-honest-job-1');
    assert.ok(sentResult);
    assert.equal(sentResult!.deliveryStatus, 'ready_to_send');
    assert.equal(sentResult!.dispatchedByServer, false);
    assert.equal(sentResult!.deliveryMethod, 'manual_handoff');
    assert.equal(
      /due & ready to send/i.test(sentResult!.deliveryNote || '') &&
        /due-queue|gmail|send image/i.test(sentResult!.deliveryNote || ''),
      true
    );

    const snap = engine.getSnapshot();
    assert.equal(snap.readyCount, 1);
    assert.equal(snap.sentCount, 0);

    // 2. Configured webhook returning HTTP 500 -> honest failed status (never fake sent)
    process.env.AUTO_SEND_WEBHOOK_URL = 'https://hooks.example.com/friday';
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ message: 'Upstream carrier rejected request' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });

    const failedResult = await engine.sendJobNow('test-honest-job-1');
    assert.ok(failedResult);
    assert.equal(failedResult!.deliveryStatus, 'failed');
    assert.equal(failedResult!.dispatchedByServer, false);
    assert.equal(
      (failedResult!.deliveryNote || '').includes('Upstream carrier rejected request'),
      true
    );
    assert.equal(engine.getSnapshot().failedCount, 1);

    // 3. Configured webhook returning HTTP 200 -> real sent status with media payload
    let capturedBody: any = null;
    globalThis.fetch = async (_url, init) => {
      capturedBody = JSON.parse(String(init?.body || '{}'));
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const okResult = await engine.sendJobNow('test-honest-job-1');
    assert.ok(okResult);
    assert.equal(okResult!.deliveryStatus, 'sent');
    assert.equal(okResult!.dispatchedByServer, true);
    assert.equal(okResult!.deliveryMethod, 'webhook_relay');
    assert.equal(capturedBody.mediaTitle, 'New Year Card');
    assert.ok(capturedBody.mediaDataUrl?.startsWith('data:image/png;base64,'));
    assert.equal(
      capturedBody.mediaUrl,
      'https://example-app.run.app/api/friday/media/test-honest-job-1'
    );
    // 4. WhatsApp Cloud API must NOT silently downgrade a card image job to text-only if media upload fails
    delete process.env.AUTO_SEND_WEBHOOK_URL;
    process.env.WHATSAPP_ACCESS_TOKEN = 'test-wa-token';
    process.env.WHATSAPP_PHONE_NUMBER_ID = '1234567890';
    let waMessagesCalled = false;
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.endsWith('/media')) {
        return new Response(JSON.stringify({ error: { message: 'Unsupported image mime' } }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (u.endsWith('/messages')) {
        waMessagesCalled = true;
      }
      return new Response('{}', { status: 200 });
    };
    const waJob = engine.upsertJob({
      id: 'test-no-downgrade-wa',
      date: '2028-01-01',
      time: '00:01',
      channel: 'WHATSAPP',
      recipientName: 'Mom',
      recipientTarget: '+919800000001',
      generatedMessage: 'Happy Birthday with card!',
      mediaDataUrl: tinyPng,
      mediaMimeType: 'image/png',
      mediaTitle: 'Birthday Card',
    });
    const waRes = await engine.sendJobNow(waJob.id);
    assert.ok(waRes);
    assert.equal(waMessagesCalled, false);
    assert.equal(waRes!.deliveryStatus, 'failed');
    assert.equal((waRes!.deliveryNote || '').includes('WhatsApp image upload failed'), true);

    // 5. Twilio without public HTTPS APP_URL must NOT silently send text-only for an image job
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    process.env.TWILIO_ACCOUNT_SID = 'AC00000000000000000000000000000000';
    process.env.TWILIO_AUTH_TOKEN = 'test-twilio-token';
    process.env.TWILIO_WHATSAPP_FROM = 'whatsapp:+14155238886';
    let twilioCalled = false;
    globalThis.fetch = async () => {
      twilioCalled = true;
      return new Response('{}', { status: 200 });
    };
    const twJob = engine.upsertJob({
      id: 'test-no-downgrade-tw',
      date: '2028-01-01',
      time: '00:01',
      channel: 'WHATSAPP',
      recipientName: 'Mom',
      recipientTarget: '+919800000001',
      generatedMessage: 'Happy Birthday with card!',
      mediaDataUrl: tinyPng,
      mediaMimeType: 'image/png',
      mediaTitle: 'Birthday Card',
    });
    const twRes = await engine.sendJobNow(twJob.id);
    assert.ok(twRes);
    assert.equal(twilioCalled, false);
    assert.equal(twRes!.deliveryStatus, 'failed');
    assert.equal((twRes!.deliveryNote || '').includes('APP_URL'), true);

    // 6. No-API due-queue returns ready_to_send jobs with mediaUrl and acknowledgeDueJob marks them sent honestly
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_WHATSAPP_FROM;
    const noApiJob = engine.upsertJob({
      id: 'test-no-api-due-1',
      date: '2028-01-01',
      time: '00:01',
      channel: 'EMAIL',
      recipientName: 'Asha',
      recipientTarget: 'asha@example.com',
      generatedMessage: 'Happy New Year with your card!',
      mediaDataUrl: tinyPng,
      mediaMimeType: 'image/png',
      mediaTitle: 'New Year Card',
    });
    const noApiDue = await engine.sendJobNow(noApiJob.id);
    assert.ok(noApiDue);
    assert.equal(noApiDue!.deliveryStatus, 'ready_to_send');

    const queue = engine.getDueQueueItems('https://example-app.run.app');
    const found = queue.find((item) => item.id === 'test-no-api-due-1');
    assert.ok(found);
    assert.equal(found!.hasMedia, true);
    assert.equal(found!.mediaUrl, 'https://example-app.run.app/api/friday/media/test-no-api-due-1');

    const acked = engine.acknowledgeDueJob('test-no-api-due-1', 'gmail_oauth', 'Sent via Gmail OAuth');
    assert.ok(acked);
    assert.equal(acked!.deliveryStatus, 'sent');
    assert.equal(acked!.deliveryMethod, 'gmail_oauth');
    assert.equal(acked!.dispatchedByServer, false);
    assert.equal(
      engine.getDueQueueItems('https://example-app.run.app').some((item) => item.id === 'test-no-api-due-1'),
      false
    );
  } finally {
    globalThis.fetch = originalFetch;
    for (const k of carrierKeys) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('allWorkAgentEngine handles tasks independently without Google grounding or other agents', () => {
  assert.equal(isAllWorkDirectRequest('All-Work Agent: plan my week'), true);
  assert.equal(isAllWorkDirectRequest('Help me organize my daily routine and automate my bills'), true);
  assert.equal(isAllWorkDirectRequest('Explain inflation'), false);

  assert.equal(isMeaningfulUserRequest('zzqxjvbnm qwertplmokn'), false);
  assert.equal(isMeaningfulUserRequest('Explain how solar panels work'), true);
  assert.equal(isMeaningfulUserRequest('18% of 2500'), true);
  assert.equal(isMeaningfulUserRequest('मेरा दिन प्लान करो'), true);

  const mathRes = runIndependentAllWorkAgent({ prompt: '18% of 2500' });
  assert.equal(mathRes.selectedAgents.length, 1);
  assert.equal(mathRes.selectedAgents[0].agentName, 'All-Work Agent');
  assert.equal(mathRes.isGoogleGrounded, false);
  assert.equal(mathRes.selectedAgents[0].contribution.includes('450'), true);

  const solarRes = runIndependentAllWorkAgent({
    prompt: 'Explain how solar panels work and give me a checklist to install them at home',
  });
  assert.equal(solarRes.selectedAgents.length, 1);
  assert.equal(solarRes.selectedAgents[0].agentName, 'All-Work Agent');
  assert.equal(solarRes.isGoogleGrounded, false);
  assert.equal(/photovoltaic|inverter/i.test(solarRes.selectedAgents[0].contribution), true);
  assert.equal(solarRes.selectedAgents[0].contribution.includes('Checklist'), true);

  const routineRes = runIndependentAllWorkAgent({
    prompt: 'Help me organize my daily routine and automate my bills with ₹60,000 income',
  });
  assert.equal(routineRes.selectedAgents.length, 1);
  assert.equal(routineRes.selectedAgents[0].contribution.includes('30,000'), true);
  assert.equal(/autopay/i.test(routineRes.selectedAgents[0].contribution), true);

  const anyRes = runIndependentAllWorkAgent({
    prompt: 'Organize my balcony garden and water plants weekly',
  });
  assert.equal(anyRes.selectedAgents.length, 1);
  assert.equal(anyRes.selectedAgents[0].agentName, 'All-Work Agent');
  assert.equal(/couldn't reach a live source/i.test(anyRes.selectedAgents[0].contribution), false);
});

test('BackgroundAutoSendEngine sanitizes SVG card media, upgrades SVG to PNG cleanly, and removes all sibling files on delete', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-svg-autosend-'));
  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const dirtySvg =
    '<svg viewBox="0 0 200 200"><script>alert(1)</script><foreignObject><div>bad</div></foreignObject><rect width="200" height="200" onerror="alert(2)" fill="#111"/><text x="20" y="100" fill="#fff">Happy Birthday</text></svg>';
  const svgDataUrl = `data:image/svg+xml;base64,${Buffer.from(dirtySvg, 'utf-8').toString('base64')}`;

  assert.equal(
    ScheduledMessageCreateSchema.safeParse({
      date: '2028-02-01',
      time: '09:00',
      channel: 'WHATSAPP',
      generatedMessage: 'Happy Birthday Mom!',
      mediaDataUrl: svgDataUrl,
      mediaMimeType: 'image/svg+xml',
      mediaTitle: 'Birthday Card',
    }).success,
    true
  );

  const savedToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const savedPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  try {
    const engine = new BackgroundAutoSendEngine(tmpRoot);
    const job = engine.upsertJob({
      id: 'test-svg-card-1',
      date: '2028-02-01',
      time: '09:00',
      channel: 'WHATSAPP',
      recipientName: 'Mom',
      recipientTarget: '+919876543210',
      generatedMessage: 'Happy Birthday Mom!',
      mediaDataUrl: svgDataUrl,
      mediaMimeType: 'image/svg+xml',
      mediaTitle: 'Birthday Card',
      publicOrigin: 'https://example-app.run.app',
    });
    assert.equal(job.hasMedia, true);
    assert.equal(job.mediaMimeType, 'image/svg+xml');
    const savedSvgMeta = engine.getMediaFilePath('test-svg-card-1');
    assert.ok(savedSvgMeta);
    assert.equal(savedSvgMeta!.mimeType, 'image/svg+xml');
    const savedSvgContent = fs.readFileSync(savedSvgMeta!.filePath, 'utf-8');
    assert.equal(/<script|foreignObject|onerror/i.test(savedSvgContent), false);
    assert.equal(savedSvgContent.includes('Happy Birthday'), true);

    // WhatsApp Cloud API must reject raw SVG honestly instead of sending invalid media or dropping image
    process.env.WHATSAPP_ACCESS_TOKEN = 'test-wa-token';
    process.env.WHATSAPP_PHONE_NUMBER_ID = '123456';
    const waSvgRes = await engine.sendJobNow('test-svg-card-1');
    assert.ok(waSvgRes);
    assert.equal(waSvgRes!.deliveryStatus, 'failed');
    assert.equal(/SVG/i.test(waSvgRes!.deliveryNote || ''), true);

    // Upgrading SVG -> PNG replaces the file and deletes the stale .svg
    const upgraded = engine.updateJob('test-svg-card-1', {
      mediaDataUrl: tinyPng,
      mediaMimeType: 'image/png',
    });
    assert.ok(upgraded);
    assert.equal(upgraded!.mediaMimeType, 'image/png');
    const mediaDir = path.join(tmpRoot, '.friday-data', 'media');
    assert.equal(fs.existsSync(path.join(mediaDir, 'test-svg-card-1.png')), true);
    assert.equal(fs.existsSync(path.join(mediaDir, 'test-svg-card-1.svg')), false);

    // Delete removes the PNG cleanly
    assert.equal(engine.deleteJob('test-svg-card-1'), true);
    assert.equal(engine.getMediaFilePath('test-svg-card-1'), null);
  } finally {
    if (savedToken === undefined) delete process.env.WHATSAPP_ACCESS_TOKEN;
    else process.env.WHATSAPP_ACCESS_TOKEN = savedToken;
    if (savedPhoneId === undefined) delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    else process.env.WHATSAPP_PHONE_NUMBER_ID = savedPhoneId;
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Auto-Send engine and Friday Smart Schedule auto-remove sent items and media after 2 hours', () => {
  const sentMs = Date.parse('2026-12-23T12:00:00.000Z');
  const sentIso = new Date(sentMs).toISOString();
  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  assert.equal(SENT_JOB_RETENTION_MS, 2 * 60 * 60 * 1000);

  // 1. Client Smart Schedule helper: keeps recent sent, non-sent, and regular items; drops sent >= 2h
  const scheduleItems = [
    {
      id: 'reg-1',
      time: '10:00',
      title: 'Team Sync',
      category: 'Meeting' as const,
      completed: false,
    },
    {
      id: 'sched-1',
      time: '15:00',
      title: 'Future Wish',
      category: 'Auto-Message' as const,
      completed: false,
      isAutoMessage: true,
      deliveryStatus: 'scheduled' as const,
    },
    {
      id: 'ready-1',
      time: '11:00',
      title: 'Ready Wish',
      category: 'Auto-Message' as const,
      completed: false,
      isAutoMessage: true,
      deliveryStatus: 'ready_to_send' as const,
    },
    {
      id: 'sent-old',
      time: '12:00',
      title: 'Sent Birthday Card',
      category: 'Auto-Message' as const,
      completed: false,
      isAutoMessage: true,
      deliveryStatus: 'sent' as const,
      sentAtIso: sentIso,
    },
    {
      id: 'sent-recent',
      time: '13:30',
      title: 'Recent Sent Card',
      category: 'Auto-Message' as const,
      completed: false,
      isAutoMessage: true,
      deliveryStatus: 'sent' as const,
      sentAtIso: new Date(sentMs + 90 * 60 * 1000).toISOString(),
    },
  ];

  // Before 2 hours: nothing removed
  const before2h = pruneExpiredSentScheduleItems(scheduleItems, sentMs + SENT_JOB_RETENTION_MS - 1000);
  assert.equal(before2h.changed, false);
  assert.equal(before2h.items.length, 5);
  assert.equal(isSentScheduleItemExpired(scheduleItems[3], sentMs + SENT_JOB_RETENTION_MS - 1000), false);

  // At 2 hours: ONLY sent-old removed
  const at2h = pruneExpiredSentScheduleItems(scheduleItems, sentMs + SENT_JOB_RETENTION_MS);
  assert.equal(at2h.changed, true);
  assert.equal(at2h.removedCount, 1);
  assert.equal(at2h.items.some((i) => i.id === 'sent-old'), false);
  assert.equal(at2h.items.some((i) => i.id === 'sent-recent'), true);
  assert.equal(at2h.items.some((i) => i.id === 'reg-1'), true);
  assert.equal(at2h.items.some((i) => i.id === 'sched-1'), true);
  assert.equal(at2h.items.some((i) => i.id === 'ready-1'), true);

  // 2. Server BackgroundAutoSendEngine: deletes expired sent job AND its media file after 2 hours
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-2h-prune-'));
  try {
    const engine = new BackgroundAutoSendEngine(tmpRoot);
    const job = engine.upsertJob({
      id: 'test-2h-sent-1',
      date: '2026-12-23',
      time: '12:00',
      channel: 'WHATSAPP',
      recipientName: 'Mom',
      recipientTarget: '+919876543210',
      generatedMessage: 'Happy Birthday Mom!',
      mediaDataUrl: tinyPng,
      mediaMimeType: 'image/png',
      mediaTitle: 'Birthday Card',
      deliveryStatus: 'sent',
      deliveryMethod: 'gmail_oauth',
    });
    assert.ok(engine.getMediaFilePath(job.id));

    // Set exact sentAtIso via disk reload simulation? Easier: pass future nowMs to pruneExpiredSentJobs
    const baseSentMs = job.sentAtIso ? Date.parse(job.sentAtIso) : Date.now();
    assert.equal(engine.pruneExpiredSentJobs(baseSentMs + SENT_JOB_RETENTION_MS - 10_000), 0);
    assert.ok(engine.getMediaFilePath(job.id));

    const removed = engine.pruneExpiredSentJobs(baseSentMs + SENT_JOB_RETENTION_MS + 1000);
    assert.equal(removed, 1);
    assert.equal(engine.getMediaFilePath(job.id), null);
    assert.equal(
      engine.getSnapshot().jobs.some((j) => j.id === 'test-2h-sent-1'),
      false
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('BackgroundAutoSendEngine fires on exact time and uploads WhatsApp card media once per multi-recipient job', async () => {
  // 1. Relative /api/friday/media/:id URL is valid in ScheduledMessageCreateSchema; arbitrary paths rejected
  assert.equal(
    ScheduledMessageCreateSchema.safeParse({
      date: '2028-01-01',
      time: '09:00',
      channel: 'WHATSAPP',
      generatedMessage: 'Hi!',
      mediaUrl: '/api/friday/media/s-automsg-12345',
    }).success,
    true
  );
  assert.equal(
    ScheduledMessageCreateSchema.safeParse({
      date: '2028-01-01',
      time: '09:00',
      channel: 'WHATSAPP',
      generatedMessage: 'Hi!',
      mediaUrl: 'javascript:alert(1)',
    }).success,
    false
  );

  // 2. Shared WhatsApp media upload + exact-time wake-up (no 5s wait)
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-fast-autosend-'));
  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const originalFetch = globalThis.fetch;
  const savedToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const savedPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  let uploadCount = 0;
  let messageSendCount = 0;
  const engine = new BackgroundAutoSendEngine(tmpRoot);

  try {
    process.env.WHATSAPP_ACCESS_TOKEN = 'test-wa-token';
    process.env.WHATSAPP_PHONE_NUMBER_ID = '987654';
    globalThis.fetch = (async (input: any) => {
      const url = String(input);
      if (url.endsWith('/media')) {
        uploadCount += 1;
        return new Response(JSON.stringify({ id: 'shared-media-id-1' }), { status: 200 });
      }
      if (url.endsWith('/messages')) {
        messageSendCount += 1;
        return new Response(JSON.stringify({ messages: [{ id: `wamid.${messageSendCount}` }] }), { status: 200 });
      }
      return new Response('unexpected', { status: 500 });
    }) as typeof fetch;

    const job = engine.upsertJob({
      id: 'test-wa-multi-1',
      date: '2028-01-01',
      time: '09:00',
      channel: 'WHATSAPP',
      recipients: [
        { name: 'Mom', target: '+919876543210' },
        { name: 'Dad', target: '+919876543211' },
        { name: 'Sis', target: '+919876543212' },
      ],
      generatedMessage: 'Happy Diwali!',
      mediaDataUrl: tinyPng,
      mediaMimeType: 'image/png',
      mediaTitle: 'Diwali Card',
    });

    const dispatched = await engine.sendJobNow(job.id);
    assert.ok(dispatched);
    assert.equal(dispatched!.deliveryStatus, 'sent');
    assert.equal(uploadCount, 1);
    assert.equal(messageSendCount, 3);

    // Exact-time wake-up check: arm a job 180ms in the future (No-API fast-path) and verify it fires promptly
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    const t0 = Date.now();
    const fastJob = engine.upsertJob({
      id: 'test-exact-wake-1',
      date: '2028-01-01',
      time: '09:00',
      scheduledAtMs: t0 + 180,
      channel: 'WHATSAPP',
      recipientName: 'Mom',
      recipientTarget: '+919876543210',
      generatedMessage: 'On time!',
      autoSendEnabled: true,
    });
    assert.equal(fastJob.deliveryStatus, 'scheduled');
    await new Promise((r) => setTimeout(r, 450));
    const after = engine.getSnapshot().jobs.find((j) => j.id === 'test-exact-wake-1');
    assert.ok(after);
    assert.equal(after!.deliveryStatus, 'ready_to_send');
  } finally {
    engine.stop();
    globalThis.fetch = originalFetch;
    if (savedToken === undefined) delete process.env.WHATSAPP_ACCESS_TOKEN;
    else process.env.WHATSAPP_ACCESS_TOKEN = savedToken;
    if (savedPhoneId === undefined) delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    else process.env.WHATSAPP_PHONE_NUMBER_ID = savedPhoneId;
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('autoModelRouter routes strictly among free models based on prompt complexity', () => {
  assert.deepEqual(FREE_AUTO_MODEL_POOL, [
    'gemini-3.5-flash-lite',
    'gemini-helium',
    'gemini-4-hydrogen',
  ]);
  assert.equal(ChatRequestSchema.safeParse({ prompt: 'Hello', mode: 'auto' }).success, true);

  // Fast tier -> Flash Lite
  const fast = selectAutoModel({ prompt: 'Hi there!' });
  assert.equal(fast.primaryModel, 'gemini-3.5-flash-lite');
  assert.equal(fast.badgeLabel, 'Flash Lite');
  assert.equal(fast.thinkingLevel, undefined);

  // Balanced tier -> Helium
  const balanced = selectAutoModel({ prompt: 'Write a warm birthday wish email for my sister' });
  assert.equal(balanced.primaryModel, 'gemini-helium');
  assert.equal(balanced.badgeLabel, 'Helium');
  assert.equal(balanced.thinkingLevel, 'low');

  // Complex tier -> Hydrogen (coding / SQL / attachment)
  const complexCode = selectAutoModel({
    prompt: 'Refactor this TypeScript Drizzle SQL migration and fix the race condition',
  });
  assert.equal(complexCode.primaryModel, 'gemini-4-hydrogen');
  assert.equal(complexCode.badgeLabel, 'Hydrogen');
  assert.notEqual(complexCode.thinkingLevel, 'minimal');

  const withAttachment = selectAutoModel({
    prompt: 'What is in this photo?',
    hasAttachment: true,
  });
  assert.equal(withAttachment.primaryModel, 'gemini-4-hydrogen');
  assert.equal(withAttachment.badgeLabel, 'Hydrogen');

  // Badge label formatting
  assert.equal(formatModelBadgeLabel('gemini-3.5-flash-lite'), 'Flash Lite');
  assert.equal(formatModelBadgeLabel('gemini-helium'), 'Helium');
  assert.equal(formatModelBadgeLabel('gemini-4-hydrogen'), 'Hydrogen');
  assert.equal(formatModelBadgeLabel('unknown-model'), undefined);
});
