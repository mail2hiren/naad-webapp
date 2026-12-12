import { test, expect, type Page, type WebSocketRoute } from '@playwright/test';

/**
 * Live listening on the REAL capture path: fake microphone -> Web Audio PCM ->
 * WebSocket to the speech service, with the live-listen pass and the speech
 * service itself stubbed. Guards the iPhone fix: the stream must be raw
 * 16 kHz linear16 with its format named in the address (iPhones record MP4,
 * which the live service cannot decode), words must reach the screen, and a
 * dropped connection must be reopened with a new pass.
 */

const LIVE_FN = /\/functions\/v1\/live-listen/;
const FN = /\/functions\/v1\/transcribe-and-extract/;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
const LISTEN = 'wss://api.deepgram.com/v1/listen?model=nova-3&language=multi&diarize_model=latest&interim_results=true';

async function stubPass(page: Page) {
  const passes: unknown[] = [];
  await page.route(LIVE_FN, async (route) => {
    if (route.request().method() === 'OPTIONS') { await route.fulfill({ status: 204, headers: CORS }); return; }
    passes.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ access_token: 'test-pass', expires_in: 60, listen_url: LISTEN }) });
  });
  // The final upload when recording stops.
  await page.route(FN, async (route) => {
    if (route.request().method() === 'OPTIONS') { await route.fulfill({ status: 204, headers: CORS }); return; }
    await route.fulfill({ status: 422, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ error: 'no_speech', message: 'No speech was detected' }) });
  });
  return passes;
}

interface Socket { url: string; protocols: string; binaryBytes: number; textMessages: string[]; ws: WebSocketRoute }

async function stubSpeech(page: Page) {
  const sockets: Socket[] = [];
  await page.routeWebSocket(/wss:\/\/api\.deepgram\.com\/v1\/listen/, (ws) => {
    const s: Socket = { url: ws.url(), protocols: '', binaryBytes: 0, textMessages: [], ws };
    sockets.push(s);
    ws.onMessage((m) => {
      if (typeof m === 'string') s.textMessages.push(m);
      else s.binaryBytes += m.length;
    });
  });
  return sockets;
}

const result = (words: { w: string; spk: number }[]) => JSON.stringify({
  type: 'Results', is_final: true,
  channel: { alternatives: [{ transcript: words.map((x) => x.w).join(' '), words: words.map((x) => ({ word: x.w, punctuated_word: x.w, speaker: x.spk })) }] },
});

async function login(page: Page, role: string, email: string) {
  if (!page.url().endsWith('/login')) await page.goto('/login');
  await page.getByTestId('login-role').selectOption(role);
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill('pass1234');
  await page.getByTestId('login-submit').click();
}

/** A new walk-in, so the doctor sees a chart with no visit open yet and the Start recording button. */
async function openFreshChart(page: Page, name: string) {
  await login(page, 'receptionist', 'sunita@digiyaan.demo');
  await expect(page).toHaveURL(/\/reception$/);
  await page.getByTestId('nav-reception-walk-in').click();
  await page.getByTestId('intake-name').fill(name);
  await page.getByTestId('intake-age').fill('52');
  await page.getByTestId('intake-phone').fill('90099011225');
  await page.getByTestId('intake-complaint').fill('Knee pain on stairs');
  await page.getByTestId('register-patient').click();
  await expect(page.getByText('Patient registered and sent to queue')).toBeVisible();
  await page.getByTestId('sign-out').click();
  await expect(page).toHaveURL(/\/login$/);
  await login(page, 'surgeon', 'sagar@digiyaan.demo');
  await expect(page).toHaveURL(/\/doctor$/);
  const row = page.locator('div', { hasText: name }).filter({ has: page.getByTestId('open-chart') }).last();
  await row.getByTestId('open-chart').click();
}

test('streams 16 kHz PCM to the live service, shows the words, and reconnects after a drop', async ({ page }) => {
  const passes = await stubPass(page);
  const sockets = await stubSpeech(page);
  await openFreshChart(page, 'Live Stream Patient');
  await page.getByTestId('start-dictation').click();

  // One pass, one socket, in the PCM format.
  await expect.poll(() => sockets.length, { timeout: 10_000 }).toBe(1);
  expect(passes).toHaveLength(1);
  const u = new URL(sockets[0].url);
  expect(u.searchParams.get('encoding')).toBe('linear16');
  expect(u.searchParams.get('sample_rate')).toBe('16000');
  expect(u.searchParams.get('channels')).toBe('1');
  expect(u.searchParams.get('model')).toBe('nova-3');

  // Audio flows: about 32 kB a second of 16-bit 16 kHz mono.
  await expect.poll(() => sockets[0].binaryBytes, { timeout: 10_000 }).toBeGreaterThan(16_000);

  // Words come back to the screen, labelled by voice.
  sockets[0].ws.send(result([{ w: 'Where', spk: 0 }, { w: 'does', spk: 0 }, { w: 'it', spk: 0 }, { w: 'hurt?', spk: 0 }, { w: 'My', spk: 1 }, { w: 'knee.', spk: 1 }]));
  await expect(page.getByTestId('live-transcript')).toContainText('Where does it hurt?');
  await expect(page.getByTestId('live-transcript')).toContainText('My knee.');

  // The connection drops mid-visit: a new pass, a new socket, audio again.
  await sockets[0].ws.close({ code: 1011, reason: 'network' });
  await expect.poll(() => sockets.length, { timeout: 10_000 }).toBe(2);
  expect(passes).toHaveLength(2);
  await expect.poll(() => sockets[1].binaryBytes, { timeout: 10_000 }).toBeGreaterThan(8_000);
  sockets[1].ws.send(result([{ w: 'Since', spk: 1 }, { w: 'two', spk: 1 }, { w: 'months.', spk: 1 }]));
  await expect(page.getByTestId('live-transcript')).toContainText('Since two months.');
  await expect(page.getByTestId('live-transcript')).toContainText('Where does it hurt?'); // earlier words kept

  // Stopping ends the stream cleanly and does not reconnect.
  await page.getByTestId('stop-dictation').click();
  await expect.poll(() => sockets[1].textMessages.some((m) => m.includes('CloseStream')), { timeout: 5_000 }).toBe(true);
  await page.waitForTimeout(2_000);
  expect(sockets).toHaveLength(2);
});

test('a refused pass leaves recording working and says live view is unavailable', async ({ page }) => {
  await page.route(LIVE_FN, async (route) => {
    if (route.request().method() === 'OPTIONS') { await route.fulfill({ status: 204, headers: CORS }); return; }
    await route.fulfill({ status: 502, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ error: 'Live listening is not available right now.' }) });
  });
  const sockets = await stubSpeech(page);
  await openFreshChart(page, 'Live Refused Patient');
  await page.getByTestId('start-dictation').click();
  await expect(page.getByTestId('live-transcript')).toContainText('Live view is not available right now');
  await expect(page.getByTestId('stop-dictation')).toBeVisible(); // still recording
  expect(sockets).toHaveLength(0);
});

test('reception sees live words during a walk-in, nothing is sent while paused, and stop closes the stream', async ({ page }) => {
  const passes = await stubPass(page);
  const sockets = await stubSpeech(page);
  await login(page, 'receptionist', 'sunita@digiyaan.demo');
  await expect(page).toHaveURL(/\/reception$/);
  await page.getByTestId('nav-reception-walk-in').click();
  await page.getByTestId('intake-name').fill('Live Walk-in Patient');
  await page.getByTestId('start-ambient-intake').click();

  // A reception pass for the walk-in created by that click, then PCM audio.
  await expect.poll(() => sockets.length, { timeout: 10_000 }).toBe(1);
  expect(passes).toHaveLength(1);
  expect(passes[0]).toMatchObject({ action: 'pass', stage: 'reception' });
  expect(String((passes[0] as { patient_id?: string }).patient_id || '')).not.toBe('');
  expect(sockets[0].url).toContain('encoding=linear16');
  await expect.poll(() => sockets[0].binaryBytes, { timeout: 10_000 }).toBeGreaterThan(8000);

  sockets[0].ws.send(result([{ w: 'Name', spk: 0 }, { w: 'please?', spk: 0 }, { w: 'Ravi', spk: 1 }, { w: 'Kumar.', spk: 1 }]));
  const box = page.getByTestId('live-transcript');
  await expect(box).toContainText('You: Name please?');
  await expect(box).toContainText('Patient: Ravi Kumar.');

  // Paused: the stream stays open but no audio goes out.
  await page.getByTestId('pause-walkin-btn').click();
  await expect(page.getByTestId('resume-walkin-btn')).toBeVisible();
  await page.waitForTimeout(400);
  const held = sockets[0].binaryBytes;
  await page.waitForTimeout(1500);
  expect(sockets[0].binaryBytes).toBe(held);
  expect(sockets).toHaveLength(1);

  // Resumed: audio flows again on the same stream.
  await page.getByTestId('resume-walkin-btn').click();
  await expect.poll(() => sockets[0].binaryBytes, { timeout: 10_000 }).toBeGreaterThan(held + 4000);

  // Stop: the stream is told to close and is not reopened.
  await page.getByTestId('start-ambient-intake').click();
  await expect.poll(() => sockets[0].textMessages.some((m) => m.includes('CloseStream')), { timeout: 10_000 }).toBe(true);
  await page.waitForTimeout(2000);
  expect(sockets).toHaveLength(1);
});
