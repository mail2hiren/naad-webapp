import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { queueStatusLabel } from '../lib/labels';
import { useAuth } from '../context/AuthContext';
import { useClinic } from '../context/ClinicContext';
import { supabase, scriptedAmbient } from '../lib/supabaseClient';
import { markSeen, newId, startConsult } from '../lib/frontDesk';
import { clinicNow, clinicToday, dayKey, dayLabel, visitIsCurrent } from '../lib/schedule';
import { demoExtractionFor } from '../mock/demoExtraction';
import { useRealAmbientCapture, type ExtractResult } from '../hooks/useRealAmbientCapture';
import Shell from '../components/Shell';
import { Link, useSearchParams } from 'react-router-dom';
import { sessionsOf, usePhysio } from '../hooks/usePhysio';
import { TherapySessionCard } from '../components/doctor/TherapySessionCard';
import { NoteBox } from '../components/NoteBox';
import { HistoryFlow } from '../components/doctor/HistoryFlow';
import { blankSessionForm, mergeProgramme, sessionFormHasContent, sessionFromFacts, type SessionForm } from '../lib/therapySession';
import { AmbientOrb, Btn, BulletList, BulletListEditor, Card, Collapsible, Field, Modal, Pill, Tabs, inputCls } from '../components/ui';
import { ClinicalAssistantSidebar, useWhispererPrompts } from './doctor/ClinicalAssistantSidebar';
import { useLiveListen, isQuestion } from '../hooks/useLiveListen';
import { LiveTranscript, NotAskedCard, WhisperNext, WhisperStrip } from '../components/doctor/LiveListen';
import { PhoneReviewSteps } from '../components/doctor/PhoneReviewSteps';
import { MyDay } from '../components/doctor/MyDay';
import { PatientSnapshot } from '../components/doctor/PatientSnapshot';
import { OrdersPanel } from '../components/doctor/OrdersPanel';
import { PatientHistory } from '../components/doctor/PatientHistory';
import { DocumentModal } from '../components/doctor/DocumentModal';
import { useOrgTable } from '../hooks/useOrgTable';
import { RxTools } from '../components/doctor/RxTools';
import { FactsReview } from '../components/doctor/FactsReview';
import { VisitDrafts, type AnyDraft, type DraftKind } from '../components/doctor/VisitDrafts';
import { draftCount, draftsFromFacts, type AdviceDraft, type FollowUpDraft, type RxDraft, type TestDraft } from '../lib/visitDrafts';
import { addFollowUp } from '../lib/deskActions';
import { useAmbientFacts, turnsFromDiarized, type FactRow } from '../hooks/useAmbientFacts';
import { factLine, labelOf, gaps as factGaps, mustNotMiss, noteSections, noteText } from '../lib/factsNote';
import { contradictions as factContradictions, parseTranscript, type CheckedFact, type Turn } from '../../supabase/functions/ambient-facts/facts.ts';
import { DEMO_TURNS, DEMO_TURNS_PHYSIO } from '../mock/demoConversation';
import { ConsultationQualityGate, type QualityFlag } from './doctor/ConsultationQualityGate';
import { normalizeClinicalNote, toBullets } from '../lib/clinicalNote';
import { STAGE_LABEL, fmtDateTime, stagePillTone } from '../lib/journey';
import type {
  ClinicalNote, DocumentRow, PreConsultSummary, PrescriptionItem, QueueStatus, RehabExercise,
} from '../types/db';

/** Patient is "in this doctor's queue" if assigned to me and sitting in one
 * of these queue-ish states. Admitted (ward) patients are surfaced too, via
 * a separate check, so the doctor can still open their chart -- see
 * `isWardPatient` below and feature 9 in the spec this view implements. */
const QUEUE_STATUSES: QueueStatus[] = ['waiting_doctor', 'with_doctor', 'awaiting_verification', 'under_review'];

function emptyNote(lastUpdatedBy: string): ClinicalNote {
  return {
    soapSummary: { history: '', examination: [], assessment: [], plan: '' },
    rehabExercises: [],
    precautions: [],
    dosAndDonts: [],
    lastUpdatedBy,
    timestamp: new Date().toISOString(),
  };
}

function emptyRxItem(): PrescriptionItem {
  return {
    medicationId: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '', dosage: '', frequency: '', duration: '', foodInstruction: '',
    isStockAvailable: true, substitutionApproved: false, price: 0,
  };
}

export default function DoctorView() {
  const { practitioner } = useAuth();
  const {
    orgId, patients, practitioners, appointments, encounters, prescriptions, pushToast, logAudit,
  } = useClinic();

  const [activePatientId, setActivePatientId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'session' | 'history' | 'orders' | 'prescription' | 'referral'>('session');
  const [lightboxDoc, setLightboxDoc] = useState<DocumentRow | null>(null);
  const [checklistAnswers, setChecklistAnswers] = useState<Record<string, boolean>>({});
  const [dictationPaused, setDictationPaused] = useState(false);
  const [qualityGateOpen, setQualityGateOpen] = useState(false);
  const [referralColleagueId, setReferralColleagueId] = useState('');
  const [referralReason, setReferralReason] = useState('');
  const [referralBusy, setReferralBusy] = useState(false);
  const [authorizeBusy, setAuthorizeBusy] = useState(false);
  const [startBusy, setStartBusy] = useState(false);

  const [noteDraft, setNoteDraft] = useState<ClinicalNote | null>(null);
  const [rxDraft, setRxDraft] = useState<PrescriptionItem[] | null>(null);
  const noteEncounterIdRef = useRef<string | null>(null);
  const rxIdRef = useRef<string | null>(null);
  const noteSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rxSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // "?patient=<id>" opens that chart (e.g. "Start session" on a therapy plan).
  const [params, setParams] = useSearchParams();
  const wantPatient = params.get('patient');
  useEffect(() => {
    if (!wantPatient || !practitioner || !patients.some((p) => p.id === wantPatient)) return;
    queueMicrotask(() => {
      setActivePatientId(wantPatient);
      void startConsult(appointments, wantPatient, practitioner.id, clinicToday(), clinicNow());
      setParams((prev) => { const next = new URLSearchParams(prev); next.delete('patient'); return next; }, { replace: true });
    });
  }, [wantPatient, patients, practitioner, appointments, setParams]);

  const patient = useMemo(() => patients.find((p) => p.id === activePatientId) ?? null, [patients, activePatientId]);
  const isWardPatient = patient?.queue_status === 'admitted';
  // "Today" for the history view, fixed while a chart is open.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const historyNow = useMemo(() => clinicNow(), [activePatientId]);

  const myQueue = useMemo(
    () => patients.filter((p) => p.assigned_practitioner_id === practitioner?.id
      && (QUEUE_STATUSES.includes(p.queue_status) || p.queue_status === 'admitted')),
    [patients, practitioner],
  );

  // An outpatient visit belongs to one clinic day. One left open from an earlier
  // day is not resumed: the doctor starts a fresh visit (ward stays span days).
  const openEncounters = useMemo(
    () => encounters.filter((e) => e.patient_id === activePatientId
      && e.practitioner_id === practitioner?.id && e.status === 'in_progress'),
    [encounters, activePatientId, practitioner],
  );
  const encounter = useMemo(
    () => openEncounters.find((e) => visitIsCurrent(e.started_at, clinicToday(), isWardPatient)) ?? null,
    [openEncounters, isWardPatient],
  );
  const leftOpen = !encounter ? openEncounters[0] ?? null : null;
  const prescription = useMemo(
    () => (encounter ? prescriptions.find((r) => r.encounter_id === encounter.id) ?? null : null),
    [prescriptions, encounter],
  );
  const patientHistory = useMemo(
    () => encounters
      .filter((e) => e.patient_id === activePatientId && e.status === 'completed')
      .sort((a, b) => b.started_at.localeCompare(a.started_at)),
    [encounters, activePatientId],
  );
  // Doctor feedback (Dr. Jayani round 2, 2026-09-03): "Detailed history of
  // the patient was shown and maintained which I cant see" -- the Admitted
  // -> Discharged journey tracker (see InpatientWardView) had no read-only
  // mirror on the Doctor console. Sorted newest-first, same as the Ward
  // console's own Journey Timeline.
  const journeyHistory = useMemo(
    () => (patient ? [...patient.journey_stage_history].sort(
      (a, b) => new Date(b.enteredAt).getTime() - new Date(a.enteredAt).getTime(),
    ) : []),
    [patient],
  );
  const colleagues = useMemo(
    () => practitioners.filter((p) => p.id !== practitioner?.id && (p.role === 'surgeon' || p.role === 'physio') && p.active),
    [practitioners, practitioner],
  );

  // Real ambient AI (Deepgram transcription + Claude structured extraction
  // via the `transcribe-and-extract` edge function) -- gated behind
  // `scriptedAmbient` so mock mode / Playwright CI keeps the existing
  // no-op dictation flow (a doctor just types into the note fields
  // directly) completely unchanged. Physiotherapists get the `physio`
  // stage (which never extracts exam findings from surgeons' consults,
  // and vice versa -- the edge function itself never extracts examination
  // findings at all, by design, since that's clinician-only).
  // Live listening opens on the recorder's own microphone stream.
  const liveAttachRef = useRef<(s: MediaStream) => void>(() => {});
  const realCapture = useRealAmbientCapture({
    stage: practitioner?.specialty === 'Physiotherapy' ? 'physio' : 'consult',
    patientId: activePatientId,
    encounterId: encounter?.id ?? null,
    onStream: (stream) => { if (stream) liveAttachRef.current(stream); },
  });
  const isPhysio = practitioner?.role === 'physio';
  /** Demo mode's scripted conversation: a physio session for the physiotherapist, a knee consult otherwise. */
  const demoScript = () => (isPhysio ? DEMO_TURNS_PHYSIO : DEMO_TURNS).map((t) => ({ ...t }));
  const captureStage = practitioner?.specialty === 'Physiotherapy' ? 'physio' as const : 'consult' as const;
  // What was said, as facts with evidence, for the doctor to review (Phase A).
  const factsTray = useAmbientFacts(activePatientId, practitioner?.name ?? '');
  // The Whisperer's questions for this case, shared by the sidebar, the phone strip and live listening.
  const whisperPrompts = useWhispererPrompts(practitioner?.specialty ?? null, patient);
  const live = useLiveListen({ stage: captureStage, patientId: activePatientId }, whisperPrompts.items);
  useEffect(() => { liveAttachRef.current = (stream) => { void live.attach(stream); }; }, [live.attach]);
  // Physiotherapy: this patient's active therapy plan; the session record is filled from the same facts.
  const physioData = usePhysio(isPhysio ? orgId : '');
  const therapyPlan = useMemo(
    () => physioData.plans.find((p) => p.patient_id === activePatientId && p.status === 'active') ?? null,
    [physioData.plans, activePatientId],
  );
  const therapyDraft = useMemo(
    () => (therapyPlan && factsTray.status === 'ready'
      ? sessionFromFacts(factsTray.facts, factsTray.turns, physioData.exercises, therapyPlan.home_programme) : null),
    [therapyPlan, factsTray.status, factsTray.facts, factsTray.turns, physioData.exercises],
  );
  const therapyFormRef = useRef<SessionForm>(blankSessionForm());
  const [notAskedOpen, setNotAskedOpen] = useState(false);
  const [skipped, setSkipped] = useState<Record<string, boolean>>({});
  /** Whisperer items the doctor put off with "Later" on the phone: they go to the back. */
  const [whisperLater, setWhisperLater] = useState<string[]>([]);
  const putWhisperLater = (item: string) => setWhisperLater((prev) => [...prev.filter((x) => x !== item), item]);
  /** Recorded parts of this visit so far: a continued recording adds to the note instead of replacing it. */
  const segmentsRef = useRef(0);
  const whisperQuestions = whisperPrompts.items.filter(isQuestion);
  const ticked = { ...checklistAnswers, ...Object.fromEntries(Object.keys(live.heard).map((k) => [k, true])) };
  const notAsked = whisperQuestions.filter((q) => !live.heard[q] && !checklistAnswers[q] && !skipped[q]);
  const [leftOutOpen, setLeftOutOpen] = useState(false);
  const factGapList = useMemo(() => factGaps(factsTray.facts, noteText(noteDraft, rxDraft)), [factsTray.facts, noteDraft, rxDraft]);
  const factConflicts = useMemo(() => (patient ? factContradictions(
    factsTray.facts.filter((f) => f.review !== 'rejected').map((f) => ({
      ...f, turn: f.turn_idx, detail: f.detail ?? undefined, status: (f.med_status ?? undefined) as CheckedFact['status'], problem: f.problem ?? undefined,
    })),
    { allergies: patient.allergies ?? [], medications: patient.medications ?? [] },
  ) : []), [factsTray.facts, patient]);

  function extractFacts(turns: Turn[], source: 'audio' | 'typed') {
    if (!activePatientId || !encounter) return;
    void factsTray.extract({ stage: captureStage, patient_id: activePatientId, encounter_id: encounter.id, turns, source });
  }

  /** Copies accepted facts (or the given ones, which counts as accepting them) into the note. */
  function addFactsToNote(only?: FactRow[]) {
    if (!noteDraft) return;
    const rows = (only ?? factsTray.facts).filter((f) => f.supported && !f.inNote && f.review !== 'rejected');
    const chosen = rows.map((f) => (only && f.review === 'pending' ? { ...f, review: 'accepted' as const } : f));
    if (only) chosen.forEach((f) => { if (f.review === 'accepted' && rows.find((r) => r.id === f.id)?.review === 'pending') void factsTray.review(f.id, 'accepted'); });
    const sec = noteSections(chosen);
    const s = noteDraft.soapSummary;
    const addLines = (base: string, lines: string[]) => [base.trim(), ...lines.filter((l) => !base.includes(l))].filter(Boolean).join('\n');
    updateNote({
      soapSummary: {
        ...s,
        // A point the history already says (e.g. from the draft) is not repeated; warnings, medicines and denials always get their own line.
        history: addLines(s.history, sec.history
          .filter((f) => ['allergy', 'red_flag', 'medication'].includes(f.type) || f.negated || !s.history.toLowerCase().includes(labelOf(f).toLowerCase()))
          .map(factLine)),
        examination: [...s.examination, ...sec.examination.map(factLine).filter((l) => !s.examination.includes(l))],
        plan: addLines(s.plan, sec.plan.map(factLine)),
      },
    });
    const ids = [...sec.history, ...sec.examination, ...sec.plan].map((f) => f.id);
    factsTray.markInNote(ids);
    if (ids.length) pushToast({ tone: 'ok', title: `${ids.length} facts added to the note`, detail: 'Each one is linked to what was said.' });
  }

  // "Approve visit": drafts from what the doctor said (prescription, tests, follow-up, advice).
  // The conversation's words behind each history point.
  const historyFacts = useMemo(() => factsTray.facts.filter((f) => f.supported && f.review !== 'rejected').map((f) => ({ label: labelOf(f), quote: f.quote, negated: f.negated })), [factsTray.facts]);
  const visitDrafts = useMemo(() => draftsFromFacts(factsTray.facts, clinicToday()), [factsTray.facts]);
  // "Approve all" runs several approvals in a row: each must build on the latest prescription and advice.
  const rxLatest = useRef<PrescriptionItem[] | null>(null);
  const adviceLatest = useRef<ClinicalNote['patientAdvice'] | undefined>(undefined);
  useEffect(() => { rxLatest.current = rxDraft; }, [rxDraft]);
  useEffect(() => { adviceLatest.current = noteDraft?.patientAdvice; }, [noteDraft]);

  async function approveDraft(kind: DraftKind, d: AnyDraft) {
    if (!patient || !practitioner) return;
    if (kind === 'rx') {
      const r = d as RxDraft;
      const next = [...(rxLatest.current ?? []), {
        medicationId: newId('med'), name: r.name, dosage: r.dosage, frequency: r.frequency, duration: r.duration,
        foodInstruction: r.food, isStockAvailable: true, substitutionApproved: false, price: 0,
      }];
      rxLatest.current = next;
      updateRx(next);
    } else if (kind === 'test') {
      const t = d as TestDraft;
      if (!encounter) return;
      const { error } = await supabase.from('lab_orders').insert({
        id: newId('lab'), org_id: orgId, patient_id: patient.id, encounter_id: encounter.id, ordered_by: practitioner.id,
        test_name: t.name, test_type: t.type, urgency: 'routine', status: 'ordered', notes: null, result_document_id: null,
        result_summary: null, flagged: false, ordered_at: clinicNow().toISOString(), reviewed_by: null, reviewed_at: null,
      });
      if (error) { pushToast({ tone: 'critical', title: 'Could not order', detail: error.message }); return; }
    } else if (kind === 'followUp') {
      const f = d as FollowUpDraft;
      const e = await addFollowUp(orgId, { patientId: patient.id, practitionerId: practitioner.id, dueOn: f.dueOn, reason: f.reason, by: practitioner.name });
      if (e) { pushToast({ tone: 'critical', title: 'Could not set the follow-up', detail: e }); return; }
    } else if (kind === 'advice') {
      const a = d as AdviceDraft;
      const cur = adviceLatest.current;
      const next = { lang: cur?.lang ?? 'en' as const, items: [...(cur?.items ?? []), a.text] };
      adviceLatest.current = next;
      updateNote({ patientAdvice: next });
    }
    const f = factsTray.facts.find((x) => x.id === d.factId);
    if (f?.review === 'pending') void factsTray.review(d.factId, 'accepted');
    factsTray.markInNote([d.factId]);
    await logAudit(`approve-draft-${kind}`, `${patient.name}: ${'name' in d ? d.name : 'text' in d ? d.text : (d as FollowUpDraft).dueOn}`);
  }

  function dismissDraft(kind: DraftKind, d: AnyDraft) {
    // The doctor decided not to act on it: it no longer counts as left out.
    factsTray.markInNote([d.factId]);
    void logAudit(`dismiss-draft-${kind}`, `${patient?.name ?? ''}: ${d.quote.slice(0, 60)}`);
  }

  /** Sign-off stops if an allergy, danger sign, medicine or order was said but is not in the note. */
  function requestSign() {
    if (mustNotMiss(factGapList).length > 0) { setLeftOutOpen(true); return; }
    void handleAuthorizeAndRoute();
  }

  const [typedDictationText, setTypedDictationText] = useState('');
  const [showTypedDictation, setShowTypedDictation] = useState(false);

  useEffect(() => {
    if (!scriptedAmbient && realCapture.error) {
      pushToast({ tone: 'warning', title: 'Ambient AI', detail: realCapture.error.message });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realCapture.error]);

  /** Maps the real `consult`-stage extraction into the SOAP note. History
   * combines everything Claude pulled from the conversation into readable
   * prose; assessment/plan replace the tentative-impression/next-steps
   * fields (always phrased as requiring clinician confirmation -- see the
   * edge function's own system prompt); examination is deliberately left
   * untouched, since the function never extracts exam findings at all. */
  function applyConsultExtraction(result: ExtractResult) {
    if (!noteDraft) return;
    const ex = result.extracted as {
      chiefComplaint?: string; hpi?: string; painLocation?: string; painSeverity?: string; painDuration?: string;
      trauma?: string; aggravating?: string; relieving?: string; functionalLimitation?: string;
      priorTreatment?: string; assessment?: string; plan?: string;
    };
    const historyLines = [
      ex.chiefComplaint ? `Chief complaint: ${ex.chiefComplaint}` : '',
      ex.hpi ?? '',
      ex.painLocation ? `Pain location: ${ex.painLocation}` : '',
      ex.painSeverity ? `Pain severity: ${ex.painSeverity}` : '',
      ex.painDuration ? `Pain duration: ${ex.painDuration}` : '',
      ex.trauma ? `Trauma: ${ex.trauma}` : '',
      ex.aggravating ? `Aggravating factors: ${ex.aggravating}` : '',
      ex.relieving ? `Relieving factors: ${ex.relieving}` : '',
      ex.functionalLimitation ? `Functional limitation: ${ex.functionalLimitation}` : '',
      ex.priorTreatment ? `Prior treatment: ${ex.priorTreatment}` : '',
    ].filter(Boolean).join('\n');
    const cont = segmentsRef.current > 0;
    const s0 = noteDraft.soapSummary;
    const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join('\n');
    updateNote({
      soapSummary: {
        ...s0,
        history: cont ? join(s0.history, historyLines) : historyLines || s0.history,
        assessment: ex.assessment ? (cont ? [...s0.assessment, ex.assessment] : [ex.assessment]) : s0.assessment,
        plan: ex.plan ? (cont ? join(s0.plan, ex.plan) : ex.plan) : s0.plan,
      },
    });
    pushToast({ tone: 'ok', title: 'Ambient AI extraction complete', detail: `${result.usage.deepgramMinutes.toFixed(1)} min transcribed` });
  }

  /** Maps the real `physio`-stage extraction. `progressNote` becomes the
   * history (it's already a short clinical synthesis, per the edge
   * function's system prompt -- never a raw transcript dump); ROM/
   * strength/mobility/tolerance/pain score become examination bullets;
   * named exercises are merged into the Rehab Exercises list rather than
   * replacing it, so a physio building up a course across sessions doesn't
   * lose earlier entries. */
  function applyPhysioExtraction(result: ExtractResult) {
    if (!noteDraft) return;
    const ex = result.extracted as {
      painScore?: string; rom?: string; strength?: string; mobility?: string;
      exercisesDone?: string[]; tolerance?: string; progressNote?: string;
    };
    const examBullets = [
      ex.painScore ? `Pain score: ${ex.painScore}` : '',
      ex.rom ? `ROM: ${ex.rom}` : '',
      ex.strength ? `Strength: ${ex.strength}` : '',
      ex.mobility ? `Mobility: ${ex.mobility}` : '',
      ex.tolerance ? `Tolerance: ${ex.tolerance}` : '',
    ].filter(Boolean);
    const existingNames = new Set(noteDraft.rehabExercises.map((r) => r.exerciseName.trim().toLowerCase()));
    const newExercises = (ex.exercisesDone ?? [])
      .filter((name) => name.trim() && !existingNames.has(name.trim().toLowerCase()))
      .map((name) => ({
        exerciseName: name.trim(), sets: 0, reps: 0, frequencyPerWeek: '',
        progressionNotes: 'Completed this session (ambient AI) — confirm sets/reps/frequency.',
      }));
    updateNote({
      soapSummary: {
        ...noteDraft.soapSummary,
        history: segmentsRef.current > 0 && ex.progressNote
          ? [noteDraft.soapSummary.history.trim(), ex.progressNote].filter(Boolean).join('\n')
          : ex.progressNote || noteDraft.soapSummary.history,
        examination: examBullets.length > 0
          ? (segmentsRef.current > 0 ? [...noteDraft.soapSummary.examination, ...examBullets] : examBullets)
          : noteDraft.soapSummary.examination,
      },
      rehabExercises: newExercises.length > 0 ? [...noteDraft.rehabExercises, ...newExercises] : noteDraft.rehabExercises,
    });
    pushToast({ tone: 'ok', title: 'Ambient AI extraction complete', detail: `${result.usage.deepgramMinutes.toFixed(1)} min transcribed` });
  }

  function applyExtraction(result: ExtractResult) {
    if (practitioner?.specialty === 'Physiotherapy') applyPhysioExtraction(result);
    else applyConsultExtraction(result);
  }

  async function handleSubmitTypedDictation() {
    if (scriptedAmbient || !typedDictationText.trim()) return;
    // Typed text supersedes a live recording: release the mic instead of
    // leaving it open (and un-uploaded) behind the typed note.
    if (realCapture.status === 'recording') realCapture.cancel();
    const typed = typedDictationText.trim();
    const result = await realCapture.submitTypedText(typed);
    if (result) {
      applyExtraction(result);
      extractFacts(parseTranscript(typed), 'typed');
      setTypedDictationText('');
      setShowTypedDictation(false);
    }
  }

  // Reset per-patient scratch state when switching charts.
  useEffect(() => {
    setChecklistAnswers({});
    setNotAskedOpen(false);
    setSkipped({});
    setWhisperLater([]);
    segmentsRef.current = 0;
    setDictationPaused(false);
    setQualityGateOpen(false);
    setReferralColleagueId('');
    setReferralReason('');
    setLightboxDoc(null);
    setActiveTab('session');
  }, [activePatientId]);

  // 3-second briefing: the patient's documents, live (a report the patient sends appears at once).
  const { rows: orgDocs } = useOrgTable<DocumentRow>('documents', orgId);
  const documents = useMemo(() => orgDocs.filter((d) => d.patient_id === activePatientId), [orgDocs, activePatientId]);

  // Adopt the server's clinical_note/prescription as the local editing
  // baseline only when the ENCOUNTER/PRESCRIPTION identity changes -- never
  // on every realtime refresh of the same row, or the doctor's in-flight
  // keystrokes would get clobbered by their own debounced round-trip.
  useEffect(() => {
    if (encounter && encounter.id !== noteEncounterIdRef.current) {
      noteEncounterIdRef.current = encounter.id;
      setNoteDraft(normalizeClinicalNote(encounter.clinical_note) ?? emptyNote(practitioner?.name ?? ''));
    } else if (!encounter) {
      noteEncounterIdRef.current = null;
      setNoteDraft(null);
    }
  }, [encounter, practitioner]);

  useEffect(() => {
    if (prescription && prescription.id !== rxIdRef.current) {
      rxIdRef.current = prescription.id;
      setRxDraft(prescription.items ?? []);
    } else if (!prescription) {
      rxIdRef.current = null;
      setRxDraft(null);
    }
  }, [prescription]);

  function persistNote(next: ClinicalNote) {
    if (!encounter) return;
    if (noteSaveTimer.current) clearTimeout(noteSaveTimer.current);
    const encId = encounter.id;
    noteSaveTimer.current = setTimeout(() => {
      supabase.from('encounters').update({ clinical_note: next }).eq('id', encId);
    }, 400);
  }

  function persistRx(next: PrescriptionItem[]) {
    if (!prescription) return;
    if (rxSaveTimer.current) clearTimeout(rxSaveTimer.current);
    const rxId = prescription.id;
    rxSaveTimer.current = setTimeout(() => {
      supabase.from('prescriptions').update({ items: next }).eq('id', rxId);
    }, 400);
  }

  function updateNote(patch: Partial<ClinicalNote>) {
    setNoteDraft((prev) => {
      if (!prev) return prev;
      const next: ClinicalNote = { ...prev, ...patch, lastUpdatedBy: practitioner?.name ?? prev.lastUpdatedBy, timestamp: new Date().toISOString() };
      persistNote(next);
      return next;
    });
  }
  function updateRx(next: PrescriptionItem[]) {
    setRxDraft(next);
    persistRx(next);
  }

  async function handleStartDictation() {
    if (!activePatientId || !practitioner || !patient) return;
    setStartBusy(true);
    try {
      const encId = `enc-${Date.now()}`;
      const rxId = `rx-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const preConsult: PreConsultSummary = {
        height: patient.triage?.height ?? null,
        weight: patient.triage?.weight ?? null,
        bloodPressure: patient.triage?.bloodPressure ?? '',
        pulseRate: patient.triage?.pulseRate ?? null,
        complaints: patient.triage?.complaints ?? '',
        frontDeskNotes: patient.intake_state?.rawTranscriptStream ?? '',
      };
      const { error: encErr } = await supabase.from('encounters').insert({
        id: encId,
        org_id: orgId,
        patient_id: activePatientId,
        practitioner_id: practitioner.id,
        specialty: practitioner.specialty,
        status: 'in_progress',
        started_at: nowIso,
        pre_consult_summary: preConsult,
        clinical_note: emptyNote(practitioner.name),
        setting: isWardPatient ? 'ward' : 'clinic',
        ward: null,
        bed: null,
        recording_consent: 'given',
        capture_mode: 'dictation',
        consultation_fee: null,
        billing_notes: null,
        payment_status: 'unpaid',
      });
      if (encErr) { pushToast({ tone: 'critical', title: 'Could not start session', detail: encErr.message }); return; }

      await supabase.from('prescriptions').insert({
        id: rxId, org_id: orgId, encounter_id: encId, patient_id: activePatientId,
        status: 'draft', items: [], approved_by: null, approved_at: null,
      });

      // Ward patients stay 'admitted' throughout -- only outpatient-queue
      // patients advance to 'with_doctor'.
      if (!isWardPatient) {
        await supabase.from('patients').update({ queue_status: 'with_doctor' }).eq('id', activePatientId);
      }
      await logAudit('start-dictation', patient.name);
      pushToast({ tone: 'ok', title: 'Ambient session started', detail: patient.name });
      if (!scriptedAmbient) await realCapture.start();
      else live.simulate(demoScript(), import.meta.env.MODE === 'test' ? 120 : 1800);
    } finally {
      setStartBusy(false);
    }
  }

  async function handleStopDictation() {
    setNotAskedOpen(false);
    let liveDone: Promise<void> = Promise.resolve();
    if (!scriptedAmbient && realCapture.status === 'recording') {
      liveDone = live.detach();
      // The final note and facts come from the full recording, not the live stream.
      const result = await realCapture.stop();
      if (result) {
        applyExtraction(result);
        extractFacts(turnsFromDiarized(result.diarizedText), 'audio');
        segmentsRef.current += 1;
      }
    } else if (scriptedAmbient) {
      liveDone = live.detach(demoScript());
      // Demo mode: show a realistic AI draft instead of an empty note (the script plays once per visit).
      if (segmentsRef.current === 0) {
        // Both demo conversations are knee visits: the draft follows what was said, not the desk's complaint.
        if (import.meta.env.MODE !== 'test') applyExtraction(demoExtractionFor(practitioner?.specialty, 'knee pain'));
        extractFacts(demoScript(), 'audio');
      }
      segmentsRef.current += 1;
    }
    setDictationPaused(true);
    setQualityGateOpen(true);
    await liveDone;
    setNotAskedOpen(true);
  }

  /** Same visit, more conversation: ask what was missed. */
  function continueRecording() {
    setNotAskedOpen(false);
    setQualityGateOpen(false);
    setDictationPaused(false);
    if (scriptedAmbient) live.simulate(demoScript(), import.meta.env.MODE === 'test' ? 120 : 1800);
    else void realCapture.start();
  }

  function handleApplyFix(flag: QualityFlag) {
    if (flag.fixKind === 'food-instruction') {
      if (rxDraft && rxDraft.length > 0) {
        updateRx(rxDraft.map((item, idx) => (idx === 0 ? { ...item, foodInstruction: flag.fixText } : item)));
      }
    } else if (flag.fixKind === 'append-precaution') {
      if (noteDraft) updateNote({ precautions: [...noteDraft.precautions, flag.fixText] });
    } else if (flag.fixKind === 'rehab-frequency') {
      if (noteDraft) updateNote({ rehabExercises: noteDraft.rehabExercises.map((e) => ({ ...e, frequencyPerWeek: flag.fixText })) });
    } else if (flag.fixKind === 'append-dos-donts') {
      if (noteDraft) updateNote({ dosAndDonts: [...noteDraft.dosAndDonts, flag.fixText] });
    }
  }

  function handleDismissFlag(_flag: QualityFlag, overrideText?: string) {
    if (overrideText && noteDraft) {
      updateNote({ precautions: [...noteDraft.precautions, overrideText] });
    }
  }

  async function handleRouteToColleague() {
    if (!activePatientId || !encounter || !practitioner || !patient) return;
    const colleague = practitioners.find((p) => p.id === referralColleagueId);
    if (!colleague) { pushToast({ tone: 'warning', title: 'Pick a colleague to route to first' }); return; }
    setReferralBusy(true);
    try {
      const reason = referralReason.trim() || 'Cross-specialty referral requested';
      await supabase.from('referrals').insert({
        id: `ref-${Date.now()}`, org_id: orgId, encounter_id: encounter.id, patient_id: activePatientId,
        from_practitioner_id: practitioner.id, to_specialty: colleague.specialty, reason,
        restrictions: null, status: 'pending',
      });
      await supabase.from('patients').update({
        assigned_practitioner_id: colleague.id, queue_status: 'waiting_doctor',
      }).eq('id', activePatientId);
      await supabase.from('notifications').insert({
        id: `nt-${Date.now()}`, org_id: orgId, patient_id: activePatientId, practitioner_id: colleague.id,
        type: 'doctor_query', message: `${practitioner.name} referred ${patient.name} to you — ${reason}`,
        read: false, channel: 'inapp',
      });
      await logAudit('route-to-colleague', `${patient.name} -> ${colleague.name}`);
      pushToast({ tone: 'info', title: `Routed to ${colleague.name}`, detail: patient.name });
      setActivePatientId(null);
    } finally {
      setReferralBusy(false);
    }
  }

  async function handleAuthorizeAndRoute() {
    if (!activePatientId || !encounter || !practitioner || !patient) return;
    setAuthorizeBusy(true);
    try {
      const nowIso = new Date().toISOString();
      const items = rxDraft ?? prescription?.items ?? [];
      if (prescription) {
        await supabase.from('prescriptions').update({
          status: 'sent_to_pharmacy', approved_by: practitioner.name, approved_at: nowIso, items,
        }).eq('id', prescription.id);
      }
      // Only a visit with medicines goes to the pharmacy.
      const hasMedicines = items.some((i) => i.name.trim());
      if (hasMedicines) {
        await supabase.from('pharmacy_orders').insert({
          id: `po-${Date.now()}`, org_id: orgId, prescription_id: prescription?.id ?? '', patient_id: activePatientId,
          status: 'received', items, exception_note: '', updated_at: nowIso, prep_started_at: null, ready_at: null,
        });
      }
      // Physiotherapy: the session record and home-programme changes go to the therapy plan.
      let savedSession = '';
      if (isPhysio && therapyPlan && sessionFormHasContent(therapyFormRef.current)) {
        const f = therapyFormRef.current;
        const pain = f.pain.trim() === '' || Number.isNaN(Number(f.pain)) ? null : Math.max(0, Math.min(10, Math.round(Number(f.pain))));
        const n = sessionsOf(physioData.sessions, therapyPlan.id).length + 1;
        const { error: tsErr } = await supabase.from('therapy_sessions').insert({
          id: newId('ts'), org_id: orgId, plan_id: therapyPlan.id, patient_id: activePatientId, date: nowIso,
          pain_score: pain, rom: f.rom.trim() || null, strength: f.strength.trim() || null, mobility: f.mobility.trim() || null,
          exercises_done: f.exercises, tolerance: f.tolerance.trim() || null, progress_note: f.note.trim() || null,
          provenance: f.fromAi ? 'ai_drafted_clinician_approved' : 'clinician_approved', created_by: practitioner.name,
        });
        if (tsErr) { pushToast({ tone: 'critical', title: 'Could not save the therapy session', detail: tsErr.message }); return; }
        if (f.home.length > 0) {
          await supabase.from('physiotherapy_plans').update({ home_programme: mergeProgramme(therapyPlan.home_programme, f.home) }).eq('id', therapyPlan.id);
        }
        await logAudit('therapy-session-recorded', `${therapyPlan.condition ?? ''} session ${n}`);
        savedSession = `Session ${n} saved to the therapy plan`;
        void physioData.reload();
      }
      await supabase.from('encounters').update({
        status: 'completed', consultation_fee: practitioner.consult_fee ?? 0, payment_status: 'unpaid',
      }).eq('id', encounter.id);
      // The visit is now "seen": reception's billing desk picks it up.
      await markSeen(appointments, activePatientId, practitioner.id, clinicNow());
      // Ward patients don't route through pharmacy pickup -- ward/reception
      // staff handle their medication, so their queue_status stays 'admitted'.
      if (!isWardPatient) {
        await supabase.from('patients').update({ queue_status: hasMedicines ? 'at_pharmacy' : 'done' }).eq('id', activePatientId);
      }
      await supabase.from('notifications').insert({
        id: `nt-${Date.now()}`, org_id: orgId, patient_id: activePatientId, practitioner_id: null,
        type: 'prescription_authorized', message: `Prescription authorized for ${patient.name} by ${practitioner.name}`,
        read: false, channel: 'inapp',
      });
      await logAudit('authorize-and-route', patient.name);
      pushToast({ tone: 'ok', title: 'Authorized & routed', detail: savedSession ? `${patient.name} · ${savedSession}` : patient.name });
      setActivePatientId(null);
    } finally {
      setAuthorizeBusy(false);
    }
  }

  function toggleChecklist(item: string) {
    setChecklistAnswers((prev) => ({ ...prev, [item]: !prev[item] }));
  }

  // ---- Rehab exercise / precaution / dos-and-donts / prescription editors
  function addExercise() {
    if (!noteDraft) return;
    updateNote({ rehabExercises: [...noteDraft.rehabExercises, { exerciseName: '', sets: 0, reps: 0, frequencyPerWeek: '', progressionNotes: '' }] });
  }
  function updateExercise(idx: number, patch: Partial<RehabExercise>) {
    if (!noteDraft) return;
    updateNote({ rehabExercises: noteDraft.rehabExercises.map((e, i) => (i === idx ? { ...e, ...patch } : e)) });
  }
  function removeExercise(idx: number) {
    if (!noteDraft) return;
    updateNote({ rehabExercises: noteDraft.rehabExercises.filter((_, i) => i !== idx) });
  }
  function addPrecaution() {
    if (!noteDraft) return;
    updateNote({ precautions: [...noteDraft.precautions, ''] });
  }
  function updatePrecaution(idx: number, val: string) {
    if (!noteDraft) return;
    updateNote({ precautions: noteDraft.precautions.map((p, i) => (i === idx ? val : p)) });
  }
  function removePrecaution(idx: number) {
    if (!noteDraft) return;
    updateNote({ precautions: noteDraft.precautions.filter((_, i) => i !== idx) });
  }
  function addDosDont() {
    if (!noteDraft) return;
    updateNote({ dosAndDonts: [...noteDraft.dosAndDonts, ''] });
  }
  function updateDosDont(idx: number, val: string) {
    if (!noteDraft) return;
    updateNote({ dosAndDonts: noteDraft.dosAndDonts.map((p, i) => (i === idx ? val : p)) });
  }
  function removeDosDont(idx: number) {
    if (!noteDraft) return;
    updateNote({ dosAndDonts: noteDraft.dosAndDonts.filter((_, i) => i !== idx) });
  }
  function addMedicine() {
    updateRx([...(rxDraft ?? []), emptyRxItem()]);
  }
  function updateMedicine(idx: number, patch: Partial<PrescriptionItem>) {
    if (!rxDraft) return;
    updateRx(rxDraft.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }
  function removeMedicine(idx: number) {
    if (!rxDraft) return;
    updateRx(rxDraft.filter((_, i) => i !== idx));
  }

  return (
    <Shell title="My patients">
      <p className="text-ink-soft text-[15px] -mt-3 mb-6">
        {practitioner?.name ?? 'Doctor'}{practitioner?.specialty ? ` · ${practitioner.specialty}` : ''}. Open a chart, record the visit, then review and sign the note.
      </p>

      {!activePatientId && <MyDay onOpen={(id) => setActivePatientId(id)} />}

      {!activePatientId && (
        <Card>
          <div className="text-base font-bold text-ink mb-3">All patients assigned to me</div>
          {myQueue.length === 0 ? (
            <p className="text-ink-faint text-sm">No patients are currently assigned to you.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {myQueue.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 bg-surface-2 rounded-lg px-3.5 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-ink font-semibold text-sm truncate">{p.name}</span>
                      {p.queue_status === 'admitted' && <Pill tone="gate">Ward</Pill>}
                      {p.urgency_level === 'critical_bypass' && <Pill tone="danger">Critical</Pill>}
                      {p.urgency_level === 'urgent' && <Pill tone="gate">Urgent</Pill>}
                    </div>
                    <div className="text-ink-faint text-xs mt-0.5 font-mono">{queueStatusLabel(p.queue_status)}</div>
                  </div>
                  <Btn variant="primary" data-testid="open-chart" onClick={() => {
                    setActivePatientId(p.id);
                    // The front desk sees the patient move to "With doctor".
                    if (practitioner) void startConsult(appointments, p.id, practitioner.id, clinicToday(), clinicNow());
                  }}>
                    Open Chart
                  </Btn>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activePatientId && patient && (
        <div className="flex flex-col gap-4">
          <Btn variant="ghost" className="self-start" onClick={() => setActivePatientId(null)}>&larr; Back to queue</Btn>
          {practitioner?.role === 'physio' && <TherapyPlanLink patientId={patient.id} orgId={orgId} />}
          <PatientSnapshot patient={patient} myId={practitioner?.id ?? null} />

          {/* ---- 3-Second Context Briefing Panel -- always visible above the
              tabs below, since it's read-only reference the doctor glances at
              throughout the visit rather than a step in the workflow. ------ */}
          <Card>
                <div className="flex items-center justify-between mb-3">
                  <div className="text-base font-bold text-ink">Patient summary</div>
                  <div className="flex items-center gap-2">
                    {isWardPatient && <Pill tone="gate">Ward Patient</Pill>}
                    <span className="text-ink font-semibold">{patient.name}</span>
                    <span className="text-ink-faint text-xs font-mono">{patient.age ?? '—'}y · {patient.gender ?? '—'}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                  <TriageStat label="Height" value={patient.triage?.height ? `${patient.triage.height} cm` : '—'} />
                  <TriageStat label="Weight" value={patient.triage?.weight ? `${patient.triage.weight} kg` : '—'} />
                  <TriageStat label="BP" value={patient.triage?.bloodPressure || '—'} />
                  <TriageStat label="Pulse" value={patient.triage?.pulseRate ? `${patient.triage.pulseRate} bpm` : '—'} />
                </div>
                {patient.triage?.complaints && (
                  <div className="text-sm text-ink-soft mb-4 bg-surface-2 rounded-lg px-3 py-2.5">
                    <span className="text-[13px] font-semibold text-ink-soft block mb-1">Chief Complaints</span>
                    {patient.triage.complaints}
                  </div>
                )}

                {(patient.intake_state?.rawTranscriptStream || patient.intake_state?.doctorQueryNote) && (
                  <div className="mb-4">
                    <span className="text-[13px] font-semibold text-ink-soft block mb-1.5">Front-Desk Notes</span>
                    {patient.intake_state?.rawTranscriptStream && (
                      <p className="text-xs text-ink-soft leading-relaxed bg-surface-2 rounded-lg px-3 py-2.5 mb-1.5">
                        {patient.intake_state.rawTranscriptStream}
                      </p>
                    )}
                    {patient.intake_state?.doctorQueryNote && (
                      <p className="text-xs text-gate leading-relaxed bg-gate-soft rounded-lg px-3 py-2.5">
                        Query flagged: {patient.intake_state.doctorQueryNote}
                      </p>
                    )}
                  </div>
                )}

                {documents.length > 0 && (
                  <div className="mb-4">
                    <span className="text-[13px] font-semibold text-ink-soft block mb-1.5">Reports and documents · tap to open</span>
                    <div className="flex flex-wrap gap-2">
                      {documents.map((doc) => (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => setLightboxDoc(doc)}
                          className="w-24 shrink-0 bg-surface-2 border border-line rounded-lg p-2 text-left hover:border-accent transition-colors"
                        >
                          <div className="h-12 rounded bg-hover flex items-center justify-center text-ink-faint text-xs font-mono uppercase mb-1.5">
                            {doc.label}
                          </div>
                          <div className="text-xs text-ink-soft truncate">{doc.file_name}</div>
                          {doc.source === 'patient' && <div className="text-xs font-semibold text-gate">From patient</div>}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* ---- Patient Journey -- read-only mirror of the Ward
                    console's Admitted -> Operation -> Physiotherapy ->
                    Progress Review -> Discharged tracker (doctor feedback,
                    Dr. Jayani round 2, 2026-09-03). Ward staff remain the
                    only ones who can advance or edit it -- no controls
                    here, view only. -------------------------------------- */}
                {(patient.journey_stage || journeyHistory.length > 0) && (
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[13px] font-semibold text-ink-soft">Patient Journey</span>
                      <Pill tone={stagePillTone(patient.journey_stage)}>
                        {patient.journey_stage ? STAGE_LABEL[patient.journey_stage] : 'Admission pending stage set'}
                      </Pill>
                    </div>
                    {journeyHistory.length === 0 ? (
                      <p className="text-ink-faint text-xs">No journey history yet.</p>
                    ) : (
                      <div className="flex flex-col divide-y divide-line bg-surface-2 rounded-lg px-3">
                        {journeyHistory.map((h, i) => (
                          <div key={i} className="py-2 first:pt-2.5 last:pb-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <Pill tone={stagePillTone(h.stage)}>{STAGE_LABEL[h.stage]}</Pill>
                              <span className="text-[13px] font-mono text-ink-faint">{fmtDateTime(h.enteredAt)}</span>
                            </div>
                            <div className="text-xs text-ink-soft mt-1">by {h.by || 'Ward staff'}</div>
                            {h.note && <div className="text-sm text-ink mt-1 leading-relaxed">{h.note}</div>}
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="text-ink-faint text-xs mt-1.5">View only — advanced and edited by Ward staff.</p>
                  </div>
                )}

                {/* ---- Encounter History -- full SOAP per past visit, not
                    just a one-line summary (doctor feedback, Dr. Jayani
                    round 2, 2026-09-03: "I remember now you had used SOAP
                    for every patient"). Left un-collapsed per scoping --
                    only the live Clinical Note gets the collapse/expand
                    treatment, this is reference material for past visits. */}
                {patientHistory.length > 0 && (
                  <div>
                    <span className="text-[13px] font-semibold text-ink-soft block mb-1.5">Encounter History</span>
                    <div className="flex flex-col gap-2">
                      {patientHistory.map((h) => (
                        <div key={h.id} className="text-xs bg-surface-2 rounded-lg px-3 py-2.5">
                          <div className="font-mono text-ink-faint mb-2">{h.started_at.slice(0, 10)}</div>
                          <div className="grid grid-cols-1 @2xl:grid-cols-2 gap-x-4 gap-y-2.5">
                            <div>
                              <span className="text-[13px] font-semibold text-ink-soft block mb-1">History</span>
                              {h.clinical_note?.soapSummary?.history
                                ? <div className="text-sm"><HistoryFlow readOnly value={h.clinical_note.soapSummary.history} testId="past-history-flow" /></div>
                                : <p className="text-ink-soft">—</p>}
                            </div>
                            <div>
                              <span className="text-[13px] font-semibold text-ink-soft block mb-1">Examination</span>
                              <BulletList items={toBullets(h.clinical_note?.soapSummary?.examination)} />
                            </div>
                            <div>
                              <span className="text-[13px] font-semibold text-ink-soft block mb-1">Assessment</span>
                              <BulletList items={toBullets(h.clinical_note?.soapSummary?.assessment)} />
                            </div>
                            <div>
                              <span className="text-[13px] font-semibold text-ink-soft block mb-1">Plan</span>
                              <p className="text-ink-soft leading-relaxed">{h.clinical_note?.soapSummary?.plan || '—'}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>

          {/* ---- Everything below used to be one long vertical stack of
              cards (session control, SOAP note + rehab + precautions +
              dos/donts, prescription, referral, authorize) -- split into
              tabs so a doctor only sees the panel they're working on.
              Authorize & Route stays out of the tabs entirely, as a
              persistent action reachable no matter which panel is open. -- */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-4 items-start">
            <div className="@container flex flex-col gap-4 min-w-0">
              <Tabs
                tabs={[
                  { id: 'session', label: 'Session & Note' },
                  { id: 'history', label: 'History' },
                  { id: 'orders', label: 'Diagnosis & orders' },
                  // Physiotherapists do not prescribe medicines.
                  ...(isPhysio ? [] : [{ id: 'prescription' as const, label: 'Prescription' }]),
                  { id: 'referral', label: 'Referral' },
                ]}
                activeId={activeTab}
                onChange={setActiveTab}
              />

              {activeTab === 'session' && (
                <div className="flex flex-col gap-4">
                  {/* ---- Ambient session control ----------------------------- */}
                  {!encounter ? (
                    <Card className="flex items-center justify-between gap-4 flex-wrap">
                      <div>
                        <div className="text-ink font-semibold text-[15px] mb-1">Ready to start the visit</div>
                        <p className="text-ink-soft text-sm">With the patient's consent, start recording. Naad drafts the note while you talk.</p>
                        {leftOpen && (
                          <p className="text-ink-soft text-sm mt-1" data-testid="left-open-visit">
                            A visit from {dayLabel(dayKey(new Date(leftOpen.started_at)))} was never signed. Starting today opens a new visit; that one stays as it was.
                          </p>
                        )}
                      </div>
                      <Btn variant="glow" data-testid="start-dictation" disabled={startBusy} onClick={handleStartDictation}>
                        {startBusy ? 'Starting…' : 'Start recording'}
                      </Btn>
                    </Card>
                  ) : (
                    <Card>
                      <AmbientOrb size="hero" active={!dictationPaused && (scriptedAmbient || realCapture.status === 'recording')} />
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <div>
                          <div className="text-ink font-semibold text-sm">
                            {dictationPaused ? 'Ambient Session Paused'
                              : !scriptedAmbient && realCapture.status === 'processing' ? 'Transcribing…'
                                : !scriptedAmbient && realCapture.status !== 'recording' ? 'Ambient Session Open'
                                  : 'Recording'}
                          </div>
                          <p className="text-ink-faint text-xs">
                            {dictationPaused ? 'Review the quality gate, then authorize.'
                              : !scriptedAmbient && realCapture.status === 'processing' ? 'Extracting the clinical note from the recording…'
                                : !scriptedAmbient && realCapture.status !== 'recording' ? 'Microphone is off — tap Start Recording to capture this visit, or type below.'
                                  : 'Naad is listening'}
                          </p>
                        </div>
                        {!scriptedAmbient && !dictationPaused && realCapture.status !== 'recording' && realCapture.status !== 'processing' && realCapture.supported && (
                          <Btn variant="glow" data-testid="resume-recording" onClick={() => { void realCapture.start(); }}>
                            🎙️ Start Recording
                          </Btn>
                        )}
                        <Btn
                          variant="gate"
                          data-testid="stop-dictation"
                          disabled={!scriptedAmbient && realCapture.status === 'processing'}
                          onClick={handleStopDictation}
                        >
                          {!scriptedAmbient && realCapture.status === 'processing' ? 'Transcribing…' : 'Stop recording'}
                        </Btn>
                      </div>

                      <LiveTranscript status={live.status} turns={live.turns} interim={live.interim} />

                      {!dictationPaused && (scriptedAmbient || realCapture.status === 'recording') && (
                        <WhisperNext items={whisperPrompts.items} heard={live.heard} asked={live.asked} ticked={checklistAnswers}
                          later={whisperLater} aiActive={whisperPrompts.aiActive} loading={whisperPrompts.loading}
                          onToggle={toggleChecklist} onLater={putWhisperLater} />
                      )}

                      {!scriptedAmbient && !realCapture.supported && (
                        <div className="mt-2 text-[13px] text-ink-faint">
                          Voice capture isn't supported in this browser — use typed dictation below instead.
                        </div>
                      )}

                      {!scriptedAmbient && (
                        <div className="mt-3">
                          <button
                            type="button"
                            data-testid="toggle-typed-dictation"
                            onClick={() => setShowTypedDictation((v) => !v)}
                            className="min-h-11 text-[13px] text-accent-ink underline underline-offset-2"
                          >
                            {showTypedDictation ? 'Hide typed dictation' : 'Or type the consultation instead'}
                          </button>
                          {showTypedDictation && (
                            <div className="mt-2">
                              <textarea
                                className={`${inputCls} min-h-[80px]`}
                                data-testid="typed-dictation-text"
                                value={typedDictationText}
                                onChange={(e) => setTypedDictationText(e.target.value)}
                                placeholder="Type the consultation, as if reading it back…"
                              />
                              <div className="mt-2">
                                <Btn
                                  variant="glow"
                                  data-testid="submit-typed-dictation"
                                  disabled={!typedDictationText.trim() || realCapture.status === 'processing'}
                                  onClick={handleSubmitTypedDictation}
                                >
                                  {realCapture.status === 'processing' ? 'Extracting…' : 'Extract from Text'}
                                </Btn>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </Card>
                  )}

                  {encounter && notAskedOpen && dictationPaused && (
                    <NotAskedCard
                      items={notAsked}
                      asked={live.asked}
                      onContinue={continueRecording}
                      onSkip={(q) => setSkipped((prev) => ({ ...prev, [q]: true }))}
                    />
                  )}

                  {encounter && (
                    <FactsReview
                      status={factsTray.status}
                      facts={factsTray.facts}
                      turns={factsTray.turns}
                      gaps={factGapList}
                      contradictions={factConflicts}
                      onReview={(id, r, edits) => { void factsTray.review(id, r, edits); }}
                      onAddToNote={() => addFactsToNote()}
                    />
                  )}

                  {encounter && factsTray.status === 'ready' && patient && (
                    <VisitDrafts
                      drafts={visitDrafts}
                      allergies={patient.allergies ?? []}
                      currentRx={rxDraft ?? []}
                      canOrderTests={practitioner?.role === 'surgeon'}
                      canPrescribe={!isPhysio}
                      onApprove={approveDraft}
                      onDismiss={dismissDraft}
                    />
                  )}

                  {encounter && isPhysio && therapyPlan && (
                    <TherapySessionCard
                      key={encounter.id}
                      plan={therapyPlan}
                      sessionNumber={sessionsOf(physioData.sessions, therapyPlan.id).length + 1}
                      draft={therapyDraft}
                      onChange={(f) => { therapyFormRef.current = f; }}
                    />
                  )}
                  {encounter && isPhysio && !therapyPlan && physioData.loaded && (
                    <Card data-testid="no-therapy-plan">
                      <p className="text-sm text-ink">No active therapy plan for {patient.name}. This visit is saved as a note only.{' '}
                        <Link to="/physio" className="font-semibold">Start a therapy plan</Link> to track sessions, pain and the home programme.</p>
                    </Card>
                  )}

                  {/* ---- Editable clinical note (Human-In-The-Loop) ------------ */}
                  {encounter && noteDraft && (
                    <Card data-testid="clinical-note">
                      <div className="text-base font-bold text-ink mb-3">Clinical Note</div>

                      {/* Each block below is independently collapsible --
                          doctor feedback (Dr. Jayani round 2, 2026-09-03:
                          "you had put nice arrows where each section could
                          be expanded or collapsed"). Unlike the Patient
                          Portal's visit accordion, these don't share state:
                          a doctor can leave Rehab Exercises open while
                          collapsing Precautions, and vice versa. */}
                      <Collapsible title="History · Examination · Assessment · Plan" testId="soap-section">
                        <div className="grid grid-cols-1 @2xl:grid-cols-2 gap-x-4">
                          {/* History reads as a clinical history (warnings, complaint, story, denies, medicines, background); full width. */}
                          <div className="mt-2.5 @2xl:col-span-2">
                            <span className="block text-[13px] font-semibold text-ink-soft mb-1.5">History</span>
                            <HistoryFlow
                              value={noteDraft.soapSummary.history}
                              onChange={(v) => updateNote({ soapSummary: { ...noteDraft.soapSummary, history: v } })}
                              facts={historyFacts}
                            />
                          </div>
                          <Field label="Examination">
                            <BulletListEditor
                              items={noteDraft.soapSummary.examination}
                              onChange={(next) => updateNote({ soapSummary: { ...noteDraft.soapSummary, examination: next } })}
                              placeholder="e.g. Tenderness over medial joint line"
                              emptyLabel="No examination findings added yet."
                              itemLabel="Examination finding"
                            />
                          </Field>
                          <Field label="Assessment">
                            <BulletListEditor
                              items={noteDraft.soapSummary.assessment}
                              onChange={(next) => updateNote({ soapSummary: { ...noteDraft.soapSummary, assessment: next } })}
                              placeholder="e.g. Likely grade II MCL sprain"
                              emptyLabel="No assessment points added yet."
                              itemLabel="Assessment point"
                            />
                          </Field>
                          <Field label="Plan">
                            <NoteBox
                              label="Plan"
                              className="min-h-[70px]"
                              data-testid="note-plan"
                              value={noteDraft.soapSummary.plan}
                              onChange={(v) => updateNote({ soapSummary: { ...noteDraft.soapSummary, plan: v } })}
                            />
                          </Field>
                        </div>
                      </Collapsible>

                      {/* Rehab exercises */}
                      <div className="mt-4">
                        <Collapsible title="Rehab Exercises" testId="rehab-section">
                          <div className="flex items-center justify-end mb-1.5">
                            <Btn variant="ghost" onClick={addExercise}>+ Add Exercise</Btn>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            {noteDraft.rehabExercises.map((ex, idx) => (
                              <div key={idx} className="grid grid-cols-1 @3xl:grid-cols-6 gap-1.5 @3xl:items-center bg-surface-2 rounded-lg p-2">
                                <GridField label="Exercise">
                                  <input className={inputCls} placeholder="Exercise" value={ex.exerciseName} onChange={(e) => updateExercise(idx, { exerciseName: e.target.value })} />
                                </GridField>
                                <GridField label="Sets">
                                  <input className={inputCls} type="number" placeholder="Sets" value={ex.sets} onChange={(e) => updateExercise(idx, { sets: Number(e.target.value) || 0 })} />
                                </GridField>
                                <GridField label="Reps">
                                  <input className={inputCls} type="number" placeholder="Reps" value={ex.reps} onChange={(e) => updateExercise(idx, { reps: Number(e.target.value) || 0 })} />
                                </GridField>
                                <GridField label="Freq/week">
                                  <input className={inputCls} placeholder="Freq/week" value={ex.frequencyPerWeek} onChange={(e) => updateExercise(idx, { frequencyPerWeek: e.target.value })} />
                                </GridField>
                                <GridField label="Progression notes">
                                  <textarea rows={1} className={`${inputCls} block`} placeholder="Progression notes" value={ex.progressionNotes} onChange={(e) => updateExercise(idx, { progressionNotes: e.target.value })} />
                                </GridField>
                                <Btn variant="danger" className="w-full @3xl:w-auto" onClick={() => removeExercise(idx)}>Remove</Btn>
                              </div>
                            ))}
                            {noteDraft.rehabExercises.length === 0 && <p className="text-ink-faint text-xs">No exercises added yet.</p>}
                          </div>
                        </Collapsible>
                      </div>

                      {/* Precautions */}
                      <div className="mt-4">
                        <Collapsible title="Precautions" testId="precautions-section">
                          <div className="flex items-center justify-end mb-1.5">
                            <Btn variant="ghost" onClick={addPrecaution}>+ Add</Btn>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            {noteDraft.precautions.map((p, idx) => (
                              <div key={idx} className="flex gap-1.5">
                                <input className={inputCls} aria-label={`Precaution ${idx + 1}`} value={p} onChange={(e) => updatePrecaution(idx, e.target.value)} />
                                <Btn variant="danger" onClick={() => removePrecaution(idx)}>Remove</Btn>
                              </div>
                            ))}
                            {noteDraft.precautions.length === 0 && <p className="text-ink-faint text-xs">No precautions added yet.</p>}
                          </div>
                        </Collapsible>
                      </div>

                      {/* Dos & Don'ts */}
                      <div className="mt-4">
                        <Collapsible title="Dos & Don'ts" testId="dos-donts-section">
                          <div className="flex items-center justify-end mb-1.5">
                            <Btn variant="ghost" onClick={addDosDont}>+ Add</Btn>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            {noteDraft.dosAndDonts.map((p, idx) => (
                              <div key={idx} className="flex gap-1.5">
                                <input className={inputCls} aria-label={`Do or don't ${idx + 1}`} value={p} onChange={(e) => updateDosDont(idx, e.target.value)} />
                                <Btn variant="danger" onClick={() => removeDosDont(idx)}>Remove</Btn>
                              </div>
                            ))}
                            {noteDraft.dosAndDonts.length === 0 && <p className="text-ink-faint text-xs">Nothing added yet.</p>}
                          </div>
                        </Collapsible>
                      </div>
                    </Card>
                  )}
                </div>
              )}

              {activeTab === 'history' && patient && (
                <PatientHistory patient={patient} now={historyNow} />
              )}

              {activeTab === 'orders' && (
                <OrdersPanel patient={patient} encounter={encounter} note={noteDraft} onNote={updateNote} canOrderTests={practitioner?.role === 'surgeon'} />
              )}

              {activeTab === 'prescription' && (
                !encounter ? (
                  <Card>
                    <p className="text-ink-faint text-sm">Start a consultation session first -- the prescription opens once dictation begins.</p>
                  </Card>
                ) : (
                  <Card>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-base font-bold text-ink">Prescription</span>
                      <Btn variant="ghost" onClick={addMedicine}>+ Add Medicine</Btn>
                    </div>
                    <RxTools patient={patient} items={rxDraft ?? []} onChange={updateRx}
                      lastItems={prescriptions.filter((r) => r.patient_id === patient.id && r.status === 'sent_to_pharmacy' && r.id !== prescription?.id)
                        .sort((a, b) => (b.approved_at ?? '').localeCompare(a.approved_at ?? ''))[0]?.items ?? null} />
                    <div className="flex flex-col gap-1.5">
                      {(rxDraft ?? []).map((item, idx) => (
                        <div key={item.medicationId} className="grid grid-cols-1 @3xl:grid-cols-7 gap-1.5 @3xl:items-center bg-surface-2 rounded-lg p-2">
                          <GridField label="Name">
                            <input className={inputCls} placeholder="Name" value={item.name} onChange={(e) => updateMedicine(idx, { name: e.target.value })} />
                          </GridField>
                          <GridField label="Dosage">
                            <input className={inputCls} placeholder="Dosage" value={item.dosage} onChange={(e) => updateMedicine(idx, { dosage: e.target.value })} />
                          </GridField>
                          <GridField label="Frequency">
                            <input className={inputCls} placeholder="Frequency" value={item.frequency} onChange={(e) => updateMedicine(idx, { frequency: e.target.value })} />
                          </GridField>
                          <GridField label="Duration">
                            <input className={inputCls} placeholder="Duration" value={item.duration} onChange={(e) => updateMedicine(idx, { duration: e.target.value })} />
                          </GridField>
                          <GridField label="Food instruction">
                            <input className={inputCls} placeholder="Food instruction" value={item.foodInstruction} onChange={(e) => updateMedicine(idx, { foodInstruction: e.target.value })} />
                          </GridField>
                          <GridField label="Price">
                            <input className={inputCls} type="number" placeholder="Price" value={item.price} onChange={(e) => updateMedicine(idx, { price: Number(e.target.value) || 0 })} />
                          </GridField>
                          <Btn variant="danger" className="w-full @3xl:w-auto" onClick={() => removeMedicine(idx)}>Remove</Btn>
                        </div>
                      ))}
                      {(rxDraft ?? []).length === 0 && <p className="text-ink-faint text-xs">No medicines added yet.</p>}
                    </div>
                  </Card>
                )
              )}

              {activeTab === 'referral' && (
                !encounter ? (
                  <Card>
                    <p className="text-ink-faint text-sm">Start a consultation session first -- referrals route the active encounter to a colleague.</p>
                  </Card>
                ) : (
                  <Card>
                    <div className="text-base font-bold text-ink mb-3">Cross-Referral Routing</div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        data-testid="referral-dropdown"
                        className={inputCls}
                        value={referralColleagueId}
                        onChange={(e) => setReferralColleagueId(e.target.value)}
                      >
                        <option value="">Select a colleague…</option>
                        {colleagues.map((c) => (
                          <option key={c.id} value={c.id}>{c.name} — {c.specialty}</option>
                        ))}
                      </select>
                      <input
                        className={inputCls}
                        placeholder="Reason for referral"
                        value={referralReason}
                        onChange={(e) => setReferralReason(e.target.value)}
                      />
                      <Btn
                        variant="primary"
                        disabled={!referralColleagueId || referralBusy}
                        onClick={handleRouteToColleague}
                      >
                        {referralBusy ? 'Routing…' : 'Route to Colleague'}
                      </Btn>
                    </div>
                  </Card>
                )
              )}
            </div>

            <ClinicalAssistantSidebar
              specialty={practitioner?.specialty ?? null}
              answers={ticked}
              onToggle={toggleChecklist}
              patient={patient}
              note={noteDraft}
              onUpdateNote={updateNote}
              prompts={whisperPrompts}
              heard={live.heard}
            />
          </div>

          {/* ---- Authorize & Route -- placed once, below both the tab panel
              and the sidebar, reachable from every tab since it's the
              terminal action for the whole visit rather than a step that
              belongs to any one panel. (An earlier draft floated this as a
              fixed footer, but that overlapped the Clinical Whisperer
              sidebar's checklist -- a real regression caught by re-checking
              the screenshot, not by any test. Full-width normal flow avoids
              covering anything, at the cost of a little scrolling.) ------- */}
          <Card className="flex items-center justify-between gap-4 flex-wrap" data-testid="sign-card">
            <div>
              <div className="text-ink font-semibold text-[15px] mb-1">Sign and finish</div>
              <p className="text-ink-soft text-sm">
                {practitioner?.specialty === 'Physiotherapy'
                  ? 'Signs this session note and closes the visit.'
                  : 'Signs this note, sends the prescription to the pharmacy and closes the visit.'}
              </p>
            </div>
            <Btn
              variant="glow"
              data-testid="authorize-route"
              disabled={!encounter || authorizeBusy}
              onClick={requestSign}
            >
              {authorizeBusy ? 'Signing…' : 'Sign and finish'}
            </Btn>
          </Card>
        </div>
      )}

      {lightboxDoc && patient && (
        <DocumentModal doc={lightboxDoc} patient={patient} me={practitioner ?? null} encounterId={encounter?.id ?? null}
          canAddResult={practitioner?.role === 'surgeon'}
          onClose={() => setLightboxDoc(null)}
          onToast={(tone, title, detail) => pushToast({ tone, title, detail })}
          onAudit={logAudit} />
      )}

      {encounter && !dictationPaused && (scriptedAmbient || realCapture.status === 'recording') && (
        <WhisperStrip questions={whisperQuestions} heard={live.heard} asked={live.asked} ticked={checklistAnswers} later={whisperLater} onStop={() => { void handleStopDictation(); }} />
      )}

      {encounter && dictationPaused && (
        <PhoneReviewSteps
          key={`${encounter.id}-${segmentsRef.current}`}
          working={!scriptedAmbient && realCapture.status === 'processing' ? 'Writing up the conversation'
            : factsTray.status === 'working' ? 'Finding the facts and drafts' : null}
          steps={[
            ...(notAskedOpen && notAsked.length ? [{ target: 'not-asked', label: 'Not asked yet' }] : []),
            ...(factsTray.status !== 'idle' ? [{ target: 'facts-review', label: 'Check the facts' }] : []),
            ...(factsTray.status === 'ready' && draftCount(visitDrafts) > 0 ? [{ target: 'visit-drafts', label: 'Approve the drafts' }] : []),
            ...(noteDraft ? [{ target: 'clinical-note', label: 'Read the note' }] : []),
            { target: 'sign-card', label: 'Sign and finish' },
          ]}
        />
      )}

      {leftOutOpen && (
        <Modal onClose={() => setLeftOutOpen(false)}>
          <div data-testid="left-out-dialog" role="dialog" aria-modal="true" aria-labelledby="left-out-title">
            <h2 id="left-out-title" className="text-base font-bold text-ink mb-1">Said in the visit, but not in the note</h2>
            <p className="text-ink-soft text-sm mb-3">Add them so the record is complete, or sign without them if they do not belong.</p>
            <ul className="text-sm text-ink list-disc pl-5 mb-4">
              {mustNotMiss(factGapList).map((f) => <li key={f.id}>{factLine(f)}</li>)}
            </ul>
            <div className="flex gap-2 flex-wrap justify-end">
              <Btn data-testid="left-out-sign-anyway" onClick={() => {
                setLeftOutOpen(false);
                void logAudit('sign-with-left-out', `${patient?.name ?? ''}: ${mustNotMiss(factGapList).length} items`);
                void handleAuthorizeAndRoute();
              }}>Sign without them</Btn>
              <Btn variant="glow" data-testid="left-out-add" onClick={() => { addFactsToNote(mustNotMiss(factGapList)); setLeftOutOpen(false); }}>
                Add them to the note
              </Btn>
            </div>
          </div>
        </Modal>
      )}

      {qualityGateOpen && noteDraft && (
        <ConsultationQualityGate
          specialty={practitioner?.specialty ?? null}
          clinicalNote={noteDraft}
          prescriptionItems={rxDraft ?? []}
          onUpdateNote={updateNote}
          onApplyFix={handleApplyFix}
          onDismiss={handleDismissFlag}
          onClose={() => setQualityGateOpen(false)}
        />
      )}
    </Shell>
  );
}

/**
 * Label shown only below the `sm` breakpoint, for the Rehab Exercises and
 * Prescription rows -- both are dense N-column grids meant to read as one
 * compact line on desktop (position + placeholder text is enough there),
 * but they collapse to a cramped, unlabeled 2-column wrap on a real phone
 * (mobile UX audit, 2026-09-03): once a doctor types a value the
 * placeholder disappears, leaving a bare "90" or "10 days" with nothing to
 * say which field it is. Below `sm`, the grid goes to one column and each
 * field gets this label above it -- the exact stacked-label treatment
 * ProgressionMatrix's week rows already got for the same reason. At `sm`
 * and up the label collapses to nothing (`@3xl:hidden`, by the chart column's width), so desktop is
 * pixel-identical to before.
 */
function GridField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span className="@3xl:hidden block text-[13px] font-semibold text-ink-soft mb-1">{label}</span>
      {children}
    </div>
  );
}

function TriageStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface-2 rounded-lg px-2.5 py-2">
      <div className="text-[13px] font-semibold text-ink-soft mb-0.5">{label}</div>
      <div className="text-ink text-sm font-semibold truncate">{value}</div>
    </div>
  );
}

/** Physio chart shortcut: this patient's active therapy plan, if any. */
function TherapyPlanLink({ patientId, orgId }: { patientId: string; orgId: string }) {
  const { plans, sessions } = usePhysio(orgId);
  const plan = plans.find((p) => p.patient_id === patientId && p.status === 'active');
  if (!plan) return null;
  const done = sessions.filter((s) => s.plan_id === plan.id).length;
  return (
    <Link to={`/physio?plan=${plan.id}`} data-testid="open-therapy-plan"
      className="block bg-accent-soft rounded-[var(--radius)] px-4 py-3 text-ink hover:ring-2 hover:ring-accent">
      <span className="font-semibold">Therapy plan: {plan.condition}</span>
      <span className="text-ink-soft"> · {done}{plan.planned_sessions ? ` of ${plan.planned_sessions}` : ''} sessions · Open plan, progress and home programme →</span>
    </Link>
  );
}
