/**
 * A curated list of ICD-10 codes a clinic sees every week (orthopaedics,
 * physiotherapy, critical care and general practice), searchable by code,
 * name or the words doctors actually use. Not the full classification:
 * anything missing can be typed as free text with its code.
 */
export interface Icd { code: string; label: string; also?: string }

export const ICD10: Icd[] = [
  // Musculoskeletal
  { code: 'M17.0', label: 'Primary osteoarthritis of both knees', also: 'OA knee bilateral' },
  { code: 'M17.1', label: 'Primary osteoarthritis of one knee', also: 'OA knee unilateral' },
  { code: 'M16.1', label: 'Primary osteoarthritis of one hip', also: 'OA hip' },
  { code: 'M19.9', label: 'Osteoarthritis, unspecified' },
  { code: 'M54.5', label: 'Low back pain', also: 'lumbago LBP' },
  { code: 'M54.2', label: 'Cervicalgia (neck pain)', also: 'neck pain' },
  { code: 'M54.4', label: 'Lumbago with sciatica', also: 'sciatica' },
  { code: 'M51.2', label: 'Lumbar disc displacement', also: 'PIVD disc prolapse herniation' },
  { code: 'M50.2', label: 'Cervical disc displacement', also: 'cervical PIVD' },
  { code: 'M47.8', label: 'Spondylosis', also: 'cervical lumbar spondylosis' },
  { code: 'M48.0', label: 'Spinal stenosis' },
  { code: 'M75.0', label: 'Adhesive capsulitis of shoulder', also: 'frozen shoulder' },
  { code: 'M75.1', label: 'Rotator cuff syndrome', also: 'rotator cuff tear tendinitis' },
  { code: 'M75.4', label: 'Impingement syndrome of shoulder' },
  { code: 'M77.1', label: 'Lateral epicondylitis', also: 'tennis elbow' },
  { code: 'M77.0', label: 'Medial epicondylitis', also: 'golfer elbow' },
  { code: 'M65.3', label: 'Trigger finger' },
  { code: 'G56.0', label: 'Carpal tunnel syndrome', also: 'CTS' },
  { code: 'M72.2', label: 'Plantar fasciitis', also: 'heel pain' },
  { code: 'M76.6', label: 'Achilles tendinitis' },
  { code: 'M79.1', label: 'Myalgia', also: 'muscle pain' },
  { code: 'M79.7', label: 'Fibromyalgia' },
  { code: 'M81.0', label: 'Age-related osteoporosis', also: 'osteoporosis' },
  { code: 'M05.9', label: 'Rheumatoid arthritis, seropositive', also: 'RA' },
  { code: 'M10.9', label: 'Gout' },
  { code: 'M23.2', label: 'Meniscus tear, old', also: 'meniscal tear' },
  { code: 'S83.2', label: 'Tear of meniscus, current injury', also: 'meniscus injury' },
  { code: 'S83.5', label: 'Sprain of cruciate ligament of knee', also: 'ACL PCL tear' },
  { code: 'S93.4', label: 'Sprain of ankle', also: 'ankle sprain' },
  { code: 'S63.5', label: 'Sprain of wrist', also: 'wrist sprain' },
  { code: 'S52.5', label: 'Fracture of lower end of radius', also: 'Colles fracture distal radius' },
  { code: 'S72.0', label: 'Fracture of neck of femur', also: 'NOF hip fracture' },
  { code: 'S82.6', label: 'Fracture of lateral malleolus', also: 'ankle fracture' },
  { code: 'S42.0', label: 'Fracture of clavicle' },
  { code: 'S32.0', label: 'Fracture of lumbar vertebra' },
  { code: 'S13.4', label: 'Sprain of cervical spine', also: 'whiplash' },
  { code: 'Z96.6', label: 'Presence of orthopaedic joint implant', also: 'TKR THR joint replacement status' },
  { code: 'Z47.1', label: 'Aftercare following joint replacement', also: 'post TKR post THR rehab' },
  { code: 'Z47.8', label: 'Other orthopaedic aftercare', also: 'post-operative rehab' },
  { code: 'T84.0', label: 'Mechanical complication of joint prosthesis' },
  { code: 'G43.9', label: 'Migraine' },
  { code: 'G44.2', label: 'Tension-type headache' },
  { code: 'G51.0', label: 'Bell palsy', also: 'facial palsy' },
  { code: 'I63.9', label: 'Cerebral infarction (stroke)', also: 'CVA stroke hemiplegia' },
  { code: 'G81.9', label: 'Hemiplegia' },
  { code: 'G20', label: 'Parkinson disease' },
  // Cardio-respiratory, critical care
  { code: 'I10', label: 'Essential hypertension', also: 'HTN high BP' },
  { code: 'I20.9', label: 'Angina pectoris', also: 'chest pain cardiac' },
  { code: 'I21.9', label: 'Acute myocardial infarction', also: 'MI heart attack' },
  { code: 'I48.9', label: 'Atrial fibrillation', also: 'AF' },
  { code: 'I50.9', label: 'Heart failure', also: 'CHF' },
  { code: 'R00.2', label: 'Palpitations' },
  { code: 'R07.4', label: 'Chest pain, unspecified' },
  { code: 'R06.0', label: 'Dyspnoea', also: 'breathlessness shortness of breath' },
  { code: 'J45.9', label: 'Asthma' },
  { code: 'J44.9', label: 'Chronic obstructive pulmonary disease', also: 'COPD' },
  { code: 'J18.9', label: 'Pneumonia' },
  { code: 'J06.9', label: 'Acute upper respiratory infection', also: 'URTI cold' },
  { code: 'A41.9', label: 'Sepsis' },
  { code: 'R57.9', label: 'Shock' },
  // Metabolic, general
  { code: 'E11.9', label: 'Type 2 diabetes mellitus', also: 'T2DM DM diabetes' },
  { code: 'E11.6', label: 'Type 2 diabetes with complications' },
  { code: 'E78.5', label: 'Hyperlipidaemia', also: 'high cholesterol dyslipidaemia' },
  { code: 'E03.9', label: 'Hypothyroidism' },
  { code: 'E55.9', label: 'Vitamin D deficiency' },
  { code: 'D64.9', label: 'Anaemia', also: 'anemia low haemoglobin' },
  { code: 'E66.9', label: 'Obesity' },
  { code: 'K21.9', label: 'Gastro-oesophageal reflux disease', also: 'GERD acidity' },
  { code: 'K29.7', label: 'Gastritis' },
  { code: 'N39.0', label: 'Urinary tract infection', also: 'UTI' },
  { code: 'A09', label: 'Gastroenteritis', also: 'diarrhoea' },
  { code: 'R50.9', label: 'Fever, unspecified' },
  { code: 'R51', label: 'Headache' },
  { code: 'R42', label: 'Dizziness', also: 'giddiness vertigo' },
  { code: 'F41.1', label: 'Generalised anxiety disorder', also: 'anxiety' },
  { code: 'F32.9', label: 'Depressive episode', also: 'depression' },
  { code: 'L03.9', label: 'Cellulitis' },
  { code: 'T81.4', label: 'Infection following a procedure', also: 'wound infection SSI' },
  { code: 'Z09', label: 'Follow-up examination after treatment', also: 'review follow up' },
];

/** Codes matching a search, best first: code prefix, then name, then every typed word found (any order). */
export function searchIcd(q: string, limit = 8): Icd[] {
  const s = q.trim().toLowerCase();
  if (s.length < 2) return [];
  const words = s.split(/\s+/).filter(Boolean);
  const score = (i: Icd) => {
    const label = i.label.toLowerCase();
    const all = `${i.code} ${label} ${i.also ?? ''}`.toLowerCase();
    if (i.code.toLowerCase().startsWith(s)) return 0;
    if (label.startsWith(s)) return 1;
    if (label.includes(s)) return 2;
    if (words.every((w) => all.includes(w))) return 3;
    return 9;
  };
  return ICD10.map((i) => ({ i, sc: score(i) })).filter((x) => x.sc < 9).sort((a, b) => a.sc - b.sc).slice(0, limit).map((x) => x.i);
}
