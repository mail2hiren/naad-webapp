// Demo mode's recorded conversation and what the facts engine "heard" in it.
// Mock mode runs the REAL ambient-facts handler (supabase/functions/
// ambient-facts) against the in-memory tables; only the model's reply is
// canned here. One fact is deliberately invented (a fever nobody mentioned)
// so the demo shows the engine refusing a fact it cannot find in the words.
// Synthetic, from bench/cases/ortho-knee-hinglish.json.

export const DEMO_TURNS = [
  { speaker: 'clinician', text: 'Namaste, bataiye kya takleef hai?' },
  { speaker: 'patient', text: 'Doctor sahab, right knee mein do mahine se dard hai, seedhiyan chadhte waqt bahut badh jata hai.' },
  { speaker: 'clinician', text: 'Sujan hai? Raat ko dard hota hai?' },
  { speaker: 'patient', text: 'Thodi sujan hai, raat ko nahi hota. Gir gaya tha aisa kuch nahi.' },
  { speaker: 'clinician', text: 'Koi dawai le rahe hain? Sugar ya BP?' },
  { speaker: 'patient', text: 'Sugar ke liye metformin 500 subah shaam leta hoon. BP nahi hai.' },
  { speaker: 'clinician', text: 'Kisi dawai se allergy?' },
  { speaker: 'patient', text: 'Haan, penicillin se pura sharir pe rash aa gaya tha.' },
  { speaker: 'clinician', text: 'Knee mein crepitus hai, medial joint line tender hai. Knee ka X-ray karwa lijiye standing AP lateral.' },
  { speaker: 'clinician', text: 'Etoricoxib 90 ek goli raat ko khane ke baad paanch din, saath mein pantoprazole subah. Do hafte baad X-ray leke aaiye.' },
] as const;

const s = 'stated';
export const DEMO_FACTS = [
  { type: 'complaint', label: 'right knee pain', detail: '2 months', turn: 1, quote: 'right knee mein do mahine se dard hai', certainty: s },
  { type: 'symptom', label: 'worse on stairs', turn: 1, quote: 'seedhiyan chadhte waqt bahut badh jata hai', certainty: s },
  { type: 'symptom', label: 'mild swelling', turn: 3, quote: 'Thodi sujan hai', certainty: s },
  { type: 'symptom', label: 'night pain', negated: true, turn: 3, quote: 'raat ko nahi hota', certainty: s },
  { type: 'history', label: 'fall', negated: true, turn: 3, quote: 'Gir gaya tha aisa kuch nahi', certainty: s },
  { type: 'history', label: 'diabetes', turn: 5, quote: 'Sugar ke liye metformin', certainty: s },
  { type: 'medication', label: 'metformin', detail: '500 mg twice daily', status: 'taking', turn: 5, quote: 'metformin 500 subah shaam leta hoon', certainty: s },
  { type: 'allergy', label: 'penicillin', detail: 'rash all over the body', turn: 7, quote: 'penicillin se pura sharir pe rash aa gaya tha', certainty: s },
  { type: 'exam_finding', label: 'crepitus', turn: 8, quote: 'Knee mein crepitus hai', certainty: s },
  { type: 'exam_finding', label: 'medial joint line tenderness', turn: 8, quote: 'medial joint line tender hai', certainty: s },
  { type: 'order', label: 'knee x-ray', detail: 'standing AP and lateral', turn: 8, quote: 'Knee ka X-ray karwa lijiye standing AP lateral', certainty: s },
  { type: 'prescription', label: 'etoricoxib 90 mg', detail: 'one at night after food, 5 days', turn: 9, quote: 'Etoricoxib 90 ek goli raat ko khane ke baad paanch din', certainty: s },
  { type: 'prescription', label: 'pantoprazole', detail: 'morning', turn: 9, quote: 'pantoprazole subah', certainty: s },
  { type: 'follow_up', label: 'review in 2 weeks', detail: 'with the X-ray', turn: 9, quote: 'Do hafte baad X-ray leke aaiye', certainty: s },
  { type: 'symptom', label: 'fever', turn: 1, quote: 'bukhar bhi hai', certainty: s },
];

/** A stand-in for the Anthropic API: answers with the canned facts. */
export const demoClaudeFetch = (async () => Response.json({
  stop_reason: 'tool_use',
  content: [{ type: 'tool_use', name: 'record_facts', input: { facts: DEMO_FACTS } }],
  usage: { input_tokens: 0, output_tokens: 0 },
})) as unknown as typeof fetch;
