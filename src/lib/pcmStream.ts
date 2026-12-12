// Raw microphone audio for live listening: 16 kHz, 16-bit, mono PCM
// ("linear16"), taken from the recorder's own stream with Web Audio.
//
// Why not a second MediaRecorder: on iPhones Safari records MP4/AAC, and the
// 250 ms pieces it hands out are fragments of one MP4 file. Deepgram's live
// stream cannot reliably decode those, so on an iPhone no words ever came
// back. Raw PCM with its format named in the URL works the same in every
// browser. The full recording (MediaRecorder, for the final note) is untouched.

export const PCM_TARGET_RATE = 16000;
/** About 100 ms of audio per message to the speech service. */
const SEND_EVERY_SECONDS = 0.1;

/**
 * Turns float samples at the microphone's rate into 16-bit samples at a lower
 * rate (or the same rate, when the microphone is already at or below it).
 * Each output sample is the average of the input samples in its time slot,
 * which also filters out the highest pitches. Keeps its place between calls,
 * so audio can arrive in pieces of any size.
 */
export class Downsampler {
  readonly outRate: number;
  private readonly step: number;
  private t = 0;
  private acc = 0;
  private n = 0;

  constructor(inRate: number, targetRate = PCM_TARGET_RATE) {
    this.outRate = inRate <= targetRate ? inRate : targetRate;
    this.step = inRate / this.outRate;
  }

  push(input: Float32Array): Int16Array {
    const out = new Int16Array(Math.ceil((input.length + 1) / this.step) + 1);
    let k = 0;
    for (let i = 0; i < input.length; i++) {
      this.acc += input[i];
      this.n += 1;
      this.t += 1;
      if (this.t >= this.step) {
        this.t -= this.step;
        out[k++] = toInt16(this.acc / this.n);
        this.acc = 0;
        this.n = 0;
      }
    }
    return out.subarray(0, k);
  }
}

export function toInt16(s: number): number {
  const c = Math.max(-1, Math.min(1, s));
  return c < 0 ? Math.round(c * 0x8000) : Math.round(c * 0x7fff);
}

/** Collects samples and hands them out in pieces of `size`. */
export class Chunker {
  private readonly size: number;
  private buf: Int16Array;
  private len = 0;
  constructor(size: number) { this.size = size; this.buf = new Int16Array(size); }
  push(samples: Int16Array, emit: (chunk: ArrayBuffer) => void) {
    let i = 0;
    while (i < samples.length) {
      const take = Math.min(this.size - this.len, samples.length - i);
      this.buf.set(samples.subarray(i, i + take), this.len);
      this.len += take;
      i += take;
      if (this.len === this.size) {
        emit(this.buf.slice().buffer);
        this.len = 0;
      }
    }
  }
}

// Runs on the audio thread: copies the microphone's samples out in blocks of
// 2048 (about 43 ms at 48 kHz) instead of 375 tiny messages a second.
const WORKLET_SOURCE = `
class NaadPcmTap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(2048); this.len = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      let i = 0;
      while (i < ch.length) {
        const take = Math.min(this.buf.length - this.len, ch.length - i);
        this.buf.set(ch.subarray(i, i + take), this.len);
        this.len += take; i += take;
        if (this.len === this.buf.length) { this.port.postMessage(this.buf.slice(0)); this.len = 0; }
      }
    }
    return true;
  }
}
registerProcessor('naad-pcm-tap', NaadPcmTap);
`;

export interface PcmTap {
  /** The rate the chunks are in; name it to the speech service. */
  sampleRate: number;
  stop: () => void;
}

type AudioContextCtor = typeof AudioContext;

/**
 * Starts sending the stream's audio as linear16 chunks to `onChunk`.
 * Uses an AudioWorklet where the browser has one, and the older
 * ScriptProcessor otherwise. Nothing is played back (the tap goes to a
 * silent output, which some browsers need for the audio to flow).
 */
export async function startPcm(stream: MediaStream, onChunk: (chunk: ArrayBuffer) => void): Promise<PcmTap> {
  const Ctor: AudioContextCtor | undefined = window.AudioContext
    ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  if (!Ctor) throw new Error('Web Audio is not available');
  const ctx = new Ctor();
  // iPhones can start the context suspended; while the mic is capturing it may
  // resume, and if not, the next tap on the page resumes it.
  const resumeOnTap = () => { void ctx.resume(); };
  if (ctx.state !== 'running') {
    try { await ctx.resume(); } catch { /* resumed by the next tap */ }
    if ((ctx.state as AudioContextState) !== 'running') {
      document.addEventListener('touchend', resumeOnTap, { once: true, capture: true });
      document.addEventListener('click', resumeOnTap, { once: true, capture: true });
    }
  }

  const down = new Downsampler(ctx.sampleRate);
  const chunker = new Chunker(Math.round(down.outRate * SEND_EVERY_SECONDS));
  const take = (samples: Float32Array) => chunker.push(down.push(samples), onChunk);

  const source = ctx.createMediaStreamSource(stream);
  const silent = ctx.createGain();
  silent.gain.value = 0;
  silent.connect(ctx.destination);

  let node: AudioNode;
  let processor: ScriptProcessorNode | null = null;
  let workletUrl: string | null = null;
  try {
    if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') throw new Error('no worklet');
    workletUrl = URL.createObjectURL(new Blob([WORKLET_SOURCE], { type: 'application/javascript' }));
    await ctx.audioWorklet.addModule(workletUrl);
    const w = new AudioWorkletNode(ctx, 'naad-pcm-tap', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
    w.port.onmessage = (e: MessageEvent<Float32Array>) => take(e.data);
    node = w;
  } catch {
    processor = ctx.createScriptProcessor(4096, 1, 1);
    processor.onaudioprocess = (e) => take(e.inputBuffer.getChannelData(0));
    node = processor;
  }
  source.connect(node);
  node.connect(silent);

  return {
    sampleRate: down.outRate,
    stop: () => {
      document.removeEventListener('touchend', resumeOnTap, { capture: true });
      document.removeEventListener('click', resumeOnTap, { capture: true });
      try { source.disconnect(); node.disconnect(); silent.disconnect(); } catch { /* already gone */ }
      if (processor) processor.onaudioprocess = null;
      void ctx.close().catch(() => {});
      if (workletUrl) URL.revokeObjectURL(workletUrl);
    },
  };
}

/** The live stream's address with the format of the audio we send. */
export function withPcmFormat(listenUrl: string, sampleRate: number): string {
  const u = new URL(listenUrl);
  u.searchParams.set('encoding', 'linear16');
  u.searchParams.set('sample_rate', String(sampleRate));
  u.searchParams.set('channels', '1');
  return u.toString();
}
