// History, read the way clinicians read it (src/lib/historyView.ts): warnings
// first, the complaint, the story in order with each step tagged, what the
// patient denies on one line, medicines, background. Tap a point to edit it
// in place; "Edit as text" gives the whole text. The text is what is saved.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { NoteBox } from '../NoteBox';
import { inputCls } from '../ui';
import { quoteFor, replacePiece, shown, structure, type Piece } from '../../lib/historyView';

interface Props {
  value: string;
  onChange?: (v: string) => void;
  /** Conversation facts, to show the patient's words under a point. */
  facts?: { label: string; quote: string; negated?: boolean }[];
  readOnly?: boolean;
  testId?: string;
}

export function HistoryFlow({ value, onChange, facts = [], readOnly = false, testId = 'history-flow' }: Props) {
  const empty = !value.trim();
  const [mode, setMode] = useState<'flow' | 'text'>(empty && !readOnly ? 'text' : 'flow');
  const chosenText = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  // Filled from outside (the recording, "Add to note") while not being typed in: show it as a history.
  useEffect(() => {
    if (readOnly || empty || mode !== 'text' || chosenText.current) return;
    if (box.current?.contains(document.activeElement)) return;
    queueMicrotask(() => setMode('flow'));
  }, [value, empty, mode, readOnly]);

  if (!readOnly && (mode === 'text' || empty)) {
    return (
      <div ref={box}>
        <NoteBox label="History" className="min-h-[70px]" data-testid="note-history" value={value} onChange={(v) => onChange?.(v)}
          placeholder="What the patient tells you, or record the visit and Naad fills it in"
          onBlur={(e) => { if (!chosenText.current && value.trim() && !box.current?.contains(e.relatedTarget as Node | null)) setMode('flow'); }} />
        {!empty && (
          <button type="button" data-testid="hf-show-flow" onClick={() => { chosenText.current = false; setMode('flow'); }}
            className="mt-1.5 min-h-9 px-3 rounded-full text-[13px] font-semibold border border-line-strong text-accent-ink hover:border-accent">
            Done · show as history
          </button>
        )}
      </div>
    );
  }
  return (
    <Flow value={value} onChange={onChange} facts={facts} readOnly={readOnly} testId={testId}
      onText={() => { chosenText.current = true; setMode('text'); }} />
  );
}

function Flow({ value, onChange, facts, readOnly, testId, onText }: Required<Pick<Props, 'value' | 'facts' | 'readOnly' | 'testId'>> & {
  onChange?: (v: string) => void; onText: () => void;
}) {
  const v = useMemo(() => structure(value), [value]);
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState('');
  const key = (p: Piece) => `${p.line}:${p.start}`;
  const save = (p: Piece, next: string) => { onChange?.(replacePiece(value, p, next)); setEditing(null); };

  // Render helpers (not components), so an open edit box is never remounted.
  const point = (p: Piece, className: string, children: React.ReactNode) => {
    if (editing === key(p)) return <EditPoint key={key(p)} initial={p.text} onSave={(t) => save(p, t)} onCancel={() => setEditing(null)} />;
    if (readOnly) return <span key={key(p)} className={className}>{children}</span>;
    return (
      <button key={key(p)} type="button" onClick={() => setEditing(key(p))} title="Tap to edit"
        className={`text-left rounded-md -mx-1 px-1 hover:ring-1 hover:ring-line-strong ${className}`}>{children}</button>
    );
  };
  const said = (p: Piece) => {
    const q = quoteFor(p.text, facts);
    return q ? <span className="block text-xs text-ink-soft">Said: <q>{q}</q></span> : null;
  };

  return (
    <div className="flex flex-col gap-3" data-testid={testId}>
      {v.alerts.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {v.alerts.map((p) => point(p, "!mx-0 inline-flex items-center gap-1.5 rounded-full bg-danger-soft text-danger font-semibold text-sm px-3 py-1", <>
            <span aria-hidden="true">⚠</span><span data-testid="hf-alert">{p.text}</span>
          </>))}
        </div>
      )}

      {v.complaint && (
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-wide text-ink-soft">Complaint</div>
          {point(v.complaint, "text-[17px] font-bold text-ink", <><span data-testid="hf-complaint">{shown(v.complaint)}</span></>)}
          {said(v.complaint)}
        </div>
      )}

      {v.story.length > 0 && (
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-wide text-ink-soft mb-1">Story</div>
          <ol className="relative ml-1.5 border-l-2 border-line-strong">
            {v.story.map((p) => (
              <li key={key(p)} className="relative pl-4 pb-2.5 last:pb-0" data-testid="hf-step" data-tag={p.tag ?? ''}>
                <span className="absolute -left-[7px] top-1.5 size-3 rounded-full bg-accent ring-2 ring-surface-solid" aria-hidden="true" />
                {point(p, "block", <>
                  {p.tag && <span className="inline-block mr-1.5 rounded-full bg-surface-solid border border-accent text-accent-ink text-[12px] font-semibold px-2 py-0.5 align-middle">{p.tag}</span>}
                  <span className="text-[15px] text-ink align-middle">{shown(p)}</span>
                </>)}
                {said(p)}
              </li>
            ))}
          </ol>
        </div>
      )}

      {v.denies.length > 0 && (
        <div className="text-[15px]" data-testid="hf-denies">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-ink-soft mr-2">Denies</span>
          {v.denies.map((p, i) => (
            <span key={key(p)}>{i > 0 && <span className="text-ink-soft">, </span>}{point(p, "text-ink", <>{shown(p)}</>)}</span>
          ))}
        </div>
      )}

      {v.medicines.length > 0 && (
        <Rows title="Medicines" items={v.medicines} render={(p) => point(p, "block text-[15px] text-ink", <><span data-testid="hf-medicine">{shown(p)}</span></>)} />
      )}
      {v.background.length > 0 && (
        <Rows title="Background" items={v.background} render={(p) => point(p, "block text-[15px] text-ink", <>
          <span className="text-ink-soft">{p.kind === 'past' ? 'Past' : p.kind === 'family' ? 'Family' : p.kind === 'social' ? 'Social' : 'Vital'}: </span>
          <span data-testid="hf-background">{shown(p)}</span>
        </>)} />
      )}

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input className={`${inputCls} flex-1 min-w-48`} value={adding} data-testid="hf-add" aria-label="Add a point to the history"
            placeholder="Add a point, e.g. Worse after sitting"
            onChange={(e) => setAdding(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && adding.trim()) { e.preventDefault(); onChange?.([value.trimEnd(), adding.trim()].filter(Boolean).join('\n')); setAdding(''); }
            }} />
          <button type="button" onClick={onText} data-testid="hf-edit-text"
            className="min-h-11 px-3 rounded-full text-[13px] font-semibold border border-line-strong text-ink hover:border-accent">Edit as text</button>
        </div>
      )}
    </div>
  );
}

function Rows({ title, items, render }: { title: string; items: Piece[]; render: (p: Piece) => React.ReactNode }) {
  return (
    <div>
      <div className="text-[12px] font-semibold uppercase tracking-wide text-ink-soft mb-0.5">{title}</div>
      <div className="flex flex-col gap-0.5">{items.map(render)}</div>
    </div>
  );
}

function EditPoint({ initial, onSave, onCancel }: { initial: string; onSave: (t: string) => void; onCancel: () => void }) {
  const [t, setT] = useState(initial);
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSave(t); }
    if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
  };
  return (
    <span className="flex items-start gap-1.5">
      <textarea rows={1} autoFocus className={`${inputCls} block resize-none`} value={t} data-testid="hf-point-edit"
        aria-label="Edit this point (Enter to save, Esc to cancel, empty to remove)"
        onChange={(e) => setT(e.target.value.replace(/\n/g, ' '))} onKeyDown={onKey} onBlur={() => onSave(t)} />
    </span>
  );
}
