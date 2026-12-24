/**
 * A Pavlovian experiment of the book, phase by phase, for the student to carry
 * out by hand in a ManualSession: what each phase asks for, what is left, and
 * the trials the session can give by itself. No DOM here.
 */
import { trialLabel, type PavlovianProtocol, type PhaseDef, type TrialTypeDef } from '../engine';
import type { ManualAction, ProgramTrial, UsKind } from '../engine/manualSession';

export function usKindOf(p: PavlovianProtocol): UsKind {
  return p.goalTracking || p.signTracking ? 'food' : 'shock';
}

/** What to do in the session to start a phase. */
export function phaseActions(p: PavlovianProtocol, index: number): ManualAction[] {
  const ph = p.phases[index] as PhaseDef;
  return [
    { type: 'phase', index, name: ph.name, reminder: ph.reminder ?? false, boxAlone: ph.trials.some((t) => t.cues.length === 0 && !t.us && t.count > 0) },
    ...(ph.restDaysBefore ? [{ type: 'rest', days: ph.restDaysBefore } as const] : []),
    { type: 'box', box: ph.box ?? 'A' },
    { type: 'learning', on: ph.learning !== false },
  ];
}

export function programTrial(p: PavlovianProtocol, ph: PhaseDef, t: TrialTypeDef, gapS = ph.itiMeanS): ProgramTrial {
  return {
    cues: t.cues,
    ...(t.then?.length ? { then: t.then } : {}),
    ...(t.us ? { us: usKindOf(p), magnitude: t.usMagnitude ?? 1 } : {}),
    csS: ph.csDurationS,
    ...(ph.traceIntervalS ? { traceS: ph.traceIntervalS } : {}),
    ...(ph.backwardGapS !== undefined && t.cues.length > 0 ? { backwardS: ph.usDurationS + ph.backwardGapS } : {}),
    gapS,
  };
}

export interface TrialGoal {
  trial: TrialTypeDef;
  label: string;
  /** In words: "Tono 60 s, con choque al final". */
  how: string;
  done: number;
}

/** Trials asked for by a phase and how many were already given (`labels`: those recorded in it). */
export function goals(p: PavlovianProtocol, index: number, labels: ReadonlyMap<string, number>): TrialGoal[] {
  const ph = p.phases[index] as PhaseDef;
  const spare = new Map(labels);
  return ph.trials
    .filter((t) => t.count > 0)
    .map((trial) => {
      // By hand, a shock that comes before the tone is a trial of its own, so the tone ends with nothing.
      const backward = ph.backwardGapS !== undefined && trial.cues.length > 0;
      const label = trialLabel(backward ? { ...trial, us: false } : trial);
      const done = Math.min(trial.count, spare.get(label) ?? 0);
      spare.set(label, (spare.get(label) ?? 0) - done);
      return { trial, label, how: describeTrial(p, ph, trial), done };
    });
}

export function describeTrial(p: PavlovianProtocol, ph: PhaseDef, t: TrialTypeDef): string {
  const name = (id: string) => p.stimuli.find((s) => s.id === id)?.label ?? id;
  const us = usKindOf(p) === 'food' ? 'comida' : p.drug ? 'inyección de morfina' : 'choque';
  const size = t.usMagnitude && t.usMagnitude !== 1 ? ` (intensidad ${t.usMagnitude})` : '';
  const s = `${ph.csDurationS} s`;
  if (t.prime) {
    const { prime, ...rest } = t;
    return `${prime.cues.map(name).join(' + ')} sola ${s}; ${prime.gapS} s después, ${describeTrial(p, ph, rest)}`;
  }
  if (t.cues.length === 0) return t.us ? `${us}${size} sin ningún estímulo` : `la caja sola, ${ph.csDurationS + ph.itiMeanS} s`;
  const cues = t.cues.map(name).join(' + ');
  if (t.then?.length) return `${cues} ${s} y, al apagarse, ${t.then.map(name).join(' + ')} ${s}${t.us ? `, con ${us}${size} al final` : ''}`;
  if (!t.us) return `${cues} ${s}, sin ${us}`;
  if (ph.backwardGapS !== undefined) return `primero ${us}${size} y ${ph.backwardGapS > 0 ? `${ph.backwardGapS} s después de terminar` : 'al terminar'}, ${cues} ${s}`;
  if (ph.traceIntervalS) return `${cues} ${s}, y ${us}${size} ${ph.traceIntervalS} s después de apagarse`;
  return `${cues} ${s}, con ${us}${size} al final`;
}

/** The trials left in a phase, evenly mixed when the phase mixes them. */
export function remainingProgram(p: PavlovianProtocol, index: number, labels: ReadonlyMap<string, number>): ProgramTrial[] {
  const ph = p.phases[index] as PhaseDef;
  const list = goals(p, index, labels).flatMap((g, i) => {
    const n = g.trial.count - g.done;
    return Array.from({ length: n }, (_, k) => ({ at: ph.order === 'random' ? (k + 0.5 + 0.01 * i) / n : i, trial: g.trial }));
  });
  // A trial with a priming presentation (fig. 4.11) is two: the prime alone, then the trial after the gap.
  return list
    .sort((a, b) => a.at - b.at)
    .flatMap(({ trial: t }) =>
      t.prime
        ? [programTrial(p, ph, { cues: t.prime.cues, us: false, count: 1 }), programTrial(p, ph, t, t.prime.gapS)]
        : [programTrial(p, ph, t)],
    );
}
