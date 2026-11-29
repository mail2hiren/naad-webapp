import { useState } from 'react';
import { Btn, inputCls } from '../ui';
import { findDrugs, rxWarnings } from '../../lib/rxSafety';
import type { PatientRow, PrescriptionItem } from '../../types/db';

function item(name: string, dosage: string, frequency: string, duration: string, food: string): PrescriptionItem {
  return { medicationId: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name, dosage, frequency, duration, foodInstruction: food, isStockAvailable: true, substitutionApproved: false, price: 0 };
}

/**
 * Above the prescription: add a medicine by name (usual strength, schedule,
 * duration and food instruction filled in), repeat the last prescription,
 * and warnings (allergy, two of a kind, dangerous combinations) as you type.
 */
export function RxTools({ patient, items, lastItems, onChange }: { patient: PatientRow; items: PrescriptionItem[]; lastItems: PrescriptionItem[] | null; onChange: (next: PrescriptionItem[]) => void }) {
  const [q, setQ] = useState('');
  const results = findDrugs(q);
  const warnings = rxWarnings(items, patient.allergies);
  return (
    <div className="mb-3" data-testid="rx-tools">
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[14rem]">
          <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add a medicine: type a name (e.g. etoricoxib, pantoprazole)" aria-label="Add a medicine" data-testid="rx-search" />
          {results.length > 0 && (
            <ul className="absolute z-20 mt-1 w-full rounded-xl border border-line-strong bg-surface-solid shadow-xl">
              {results.map((d) => (
                <li key={d.name}>
                  <button type="button" className="w-full min-h-11 px-3 text-left text-sm hover:bg-hover" data-testid="rx-result"
                    onClick={() => { onChange([...items.filter((i) => i.name.trim()), item(d.name, d.strength, d.frequency, d.duration, d.food)]); setQ(''); }}>
                    <span className="font-semibold text-ink">{d.name} {d.strength}</span> <span className="text-ink-soft">{d.frequency} · {d.duration} · {d.food}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {lastItems && lastItems.length > 0 && (
          <Btn variant="default" data-testid="rx-repeat" onClick={() => onChange([...items.filter((i) => i.name.trim()), ...lastItems.map((i) => item(i.name, i.dosage, i.frequency, i.duration, i.foodInstruction))])}>
            Repeat last ({lastItems.length})
          </Btn>
        )}
      </div>
      {warnings.length > 0 && (
        <div role="status"><ul className="mt-2 space-y-1" data-testid="rx-warnings">
          {warnings.map((w) => (
            <li key={w.text} className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold ${w.level === 'danger' ? 'bg-danger-soft text-danger' : 'bg-gate-soft text-gate'}`}>{w.level === 'danger' ? 'Stop: ' : 'Check: '}{w.text}</li>
          ))}
        </ul></div>
      )}
    </div>
  );
}
