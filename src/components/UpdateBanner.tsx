// "A new version of Naad is ready" — shown when the site has been updated
// since this tab opened. A single-page app keeps running the code it loaded
// first, so without this a tab left open across a release shows old screens
// (and can fail to open a screen whose old file was replaced). Checks when the
// tab comes back into view and every 5 minutes; never reloads by itself, so
// nobody loses what they are typing.

import { useEffect, useState } from 'react';
import { entryScript, isNewBuild } from '../lib/appVersion';

const EVERY_MS = 5 * 60 * 1000;

export default function UpdateBanner() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const running = entryScript(document.documentElement.outerHTML);
    if (!running) return; // dev server: nothing to compare
    let stopped = false;
    async function check() {
      if (stopped || document.visibilityState !== 'visible') return;
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}index.html?check=${Date.now()}`, { cache: 'no-store' });
        if (res.ok && isNewBuild(running, entryScript(await res.text()))) setReady(true);
      } catch {
        // Offline or a blip: try again next time.
      }
    }
    // A screen file from the old build is gone: the new build is out.
    const onPreloadError = (e: Event) => { e.preventDefault(); setReady(true); };
    const onVisible = () => { void check(); };
    window.addEventListener('vite:preloadError', onPreloadError);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    const timer = setInterval(onVisible, EVERY_MS);
    void check();
    return () => {
      stopped = true;
      window.removeEventListener('vite:preloadError', onPreloadError);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      clearInterval(timer);
    };
  }, []);

  if (!ready) return null;
  return (
    <div role="status" data-testid="update-banner"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-md flex items-center justify-between gap-3 rounded-xl bg-surface-solid border border-line-strong shadow-2xl px-4 py-3">
      <span className="text-sm text-ink">A new version of Naad is ready.</span>
      <button type="button" data-testid="update-refresh" onClick={() => window.location.reload()}
        className="min-h-11 rounded-lg px-3 py-2 text-sm font-bold bg-accent text-on-accent hover:brightness-110">
        Refresh
      </button>
    </div>
  );
}
