// The live stream's audio format: 16 kHz linear16 PCM from any microphone rate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Downsampler, Chunker, toInt16, withPcmFormat, PCM_TARGET_RATE } from '../../src/lib/pcmStream.ts';

test('48 kHz becomes 16 kHz: one sample out for every three in, across pieces of any size', () => {
  const d = new Downsampler(48000);
  assert.equal(d.outRate, 16000);
  let total = 0;
  for (const size of [128, 2048, 4096, 7, 1, 333]) total += d.push(new Float32Array(size)).length;
  assert.equal(total, Math.floor((128 + 2048 + 4096 + 7 + 1 + 333) / 3));
});

test('44.1 kHz keeps the right length over one second', () => {
  const d = new Downsampler(44100);
  let total = 0;
  for (let i = 0; i < 44100 / 2205; i++) total += d.push(new Float32Array(2205)).length;
  assert.ok(Math.abs(total - PCM_TARGET_RATE) <= 1, `got ${total}`);
});

test('a microphone at or below 16 kHz is sent as is, and its rate is named', () => {
  const d = new Downsampler(8000);
  assert.equal(d.outRate, 8000);
  assert.equal(d.push(new Float32Array([0.5, -0.5])).length, 2);
});

test('each output sample is the average of its slot', () => {
  const d = new Downsampler(48000);
  const out = d.push(new Float32Array([0.3, 0.3, 0.3, -0.6, -0.6, -0.6]));
  assert.deepEqual(Array.from(out), [toInt16(0.3), toInt16(-0.6)]);
});

test('16-bit conversion clamps and keeps the full range', () => {
  assert.equal(toInt16(1), 32767);
  assert.equal(toInt16(-1), -32768);
  assert.equal(toInt16(2), 32767);
  assert.equal(toInt16(-5), -32768);
  assert.equal(toInt16(0), 0);
});

test('chunks are a fixed size and nothing is lost between them', () => {
  const c = new Chunker(1600);
  const got: number[] = [];
  const src = Int16Array.from({ length: 5000 }, (_, i) => i % 32000);
  c.push(src.subarray(0, 1000), (b) => got.push(...new Int16Array(b)));
  c.push(src.subarray(1000), (b) => got.push(...new Int16Array(b)));
  assert.equal(got.length, 4800); // three full chunks; the last 200 wait for more
  assert.deepEqual(got, Array.from(src.subarray(0, 4800)));
});

test('the live address names the audio format and keeps its other settings', () => {
  const u = new URL(withPcmFormat('wss://api.deepgram.com/v1/listen?model=nova-3&language=multi', 16000));
  assert.equal(u.searchParams.get('encoding'), 'linear16');
  assert.equal(u.searchParams.get('sample_rate'), '16000');
  assert.equal(u.searchParams.get('channels'), '1');
  assert.equal(u.searchParams.get('model'), 'nova-3');
  assert.equal(u.searchParams.get('language'), 'multi');
});
