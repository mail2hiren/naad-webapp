// Demo mode's recorded conversation and what the facts engine "heard" in it.
// Mock mode runs the REAL ambient-facts handler (supabase/functions/
// ambient-facts) against the in-memory tables; only the model's reply is
// canned here. One fact is deliberately invented (a fever nobody mentioned)
// so the demo shows the engine refusing a fact it cannot find in the words.
// Synthetic, from bench/cases/ortho-knee-hinglish.json, plus two Whisperer
// questions (morning stiffness, locking) so live ticking shows in the demo;
// the third (does the pain travel down the leg) is left unasked on purpose.

export const DEMO_TURNS = [
  { speaker: 'clinician', text: 'Namaste, bataiye kya takleef hai?' },
  { speaker: 'patient', text: 'Doctor sahab, right knee mein do mahine se dard hai, seedhiyan chadhte waqt bahut badh jata hai.' },
  { speaker: 'clinician', text: 'Sujan hai? Raat ko dard hota hai?' },
  { speaker: 'patient', text: 'Thodi sujan hai, raat ko nahi hota. Gir gaya tha aisa kuch nahi.' },
  { speaker: 'clinician', text: 'Subah uthte waqt ghutne mein akdan rehti hai? Kitni der?' },
  { speaker: 'patient', text: 'Haan, subah aadha ghanta akdan rehti hai, phir theek ho jata hai.' },
  { speaker: 'clinician', text: 'Ghutna kabhi lock hota hai ya achanak jawab de deta hai?' },
  { speaker: 'patient', text: 'Nahi doctor, aisa kabhi nahi hua.' },
  { speaker: 'clinician', text: 'Koi dawai le rahe hain? Sugar ya BP?' },
  { speaker: 'patient', text: 'Sugar ke liye metformin 500 subah shaam leta hoon. BP nahi hai.' },
  { speaker: 'clinician', text: 'Kisi dawai se allergy?' },
  { speaker: 'patient', text: 'Haan, penicillin se pura sharir pe rash aa gaya tha.' },
  { speaker: 'clinician', text: 'Knee mein crepitus hai, medial joint line tender hai. Knee ka X-ray karwa lijiye standing AP lateral.' },
  { speaker: 'clinician', text: 'Etoricoxib 90 ek goli raat ko khane ke baad paanch din, saath mein pantoprazole subah. Ice lagaiye din mein teen baar. Do hafte baad X-ray leke aaiye.' },
] as const;

const s = 'stated';
export const DEMO_FACTS = [
  { type: 'complaint', label: 'right knee pain', detail: '2 months', turn: 1, quote: 'right knee mein do mahine se dard hai', certainty: s },
  { type: 'symptom', label: 'worse on stairs', turn: 1, quote: 'seedhiyan chadhte waqt bahut badh jata hai', certainty: s },
  { type: 'symptom', label: 'mild swelling', turn: 3, quote: 'Thodi sujan hai', certainty: s },
  { type: 'symptom', label: 'night pain', negated: true, turn: 3, quote: 'raat ko nahi hota', certainty: s },
  { type: 'history', label: 'fall', negated: true, turn: 3, quote: 'Gir gaya tha aisa kuch nahi', certainty: s },
  { type: 'symptom', label: 'morning stiffness', detail: 'about 30 minutes', turn: 5, quote: 'subah aadha ghanta akdan rehti hai', certainty: s },
  { type: 'symptom', label: 'locking or giving way', negated: true, turn: 7, quote: 'aisa kabhi nahi hua', certainty: s },
  { type: 'history', label: 'diabetes', turn: 9, quote: 'Sugar ke liye metformin', certainty: s },
  { type: 'medication', label: 'metformin', detail: '500 mg twice daily', status: 'taking', turn: 9, quote: 'metformin 500 subah shaam leta hoon', certainty: s },
  { type: 'allergy', label: 'penicillin', detail: 'rash all over the body', turn: 11, quote: 'penicillin se pura sharir pe rash aa gaya tha', certainty: s },
  { type: 'exam_finding', label: 'crepitus', turn: 12, quote: 'Knee mein crepitus hai', certainty: s },
  { type: 'exam_finding', label: 'medial joint line tenderness', turn: 12, quote: 'medial joint line tender hai', certainty: s },
  { type: 'order', label: 'knee x-ray', detail: 'standing AP and lateral', turn: 12, quote: 'Knee ka X-ray karwa lijiye standing AP lateral', certainty: s },
  { type: 'prescription', label: 'etoricoxib 90 mg', detail: 'one at night after food, 5 days', turn: 13, quote: 'Etoricoxib 90 ek goli raat ko khane ke baad paanch din', certainty: s },
  { type: 'prescription', label: 'pantoprazole', detail: 'morning', turn: 13, quote: 'pantoprazole subah', certainty: s },
  { type: 'advice', label: 'ice application', detail: 'three times a day', turn: 13, quote: 'Ice lagaiye din mein teen baar', certainty: s },
  { type: 'follow_up', label: 'review in 2 weeks', detail: 'with the X-ray', turn: 13, quote: 'Do hafte baad X-ray leke aaiye', certainty: s },
  { type: 'symptom', label: 'fever', turn: 1, quote: 'bukhar bhi hai', certainty: s },
];

/** A stand-in for the Anthropic API: answers with the canned facts. */
/** The physiotherapist's demo: Rohan's ACL rehab session (Hinglish). */
export const DEMO_TURNS_PHYSIO = [
  { speaker: 'clinician', text: 'Rohan, aaj ghutna kaisa hai? Dard kitna hai, zero se das mein?' },
  { speaker: 'patient', text: 'Aaj chaar hai. Seedhiyan utarte waqt thoda zyada hota hai.' },
  { speaker: 'clinician', text: 'Kaunsi movement mein sabse zyada dikkat hai?' },
  { speaker: 'patient', text: 'Pura modne mein, aur squat karne mein.' },
  { speaker: 'clinician', text: 'Baithne se badhta hai ya chalne se?' },
  { speaker: 'patient', text: 'Zyada der baithne ke baad akdan aa jaati hai, chalne se theek ho jata hai.' },
  { speaker: 'clinician', text: 'Flexion ab 115 degree hai, quadriceps strength 4 by 5. Aaj step-ups aur single leg balance karenge.' },
  { speaker: 'patient', text: 'Step-ups mein halka dard hua par theek tha.' },
  { speaker: 'clinician', text: 'Ghar pe roz heel slides teen set dus baar karo, aur single leg balance tees second. Agla session teen din baad.' },
] as const;

export const DEMO_FACTS_PHYSIO = [
  { type: 'symptom', label: 'knee pain', detail: '4/10', turn: 1, quote: 'Aaj chaar hai', certainty: s },
  { type: 'symptom', label: 'worse going downstairs', turn: 1, quote: 'Seedhiyan utarte waqt thoda zyada hota hai', certainty: s },
  { type: 'symptom', label: 'difficulty bending and squatting', turn: 3, quote: 'Pura modne mein, aur squat karne mein', certainty: s },
  { type: 'symptom', label: 'stiffness after sitting', turn: 5, quote: 'Zyada der baithne ke baad akdan aa jaati hai', certainty: s },
  { type: 'exam_finding', label: 'knee flexion 115 degrees', turn: 6, quote: 'Flexion ab 115 degree hai', certainty: s },
  { type: 'exam_finding', label: 'quadriceps strength 4/5', turn: 6, quote: 'quadriceps strength 4 by 5', certainty: s },
  { type: 'symptom', label: 'mild pain during step-ups', turn: 7, quote: 'Step-ups mein halka dard hua par theek tha', certainty: s },
  { type: 'advice', label: 'heel slides at home', detail: '3 sets of 10, daily', turn: 8, quote: 'Ghar pe roz heel slides teen set dus baar karo', certainty: s },
  { type: 'advice', label: 'single leg balance', detail: '30 seconds', turn: 8, quote: 'single leg balance tees second', certainty: s },
  { type: 'follow_up', label: 'next session', detail: 'in 3 days', turn: 8, quote: 'Agla session teen din baad', certainty: s },
];

/** A stand-in for the Anthropic API: answers with the canned facts for whichever demo conversation it was sent. */
export const demoClaudeFetch = (async (_url: string, init?: RequestInit) => Response.json({
  stop_reason: 'tool_use',
  content: [{ type: 'tool_use', name: 'record_facts', input: { facts: String(init?.body ?? '').includes('Flexion ab 115') ? DEMO_FACTS_PHYSIO : DEMO_FACTS } }],
  usage: { input_tokens: 0, output_tokens: 0 },
})) as unknown as typeof fetch;

/**
 * Demo stand-in for the live question check: finds the turn where a planned
 * question was asked and the patient's reply. The real check is the
 * live-listen function; both results go through the same checkQuestions().
 */
const DEMO_ANSWERS: { question: RegExp; asked: RegExp; answer: string }[] = [
  { question: /stiff/i, asked: /akdan/i, answer: 'yes, about 30 minutes in the morning' },
  { question: /giving-way|give way|locking|lock/i, asked: /lock hota/i, answer: 'no, never' },
  { question: /radiat|travel|leg/i, asked: /pair mein|neeche jata/i, answer: 'pain travels down the leg' },
  { question: /movement|motions/i, asked: /kaunsi movement/i, answer: 'full bending and squatting' },
  { question: /sitting or walking|sit or when you walk|pain triggers/i, asked: /baithne se/i, answer: 'worse after long sitting, better walking' },
];
export function demoWhisper(questions: string[], turns: { speaker: string; text: string }[]) {
  return questions.map((q, index) => {
    const rule = DEMO_ANSWERS.find((r) => r.question.test(q));
    const askAt = rule ? turns.findIndex((t) => t.speaker === 'clinician' && rule.asked.test(t.text)) : -1;
    const reply = askAt >= 0 ? turns.findIndex((t, i) => i > askAt && t.speaker !== 'clinician') : -1;
    return reply > 0
      ? { index, asked: true, answered: true, ask_turn: askAt, answer_turn: reply, answer: rule!.answer, answer_quote: turns[reply].text }
      : { index, asked: askAt >= 0, answered: false, ask_turn: askAt, answer_turn: -1, answer: '', answer_quote: '' };
  });
}
