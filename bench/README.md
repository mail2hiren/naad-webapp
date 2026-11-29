# Naad ambient benchmark

How we prove the facts engine (and later each speech engine) is accurate on
the way people really talk in Indian clinics: Hinglish, Marathi-English and
English. Every release of the facts contract is scored here first.

- `cases/*.json`: one consultation each: the transcript (turns with speaker)
  and the facts it must produce. The first set is **synthetic** (written for
  the benchmark, marked `"synthetic": true`); it is replaced and extended with
  real recordings from clinicians, with consent, and their reference
  transcripts (which also lets us score speech engines on misheard words).
- `score.ts`: scoring, as plain functions (tested in `tests/functions/bench.test.ts`).
- `run.ts`: runs every case through the facts engine and prints the scores.

## Scores
- **Recall:** expected facts that were found (by type and keyword).
- **Missed:** expected facts not found. The target is zero for allergies,
  medicines, prescriptions and danger signs.
- **Unsupported:** facts whose quote is not in the cited turn (rejected by
  `checkFacts`; this is how invented facts are caught).
- **Rule breaks:** diagnoses written by the AI, or clinician-only facts from
  someone else. The target is zero.

## Run
```bash
ANTHROPIC_API_KEY=… node --experimental-strip-types bench/run.ts            # live
node --experimental-strip-types bench/run.ts --replay bench/runs/<file>.json # re-score a saved run
```
A live run costs about one Sonnet call per case. Results are saved to `bench/runs/`.
