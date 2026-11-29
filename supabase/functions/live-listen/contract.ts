// Pinned contract for live-listen: the live speech service, the fast model
// that ticks the Whisperer's questions, prompts, tool schema and prices.

import { norm, type Turn } from "../ambient-facts/facts.ts";

// Deepgram: a short-lived pass for the browser, and the live stream it opens.
export const DEEPGRAM_GRANT_URL = "https://api.deepgram.com/v1/auth/grant";
export const DEEPGRAM_PASS_SECONDS = 60; // only needs to be valid when the socket opens
export const DEEPGRAM_LIVE_URL =
  "wss://api.deepgram.com/v1/listen?model=nova-3&language=multi&diarize_model=latest&interim_results=true&smart_format=true&punctuate=true&endpointing=300&mip_opt_out=true";
// Streaming Nova-3 multilingual + live speaker labels, USD per minute (promo list price 2026-11-29).
export const LIVE_USD_PER_MINUTE = 0.0058 + 0.002;

// The fast model for live ticks (low lag); the careful final facts stay on ambient-facts.
export const WHISPER_MODEL = "claude-haiku-5-5";
export const WHISPER_MAX_TOKENS = 4000;
export const WHISPER_USD_PER_MTOK_INPUT = 0.10;
export const WHISPER_USD_PER_MTOK_OUTPUT = 0.50;
export const ANTHROPIC_MESSAGES_URL = "https://api.anthropic.com/v1/messages";
export const ANTHROPIC_VERSION = "2023-06-01";
export const MAX_QUESTIONS = 12;
export const MAX_TURNS = 400;
export const MAX_CHARS = 60_000;

export const WHISPER_SYSTEM = [
  "You watch a doctor-patient conversation in an Indian clinic (English, Hindi, Marathi or a mix) and check a list of questions the doctor planned to ask.",
  "For each question decide: was it asked (by the clinician, in any words or language), and was it answered (by the patient or attendant)?",
  "Rules: cite the turn numbers. answer_quote must be the exact words from the answer turn, copied character for character. answer is a short plain-English summary (max 8 words), e.g. 'yes, about 30 minutes', 'no'.",
  "If the patient volunteered the answer without being asked, mark asked=true with ask_turn equal to the answer turn.",
  "Do not guess. If it was not discussed, asked=false and answered=false.",
  "Call the record_questions tool exactly once. Do not answer in prose.",
].join("\n");

export const WHISPER_TOOL = {
  name: "record_questions",
  description: "Record, for every planned question, whether it was asked and answered, with evidence.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      questions: {
        type: "array",
        items: {
          type: "object",
          properties: {
            index: { type: "integer", description: "Index of the planned question (0-based)." },
            asked: { type: "boolean" },
            answered: { type: "boolean" },
            ask_turn: { type: "integer", description: "Turn where it was asked; -1 if not asked." },
            answer_turn: { type: "integer", description: "Turn holding the answer; -1 if not answered." },
            answer: { type: "string", description: "Short English summary of the answer; empty if none." },
            answer_quote: { type: "string", description: "Exact words of the answer from answer_turn; empty if none." },
          },
          required: ["index", "asked", "answered", "ask_turn", "answer_turn", "answer", "answer_quote"],
          additionalProperties: false,
        },
      },
    },
    required: ["questions"],
    additionalProperties: false,
  },
} as const;

export function whisperRequest(questions: string[], turns: Turn[], model = WHISPER_MODEL) {
  const planned = questions.map((q, i) => `[${i}] ${q}`).join("\n");
  const convo = turns.map((t, i) => `[${i}] ${t.speaker.toUpperCase()}: ${t.text}`).join("\n");
  return {
    model,
    max_tokens: WHISPER_MAX_TOKENS,
    system: WHISPER_SYSTEM,
    output_config: { effort: "low" },
    tools: [WHISPER_TOOL],
    tool_choice: { type: "auto" },
    messages: [{ role: "user", content: `Planned questions:\n${planned}\n\nConversation (turns numbered from 0):\n${convo}` }],
  };
}

export interface QuestionStatus {
  index: number;
  asked: boolean;
  answered: boolean;
  answer: string;
  quote: string;
  turn: number;
}

/**
 * Keep only what the words support: an answer counts when its quote is really
 * in the cited turn and that turn is not the clinician's; "asked" needs a real turn.
 */
export function checkQuestions(raw: unknown[], count: number, turns: Turn[]): QuestionStatus[] {
  const out: QuestionStatus[] = Array.from({ length: count }, (_, index) => ({ index, asked: false, answered: false, answer: "", quote: "", turn: -1 }));
  for (const r of raw as Record<string, unknown>[]) {
    const i = Number(r?.index);
    if (!Number.isInteger(i) || i < 0 || i >= count) continue;
    const askTurn = turns[Number(r.ask_turn)];
    const ansIdx = Number(r.answer_turn);
    const ansTurn = turns[ansIdx];
    const quote = String(r.answer_quote ?? "");
    const quoteOk = !!ansTurn && ansTurn.speaker !== "clinician" && norm(quote).length >= 2 && norm(ansTurn.text).includes(norm(quote));
    const answered = r.answered === true && quoteOk;
    out[i] = {
      index: i,
      asked: answered || (r.asked === true && !!askTurn),
      answered,
      answer: answered ? String(r.answer ?? "").slice(0, 120) : "",
      quote: answered ? quote.slice(0, 300) : "",
      turn: answered ? ansIdx : -1,
    };
  }
  return out;
}
