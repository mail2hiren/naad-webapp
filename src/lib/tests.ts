// The tests a doctor can order in two taps (OrdersPanel) or from what they
// said (visit drafts). One list, so both always agree.

import type { LabOrderRow } from '../types/db';

export const TEST_CATALOGUE: { name: string; type: LabOrderRow['test_type'] }[] = [
  { name: 'X-ray, knee (AP and lateral)', type: 'xray' }, { name: 'X-ray, lumbar spine (AP and lateral)', type: 'xray' },
  { name: 'X-ray, cervical spine', type: 'xray' }, { name: 'X-ray, shoulder', type: 'xray' }, { name: 'X-ray, chest PA', type: 'xray' },
  { name: 'MRI, lumbar spine', type: 'mri' }, { name: 'MRI, knee', type: 'mri' }, { name: 'MRI, shoulder', type: 'mri' }, { name: 'CT, brain', type: 'ct' },
  { name: 'Complete blood count', type: 'blood' }, { name: 'ESR and CRP', type: 'blood' }, { name: 'HbA1c', type: 'blood' },
  { name: 'Blood sugar, fasting', type: 'blood' }, { name: 'Lipid profile', type: 'blood' }, { name: 'Kidney function (urea, creatinine)', type: 'blood' },
  { name: 'Liver function', type: 'blood' }, { name: 'Vitamin D and B12', type: 'blood' }, { name: 'Uric acid', type: 'blood' },
  { name: 'Thyroid (TSH)', type: 'blood' }, { name: 'RA factor and anti-CCP', type: 'blood' }, { name: 'Urine routine', type: 'urine' }, { name: 'ECG', type: 'other' },
];
