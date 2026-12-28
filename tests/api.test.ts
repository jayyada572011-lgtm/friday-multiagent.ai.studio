import assert from 'node:assert/strict';
import test from 'node:test';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

test('GET /api/health returns 200 with uptime and error-rate metrics (no secrets)', async () => {
  const res = await fetch(`${BASE_URL}/api/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, 'ok');
  assert.equal(typeof data.uptimeSeconds, 'number');
  assert.equal(typeof data.totalRequests, 'number');
  assert.equal(typeof data.totalErrors, 'number');
  assert.equal(typeof data.errorRatePct, 'number');
  assert.equal('apiKey' in data, false);
  assert.equal('GEMINI_API_KEY' in data, false);
});

test('POST /api/friday/chat rejects empty prompt with 400 and answers valid query', async () => {
  const badRes = await fetch(`${BASE_URL}/api/friday/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: '', mode: 'fast' }),
  });
  assert.equal(badRes.status, 400);

  const okRes = await fetch(`${BASE_URL}/api/friday/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: 'Explain inflation in simple words', mode: 'fast' }),
  });
  assert.equal(okRes.status, 200);
  const payload = await okRes.json();
  const text = JSON.stringify(payload).toLowerCase();
  assert.equal(text.includes('inflation') || text.includes('price'), true);
});

test('POST /api/friday/chat/stream emits SSE status, chunk, and complete events', async () => {
  const res = await fetch(`${BASE_URL}/api/friday/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: 'Explain inflation in simple words', mode: 'fast' }),
  });
  assert.equal(res.status, 200);
  const contentType = res.headers.get('content-type') || '';
  assert.equal(contentType.includes('text/event-stream'), true);

  const body = await res.text();
  assert.equal(body.includes('event: status'), true);
  assert.equal(body.includes('event: chunk'), true);
  assert.equal(body.includes('event: complete'), true);
});

test('Origin guard blocks untrusted cross-origin mutating API requests with 403', async () => {
  const res = await fetch(`${BASE_URL}/api/friday/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://evil-attacker.run.app',
    },
    body: JSON.stringify({ prompt: 'hi', mode: 'fast' }),
  });
  assert.equal(res.status, 403);
});

test('POST /api/friday/chat returns real bakery plan instead of no-source fallback', async () => {
  const res = await fetch(`${BASE_URL}/api/friday/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: 'Help me plan a small homemade bakery idea', mode: 'fast' }),
  });
  assert.equal(res.status, 200);
  const payload = await res.json();
  const text = JSON.stringify(payload).toLowerCase();
  assert.equal(text.includes("couldn't reach a live"), false);
  assert.equal(text.includes('bakery'), true);
  assert.equal(payload.selectedAgents.length >= 1, true);
  assert.equal(text.includes('easy way to remember'), false);
});

test('POST /api/friday/chat keeps unresolvable fallback honest without fake specialist filler', async () => {
  const res = await fetch(`${BASE_URL}/api/friday/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: 'zzqxjvbnm qwertplmokn', mode: 'fast' }),
  });
  assert.equal(res.status, 200);
  const payload = await res.json();
  const text = JSON.stringify(payload).toLowerCase();
  assert.equal(String(payload.verificationBadge || '').includes('3 Agents'), false);
  if (payload.isGoogleGrounded === false && payload.selectedAgents.length === 1) {
    assert.equal(String(payload.ceoFinalSynthesis || ''), '');
  } else {
    // Live AI answered unresolvable gibberish: must honestly acknowledge unclear/random input
    assert.equal(/random|unclear|meaningful|gibberish|couldn't understand|recognizable/i.test(text), true);
  }
});

test('Scheduled message media upload stores PNG, serves via /api/friday/media/:id, and cleans up on delete', async () => {
  const tinyPngDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const createRes = await fetch(`${BASE_URL}/api/friday/scheduled-messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Auto-send image test',
      date: '2027-01-01',
      time: '09:00',
      channel: 'WHATSAPP',
      recipientName: 'Test Contact',
      recipientTarget: '+919800000099',
      generatedMessage: 'Happy New Year with image!',
      autoSendEnabled: false,
      mediaDataUrl: tinyPngDataUrl,
      mediaMimeType: 'image/png',
      mediaTitle: 'New Year Card',
    }),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  const jobId = created?.job?.id;
  assert.ok(jobId);
  assert.equal(created?.job?.hasMedia, true);

  try {
    const mediaRes = await fetch(`${BASE_URL}/api/friday/media/${encodeURIComponent(jobId)}`);
    assert.equal(mediaRes.status, 200);
    assert.equal(mediaRes.headers.get('content-type')?.startsWith('image/png'), true);
    assert.equal(mediaRes.headers.get('cross-origin-resource-policy'), 'cross-origin');
    const bytes = new Uint8Array(await mediaRes.arrayBuffer());
    assert.ok(bytes.byteLength > 20);
  } finally {
    const delRes = await fetch(
      `${BASE_URL}/api/friday/scheduled-messages/${encodeURIComponent(jobId)}`,
      { method: 'DELETE' }
    );
    assert.equal(delRes.status, 200);
  }

  const afterDeleteRes = await fetch(`${BASE_URL}/api/friday/media/${encodeURIComponent(jobId)}`);
  assert.equal(afterDeleteRes.status, 404);
});

test('POST /api/friday/generate-unique-wishes returns distinct wishes for every contact', async () => {
  const res = await fetch(`${BASE_URL}/api/friday/generate-unique-wishes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      occasion: 'New Year',
      dateLabel: '1 Jan',
      channel: 'WHATSAPP',
      tone: 'Warm & heartfelt',
      senderName: 'Asha',
      contacts: [
        { id: 'c1', name: 'Mom', phone: '+919800000001', relation: 'Family' },
        { id: 'c2', name: 'Rahul', phone: '+919800000002', relation: 'Friend' },
        { id: 'c3', name: 'Priya', phone: '+919800000003', relation: 'Colleague' },
      ],
    }),
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(Array.isArray(data.wishes), true);
  assert.equal(data.wishes.length, 3);
  const uniqueMessages = new Set(data.wishes.map((w: any) => String(w.messageText || '').trim()));
  assert.equal(uniqueMessages.size, 3);
});

test('POST /api/friday/build-routine returns structured routine blocks', async () => {
  const res = await fetch(`${BASE_URL}/api/friday/build-routine`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      targetDate: '2026-12-22',
      userGoal: 'Morning exercise, bakery orders, and evening reading',
      profileDigest: 'Wake Time: 6:30 am. Sleep Time: 11 pm.',
      calendarEvents: [
        { summary: 'Doctor Appointment', startDate: '2026-12-22', startTime: '11:00', endTime: '12:00', isAllDay: false },
      ],
    }),
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(Array.isArray(data.blocks), true);
  assert.ok(data.blocks.length >= 4);
  assert.equal(typeof data.blocks[0].time, 'string');
  assert.equal(typeof data.blocks[0].title, 'string');
});


