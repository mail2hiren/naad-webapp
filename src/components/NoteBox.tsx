// A long-note text box that stays compact but is easy to read and edit:
// it grows with the text up to about 12 lines, then scrolls inside (index.css)
// with a fade and "↓ N more lines · Show all" so it's clear there is more
// (or "Show all N lines" when scrolled to the end).
// "Show all" opens the whole note in place; "Open large" edits it full screen.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type TextareaHTMLAttributes } from 'react';
import { inputCls } from './ui';

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  /** Title of the full-screen editor, e.g. "History". */
  label: string;
};

export function NoteBox({ value, onChange, label, className = '', ...rest }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [hiddenLines, setHiddenLines] = useState(0);
  const [long, setLong] = useState(false);
  const [totalLines, setTotalLines] = useState(0);
  const [all, setAll] = useState(false);
  const [large, setLarge] = useState(false);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const line = parseFloat(getComputedStyle(el).lineHeight) || 22;
    const below = el.scrollHeight - el.clientHeight - el.scrollTop;
    setHiddenLines(below > 4 ? Math.max(1, Math.round(below / line)) : 0);
    setTotalLines(Math.round(el.scrollHeight / line));
    setLong(all || el.scrollHeight > el.clientHeight + 4);
  }, [all]);

  useLayoutEffect(() => { measure(); }, [value, all, measure]);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  return (
    <div className="relative">
      <textarea
        {...rest}
        ref={ref}
        className={`${inputCls} block ${long ? 'pr-12' : ''} ${className}`}
        style={all ? { maxHeight: 'none' } : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onScroll={measure}
      />
      {long && (
        <button type="button" onClick={() => setLarge(true)} aria-label={`Open ${label} large`} title="Open large"
          className="absolute top-1.5 right-4 size-9 grid place-items-center rounded-lg bg-surface-solid/90 border border-line text-ink-soft hover:text-ink hover:border-line-strong"
          data-testid="note-open-large">
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M12 3h5v5M8 17H3v-5M17 3l-6 6M3 17l6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
      {hiddenLines > 0 && !all && (
        <div className="pointer-events-none absolute inset-x-px bottom-px h-12 rounded-b-lg bg-gradient-to-t from-surface-solid to-transparent" aria-hidden="true" />
      )}
      {long && (
        <div className={`flex justify-center relative ${hiddenLines > 0 && !all ? '-mt-4' : 'mt-1.5'}`}>
          <button type="button" data-testid="note-show-all"
            onClick={() => setAll((v) => !v)}
            className="min-h-9 px-3 rounded-full text-[13px] font-semibold bg-surface-solid border border-line-strong text-accent-ink shadow-sm hover:border-accent">
            {all ? 'Show less' : hiddenLines > 0 ? `↓ ${hiddenLines} more line${hiddenLines === 1 ? '' : 's'} · Show all` : `Show all ${totalLines} lines`}
          </button>
        </div>
      )}
      {large && <LargeEditor label={label} value={value} onChange={onChange} onClose={() => setLarge(false)} placeholder={rest.placeholder} />}
    </div>
  );
}

function LargeEditor({ label, value, onChange, onClose, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; onClose: () => void; placeholder?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 bg-bg/80 backdrop-blur-sm p-0 md:p-8 flex" role="dialog" aria-modal="true" aria-label={label} data-testid="note-large">
      <div className="m-auto w-full h-full md:max-w-3xl md:h-[85vh] bg-surface-solid border border-line-strong md:rounded-2xl shadow-2xl flex flex-col">
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-line">
          <h2 className="text-lg">{label}</h2>
          <button type="button" onClick={onClose} data-testid="note-large-done"
            className="min-h-11 px-5 rounded-full font-semibold bg-accent text-on-accent hover:opacity-90">Done</button>
        </div>
        <textarea ref={ref} value={value} placeholder={placeholder} aria-label={label}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 w-full !max-h-none resize-none bg-transparent px-5 py-4 text-[17px] leading-relaxed text-ink focus:outline-none" />
      </div>
    </div>
  );
}
