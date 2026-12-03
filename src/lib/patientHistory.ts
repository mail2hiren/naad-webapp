// Patient memory: one patient's record turned into what a doctor asks for —
// a timeline, the course of each medicine, trends, what changed since last
// time, a two-line brief and answers to plain questions ("Ask the chart").
// Every answer names where it came from. Pure rules over the record (no AI),
// so nothing is invented and it costs nothing.
// Tests: tests/lib/patientHistory.test.ts.

import type { EncounterRow, LabOrderRow, PatientRow, PrescriptionRow, TherapySessionRow, VitalsRow } from '../types/db';

export interface HistoryInput {
  patient: PatientRow;
  encounters: EncounterRow[];
  prescriptions: PrescriptionRow[];
  labs: LabOrderRow[];
  vitals: VitalsRow[];
  sessions: TherapySessionRow[];
  doctorName: (id: string | null) => string;
  now: Date;
}

export interface HistoryEvent { id: string; at: string; kind: 'visit' | 'result' | 'test' | 'vitals' | 'session'; title: string; lines: string[]; source: string }
export interface MedicineCourse { name: string; started: string; lastGiven: string; current: boolean; latest: string; times: number }
export interface Trend { key: string; label: string; unit: string; points: { at: string; value: number; value2?: number }[] }
export interface Answer { answer: string; sources: string[] }

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const daysBetween = (a: string, b: Date) => Math.round((b.getTime() - new Date(a).getTime()) / 86_400_000);
const firstNumber = (s: string | null | undefined) => { const m = /(-?\d+(?:\.\d+)?)/.exec(s ?? ''); return m ? Number(m[1]) : null; };
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+ ]/g, ' ').replace(/\s+/g, ' ').trim();

function visits(h: HistoryInput) {
  return h.encounters.filter((e) => e.patient_id === h.patient.id && e.status === 'completed').sort((a, b) => a.started_at.localeCompare(b.started_at));
}
function rxs(h: HistoryInput) {
  const enc = new Map(h.encounters.map((e) => [e.id, e.started_at]));
  return h.prescriptions
    .filter((r) => r.patient_id === h.patient.id && (r.status === 'sent_to_pharmacy' || r.approved_at))
    .map((r) => ({ ...r, at: r.approved_at ?? enc.get(r.encounter_id) ?? '' }))
    .filter((r) => r.at)
    .sort((a, b) => a.at.localeCompare(b.at));
}
const dxOf = (e: EncounterRow) => (e.clinical_note?.diagnoses ?? []).map((d) => `${d.label} (${d.code})`);
const assessmentOf = (e: EncounterRow) => {
  const a = e.clinical_note?.soapSummary?.assessment as unknown;
  return Array.isArray(a) ? (a as string[]) : typeof a === 'string' && a ? [a] : [];
};
const complaintOf = (e: EncounterRow) => e.pre_consult_summary?.complaints || (e.clinical_note?.soapSummary?.history ?? '').split('\n')[0] || '';

/** Every visit, result and reading, newest first. */
export function timeline(h: HistoryInput): HistoryEvent[] {
  const out: HistoryEvent[] = [];
  const rxByEnc = new Map(rxs(h).map((r) => [r.encounter_id, r]));
  for (const e of visits(h)) {
    const rx = rxByEnc.get(e.id);
    out.push({
      id: e.id, at: e.started_at, kind: 'visit',
      title: `Visit · ${h.doctorName(e.practitioner_id)}${e.specialty ? ` (${e.specialty})` : ''}`,
      lines: [
        complaintOf(e) && `Complaint: ${complaintOf(e)}`,
        (dxOf(e).length ? dxOf(e) : assessmentOf(e)).length ? `Diagnosis: ${(dxOf(e).length ? dxOf(e) : assessmentOf(e)).join('; ')}` : '',
        e.clinical_note?.soapSummary?.plan ? `Plan: ${e.clinical_note.soapSummary.plan}` : '',
        rx?.items.length ? `Medicines: ${rx.items.map((i) => [i.name, i.dosage, i.frequency].filter(Boolean).join(' ')).join(', ')}` : '',
      ].filter(Boolean) as string[],
      source: `visit ${day(e.started_at)}`,
    });
  }
  for (const l of h.labs.filter((x) => x.patient_id === h.patient.id)) {
    const done = l.result_summary && (l.status === 'completed' || l.status === 'reviewed');
    out.push({
      id: l.id, at: l.reviewed_at ?? l.ordered_at, kind: done ? 'result' : 'test',
      title: done ? `Result · ${l.test_name}` : `Test ordered · ${l.test_name}`,
      lines: [done ? l.result_summary! : `Status: ${l.status.replace('_', ' ')}`, l.flagged ? 'Flagged by the doctor' : ''].filter(Boolean),
      source: `${l.test_name} ${day(l.ordered_at)}`,
    });
  }
  for (const s of h.sessions.filter((x) => x.patient_id === h.patient.id)) {
    out.push({
      id: s.id, at: s.date, kind: 'session', title: 'Physiotherapy session',
      lines: [s.pain_score != null ? `Pain ${s.pain_score}/10` : '', s.rom ? `Range of movement: ${s.rom}` : ''].filter(Boolean),
      source: `session ${day(s.date)}`,
    });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

/** Each medicine: when first prescribed, last prescribed, and whether it is on the latest prescription. */
export function medicineCourse(h: HistoryInput): MedicineCourse[] {
  const list = rxs(h);
  const latest = list[list.length - 1];
  const byName = new Map<string, MedicineCourse>();
  for (const r of list) {
    for (const i of r.items) {
      const key = norm(i.name);
      if (!key) continue;
      const cur = byName.get(key);
      const detail = [i.dosage, i.frequency, i.duration].filter(Boolean).join(' · ');
      if (cur) { cur.lastGiven = r.at; cur.latest = detail; cur.times += 1; }
      else byName.set(key, { name: i.name, started: r.at, lastGiven: r.at, current: false, latest: detail, times: 1 });
    }
  }
  for (const c of byName.values()) c.current = !!latest && latest.items.some((i) => norm(i.name) === norm(c.name));
  // Current medicines in the order of the latest prescription; the rest, most recent first.
  const order = (c: MedicineCourse) => latest?.items.findIndex((i) => norm(i.name) === norm(c.name)) ?? -1;
  return [...byName.values()].sort((a, b) => Number(b.current) - Number(a.current) || (a.current ? order(a) - order(b) : b.lastGiven.localeCompare(a.lastGiven)));
}

/** Numbers over time: BP, pulse, weight, pain and each numeric test. Only series with two or more points. */
export function trends(h: HistoryInput): Trend[] {
  const bp: Trend = { key: 'bp', label: 'Blood pressure', unit: 'mmHg', points: [] };
  const pulse: Trend = { key: 'pulse', label: 'Pulse', unit: '/min', points: [] };
  const weight: Trend = { key: 'weight', label: 'Weight', unit: 'kg', points: [] };
  const pain: Trend = { key: 'pain', label: 'Pain', unit: '/10', points: [] };
  for (const e of h.encounters.filter((x) => x.patient_id === h.patient.id)) {
    const p = e.pre_consult_summary;
    const m = /(\d{2,3})\s*\/\s*(\d{2,3})/.exec(p?.bloodPressure ?? '');
    if (m) bp.points.push({ at: e.started_at, value: Number(m[1]), value2: Number(m[2]) });
    if (p?.pulseRate) pulse.points.push({ at: e.started_at, value: p.pulseRate });
    if (p?.weight) weight.points.push({ at: e.started_at, value: p.weight });
  }
  for (const v of h.vitals.filter((x) => x.patient_id === h.patient.id)) {
    if (v.bp_systolic && v.bp_diastolic) bp.points.push({ at: v.taken_at, value: v.bp_systolic, value2: v.bp_diastolic });
    if (v.pulse) pulse.points.push({ at: v.taken_at, value: v.pulse });
    if (v.pain != null) pain.points.push({ at: v.taken_at, value: v.pain });
  }
  for (const s of h.sessions.filter((x) => x.patient_id === h.patient.id)) if (s.pain_score != null) pain.points.push({ at: s.date, value: s.pain_score });
  const tests = new Map<string, Trend>();
  for (const l of h.labs.filter((x) => x.patient_id === h.patient.id && x.result_summary)) {
    const v = firstNumber(l.result_summary!.replace(l.test_name, ''));
    if (v === null) continue;
    const t = tests.get(l.test_name) ?? { key: l.test_name, label: l.test_name, unit: '', points: [] };
    t.points.push({ at: l.reviewed_at ?? l.ordered_at, value: v });
    tests.set(l.test_name, t);
  }
  // One reading per day: a visit and its clinic vitals record the same moment.
  const perDay = (pts: Trend['points']) => [...new Map(pts.sort((a, b) => a.at.localeCompare(b.at)).map((p) => [p.at.slice(0, 10), p])).values()];
  return [bp, pulse, weight, pain, ...tests.values()]
    .map((t) => ({ ...t, points: perDay(t.points) }))
    .filter((t) => t.points.length >= 2);
}

const fmt = (t: Trend, p: Trend['points'][number]) => (p.value2 != null ? `${p.value}/${p.value2}` : `${p.value}`) + (t.unit && !t.unit.startsWith('/') ? ` ${t.unit}` : t.unit);

/** What changed since the last visit, each line with its source. */
export function sinceLast(h: HistoryInput): { text: string; source: string }[] {
  const v = visits(h);
  const last = v[v.length - 1];
  if (!last) return [];
  const out: { text: string; source: string }[] = [];
  const ago = daysBetween(last.started_at, h.now);
  const dx = dxOf(last).length ? dxOf(last) : assessmentOf(last);
  out.push({ text: `Last seen ${ago} day${ago === 1 ? '' : 's'} ago by ${h.doctorName(last.practitioner_id)}${dx.length ? `: ${dx[0]}` : ''}.`, source: `visit ${day(last.started_at)}` });

  // Medicines changed at the last visit.
  const list = rxs(h);
  const lastRx = list[list.length - 1];
  const prevRx = list[list.length - 2];
  if (lastRx && prevRx) {
    const now = new Set(lastRx.items.map((i) => norm(i.name)));
    const before = new Set(prevRx.items.map((i) => norm(i.name)));
    const started = lastRx.items.filter((i) => !before.has(norm(i.name))).map((i) => i.name);
    const stopped = prevRx.items.filter((i) => !now.has(norm(i.name))).map((i) => i.name);
    if (started.length) out.push({ text: `Started last time: ${started.join(', ')}.`, source: `prescription ${day(lastRx.at)}` });
    if (stopped.length) out.push({ text: `Stopped last time: ${stopped.join(', ')}.`, source: `prescription ${day(lastRx.at)}` });
  }

  // Results that came back since the last visit, with the previous value.
  for (const l of h.labs.filter((x) => x.patient_id === h.patient.id && x.result_summary && (x.reviewed_at ?? x.ordered_at) > last.started_at)) {
    const prev = h.labs.filter((x) => x.patient_id === h.patient.id && x.test_name === l.test_name && x.id !== l.id && x.result_summary && (x.reviewed_at ?? x.ordered_at) < (l.reviewed_at ?? l.ordered_at))
      .sort((a, b) => (b.reviewed_at ?? b.ordered_at).localeCompare(a.reviewed_at ?? a.ordered_at))[0];
    out.push({ text: `New result: ${l.result_summary}${prev ? ` (before: ${prev.result_summary})` : ''}${l.flagged ? ' — flagged' : ''}.`, source: `${l.test_name} ${day(l.reviewed_at ?? l.ordered_at)}` });
  }
  for (const l of h.labs.filter((x) => x.patient_id === h.patient.id && (x.status === 'ordered' || x.status === 'in_progress'))) {
    out.push({ text: `Still awaited: ${l.test_name} (ordered ${day(l.ordered_at)}).`, source: `${l.test_name} ${day(l.ordered_at)}` });
  }

  // Direction of BP and weight between the last two readings.
  for (const t of trends(h).filter((x) => x.key === 'bp' || x.key === 'weight')) {
    const [a, b] = t.points.slice(-2);
    const dir = b.value > a.value ? 'up' : b.value < a.value ? 'down' : 'unchanged';
    out.push({ text: `${t.label} ${fmt(t, b)}, ${dir === 'unchanged' ? 'unchanged' : `${dir} from ${fmt(t, a)}`}.`, source: `${t.label.toLowerCase()} ${day(b.at)}` });
  }
  return out;
}

/** Two lines for the door: problems and medicines, then what matters since last time. */
export function brief(h: HistoryInput): string {
  const v = visits(h);
  const dx = [...new Set(v.flatMap((e) => (e.clinical_note?.diagnoses ?? []).map((d) => d.label)))];
  const problems = [...dx, ...h.patient.conditions.filter((c) => !dx.some((d) => norm(d).includes(norm(c))))];
  const meds = medicineCourse(h).filter((m) => m.current).map((m) => m.name);
  const regular = h.patient.medications.filter((m) => !meds.some((x) => norm(x) === norm(m)));
  const first = [
    problems.length ? problems.join(', ') : 'No problems recorded',
    meds.length || regular.length ? `on ${[...meds, ...regular].join(', ')}` : 'no regular medicines',
  ].join('; ');
  if (!v.length) {
    // A therapy patient's story is their sessions, not doctor visits.
    const ses = h.sessions.filter((x) => x.patient_id === h.patient.id).sort((a, b) => a.date.localeCompare(b.date));
    if (!ses.length) return `${first}. First visit.`;
    const last = ses[ses.length - 1];
    const pains = ses.map((x) => x.pain_score).filter((p): p is number => p != null);
    const painLine = pains.length >= 2 ? `; pain ${pains[0]} → ${pains[pains.length - 1]}/10` : pains.length ? `; pain ${pains[0]}/10` : '';
    return `${first}. ${ses.length} therapy session${ses.length === 1 ? '' : 's'} so far, last ${daysBetween(last.date, h.now)} days ago${painLine}${last.rom ? `; ${last.rom}` : ''}.`;
  }
  // Keep it to two lines: the first two changes, without the "before" values.
  const s = sinceLast(h).slice(1, 3).map((x) => x.text.replace(/\s*\(before:.*\)/, '').replace(/\.$/, '').replace(/^./, (c) => c.toLowerCase()));
  const ago = daysBetween(v[v.length - 1].started_at, h.now);
  return `${first}. Last seen ${ago} days ago${s.length ? `; ${s.join('; ')}` : ''}.`;
}

/**
 * Ask the chart. Plain questions in English or Hinglish, answered from the
 * record with the source named; anything else falls back to a search of the
 * record. Never guesses: if it is not in the record, it says so.
 */
export function askChart(question: string, h: HistoryInput): Answer {
  const q = norm(question);
  const meds = medicineCourse(h);
  const drug = meds.find((m) => norm(m.name).split(' ').some((w) => w.length > 3 && q.includes(w)));
  if (drug && /(when|kab|start|shuru|began|first|stop|band|since)/.test(q)) {
    const tail = drug.current ? 'and is on the latest prescription' : `and was last given on ${day(drug.lastGiven)} (not on the latest prescription)`;
    return { answer: `${drug.name} was first prescribed on ${day(drug.started)} ${tail}. Latest: ${drug.latest || 'no detail'}.`, sources: [`prescription ${day(drug.started)}`, `prescription ${day(drug.lastGiven)}`] };
  }
  if (/allerg/.test(q)) {
    return { answer: h.patient.allergies.length ? `Allergies: ${h.patient.allergies.join(', ')}.` : 'No allergies recorded.', sources: ['patient record'] };
  }
  if (/(current|medicine|medicines|dawai|dawa|tablets|on what)/.test(q)) {
    const cur = meds.filter((m) => m.current);
    const all = [...cur.map((m) => `${m.name} (${m.latest})`), ...h.patient.medications];
    return { answer: all.length ? `Current medicines: ${all.join('; ')}.` : 'No current medicines recorded.', sources: cur.length ? [`prescription ${day(cur[0].lastGiven)}`] : ['patient record'] };
  }
  const tr = trends(h);
  const labNames = [...new Set(h.labs.filter((l) => l.patient_id === h.patient.id).map((l) => l.test_name))];
  const lab = labNames.find((n) => norm(n).split(' ').some((w) => w.length > 2 && q.split(' ').includes(w)));
  if (lab) {
    const rows = h.labs.filter((l) => l.patient_id === h.patient.id && l.test_name === lab).sort((a, b) => (b.reviewed_at ?? b.ordered_at).localeCompare(a.reviewed_at ?? a.ordered_at));
    const done = rows.filter((r) => r.result_summary);
    if (!done.length) return { answer: `${lab} was ordered on ${day(rows[0].ordered_at)}; no result yet.`, sources: [`${lab} ${day(rows[0].ordered_at)}`] };
    const series = done.map((r) => `${r.result_summary} (${day(r.reviewed_at ?? r.ordered_at)})`);
    return { answer: `Latest ${lab}: ${series[0]}.${series.length > 1 ? ` Earlier: ${series.slice(1).join('; ')}.` : ''}`, sources: done.map((r) => `${lab} ${day(r.reviewed_at ?? r.ordered_at)}`) };
  }
  const vital = /(bp|blood pressure)/.test(q) ? 'bp' : /(weight|vajan|wajan)/.test(q) ? 'weight' : /(pulse|heart rate)/.test(q) ? 'pulse' : /(pain|dard)/.test(q) ? 'pain' : null;
  if (vital) {
    const t = tr.find((x) => x.key === vital);
    if (!t) return { answer: 'Not enough readings in the record to show a trend.', sources: [] };
    return { answer: `${t.label}: ${t.points.map((p) => `${fmt(t, p)} (${day(p.at)})`).reverse().join(', ')}.`, sources: t.points.map((p) => `${t.label.toLowerCase()} ${day(p.at)}`) };
  }
  if (/(diagnos|problem|bimari)/.test(q)) {
    const dx = visits(h).flatMap((e) => dxOf(e).map((d) => `${d} (${day(e.started_at)})`));
    return { answer: dx.length ? `Diagnoses: ${dx.join('; ')}.` : `No coded diagnoses. Problems: ${h.patient.conditions.join(', ') || 'none recorded'}.`, sources: ['visits'] };
  }
  if (/(last visit|pichli|previous visit|last time)/.test(q)) {
    const s = sinceLast(h);
    return s.length ? { answer: s.map((x) => x.text).join(' '), sources: s.map((x) => x.source) } : { answer: 'No earlier visits.', sources: [] };
  }
  // Search the record for the words of the question.
  const words = q.split(' ').filter((w) => w.length > 3 && !['when', 'what', 'last', 'that', 'this', 'with', 'kya', 'tha', 'have', 'does', 'patient'].includes(w));
  const hits = timeline(h).filter((e) => words.some((w) => norm(`${e.title} ${e.lines.join(' ')}`).includes(w)));
  if (hits.length) {
    return { answer: `Found in the record: ${hits.slice(0, 3).map((e) => `${e.title} (${day(e.at)}): ${e.lines.find((l) => words.some((w) => norm(l).includes(w))) ?? e.lines[0] ?? ''}`).join(' · ')}`, sources: hits.slice(0, 3).map((e) => e.source) };
  }
  return { answer: 'That is not in this patient\'s record.', sources: [] };
}
