// The facts tray's data: sends a finished conversation to the facts engine
// (edge function ambient-facts), keeps the facts it returns, and saves the
// clinician's review of each one (ambient_facts, migration 0025).
// Fails soft: if the engine is not available, the note works as before.

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { parseTranscript, type FactType, type Speaker, type Turn } from '../../supabase/functions/ambient-facts/facts.ts';

export type Review = 'pending' | 'accepted' | 'rejected' | 'edited';

export interface FactRow {
  id: string;
  type: FactType;
  label: string;
  detail: string | null;
  negated: boolean;
  med_status: string | null;
  speaker: Speaker;
  turn_idx: number;
  quote: string;
  certainty: 'stated' | 'uncertain';
  supported: boolean;
  problem: string | null;
  review: Review;
  edited_label?: string | null;
  edited_detail?: string | null;
  /** Local only: already copied into the note. */
  inNote?: boolean;
}

export type FactsStatus = 'idle' | 'working' | 'ready' | 'unavailable' | 'error';

/**
 * Deepgram labels voices "Speaker 0/1/…". The clinician almost always speaks
 * first, so the first voice is taken as the clinician and the others as the
 * patient. The evidence view shows who said what, so a wrong guess is visible.
 */
export function turnsFromDiarized(text: string): Turn[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const first = /^([^:]{1,30}):/.exec(lines[0] ?? '')?.[1].trim().toLowerCase();
  const roles: Record<string, Speaker> = {};
  for (const l of lines) {
    const who = /^([^:]{1,30}):/.exec(l)?.[1].trim().toLowerCase();
    if (who && /^speaker \d+$/.test(who)) roles[who] = who === first ? 'clinician' : 'patient';
  }
  return parseTranscript(text, roles);
}

export function useAmbientFacts(patientId: string | null, reviewerName: string) {
  const [status, setStatus] = useState<FactsStatus>('idle');
  const [facts, setFacts] = useState<FactRow[]>([]);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [message, setMessage] = useState('');
  const turnsRef = useRef<Turn[]>([]);

  // A new chart starts with an empty tray.
  useEffect(() => { setStatus('idle'); setFacts([]); setTurns([]); setMessage(''); turnsRef.current = []; }, [patientId]);

  const extract = useCallback(async (body: {
    stage: 'consult' | 'physio' | 'reception';
    patient_id: string;
    encounter_id?: string | null;
    plan_id?: string | null;
    turns: Turn[];
    source: 'audio' | 'typed';
  }) => {
    if (!body.turns.length) return;
    setStatus('working');
    const { data, error } = await supabase.functions.invoke('ambient-facts', {
      body: { ...body, consent: 'given', language: 'auto' },
    });
    if (error || !data?.facts) {
      // 404 (not deployed yet) or any failure: the tray steps aside quietly.
      const status = (error as { context?: { status?: number } } | null)?.context?.status;
      setStatus(status === 404 || status === 503 || !status ? 'unavailable' : 'error');
      setMessage(error?.message ?? '');
      return;
    }
    // A continued recording adds to the list; its turn numbers follow the earlier part.
    const offset = turnsRef.current.length;
    const newTurns = data.turns as Turn[];
    turnsRef.current = [...turnsRef.current, ...newTurns];
    setTurns(turnsRef.current);
    setFacts((prev) => [...prev, ...(data.facts as FactRow[]).map((f) => ({ ...f, turn_idx: f.turn_idx + offset }))]);
    setStatus('ready');
  }, []);

  const review = useCallback(async (id: string, next: Review, edits?: { label: string; detail: string }) => {
    const patch = {
      review: next,
      edited_label: next === 'edited' ? edits?.label ?? null : null,
      edited_detail: next === 'edited' ? edits?.detail ?? null : null,
      reviewed_by: reviewerName,
      reviewed_at: new Date().toISOString(),
    };
    setFacts((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
    await supabase.from('ambient_facts').update(patch).eq('id', id);
  }, [reviewerName]);

  const markInNote = useCallback((ids: string[]) => {
    setFacts((prev) => prev.map((f) => (ids.includes(f.id) ? { ...f, inNote: true } : f)));
  }, []);

  return { status, facts, turns, message, extract, review, markInNote };
}
