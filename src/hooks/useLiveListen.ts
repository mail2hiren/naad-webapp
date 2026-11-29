// Live listening: words on screen as they are spoken, and the Whisperer's
// questions ticked as they are asked and answered. It shares the recorder's
// microphone (iPhones cut a stream when the mic is opened twice) and streams
// to Deepgram with a 60-second pass from the live-listen function, so the
// vendor key never reaches the browser. What it shows is provisional: the
// full recording still makes the careful final note when the doctor stops.
// Demo mode plays the scripted visit at speaking pace instead.
// Fails soft: if live listening is unavailable, recording works as before.

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import type { Speaker, Turn } from '../../supabase/functions/ambient-facts/facts.ts';

export type LiveStatus = 'off' | 'connecting' | 'live' | 'unavailable';
export interface Heard { answer: string; quote: string }

/** Only real questions are "asked"; items like "joint space on imaging" are checks, not questions. */
export const isQuestion = (item: string) => item.includes('?');

const CHECK_EVERY_MS = 10_000;

type Ctx = { stage: 'consult' | 'physio' | 'reception'; patientId: string | null };

export function useLiveListen(ctx: Ctx, questions: string[]) {
  const [status, setStatus] = useState<LiveStatus>('off');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [interim, setInterim] = useState('');
  const [heard, setHeard] = useState<Record<string, Heard>>({});
  const [asked, setAsked] = useState<Record<string, boolean>>({});

  const ctxRef = useRef(ctx);
  useEffect(() => { ctxRef.current = ctx; });
  const wsRef = useRef<WebSocket | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const firstVoice = useRef<number | null>(null);
  const startedAt = useRef<number | null>(null);
  const wakeRef = useRef<{ release: () => Promise<void> } | null>(null);
  const turnsRef = useRef<Turn[]>([]);
  useEffect(() => { turnsRef.current = turns; }, [turns]);

  // A new chart starts empty.
  useEffect(() => {
    setTurns([]); setInterim(''); setHeard({}); setAsked({}); firstVoice.current = null;
  }, [ctx.patientId]);

  const keepAwake = useCallback(async (on: boolean) => {
    try {
      if (on && !wakeRef.current && 'wakeLock' in navigator) {
        wakeRef.current = await (navigator as unknown as { wakeLock: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock.request('screen');
      } else if (!on && wakeRef.current) {
        await wakeRef.current.release(); wakeRef.current = null;
      }
    } catch { /* not supported or refused: recording still works */ }
  }, []);

  const addWords = useCallback((speaker: Speaker, text: string) => {
    if (!text.trim()) return;
    setTurns((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.speaker === speaker) return [...prev.slice(0, -1), { speaker, text: `${last.text} ${text}`.trim() }];
      return [...prev, { speaker, text: text.trim() }];
    });
  }, []);

  /** Which planned questions have now been asked and answered. */
  const check = useCallback(async () => {
    const c = ctxRef.current;
    const qs = questions.filter(isQuestion);
    const t = turnsRef.current;
    if (!c.patientId || !qs.length || t.length < 2) return;
    const { data, error } = await supabase.functions.invoke('live-listen', {
      body: { action: 'whisper', stage: c.stage, patient_id: c.patientId, questions: qs, turns: t },
    });
    if (error || !Array.isArray(data?.statuses)) return;
    // Once answered, an item stays answered (a later check never un-ticks it).
    setHeard((prev) => {
      const next = { ...prev };
      for (const s of data.statuses as { index: number; answered: boolean; answer: string; quote: string }[]) {
        const q = qs[s.index];
        if (q && s.answered && !next[q]) next[q] = { answer: s.answer, quote: s.quote };
      }
      return next;
    });
    setAsked((prev) => {
      const next = { ...prev };
      for (const s of data.statuses as { index: number; asked: boolean }[]) if (qs[s.index] && s.asked) next[qs[s.index]] = true;
      return next;
    });
  }, [questions]);

  const checkRef = useRef(check);
  useEffect(() => { checkRef.current = check; }, [check]);

  const startTicking = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    let seen = -1;
    timerRef.current = setInterval(() => {
      if (turnsRef.current.length !== seen) { seen = turnsRef.current.length; void checkRef.current(); }
    }, CHECK_EVERY_MS);
  }, []);

  /** Real microphone: open the live stream on the recorder's own stream. */
  const attach = useCallback(async (stream: MediaStream) => {
    const c = ctxRef.current;
    if (!c.patientId) return;
    setStatus('connecting');
    const { data, error } = await supabase.functions.invoke('live-listen', { body: { action: 'pass', stage: c.stage, patient_id: c.patientId } });
    if (error || !data?.access_token || !data?.listen_url) { setStatus('unavailable'); return; }

    const open = (protocols: string[]) => new Promise<WebSocket>((resolve, reject) => {
      const ws = new WebSocket(data.listen_url, protocols);
      ws.onopen = () => resolve(ws);
      ws.onerror = () => reject(new Error('socket'));
    });
    let ws: WebSocket;
    try {
      ws = await open(['bearer', data.access_token]);
    } catch {
      try { ws = await open(['token', data.access_token]); } catch { setStatus('unavailable'); return; }
    }
    wsRef.current = ws;
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.type !== 'Results') return;
        const alt = msg.channel?.alternatives?.[0];
        if (!alt) return;
        if (!msg.is_final) { setInterim(alt.transcript ?? ''); return; }
        setInterim('');
        // Group the final words by voice; the first voice heard is taken as the clinician.
        let cur: number | null = null;
        let buf: string[] = [];
        const flush = () => {
          if (!buf.length) return;
          const who: Speaker = cur === null ? 'unknown' : cur === firstVoice.current ? 'clinician' : 'patient';
          addWords(who, buf.join(' '));
          buf = [];
        };
        for (const w of alt.words ?? []) {
          const spk = typeof w.speaker === 'number' ? w.speaker : null;
          if (spk !== null && firstVoice.current === null) firstVoice.current = spk;
          if (spk !== cur) { flush(); cur = spk; }
          buf.push(w.punctuated_word ?? w.word);
        }
        flush();
      } catch { /* ignore a malformed message */ }
    };
    ws.onclose = () => { if (wsRef.current === ws) { wsRef.current = null; setStatus((s) => (s === 'live' ? 'off' : s)); } };

    const rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => { if (e.data.size > 0 && ws.readyState === WebSocket.OPEN) ws.send(e.data); };
    rec.start(250);
    recRef.current = rec;
    startedAt.current = Date.now();
    setStatus('live');
    void keepAwake(true);
    startTicking();
  }, [addWords, keepAwake, startTicking]);

  /** Demo mode: the scripted visit, one turn at a time. */
  const simulate = useCallback((script: Turn[], everyMs: number) => {
    setStatus('live');
    void keepAwake(true);
    let i = turnsRef.current.length ? script.length : 0; // a continued demo visit has already played
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      if (i < script.length) { addWords(script[i].speaker, script[i].text); i += 1; }
      if (i === script.length || i % 3 === 0) void checkRef.current();
    }, everyMs);
  }, [addWords, keepAwake]);

  /** Stop listening (the recording itself is stopped by the recorder). Returns once the last check is in. */
  const detach = useCallback(async (finalTurns?: Turn[]) => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    const rec = recRef.current; recRef.current = null;
    if (rec && rec.state !== 'inactive') rec.stop();
    const ws = wsRef.current; wsRef.current = null;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try { ws.send(JSON.stringify({ type: 'CloseStream' })); } catch { /* closing anyway */ }
      setTimeout(() => ws.close(), 800);
    }
    void keepAwake(false);
    setInterim('');
    const c = ctxRef.current;
    if (startedAt.current && c.patientId) {
      const seconds = Math.round((Date.now() - startedAt.current) / 1000);
      startedAt.current = null;
      void supabase.functions.invoke('live-listen', { body: { action: 'done', stage: c.stage, patient_id: c.patientId, seconds } });
    }
    if (finalTurns) { setTurns(finalTurns); turnsRef.current = finalTurns; }
    setStatus((s) => (s === 'unavailable' ? s : 'off'));
    await checkRef.current();
  }, [keepAwake]);

  /** The doctor asked it before recording started: tick it by hand. */
  const markAsked = useCallback((q: string, on: boolean) => {
    setAsked((prev) => ({ ...prev, [q]: on }));
  }, []);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  return { status, turns, interim, heard, asked, attach, simulate, detach, markAsked };
}
