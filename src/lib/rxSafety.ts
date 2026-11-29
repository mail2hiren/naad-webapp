/**
 * Prescription safety checks and a small formulary of commonly prescribed
 * medicines (Indian brands' generic names, usual strengths and schedules).
 * The checks are a second pair of eyes, not a substitute for the doctor:
 * allergy matches (incl. drug classes), duplicate drug classes, and well-known
 * dangerous combinations. Tests: tests/lib/rxSafety.test.ts.
 */

export interface Drug { name: string; strength: string; frequency: string; duration: string; food: string; classes: string[] }

export const FORMULARY: Drug[] = [
  // Pain and inflammation
  { name: 'Paracetamol', strength: '650 mg', frequency: '1-1-1', duration: '5 days', food: 'After food', classes: ['analgesic'] },
  { name: 'Ibuprofen', strength: '400 mg', frequency: '1-0-1', duration: '5 days', food: 'After food', classes: ['nsaid'] },
  { name: 'Diclofenac', strength: '50 mg', frequency: '1-0-1', duration: '5 days', food: 'After food', classes: ['nsaid'] },
  { name: 'Aceclofenac', strength: '100 mg', frequency: '1-0-1', duration: '5 days', food: 'After food', classes: ['nsaid'] },
  { name: 'Etoricoxib', strength: '90 mg', frequency: '1-0-0', duration: '5 days', food: 'After food', classes: ['nsaid', 'cox2'] },
  { name: 'Naproxen', strength: '500 mg', frequency: '1-0-1', duration: '5 days', food: 'After food', classes: ['nsaid'] },
  { name: 'Aspirin', strength: '75 mg', frequency: '0-1-0', duration: 'Continue', food: 'After food', classes: ['antiplatelet', 'nsaid'] },
  { name: 'Tramadol', strength: '50 mg', frequency: '1-0-1', duration: '3 days', food: 'After food', classes: ['opioid'] },
  { name: 'Pregabalin', strength: '75 mg', frequency: '0-0-1', duration: '14 days', food: 'After food', classes: ['neuropathic'] },
  { name: 'Thiocolchicoside', strength: '4 mg', frequency: '1-0-1', duration: '5 days', food: 'After food', classes: ['muscle relaxant'] },
  { name: 'Tizanidine', strength: '2 mg', frequency: '0-0-1', duration: '5 days', food: 'After food', classes: ['muscle relaxant'] },
  // Stomach protection
  { name: 'Pantoprazole', strength: '40 mg', frequency: '1-0-0', duration: '5 days', food: 'Before breakfast', classes: ['ppi'] },
  { name: 'Rabeprazole', strength: '20 mg', frequency: '1-0-0', duration: '5 days', food: 'Before breakfast', classes: ['ppi'] },
  // Antibiotics
  { name: 'Amoxicillin + Clavulanate', strength: '625 mg', frequency: '1-0-1', duration: '5 days', food: 'After food', classes: ['penicillin', 'antibiotic'] },
  { name: 'Amoxicillin', strength: '500 mg', frequency: '1-1-1', duration: '5 days', food: 'After food', classes: ['penicillin', 'antibiotic'] },
  { name: 'Cefuroxime', strength: '500 mg', frequency: '1-0-1', duration: '5 days', food: 'After food', classes: ['cephalosporin', 'antibiotic'] },
  { name: 'Azithromycin', strength: '500 mg', frequency: '1-0-0', duration: '3 days', food: 'Before food', classes: ['macrolide', 'antibiotic'] },
  { name: 'Ciprofloxacin', strength: '500 mg', frequency: '1-0-1', duration: '5 days', food: 'After food', classes: ['quinolone', 'antibiotic'] },
  { name: 'Doxycycline', strength: '100 mg', frequency: '1-0-1', duration: '5 days', food: 'After food', classes: ['tetracycline', 'antibiotic'] },
  { name: 'Cotrimoxazole', strength: '960 mg', frequency: '1-0-1', duration: '5 days', food: 'After food', classes: ['sulfa', 'antibiotic'] },
  // Bone and supplements
  { name: 'Calcium + Vitamin D3', strength: '500 mg + 250 IU', frequency: '0-1-0', duration: '30 days', food: 'After food', classes: ['supplement'] },
  { name: 'Cholecalciferol', strength: '60,000 IU', frequency: 'Once a week', duration: '8 weeks', food: 'After food', classes: ['supplement'] },
  { name: 'Ferrous ascorbate', strength: '100 mg', frequency: '0-1-0', duration: '30 days', food: 'After food', classes: ['iron'] },
  { name: 'Methylcobalamin', strength: '1500 mcg', frequency: '1-0-0', duration: '30 days', food: 'After food', classes: ['supplement'] },
  // Chronic disease
  { name: 'Metformin', strength: '500 mg', frequency: '1-0-1', duration: 'Continue', food: 'After food', classes: ['antidiabetic'] },
  { name: 'Glimepiride', strength: '1 mg', frequency: '1-0-0', duration: 'Continue', food: 'Before breakfast', classes: ['antidiabetic', 'sulfonylurea'] },
  { name: 'Amlodipine', strength: '5 mg', frequency: '1-0-0', duration: 'Continue', food: 'After food', classes: ['antihypertensive'] },
  { name: 'Telmisartan', strength: '40 mg', frequency: '1-0-0', duration: 'Continue', food: 'After food', classes: ['antihypertensive', 'arb'] },
  { name: 'Atorvastatin', strength: '10 mg', frequency: '0-0-1', duration: 'Continue', food: 'After food', classes: ['statin'] },
  { name: 'Clopidogrel', strength: '75 mg', frequency: '0-1-0', duration: 'Continue', food: 'After food', classes: ['antiplatelet'] },
  { name: 'Warfarin', strength: '5 mg', frequency: '0-0-1', duration: 'Continue', food: 'Same time daily', classes: ['anticoagulant'] },
  { name: 'Apixaban', strength: '2.5 mg', frequency: '1-0-1', duration: 'Continue', food: 'With or without food', classes: ['anticoagulant'] },
  { name: 'Enoxaparin', strength: '40 mg SC', frequency: 'Once daily', duration: '10 days', food: '-', classes: ['anticoagulant'] },
  { name: 'Levothyroxine', strength: '50 mcg', frequency: '1-0-0', duration: 'Continue', food: 'Empty stomach', classes: ['thyroid'] },
  { name: 'Prednisolone', strength: '10 mg', frequency: '1-0-0', duration: '5 days', food: 'After food', classes: ['steroid'] },
  { name: 'Methotrexate', strength: '7.5 mg', frequency: 'Once a week', duration: 'Continue', food: 'After food', classes: ['dmard'] },
  { name: 'Cetirizine', strength: '10 mg', frequency: '0-0-1', duration: '5 days', food: 'After food', classes: ['antihistamine'] },
  { name: 'Ondansetron', strength: '4 mg', frequency: 'SOS', duration: '3 days', food: 'Before food', classes: ['antiemetic'] },
];

export function findDrugs(q: string, limit = 8): Drug[] {
  const s = q.trim().toLowerCase();
  if (s.length < 2) return [];
  return FORMULARY.filter((d) => d.name.toLowerCase().includes(s)).sort((a, b) => a.name.toLowerCase().indexOf(s) - b.name.toLowerCase().indexOf(s)).slice(0, limit);
}

/** Classes of a prescribed name (formulary match by name, case-insensitive). */
export function classesOf(name: string): string[] {
  const n = name.trim().toLowerCase();
  if (!n) return [];
  const hit = FORMULARY.find((d) => n.includes(d.name.toLowerCase()) || d.name.toLowerCase().includes(n));
  return hit?.classes ?? [];
}

/** What an allergy word covers (a recorded "penicillin" allergy covers amoxicillin). */
const ALLERGY_CLASS: Record<string, string[]> = {
  penicillin: ['penicillin'], amoxicillin: ['penicillin'], sulfa: ['sulfa'], sulpha: ['sulfa'], sulphonamide: ['sulfa'],
  nsaid: ['nsaid'], nsaids: ['nsaid'], aspirin: ['nsaid'], ibuprofen: ['nsaid'], diclofenac: ['nsaid'],
  cephalosporin: ['cephalosporin'], quinolone: ['quinolone'], macrolide: ['macrolide'], opioid: ['opioid'], codeine: ['opioid'],
};

export type Warning = { level: 'danger' | 'caution'; text: string };

/** Allergy, duplicate-class and interaction warnings for a prescription. */
export function rxWarnings(items: { name: string }[], allergies: string[]): Warning[] {
  const out: Warning[] = [];
  const named = items.map((i) => i.name.trim()).filter(Boolean);
  const cls = named.map((n) => ({ name: n, classes: classesOf(n) }));
  // Allergies
  for (const a of allergies) {
    const word = a.trim().toLowerCase();
    if (!word) continue;
    const covers = ALLERGY_CLASS[word] ?? [];
    for (const d of cls) {
      if (d.name.toLowerCase().includes(word) || d.classes.some((c) => covers.includes(c))) {
        out.push({ level: 'danger', text: `${d.name}: the patient is allergic to ${a}.` });
      }
    }
  }
  // Two drugs of the same class
  const dupClasses = ['nsaid', 'ppi', 'anticoagulant', 'antiplatelet', 'opioid', 'muscle relaxant'];
  for (const c of dupClasses) {
    const same = cls.filter((d) => d.classes.includes(c) && !(c === 'nsaid' && d.classes.includes('antiplatelet') && d.name.toLowerCase().includes('aspirin')));
    if (same.length > 1) out.push({ level: 'caution', text: `Two medicines of the same kind (${c === 'nsaid' ? 'NSAID painkillers' : c === 'ppi' ? 'stomach protection' : c}): ${same.map((d) => d.name).join(' and ')}.` });
  }
  // Interactions
  const has = (c: string) => cls.filter((d) => d.classes.includes(c)).map((d) => d.name);
  const pair = (a: string, b: string, text: string, level: Warning['level'] = 'danger') => {
    const x = has(a); const y = has(b);
    if (x.length && y.length && x.some((n) => !y.includes(n))) out.push({ level, text: `${x[0]} with ${y.find((n) => n !== x[0]) ?? y[0]}: ${text}` });
  };
  pair('nsaid', 'anticoagulant', 'high bleeding risk.');
  pair('antiplatelet', 'anticoagulant', 'high bleeding risk; confirm both are intended.');
  pair('nsaid', 'steroid', 'stomach bleeding risk; add stomach protection.', 'caution');
  pair('nsaid', 'dmard', 'methotrexate levels can rise; check kidney function.', 'caution');
  pair('opioid', 'muscle relaxant', 'drowsiness; warn about driving.', 'caution');
  if (has('nsaid').length && !has('ppi').length && cls.length) out.push({ level: 'caution', text: 'A painkiller (NSAID) without stomach protection; consider a PPI for older or at-risk patients.' });
  return out;
}
