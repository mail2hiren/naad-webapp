/**
 * Row types for the real, live Supabase schema (project linxtliatqpoaqbflwvh).
 * These mirror `information_schema` exactly as of the `clinic_ops_matrix_extension`
 * and `clinic_ops_matrix_extension_2` migrations applied this session -- do not
 * invent columns that aren't listed here without also writing a migration.
 */

export type StaffRole = 'receptionist' | 'surgeon' | 'pharmacist' | 'physio' | 'admin';
export type Specialty = 'Orthopedics' | 'Physiotherapy' | 'Critical Care';

export interface PractitionerRow {
  id: string;
  org_id: string;
  auth_user_id: string | null;
  name: string;
  role: StaffRole;
  title: string | null;
  specialty: Specialty | null;
  consult_fee: number | null;
  preferred_language: 'en' | 'hi';
  active: boolean;
  /** {"mon": [["09:30","13:30"],["16:00","19:00"]], ...}; null = hospital default. */
  working_hours?: WorkingHours | null;
  slot_minutes?: number;
}

export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type WorkingHours = Partial<Record<Weekday, [string, string][]>>;

export type QueueStatus =
  | 'new' | 'checking_in' | 'awaiting_verification' | 'waiting_doctor' | 'with_doctor'
  | 'under_review' | 'at_pharmacy' | 'admitted' | 'pending_discharge_clearance'
  | 'active_follow_up' | 'done';

export type UrgencyLevel = 'routine' | 'urgent' | 'critical_bypass';
export type JourneyStage = 'admitted' | 'operation' | 'physiotherapy' | 'progress_review' | 'discharged';

export interface JourneyHistoryEntry { stage: JourneyStage; enteredAt: string; by: string; note: string }

export interface IntakeCompleteness { identity: boolean; complaint: boolean; timeline: boolean; reports: boolean }
export interface IntakeState {
  rawTranscriptStream?: string;
  completenessCheck?: IntakeCompleteness;
  doctorQueryActive?: boolean;
  doctorQueryNote?: string;
  doctorResponseClearance?: string;
}
export interface TriageVitals {
  height?: number | null;
  weight?: number | null;
  bloodPressure?: string;
  pulseRate?: number | null;
  complaints?: string;
  /** Auto-filled from confirmed Ambient AI recommendation chips during
   * Reception's guided intake (Clinical_User_Stories row 2.4) -- kept
   * distinct from the raw transcript so it reads as structured triage
   * input, not buried conversational text. */
  notes?: string;
  /** Ward staff's current clinical read on an admitted bed (Clinical_User_
   * Stories row 5.0's "matrix grid of bed configurations -- Blue indicates
   * stable, Red signifies unstable"). Distinct from `journey_stage`, which
   * tracks care-pathway progress, not moment-to-moment clinical stability --
   * a patient can be mid-"Physiotherapy" and still flip unstable overnight.
   * Undefined = not yet assessed this admission. Lives on the existing
   * jsonb `triage` column rather than a new one, per this project's
   * additive-only-migration rule. */
  wardStability?: 'stable' | 'unstable';
}

export interface PatientRow {
  id: string;
  org_id: string;
  auth_user_id: string | null;
  mrn: string | null;
  name: string;
  age: number | null;
  gender: string | null;
  phone: string | null;
  conditions: string[];
  allergies: string[];
  medications: string[];
  queue_status: QueueStatus;
  urgency_level: UrgencyLevel;
  draft_summary: Record<string, unknown> | null;
  assigned_practitioner_id: string | null;
  preferred_language: 'en' | 'hi';
  phone_verified: boolean;
  journey_stage: JourneyStage | null;
  journey_stage_history: JourneyHistoryEntry[];
  discharged_at: string | null;
  discharge_summary: string | null;
  intake_state: IntakeState;
  triage: TriageVitals;
}

export type AppointmentStatus = 'requested' | 'scheduled' | 'checked_in' | 'in_consultation' | 'completed' | 'cancelled' | 'no_show';

export interface AppointmentRow {
  id: string;
  org_id: string;
  patient_id: string;
  specialty: string | null;
  date: string | null;
  reason: string | null;
  practitioner_id: string | null;
  status: AppointmentStatus;
  start_time: string | null;
  duration_minutes: number;
  requested_by_patient: boolean;
  token_no?: number | null;
  checked_in_at?: string | null;
  cancel_reason?: string | null;
  visit_type?: VisitType;
  rescheduled_from?: string | null;
  booked_by?: string | null;
  /** When the doctor called the patient in (status in_consultation). */
  called_in_at?: string | null;
  /** When the visit ended (checked out). */
  completed_at?: string | null;
  /** Booked on purpose over another appointment. */
  overbooked?: boolean;
  /** The visits of one repeat course share this id. */
  series_id?: string | null;
  /** The treatment package this visit is a session of. */
  patient_package_id?: string | null;
}

export type BlockKind = 'leave' | 'surgery' | 'meeting' | 'holiday' | 'other';

/** Time that cannot be booked: one doctor's, or the whole hospital's when practitioner_id is null. */
export interface CalendarBlockRow {
  id: string;
  org_id: string;
  practitioner_id: string | null;
  starts_at: string;
  ends_at: string;
  kind: BlockKind;
  reason: string | null;
  created_by: string | null;
  created_at?: string;
}

export interface WaitlistRow {
  id: string;
  org_id: string;
  patient_id: string;
  practitioner_id: string | null;
  from_day: string;
  to_day: string;
  part_of_day: 'any' | 'morning' | 'evening';
  visit_type: VisitType;
  note: string | null;
  status: 'waiting' | 'booked' | 'removed';
  appointment_id: string | null;
  created_by: string | null;
  created_at?: string;
}

export type VisitType = 'consultation' | 'follow_up' | 'therapy' | 'procedure';

export interface BillItem { description: string; qty: number; rate: number }
export type BillStatus = 'unpaid' | 'part_paid' | 'paid' | 'void';
export type PaymentMethod = 'cash' | 'upi' | 'card' | 'insurance';

export interface BillRow {
  id: string;
  org_id: string;
  number: string;
  patient_id: string;
  appointment_id: string | null;
  encounter_id: string | null;
  items: BillItem[];
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  payment_method: PaymentMethod | null;
  status: BillStatus;
  void_reason: string | null;
  created_by: string | null;
  created_at: string;
  paid_at: string | null;
  /** UPI reference (UTR) or card slip number for the last payment. */
  payment_ref?: string | null;
  source?: 'front_desk' | 'pharmacy' | 'ward';
  pharmacy_order_id?: string | null;
}

export type EncounterSetting = 'clinic' | 'ward';
export type EncounterStatus = 'in_progress' | 'completed';
export type PaymentStatus = 'unpaid' | 'paid' | 'ledger_locked';

/**
 * Examination and Assessment are bullet lists (one finding/conclusion per
 * entry) rather than free paragraph text -- doctor feedback (Dr. Jayani,
 * 2026-09-03) was that these two fields specifically need to be scannable
 * at a glance during a live consult, matching the existing Precautions/
 * Dos & Don'ts bullet-list pattern. History and Plan stay as prose, which
 * is how doctors actually dictate/write them. See `src/lib/clinicalNote.ts`
 * for the read-side compatibility shim: every encounter saved before this
 * change has `examination`/`assessment` stored as a plain string in
 * Supabase, and that raw jsonb comes back untyped, so callers must run it
 * through `toBullets()` rather than assuming the array shape.
 */
export interface SoapSummary { history: string; examination: string[]; assessment: string[]; plan: string }
/**
 * One week's editable entry in a rehab exercise's Progression Matrix
 * (Clinical_User_Stories row 3.1.B, "Biomechanical Rehabilitation" --
 * "multi-week Progression Matrix Grid cards"). Physio adds a row per week
 * of the exercise's course; the same array is read (never edited) on the
 * Patient Portal's visit-history accordion once the encounter completes.
 */
export interface WeeklyProgressEntry { week: number; painScore: number | null; repsCompleted: number | null; note: string }
export interface RehabExercise {
  exerciseName: string; sets: number; reps: number; frequencyPerWeek: string; progressionNotes: string;
  weeklyProgress?: WeeklyProgressEntry[];
}
/**
 * Orthopedic joint-by-joint alignment tracker (row 3.1.A, "Skeletal
 * Assessment Log" -- "joint spacing checkers and alignment lines"). The
 * sheet frames this as ephemeral ("temporary text layers"), but persisting
 * it on the clinical note like every other structured field is more useful
 * for continuity across visits and costs nothing extra (still the same
 * jsonb column) -- a deliberate deviation from the sheet's literal framing,
 * called out to the user rather than silently applied.
 */
export type JointAlignment = 'Normal' | 'Reduced spacing' | 'Bone-on-bone' | 'Fracture line';
export interface JointAssessmentEntry { joint: string; alignment: JointAlignment }
/**
 * A single logged vitals reading during a Critical Care consult (row
 * 3.0.C, "High-Vigilance Intake" -- "prominent vital trend tracking line
 * graphs"). There is no separate `vitals_history` table in this schema, so
 * the trend is built from readings the doctor logs during the encounter
 * itself, kept on the clinical note alongside everything else.
 */
export interface VitalsLogEntry { timestamp: string; spo2: number | null; heartRate: number | null; bloodPressure: string }
export interface ClinicalNote {
  soapSummary: SoapSummary;
  rehabExercises: RehabExercise[];
  precautions: string[];
  dosAndDonts: string[];
  lastUpdatedBy: string;
  timestamp: string;
  jointAssessment?: JointAssessmentEntry[];
  vitalsLog?: VitalsLogEntry[];
  /** Diagnoses the doctor chose (ICD-10). The AI never writes these. */
  diagnoses?: { code: string; label: string }[];
  /** Advice given to the patient, in the patient's language. */
  patientAdvice?: { lang: 'en' | 'hi' | 'mr'; items: string[] };
}
export interface PreConsultSummary {
  height?: number | null;
  weight?: number | null;
  bloodPressure?: string;
  pulseRate?: number | null;
  complaints?: string;
  frontDeskNotes?: string;
}
/**
 * @deprecated superseded by the richer `QualityFlag`/`FixKind` defined
 * locally in `routes/doctor/ConsultationQualityGate.tsx`, which covers the
 * full set of specialty-aware fix kinds (rehab frequency, dos & don'ts,
 * food instructions) this narrower shape didn't anticipate. Kept here
 * unused rather than deleted, since nothing else in the app still expects
 * this exact shape -- do not add new imports of it.
 */
export interface MissingDataFlag {
  id: string;
  label: string;
  fixKind: 'rx-instructions' | 'precaution';
  fixText: string;
  resolved: boolean;
}

export interface EncounterRow {
  id: string;
  org_id: string;
  patient_id: string;
  practitioner_id: string;
  specialty: string | null;
  status: EncounterStatus;
  started_at: string;
  pre_consult_summary: PreConsultSummary | null;
  clinical_note: ClinicalNote | null;
  setting: EncounterSetting;
  ward: string | null;
  bed: string | null;
  recording_consent: 'given' | 'declined' | 'not_asked';
  capture_mode: 'conversation' | 'dictation';
  consultation_fee: number | null;
  billing_notes: string | null;
  payment_status: PaymentStatus;
}

export interface PrescriptionItem {
  medicationId: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  foodInstruction: string;
  isStockAvailable: boolean;
  substitutionApproved: boolean;
  price: number;
}
export type PrescriptionStatus = 'draft' | 'sent_to_pharmacy';
export interface PrescriptionRow {
  id: string;
  org_id: string;
  encounter_id: string;
  patient_id: string;
  status: PrescriptionStatus;
  items: PrescriptionItem[];
  approved_by: string | null;
  approved_at: string | null;
}

export type PharmacyOrderStatus = 'received' | 'preparing' | 'packed' | 'exception' | 'ready' | 'collected';
export interface PharmacyOrderRow {
  id: string;
  org_id: string;
  prescription_id: string;
  patient_id: string;
  status: PharmacyOrderStatus;
  items: PrescriptionItem[];
  exception_note: string;
  updated_at: string;
  prep_started_at: string | null;
  ready_at: string | null;
}

export type ReferralStatus = 'pending' | 'accepted';
export interface ReferralRow {
  id: string;
  org_id: string;
  encounter_id: string;
  patient_id: string;
  from_practitioner_id: string;
  to_specialty: string | null;
  reason: string | null;
  restrictions: string | null;
  status: ReferralStatus;
  created_at: string;
}

export interface WardBillingLedgerRow {
  id: string;
  org_id: string;
  patient_id: string;
  encounter_id: string | null;
  description: string;
  amount: number;
  created_by: string | null;
  created_at: string;
}

export interface InventoryRow {
  id: number;
  org_id: string;
  drug: string;
  stock: number;
  unit: string | null;
  low: number;
  alternates: string[];
}

export type DocumentLabel = 'xray' | 'prescription' | 'report' | 'other';
export interface DocumentRow {
  id: string;
  org_id: string;
  patient_id: string;
  label: DocumentLabel;
  file_name: string;
  storage_path: string;
  content_type: string | null;
  size_bytes: number | null;
  uploaded_by: string | null;
  uploaded_at: string;
  /** Who sent it: staff, or the patient from the app (migration 0027). */
  source: 'staff' | 'patient';
  /** "new" waits in the desk's From patients inbox until filed. */
  status: 'new' | 'filed';
  /** Staff documents are staff-only until someone shares them. */
  visible_to_patient: boolean;
  note: string | null;
  shared_by: string | null;
  shared_at: string | null;
}

export type TranscriptStage = 'reception' | 'consult' | 'physio';
export interface TranscriptRow {
  id: string;
  org_id: string;
  patient_id: string;
  encounter_id: string | null;
  plan_id: string | null;
  stage: TranscriptStage;
  diarized_text: string;
  duration_seconds: number | null;
  created_at: string;
  source: 'audio' | 'typed';
}

export type NotificationType =
  | 'critical_bypass' | 'doctor_query' | 'doctor_query_cleared' | 'substitution_flag'
  | 'prescription_authorized' | 'discharge_ready' | 'general';
export interface NotificationRow {
  id: string;
  org_id: string;
  patient_id: string | null;
  practitioner_id: string | null;
  type: NotificationType | null;
  message: string | null;
  created_at: string;
  read: boolean;
  channel: 'inapp' | 'push';
}

export type RateCategory = 'consultation' | 'procedure' | 'investigation' | 'therapy' | 'ward' | 'pharmacy' | 'other';
export interface ServiceRateRow {
  id: string;
  org_id: string;
  name: string;
  category: RateCategory;
  amount: number;
  active: boolean;
  created_at: string;
}

export type BedKind = 'general' | 'semi_private' | 'private' | 'icu' | 'day_care';
export interface BedRow {
  id: string;
  org_id: string;
  ward: string;
  label: string;
  kind: BedKind;
  daily_rate: number;
  active: boolean;
  patient_id: string | null;
  occupied_since: string | null;
  created_at: string;
}

export interface StockBatchRow {
  id: string;
  org_id: string;
  inventory_id: number;
  batch_no: string;
  expiry: string;
  qty: number;
  mrp: number;
  supplier: string | null;
  received_at: string;
  received_by: string | null;
  written_off_at: string | null;
  write_off_reason: string | null;
}

export interface VitalsRow {
  id: string;
  org_id: string;
  patient_id: string;
  taken_at: string;
  bp_systolic: number | null;
  bp_diastolic: number | null;
  pulse: number | null;
  temp_c: number | null;
  spo2: number | null;
  resp_rate: number | null;
  pain: number | null;
  note: string | null;
  recorded_by: string | null;
}

export interface LabOrderRow {
  id: string;
  org_id: string;
  patient_id: string;
  encounter_id: string | null;
  ordered_by: string | null;
  test_name: string;
  test_type: 'xray' | 'mri' | 'ct' | 'blood' | 'urine' | 'other';
  urgency: 'routine' | 'urgent';
  status: 'ordered' | 'in_progress' | 'completed' | 'reviewed';
  notes: string | null;
  result_document_id: string | null;
  result_summary: string | null;
  flagged: boolean;
  ordered_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
}

export interface AuditEventRow {
  id: string;
  org_id: string;
  ts: string;
  actor: string | null;
  role: string | null;
  action: string | null;
  detail: string | null;
  prev_hash?: string | null;
  hash?: string | null;
}

// ---- Physiotherapy (Phase 3) ------------------------------------------------

/** One exercise in a patient's home exercise programme (stored on the plan). */
export interface HomeProgrammeItem {
  exerciseId: string | null;
  name: string;
  sets: number | null;
  reps: string;
  timesPerWeek: number | null;
  notes: string;
}

export type PhysioPlanStatus = 'active' | 'completed';
export interface PhysioPlanRow {
  id: string;
  org_id: string;
  referral_id: string | null;
  patient_id: string;
  practitioner_id: string | null;
  condition: string | null;
  goals: string | null;
  status: PhysioPlanStatus;
  start_date: string;
  planned_sessions: number | null;
  sessions_per_week: number | null;
  review_date: string | null;
  home_programme: HomeProgrammeItem[];
  created_at: string;
}

export interface TherapySessionRow {
  id: string;
  org_id: string;
  plan_id: string;
  patient_id: string;
  date: string;
  pain_score: number | null;
  rom: string | null;
  strength: string | null;
  mobility: string | null;
  exercises_done: string[];
  tolerance: string | null;
  progress_note: string | null;
  provenance: string | null;
  created_by: string | null;
}

export interface ExerciseRow {
  id: number;
  org_id: string;
  name: string;
  region: string | null;
  sets: number | null;
  reps: string | null;
  instructions: string | null;
}
