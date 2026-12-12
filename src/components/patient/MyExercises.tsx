import { Btn, Card, Pill, SectionHead } from '../ui';
import { LineChart } from '../LineChart';
import type { PatientData } from '../../hooks/usePatientData';
import type { PractitionerRow } from '../../types/db';
import { doctorExercises, painTrend, physioExercises, trendSentence, type PatientExercise } from '../../lib/patientExercises';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function ExerciseList({ items, testId }: { items: PatientExercise[]; testId: string }) {
  return (
    <ul className="flex flex-col divide-y divide-line" data-testid={testId}>
      {items.map((h, i) => (
        <li key={`${h.name}-${i}`} className="py-3" data-testid="pt-exercise">
          <div className="font-semibold text-[16px]">{h.name}</div>
          {h.dose && <div className="text-ink-soft">{h.dose}</div>}
          {h.notes && <div className="text-sm mt-0.5">{h.notes}</div>}
        </li>
      ))}
    </ul>
  );
}

/** The Exercises tab: what the physio and the doctor asked the patient to do,
 * and the improvement graph from the therapy sessions. */
export function MyExercises({ data, people }: { data: PatientData; people: PractitionerRow[] }) {
  const physio = physioExercises(data.plans, people);
  const doctor = doctorExercises(data.encounters, people);
  const trend = painTrend(data.sessions);
  const nothing = !physio?.items.length && !doctor && !trend;

  return (
    <>
      {nothing && (
        <Card data-testid="pt-no-exercises">
          <SectionHead title="No exercises yet" desc="When your doctor or physiotherapist gives you exercises, they show here with your progress." />
        </Card>
      )}

      {physio && (
        <Card className="mb-4" data-testid="my-exercises">
          <SectionHead eyebrow="From your physiotherapist" title={physio.active ? 'Your home exercises' : 'Your last home exercises'}
            desc={`${physio.condition ? `For ${physio.condition}. ` : ''}${physio.physio ? `Set by ${physio.physio}. ` : ''}Stop and tell your physio if anything causes sharp pain.`} />
          {!physio.active && <div className="mb-2"><Pill tone="default">Plan finished</Pill></div>}
          {physio.items.length > 0
            ? <ExerciseList items={physio.items} testId="pt-physio-exercises" />
            : <p className="text-ink-soft">Your physio hasn't added home exercises yet.</p>}
        </Card>
      )}

      {doctor && (
        <Card className="mb-4" data-testid="pt-doctor-exercises-card">
          <SectionHead eyebrow="From your doctor" title="Exercises your doctor asked for"
            desc={`${doctor.doctor ? `${doctor.doctor}, ` : ''}visit on ${day(doctor.visitDate)}.`} />
          <ExerciseList items={doctor.items} testId="pt-doctor-exercises" />
        </Card>
      )}

      {trend && (
        <Card className="mb-4" data-testid="my-progress">
          <SectionHead eyebrow="Your improvement" title="Pain after each session" desc="0 means no pain, 10 is the worst." />
          <p className={`mb-3 font-semibold ${trend.verdict === 'better' ? 'text-ok' : trend.verdict === 'worse' ? 'text-gate' : 'text-ink'}`} data-testid="pt-trend-sentence">
            {trendSentence(trend)}
          </p>
          <LineChart points={trend.points} yMax={10} title="Your pain score by session" testId="pt-pain-chart" />
          {trend.lastCheck && (
            <div className="mt-4 text-sm" data-testid="pt-last-check">
              <div className="font-semibold">At your session on {day(trend.lastCheck.date)}</div>
              <ul className="mt-1 text-ink-soft space-y-0.5">
                {trend.lastCheck.rom && <li>Movement range: {trend.lastCheck.rom}</li>}
                {trend.lastCheck.strength && <li>Strength: {trend.lastCheck.strength}</li>}
                {trend.lastCheck.mobility && <li>Getting around: {trend.lastCheck.mobility}</li>}
              </ul>
            </div>
          )}
        </Card>
      )}
    </>
  );
}

/** A short card on Home that opens the Exercises tab. */
export function ExercisesTeaser({ data, people, onOpen }: { data: PatientData; people: PractitionerRow[]; onOpen: () => void }) {
  const physio = physioExercises(data.plans, people);
  const doctor = doctorExercises(data.encounters, people);
  const trend = painTrend(data.sessions);
  const count = (physio?.active ? physio.items.length : 0) + (doctor?.items.length ?? 0);
  if (!count && !trend) return null;
  return (
    <Card className="mb-4" data-testid="home-exercises">
      <SectionHead eyebrow="Exercises" title={count ? `${count} exercise${count === 1 ? '' : 's'} to do` : 'Your recovery'}
        desc={trend ? trendSentence(trend) : 'From your doctor and physiotherapist.'} />
      <Btn variant="default" onClick={onOpen} data-testid="home-open-exercises">See exercises and progress</Btn>
    </Card>
  );
}
