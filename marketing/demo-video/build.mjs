// Assembles the Naad demo video from record.mjs's segments and tts.py's audio:
//   1. each segment's screencast frames -> 30 fps video (1920 x 936)
//   2. segments joined with short crossfades
//   3. a subtitle band (1920 x 144) under the picture: the scene label and
//      what is being said (conversation lines in English, with the speaker)
//   4. voices placed exactly where the recorder said them, a music bed that
//      dips under speech, loudness normalised for the web
// Output: build/naad-demo.mp4 (+ a poster frame).   node marketing/demo-video/build.mjs

import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const B = join(HERE, 'build');
const FPS = 30, XF = 0.5, BAND = 144;
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
const audio = JSON.parse(readFileSync(join(B, 'audio', 'manifest.json'), 'utf8'));
const script = JSON.parse(readFileSync(join(HERE, 'script.json'), 'utf8'));
const order = JSON.parse(readFileSync(join(B, 'seg', 'order.json'), 'utf8')).filter((n) => existsSync(join(B, 'seg', `${n}.json`)));
const tmp = join(B, 'tmp'); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });

// ---------- camera: eased zooms recorded as events, applied with zoompan ----------
// Keyframes of (time, zoom, centre) in source pixels; between a move's start
// and start+d the values ease (smoothstep) from the previous keyframe.
function camera(s) {
  const dsf = s.DSF ?? 1.2, iw = Math.round((s.W ?? 1600) * dsf), ih = Math.round((s.H ?? 780) * dsf);
  const moves = s.events.filter((e) => e.type === 'zoom');
  if (!moves.length) return 'scale=1920:936:flags=lanczos,';
  let z = 1, cx = iw / 2, cy = ih / 2;
  const segs = []; // {t0, d, from:{z,cx,cy}, to:{...}}
  for (const m of moves) {
    const to = { z: m.z, cx: m.cx != null ? m.cx * dsf : cx, cy: m.cy != null ? m.cy * dsf : cy };
    segs.push({ t0: m.t, d: m.d, from: { z, cx, cy }, to });
    ({ z, cx, cy } = to);
  }
  const T = `(in/${FPS})`;
  const val = (k) => {
    // value at time T: walk the moves from the last backwards
    let expr = `${segs[0].from[k].toFixed(3)}`;
    for (const g of segs) {
      const p = `clip((${T}-${g.t0.toFixed(3)})/${g.d.toFixed(3)},0,1)`;
      const e = `(${g.from[k].toFixed(3)}+(${(g.to[k] - g.from[k]).toFixed(3)})*${p}*${p}*(3-2*${p}))`;
      expr = `if(lt(${T},${g.t0.toFixed(3)}),${expr},${e})`;
    }
    return expr;
  };
  const Z = val('z'), CX = val('cx'), CY = val('cy');
  const x = `clip(${CX}-iw/zoom/2,0,iw-iw/zoom)`, y = `clip(${CY}-ih/zoom/2,0,ih-ih/zoom)`;
  return `scale=${iw}:${ih},zoompan=z='${Z}':x='${x}':y='${y}':d=1:s=1920x936:fps=${FPS},`;
}

// ---------- 1. segments -> video ----------
const segs = order.map((n) => JSON.parse(readFileSync(join(B, 'seg', `${n}.json`), 'utf8')));
// Phone-sized segments go into the phone frame of scenes/phone.html:
// background (copy, dark screen) + the recording + the bezel on top.
if (segs.some((s) => s.phone)) {
  const br = await chromium.launch();
  const pg = await br.newPage({ viewport: { width: 1600, height: 780 }, deviceScaleFactor: 1.5 });
  const url = pathToFileURL(join(HERE, 'scenes', 'phone.html')).href;
  for (const mode of ['bg', 'overlay']) {
    await pg.goto(`${url}?mode=${mode}&who=rohan`);
    await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(500);
    await pg.screenshot({ path: join(tmp, `phone-${mode}.png`), omitBackground: mode === 'overlay' });
  }
  await br.close();
}
const SCREEN = { x: 1548, y: 66, w: 486, h: 1038 }; // phone.html's screen at 1.5x
for (const s of segs) {
  const dir = join(B, 'seg', s.name);
  const lines = [];
  s.frames.forEach((f, i) => {
    const next = i + 1 < s.frames.length ? s.frames[i + 1].t : s.end;
    lines.push(`file '${join(dir, f.f)}'`, `duration ${Math.max(0.001, next - (i === 0 ? 0 : f.t)).toFixed(4)}`);
  });
  lines.push(`file '${join(dir, s.frames.at(-1).f)}'`);
  writeFileSync(join(tmp, `${s.name}.txt`), lines.join('\n'));
  if (s.phone) {
    ff(['-f', 'concat', '-safe', '0', '-i', join(tmp, `${s.name}.txt`), '-loop', '1', '-i', join(tmp, 'phone-bg.png'), '-loop', '1', '-i', join(tmp, 'phone-overlay.png'),
      '-filter_complex', `[0:v]fps=${FPS},scale=${SCREEN.w}:${SCREEN.h}:flags=lanczos[sc];[1:v][sc]overlay=${SCREEN.x}:${SCREEN.y}:shortest=1[a];[a][2:v]overlay=0:0:shortest=1,scale=1920:936:flags=lanczos,fps=${FPS},setsar=1,format=yuv420p[v]`,
      '-map', '[v]', '-t', s.end.toFixed(3), '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', join(tmp, `${s.name}.mp4`)]);
    process.stdout.write(`video ${s.name} ${s.end.toFixed(1)}s (phone)\n`);
    continue;
  }
  ff(['-f', 'concat', '-safe', '0', '-i', join(tmp, `${s.name}.txt`),
    '-vf', `fps=${FPS},${camera(s)}setsar=1,format=yuv420p`, '-t', s.end.toFixed(3),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', join(tmp, `${s.name}.mp4`)]);
  process.stdout.write(`video ${s.name} ${s.end.toFixed(1)}s\n`);
}

// ---------- 2. join with crossfades; global times ----------
const offsets = []; let acc = 0;
segs.forEach((s, i) => { offsets.push(i === 0 ? 0 : acc - XF); acc = offsets[i] + s.end; });
const total = acc;
if (segs.length === 1) ff(['-i', join(tmp, `${segs[0].name}.mp4`), '-c', 'copy', join(tmp, 'picture.mp4')]);
else {
  const inputs = segs.flatMap((s) => ['-i', join(tmp, `${s.name}.mp4`)]);
  // xfade needs identical streams: same rate, timebase, aspect.
  const norm = segs.map((_, i) => `[${i}:v]fps=${FPS},settb=AVTB,setsar=1,format=yuv420p[n${i}];`).join('');
  let chain = norm, last = '[n0]';
  for (let i = 1; i < segs.length; i++) {
    const out = i === segs.length - 1 ? '[v]' : `[x${i}]`;
    chain += `${last}[n${i}]xfade=transition=fade:duration=${XF}:offset=${offsets[i].toFixed(3)}${out};`;
    last = out;
  }
  ff([...inputs, '-filter_complex', chain.slice(0, -1), '-map', '[v]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', join(tmp, 'picture.mp4')]);
}

const lines = [], chapters = [];
segs.forEach((s, i) => s.events.forEach((e) => {
  const t = offsets[i] + e.t;
  if (e.type === 'line') lines.push({ id: e.id, t, ...audio[e.id] });
  if (e.type === 'chapter') chapters.push({ t, text: e.text, seg: i });
}));
segs.forEach((s, i) => chapters.push({ t: offsets[i] + 0.001, text: null, seg: i, reset: true }));
chapters.sort((a, b) => a.t - b.t);

// ---------- 3. subtitle band ----------
// States change when a caption starts/ends or the chapter changes.
const capEnd = (l, i) => Math.min(l.t + l.dur + 0.5, lines[i + 1]?.t ?? Infinity);
lines.sort((a, b) => a.t - b.t);
const marks = new Set([0, total]);
lines.forEach((l, i) => { marks.add(l.t); marks.add(capEnd(l, i)); });
chapters.forEach((c) => marks.add(c.t));
const times = [...marks].filter((t) => t >= 0 && t <= total).sort((a, b) => a - b);
const stateAt = (t) => {
  let chap = null;
  for (const c of chapters) { if (c.t > t + 1e-6) break; chap = c.reset ? null : c.text; }
  const i = lines.findIndex((l, k) => l.t <= t + 1e-6 && t < capEnd(l, k) - 1e-6);
  const l = lines[i];
  return { chap, who: l?.who ?? null, label: l?.who !== 'narrator' ? l?.label : null, text: l?.caption ?? '' };
};
const states = []; const keyOf = (s) => JSON.stringify(s);
for (let k = 0; k < times.length - 1; k++) {
  const s = stateAt((times[k] + times[k + 1]) / 2);
  const prev = states.at(-1);
  if (prev && keyOf(prev.s) === keyOf(s)) prev.end = times[k + 1];
  else states.push({ s, start: times[k], end: times[k + 1] });
}
const uniq = [...new Map(states.map((x) => [keyOf(x.s), x.s])).values()];
const COLORS = { narrator: '#EEF3F9', doctor: '#6EE7D8', patient: '#F4C77B', rohan: '#F4C77B', reception: '#8FD9FF', physio: '#7BE3A0' };
const browser = await chromium.launch();
const pg = await browser.newPage({ viewport: { width: 1920, height: BAND } });
await pg.setContent(`<!doctype html><html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap">
<style>html,body{margin:0;width:1920px;height:${BAND}px;background:#070C18;color:#EEF3F9;font-family:Inter,sans-serif;-webkit-font-smoothing:antialiased;overflow:hidden}
#b{position:relative;height:${BAND}px;border-top:1px solid #1B2843;display:flex;align-items:center;justify-content:center}
#chap{position:absolute;left:44px;top:50%;transform:translateY(-50%);font-size:17px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#6EE7D8;max-width:330px;line-height:1.35}
#chap:empty{display:none}
#cap{max-width:1180px;text-align:center;font-size:31px;line-height:1.3;font-weight:500;text-wrap:balance}
#cap b{font-weight:700;margin-right:10px}
#cap i{font-style:normal;color:#B3C0D2}
</style></head><body><div id="b"><div id="chap"></div><div id="cap"></div></div></body></html>`);
await pg.evaluate(() => document.fonts.ready);
await pg.waitForTimeout(600);
const pngOf = new Map();
for (const [n, s] of uniq.entries()) {
  await pg.evaluate(({ s, color }) => {
    document.getElementById('chap').textContent = s.chap ?? '';
    const cap = document.getElementById('cap'); cap.innerHTML = '';
    if (s.label) { const b = document.createElement('b'); b.textContent = `${s.label}:`; b.style.color = color; cap.appendChild(b); }
    const span = document.createElement(s.label ? 'i' : 'span'); span.textContent = s.text; if (s.label) span.style.color = '#EEF3F9'; cap.appendChild(span);
  }, { s, color: COLORS[s.who] ?? '#EEF3F9' });
  const f = join(tmp, `band${n}.png`);
  await pg.screenshot({ path: f });
  pngOf.set(keyOf(s), f);
}
await browser.close();
const bandList = states.flatMap((x) => [`file '${pngOf.get(keyOf(x.s))}'`, `duration ${(x.end - x.start).toFixed(4)}`]);
bandList.push(`file '${pngOf.get(keyOf(states.at(-1).s))}'`);
writeFileSync(join(tmp, 'band.txt'), bandList.join('\n'));
ff(['-f', 'concat', '-safe', '0', '-i', join(tmp, 'band.txt'), '-vf', `fps=${FPS},format=yuv420p`, '-t', total.toFixed(3), '-c:v', 'libx264', '-crf', '16', join(tmp, 'band.mp4')]);

// ---------- 4. sound ----------
const music = join(B, 'audio', 'music.wav');
const ain = []; const parts = [];
lines.forEach((l, i) => {
  ain.push('-i', join(B, 'audio', `${l.id}.wav`));
  const ms = Math.round(l.t * 1000);
  const room = l.who === 'narrator' ? '' : ',highpass=f=90,aecho=0.85:0.6:28|47:0.14|0.08';
  const vol = l.who === 'narrator' ? 1.0 : 0.92;
  parts.push(`[${i + 2}:a]aresample=48000,aformat=channel_layouts=stereo${room},volume=${vol},adelay=${ms}|${ms}[a${i}]`);
});
const voiceMix = `${lines.map((_, i) => `[a${i}]`).join('')}amix=inputs=${lines.length}:normalize=0:dropout_transition=0,apad=whole_dur=${total.toFixed(3)}[vo]`;
const haveMusic = existsSync(music);
const filter = [
  ...parts, voiceMix,
  haveMusic
    ? `[vo]asplit[v1][v2];[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.22,afade=t=out:st=${(total - 3).toFixed(2)}:d=3[m];[m][v2]sidechaincompress=threshold=0.02:ratio=8:attack=60:release=700[md];[v1][md]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[aout]`
    : `[vo]loudnorm=I=-16:TP=-1.5:LRA=11[aout]`,
].join(';');
ff(['-i', join(tmp, 'picture.mp4'), ...(haveMusic ? ['-i', music] : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']), ...ain,
  '-filter_complex', filter, '-map', '[aout]', '-t', total.toFixed(3), '-ar', '48000', '-c:a', 'pcm_s16le', join(tmp, 'sound.wav')]);

// ---------- 5. together ----------
const out = join(B, 'naad-demo.mp4');
ff(['-i', join(tmp, 'picture.mp4'), '-i', join(tmp, 'band.mp4'), '-i', join(tmp, 'sound.wav'),
  '-filter_complex', '[0:v][1:v]vstack=inputs=2,format=yuv420p[v]', '-map', '[v]', '-map', '2:a',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-profile:v', 'high', '-movflags', '+faststart',
  '-c:a', 'aac', '-b:a', '160k', '-t', total.toFixed(3), out]);
ff(['-ss', String(Math.min(12, total / 2)), '-i', out, '-frames:v', '1', '-q:v', '3', join(B, 'naad-demo-poster.jpg')]);
writeFileSync(join(B, 'timeline.json'), JSON.stringify({ total, offsets: Object.fromEntries(segs.map((s, i) => [s.name, offsets[i]])), lines }, null, 1));
console.log(`done: ${out} (${total.toFixed(1)}s)`);
void script;
