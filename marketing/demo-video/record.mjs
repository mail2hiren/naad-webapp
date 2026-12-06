// Records the Naad demo video's picture: the real app in mock mode (fictional
// demo hospital) plus the animated title pages in scenes/. One segment per
// scene, captured frame by frame over the Chrome DevTools screencast, with a
// log of when each voice line starts. build.mjs turns that into the video.
//
// The recorder is the conductor: `say(id)` starts a line (logged for the
// audio mix and the subtitle band) and waits for it to finish; conversation
// lines also step the app's demo clock so each line appears on screen as it is
// spoken. Needs the mock dev server (VITE_USE_MOCK=1 npm run dev) on :5173.
//
//   node marketing/demo-video/record.mjs [scene ...]

import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BUILD = join(HERE, 'build');
mkdirSync(join(BUILD, 'shots'), { recursive: true });
const BASE = process.env.NAAD_URL ?? 'http://localhost:5173';
const audio = JSON.parse(readFileSync(join(BUILD, 'audio', 'manifest.json'), 'utf8'));
const W = 1600, H = 780, DSF = 1.5; // frames are 2400 x 1170, scaled to 1920 x 936 (room to zoom); the subtitle band adds 144 below
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const only = process.argv.slice(2);

// ---------- page furniture: a visible cursor with a click ripple ----------
const CURSOR = `
(() => {
  if (window.__cursor) return;
  const install = () => {
    const c = document.createElement('div'); c.id = '__cursor';
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 9.5-6.6 1.3L16 20.6l-2.9 1.3-3.6-7.9L4 18.6z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: 'fixed', left: '-40px', top: '-40px', zIndex: 2147483647, pointerEvents: 'none', transition: 'opacity .25s', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.35))' });
    document.documentElement.appendChild(c);
    addEventListener('mousemove', (e) => { c.style.left = (e.clientX - 3) + 'px'; c.style.top = (e.clientY - 2) + 'px'; }, true);
    addEventListener('mousedown', (e) => {
      const r = document.createElement('div');
      Object.assign(r.style, { position: 'fixed', left: (e.clientX - 18) + 'px', top: (e.clientY - 18) + 'px', width: '36px', height: '36px', borderRadius: '50%',
        background: 'rgba(14,165,152,.35)', border: '2px solid rgba(14,165,152,.9)', zIndex: 2147483646, pointerEvents: 'none', transform: 'scale(.3)', transition: 'transform .45s ease-out, opacity .45s ease-out' });
      document.documentElement.appendChild(r);
      requestAnimationFrame(() => { r.style.transform = 'scale(1.4)'; r.style.opacity = '0'; });
      setTimeout(() => r.remove(), 600);
    }, true);
    window.__cursor = c;
  };
  if (document.documentElement) install(); else addEventListener('DOMContentLoaded', install);
})();`;

// ---------- one recording session over a page ----------
class Take {
  constructor(page) { this.page = page; this.mouse = { x: W * 0.62, y: H * 0.55 }; }

  async start(name) {
    this.name = name; this.dir = join(BUILD, 'seg', name);
    rmSync(this.dir, { recursive: true, force: true }); mkdirSync(this.dir, { recursive: true });
    this.frames = []; this.events = []; this.n = 0;
    this.cdp = await this.page.context().newCDPSession(this.page);
    this.t0 = performance.now();
    this.cdp.on('Page.screencastFrame', async ({ data, sessionId }) => {
      const t = (performance.now() - this.t0) / 1000;
      const f = `f${String(this.n++).padStart(6, '0')}.jpg`;
      writeFileSync(join(this.dir, f), Buffer.from(data, 'base64'));
      this.frames.push({ f, t });
      try { await this.cdp.send('Page.screencastFrameAck', { sessionId }); } catch { /* stopped */ }
    });
    const vp = this.page.viewportSize();
    await this.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: Math.round(vp.width * DSF), maxHeight: Math.round(vp.height * DSF), everyNthFrame: 1 });
    // Nudge a repaint so the first frame lands at t=0.
    await this.page.evaluate(() => { document.documentElement.style.outline = '0 solid transparent'; });
    await sleep(120);
  }

  now() { return (performance.now() - this.t0) / 1000; }
  mark(type, data = {}) { this.events.push({ type, t: this.now(), ...data }); }
  chapter(text) { this.mark('chapter', { text }); }

  async end(tail = 0.6) {
    await sleep(tail * 1000);
    const end = this.now();
    await this.cdp.send('Page.stopScreencast');
    await sleep(150);
    await this.cdp.detach();
    writeFileSync(join(BUILD, 'seg', `${this.name}.json`), JSON.stringify({ name: this.name, end, W, H, DSF, phone: !!this.phone, frames: this.frames, events: this.events }, null, 1));
    console.log(`  ${this.name}: ${end.toFixed(1)}s, ${this.frames.length} frames`);
  }

  /** Starts a voice line now; resolves when it has been said (plus `after` seconds). */
  async say(id, after = 0.35) {
    const a = audio[id]; if (!a) throw new Error(`no audio for ${id}`);
    this.mark('line', { id });
    await sleep((a.dur + after) * 1000);
  }
  /** Starts a line and runs `during` while it plays; waits for both. */
  async sayWhile(id, during, after = 0.35) { await Promise.all([this.say(id, after), during()]); }

  // ---- camera and hands ----
  async glide(x, y, ms = 650) {
    const { x: x0, y: y0 } = this.mouse; const steps = Math.max(12, Math.round(ms / 16));
    for (let i = 1; i <= steps; i++) {
      const k = i / steps, e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      await this.page.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e);
      await sleep(ms / steps);
    }
    this.mouse = { x, y };
  }
  async into(loc, block = 'center') {
    await loc.evaluate((el, b) => el.scrollIntoView({ behavior: 'smooth', block: b }), block);
    await sleep(900);
  }
  async scrollTo(loc, offset = 90) {
    await loc.evaluate((el, off) => {
      const y = el.getBoundingClientRect().top + scrollY - off;
      scrollTo({ top: y, behavior: 'smooth' });
    }, offset);
    await sleep(1000);
  }
  async click(loc, { pause = 250, scroll = true } = {}) {
    await loc.waitFor({ state: 'visible' });
    if (scroll) {
      const box0 = await loc.boundingBox();
      if (!box0 || box0.y < 60 || box0.y + box0.height > H - 40) await this.into(loc);
    }
    const b = await loc.boundingBox();
    await this.glide(b.x + b.width / 2, b.y + b.height / 2);
    await sleep(pause);
    await this.page.mouse.down(); await sleep(70); await this.page.mouse.up();
    await sleep(350);
  }
  async type(loc, text, delay = 55) {
    await this.click(loc);
    await this.page.keyboard.type(text, { delay });
    await sleep(200);
  }
  /** Camera move, applied in post (build.mjs): ease towards `loc` at `scale`. */
  async zoom(loc, scale = 1.35, ms = 900) {
    const b = await loc.boundingBox();
    // Never crop away part of the thing we are pointing at.
    const fit = Math.min(scale, (W * 0.94) / b.width, (H * 0.94) / b.height);
    this.mark('zoom', { cx: b.x + b.width / 2, cy: b.y + b.height / 2, z: Math.max(1, fit), d: ms / 1000 });
    await sleep(ms + 100);
  }
  async unzoom(ms = 800) {
    this.mark('zoom', { z: 1, d: ms / 1000 });
    await sleep(ms + 100);
  }
}

// ---------- app helpers (off camera) ----------
async function login(page, role, email) {
  if (!page.url().endsWith('/login')) {
    const out = page.getByTestId('sign-out');
    if (await out.isVisible().catch(() => false)) await out.click();
    else await page.goto(`${BASE}/login`);
  }
  await page.getByTestId('login-role').selectOption(role);
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill('pass1234'); // mock-mode demo password only
  await page.getByTestId('login-submit').click();
  await page.waitForLoadState('networkidle');
  await sleep(900);
  await page.evaluate(() => scrollTo(0, 0));
}
async function dismissToasts(page) {
  for (const b of await page.getByRole('button', { name: /dismiss|close notification/i }).all()) await b.click().catch(() => {});
}
async function fakeTime(page) { return page.evaluate(() => Date.now()); }

// ---------- scene pages (animated titles) ----------
async function scenePage(take, file, cues) {
  const page = take.page;
  await page.goto(pathToFileURL(join(HERE, 'scenes', file)).href);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await sleep(300);
  return {
    cue: (n) => page.evaluate((n) => window.cue?.(n), n),
  };
}

// =====================================================================
const scenes = {
  async hook(t) {
    const s = await scenePage(t, 'hook.html');
    await t.start('hook');
    await s.cue(1); await sleep(800);
    await t.say('hook1', 0.5);
    await s.cue(2);
    await t.say('hook2', 0.6);
    await s.cue(3);
    await t.end(0.8);
  },
  async title(t) {
    const s = await scenePage(t, 'title.html');
    await t.start('title');
    await s.cue(1); await sleep(700);
    await t.say('title', 0.9);
    await t.end(0.6);
  },

  async desk(t) {
    const p = t.page;
    await login(p, 'receptionist', 'sunita@digiyaan.demo');
    await p.getByTestId('nav-reception-walk-in').click();
    await sleep(800);
    await t.start('desk');
    t.chapter('Front desk · Walk-in');
    await t.say('desk1', 0.3);
    await t.say('r0', 0.25);
    await t.sayWhile('r1', () => t.type(p.getByTestId('intake-name'), 'Rajesh Patil', 70), 0.2);
    await t.say('r2', 0.2);
    await t.sayWhile('r3', () => t.type(p.getByTestId('intake-age'), '56', 120), 0.2);
    await t.say('r4', 0.2);
    await t.sayWhile('r5', () => t.type(p.getByTestId('intake-phone'), '98200 45117', 75), 0.2);
    await t.say('r6', 0.2);
    await t.sayWhile('r7', async () => { await sleep(600); await t.type(p.getByTestId('intake-complaint'), 'Right knee pain for 2 months, worse on stairs', 38); }, 0.3);
    await t.click(p.getByTestId('register-patient'));
    await t.say('r8', 0.3);
    await t.say('desk2', 0.4);
    await t.end();
  },

  async consult(t) {
    const p = t.page;
    await login(p, 'surgeon', 'sagar@digiyaan.demo');
    await dismissToasts(p);
    await t.start('consult');
    t.chapter('Doctor · Orthopedics OPD');
    const row = p.getByTestId('my-waiting-row').filter({ hasText: 'Rajesh Patil' });
    await t.sayWhile('q1', async () => { await sleep(1800); await t.glide(900, 420); await sleep(1200); await t.click(row.getByTestId('call-this')); });
    await sleep(600);
    await t.scrollTo(p.getByTestId('start-dictation'), 330);
    // Hold the app's demo clock: each line appears when it is spoken.
    await p.clock.pauseAt((await fakeTime(p)) + 500);
    await t.sayWhile('q2', async () => { await sleep(4500); await t.click(p.getByTestId('start-dictation')); });
    t.chapter('Live consultation · Hindi + English');
    const turn = async (id, after = 0.35) => {
      await t.sayWhile(id, async () => { await sleep(450); await p.clock.runFor(1800); }, after);
    };
    for (const id of ['c0', 'c1', 'c2', 'c3', 'c4', 'c5']) await turn(id);
    await sleep(500);
    await t.zoom(p.getByText('Clinical Whisperer').first(), 1.3);
    await t.say('live1', 0.3);
    await t.unzoom();
    for (const id of ['c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12', 'c13']) await turn(id);
    await p.clock.runFor(1800);
    await p.clock.resume();
    await sleep(700);
    await t.click(p.getByTestId('stop-dictation'));
    await sleep(2600);
    await p.getByRole('button', { name: 'Close' }).waitFor();
    await sleep(900);
    await t.click(p.getByRole('button', { name: 'Close' }));
    await sleep(500);
    const card = p.getByTestId('not-asked');
    await t.into(card);
    await t.zoom(card, 1.25);
    await t.say('stop1', 0.4);
    await t.unzoom();
    await t.end(0.3);
  },

  async facts(t) {
    const p = t.page;
    await t.start('facts');
    t.chapter('Facts, each with its evidence');
    const tray = p.getByTestId('facts-review');
    await t.scrollTo(tray, 20);
    const allergy = tray.getByTestId('fact-row').filter({ hasText: 'Allergy: penicillin' });
    await t.sayWhile('facts1', async () => {
      await sleep(2500);
      await t.click(allergy.getByRole('button', { name: 'Evidence' }));
      await sleep(400);
      await t.zoom(allergy, 1.3);
    }, 0.6);
    await t.unzoom();
    const unv = tray.getByTestId('facts-unverified');
    await t.into(unv);
    await t.sayWhile('facts2', async () => { await sleep(1200); await t.zoom(unv, 1.35); }, 0.4);
    await t.unzoom();
    const exam = p.getByTestId('fact-row').filter({ hasText: 'Crepitus' });
    await t.into(exam);
    await t.say('facts3', 0.4);
    await t.end(0.3);
  },

  async drafts(t) {
    const p = t.page;
    await t.start('drafts');
    t.chapter('Approve the visit');
    const d = p.getByTestId('visit-drafts');
    await t.scrollTo(d, 20);
    await p.screenshot({ path: join(BUILD, 'shots', 'chart.png') }); // for the clinic scene's laptop
    await t.sayWhile('drafts1', async () => { await sleep(2500); await t.zoom(d.locator('[data-kind="rx"]').first(), 1.25); await sleep(3500); await t.unzoom(); });
    await t.sayWhile('drafts2', async () => { await sleep(900); await t.click(d.getByTestId('drafts-approve-all')); });
    await sleep(800);
    await t.end(0.3);
  },

  async sign(t) {
    const p = t.page;
    await t.start('sign');
    t.chapter('Sign, safely');
    await t.sayWhile('sign1', async () => {
      await sleep(600);
      await t.click(p.getByTestId('authorize-route'));
      const dlg = p.getByTestId('left-out-dialog');
      await dlg.waitFor();
      await sleep(3200);
      await t.click(dlg.getByTestId('left-out-add'));
    }, 0.3);
    const h = p.getByTestId('history-flow');
    await t.scrollTo(h, 40);
    await t.zoom(h, 1.2);
    await t.say('sign2', 0.4);
    await t.unzoom();
    await t.sayWhile('sign3', async () => { await t.click(p.getByTestId('authorize-route')); });
    await sleep(800);
    await t.end(0.4);
  },

  async memory(t) {
    const p = t.page;
    await dismissToasts(p);
    // Inside the app (a reload would wipe the demo's in-memory data).
    await p.evaluate(() => { history.pushState({}, '', '/doctor'); dispatchEvent(new PopStateEvent('popstate')); });
    await sleep(1500);
    await p.evaluate(() => scrollTo(0, 0));
    await t.start('memory');
    t.chapter('Patient memory');
    const meera = p.getByText('Meera Nair', { exact: false }).first();
    await t.sayWhile('mem1', async () => {
      await t.click(p.getByRole('button', { name: 'Continue' }).first().or(p.getByRole('link', { name: 'Continue' }).first()));
      await sleep(1800);
      const snap = p.getByTestId('patient-snapshot');
      await t.zoom(snap, 1.2);
      await sleep(3800);
      await t.unzoom();
    }, 0.3);
    void meera;
    const histTab = p.getByRole('tab', { name: /^History/ }).or(p.getByRole('button', { name: /^History$/ })).first();
    await t.click(histTab);
    await sleep(800);
    const ask = p.getByTestId('ask-chart-input');
    await t.into(ask);
    await t.sayWhile('mem2', async () => {
      await t.type(ask, 'When did we start Aceclofenac?', 45);
      await t.click(p.getByTestId('ask-chart-go'));
    }, 0.4);
    await t.zoom(p.getByTestId('ask-chart-answer'), 1.3);
    await sleep(2200);
    await t.unzoom();
    await t.end(0.2);
  },

  async pharmacy(t) {
    const p = t.page;
    await login(p, 'pharmacist', 'vikram@digiyaan.demo');
    await dismissToasts(p);
    await t.start('pharmacy');
    t.chapter('Pharmacy');
    const card = () => p.locator('.bg-surface-2', { hasText: 'Rajesh Patil' }).first();
    await t.sayWhile('hosp1', async () => {
      await t.into(card());
      await sleep(900);
      await t.click(card().getByTestId('start-preparing'));
      await t.click(card().getByTestId('mark-ready'));
      await t.click(card().getByTestId('dispense'));
      await sleep(1300);
      await t.click(p.getByTestId('dispense-save'));
    }, 0.4);
    await sleep(900);
    await t.end(0.3);
  },

  async billing(t) {
    const p = t.page;
    if (await p.getByTestId('close-receipt').isVisible().catch(() => false)) await p.getByTestId('close-receipt').click();
    await login(p, 'receptionist', 'sunita@digiyaan.demo');
    await p.getByTestId('nav-reception-billing').click();
    await sleep(900);
    await t.start('billing');
    t.chapter('Billing · UPI');
    const row = p.getByTestId('to-bill').filter({ hasText: 'Rajesh Patil' });
    await t.sayWhile('hosp2', async () => {
      await t.click(row.getByTestId('bill-visit'));
      await sleep(400);
      await t.click(p.getByTestId('pay-upi'));
      await t.type(p.getByTestId('upi-ref'), '4412 7781 0093', 40);
    }, 0.1);
    await t.click(p.getByTestId('bill-save'));
    await sleep(2400);
    await t.end(0.3);
  },

  async physio(t) {
    const p = t.page;
    if (await p.getByTestId('close-receipt').isVisible().catch(() => false)) await p.getByTestId('close-receipt').click();
    await login(p, 'physio', 'jayani@digiyaan.demo');
    await p.getByTestId('nav-doctor').click();
    await sleep(1000);
    await dismissToasts(p);
    await t.start('physio');
    t.chapter('Physiotherapy session');
    const row = p.getByTestId('my-waiting-row').filter({ hasText: 'Rohan Joshi' });
    await t.sayWhile('phys1', async () => { await sleep(500); await t.click(row.getByRole('button', { name: /Call (next|in)/ })); });
    await sleep(600);
    await t.scrollTo(p.getByTestId('start-dictation'), 330);
    await p.clock.pauseAt((await fakeTime(p)) + 500);
    await t.click(p.getByTestId('start-dictation'));
    for (const id of ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']) {
      await t.sayWhile(id, async () => { await sleep(450); await p.clock.runFor(1800); }, 0.3);
    }
    await p.clock.runFor(1800);
    await p.clock.resume();
    await sleep(600);
    await t.click(p.getByTestId('stop-dictation'));
    await p.getByRole('button', { name: 'Close' }).waitFor();
    await sleep(900);
    await t.click(p.getByRole('button', { name: 'Close' }));
    await sleep(500);
    const drafts = p.getByTestId('visit-drafts');
    if (await drafts.isVisible().catch(() => false)) await drafts.getByTestId('drafts-approve-all').click();
    const card = p.getByTestId('therapy-session');
    await t.scrollTo(card, 30);
    await t.zoom(card, 1.12);
    await t.say('phys2', 0.6);
    await t.unzoom();
    await t.sayWhile('physsign', async () => {
      await sleep(700);
      await t.click(p.getByTestId('authorize-route'));
      const dlg = p.getByTestId('left-out-dialog');
      if (await dlg.isVisible({ timeout: 1200 }).catch(() => false)) { await t.click(dlg.getByTestId('left-out-add')); await t.click(p.getByTestId('authorize-route')); }
    }, 0.4);
    await p.getByText(/Session \d+ saved to the therapy plan/).first().waitFor({ timeout: 10000 });
    await sleep(1200);
    await t.end(0.3);

    // Rohan, moments later, on his phone: same demo data (same page), phone-sized,
    // composited into the phone frame by build.mjs.
    await p.getByTestId('sign-out').click();
    await p.waitForURL(/\/login$/);
    await p.setViewportSize({ width: 390, height: 833 });
    await p.evaluate(() => { history.pushState({}, '', '/patient'); dispatchEvent(new PopStateEvent('popstate')); });
    await p.getByTestId('patient-login-email').fill('rohan@digiyaan.demo');
    await p.getByTestId('patient-login-password').fill('pass1234'); // mock-mode demo password only
    await p.getByTestId('patient-login-password').press('Enter');
    await p.getByTestId('my-exercises').waitFor({ timeout: 15000 });
    await p.evaluate(() => { if (window.__cursor) window.__cursor.style.display = 'none'; scrollTo(0, 0); });
    await sleep(1200);
    t.phone = true;
    await t.start('rohanapp');
    t.chapter("Rohan's phone");
    await t.sayWhile('rohanapp', async () => {
      await sleep(1600);
      await p.getByTestId('my-exercises').evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      await sleep(3600);
      await p.getByTestId('my-progress').evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }, 1.2);
    await t.end(0.3);
    t.phone = false;
    await p.setViewportSize({ width: W, height: H });
  },
};

// Scenes recorded on their own pages (fresh demo data, own viewport).
const pageScenes = {
  async patientapp(browser) {
    // The patient's own app on a phone, framed by scenes/phone.html.
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, timezoneId: 'Asia/Kolkata' });
    await ctx.addInitScript(CURSOR);
    const page = await ctx.newPage();
    const t = new Take(page);
    await page.goto(pathToFileURL(join(HERE, 'scenes', 'phone.html')).href + `?src=${encodeURIComponent(`${BASE}/patient`)}`);
    await sleep(2500);
    const f = page.frameLocator('#app');
    await f.getByTestId('patient-login-email').fill('kavita@digiyaan.demo');
    await f.getByTestId('patient-login-password').fill('pass1234'); // mock-mode demo password only
    await f.getByTestId('patient-login-password').press('Enter');
    await sleep(2500);
    await page.locator('.screen').screenshot({ path: join(BUILD, 'shots', 'phone.png') }); // for the clinic scene's phone
    await t.start('patientapp');
    t.chapter("The patient's app");
    const fr = page.frames().find((x) => x.url().includes('/patient'));
    const go = async (tab) => {
      await fr.evaluate((tab) => { history.pushState({}, '', `/patient?tab=${tab}`); dispatchEvent(new PopStateEvent('popstate')); }, tab);
      await sleep(400);
      await fr.evaluate(() => scrollTo({ top: 0 }));
    };
    const glance = async (ms) => { await sleep(ms * 0.45); await fr.evaluate(() => scrollBy({ top: 260, behavior: 'smooth' })); await sleep(ms * 0.55); };
    await t.sayWhile('app1', async () => {
      await sleep(900);
      for (const tab of ['medicines', 'reports', 'bills']) { await go(tab); await glance(1500); }
    }, 0.8);
    await t.end(0.3);
    await ctx.close();
  },
  async solo(browser) { await titleScene(browser, 'solo', 'solo.html', async (t, s) => { await s.cue(1); await sleep(400); await t.say('solo1', 0.6); await s.cue(2); await sleep(600); }); },
  async trust(browser) { await titleScene(browser, 'trust', 'trust.html', async (t, s) => { await s.cue(1); await sleep(400); await t.say('trust1', 0.6); }); },
  async cta(browser) { await titleScene(browser, 'cta', 'cta.html', async (t, s) => { await s.cue(1); await sleep(300); await t.say('cta1', 0.5); await s.cue(2); await t.say('cta2', 0.4); await s.cue(3); await sleep(2600); }); },
};

async function titleScene(browser, name, file, run) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF });
  const page = await ctx.newPage();
  const t = new Take(page);
  const s = await scenePage(t, file);
  await t.start(name);
  await run(t, s);
  await t.end(0.4);
  await ctx.close();
}

// =====================================================================
const browser = await chromium.launch({ args: ['--hide-scrollbars', '--force-color-profile=srgb'] });
const ORDER = ['hook', 'title', 'desk', 'consult', 'facts', 'drafts', 'sign', 'memory', 'pharmacy', 'billing', 'physio', 'rohanapp', 'patientapp', 'solo', 'trust', 'cta'];
const want = (n) => !only.length || only.includes(n);

// Titles on their own page.
for (const n of ['hook', 'title']) {
  if (!want(n)) continue;
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF });
  const t = new Take(await ctx.newPage());
  console.log(n); await scenes[n](t); await ctx.close();
}

// The app story, one page throughout so the demo data carries across roles
// (the same way staff on different devices share one database).
const appScenes = ['desk', 'consult', 'facts', 'drafts', 'sign', 'memory', 'pharmacy', 'billing', 'physio'];
if (appScenes.some(want)) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, timezoneId: 'Asia/Kolkata' });
  await ctx.addInitScript(CURSOR);
  const page = await ctx.newPage();
  // A morning OPD, today.
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  await page.clock.install({ time: new Date(`${today}T10:38:00+05:30`) });
  await page.goto(`${BASE}/login`);
  const t = new Take(page);
  // The story depends on earlier scenes; run them all, record only the wanted ones.
  for (const n of appScenes) {
    console.log(n);
    if (want(n)) await scenes[n](t);
    else { const real = Take.prototype; const dry = Object.create(t); dry.start = async () => {}; dry.end = async () => {}; dry.say = async () => {}; dry.sayWhile = async (_i, d) => d(); dry.mark = () => {}; dry.chapter = () => {}; void real; await scenes[n](dry); }
  }
  await ctx.close();
}

for (const n of ['patientapp', 'solo', 'trust', 'cta']) if (want(n)) { console.log(n); await pageScenes[n](browser); }
await browser.close();
writeFileSync(join(BUILD, 'seg', 'order.json'), JSON.stringify(ORDER));
console.log('done');
