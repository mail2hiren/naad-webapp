// Phones only, after Stop: the review in the order the doctor works through it
// (what wasn't asked, the facts, the drafts, the note, sign), one step at a
// time from a bar at the bottom, so nothing is lost below the tabs. While the
// note and the facts are still being made, the bar says which part is running.

import { useState } from 'react';

export interface ReviewStep {
  /** data-testid of the section to bring into view. */
  target: string;
  label: string;
}

export function PhoneReviewSteps({ steps, working }: {
  steps: ReviewStep[];
  /** What is still being made, in words ("Writing up the conversation"), or null when done. */
  working: string | null;
}) {
  const [at, setAt] = useState(0);
  const i = Math.min(at, Math.max(steps.length - 1, 0));
  const step = steps[i];
  const next = steps[i + 1];

  function go(n: number) {
    setAt(n);
    const el = document.querySelector(`[data-testid="${steps[n].target}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <>
      <div className="lg:hidden h-24" aria-hidden="true" />
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }} data-testid="review-steps">
        <div className="flex items-stretch gap-2 rounded-xl bg-surface-solid border border-line-strong shadow-lg p-1.5">
          {working ? (
            <div className="flex-1 min-h-12 px-2.5 py-1" role="status" data-testid="review-working">
              <span className="block text-xs font-semibold text-accent-ink">Naad is working</span>
              <span className="block text-sm text-ink">{working}…</span>
            </div>
          ) : step ? (
            <>
              <button type="button" onClick={() => go(i)} data-testid="review-current"
                className="flex-1 min-w-0 min-h-12 text-left rounded-lg px-2.5 py-1 hover:bg-hover">
                <span className="block text-xs font-semibold text-accent-ink">Step {i + 1} of {steps.length}</span>
                <span className="block text-sm text-ink">{step.label}</span>
              </button>
              {i > 0 && (
                <button type="button" onClick={() => go(i - 1)} data-testid="review-back"
                  className="shrink-0 min-h-12 rounded-lg px-3 text-sm text-ink-soft hover:bg-hover">Back</button>
              )}
              {next && (
                <button type="button" onClick={() => go(i + 1)} data-testid="review-next"
                  className="shrink-0 min-h-12 rounded-lg px-3 text-sm font-bold text-accent-ink hover:bg-hover">Next: {next.label}</button>
              )}
            </>
          ) : null}
        </div>
      </div>
    </>
  );
}
