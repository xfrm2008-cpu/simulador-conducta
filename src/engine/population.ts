/**
 * Groups of subjects. An experiment runs either with one animal per group (as
 * always) or with GROUP_SIZE animals per group, each one an independent
 * session of the same protocol.
 *
 * With one shared set of parameters every animal would learn exactly the same
 * V, and only the response layer would differ. Real groups are not clones, so
 * each animal gets two stable traits, how fast it learns and how active it is,
 * that multiply the parameters of its protocol. Both have mean 1, so the group
 * mean stays where the models put it. Values and reasons: docs/parametros.md,
 * "Grupos de sujetos".
 */
import { isAversive, isCategory, isChoice, isDelayChoice, isDmts, isDrink, isEconomy, isRegulation, isMaze, isGeneralization, isHabituation, isOperant, isPeriodic, isPit, isShaping, isTiming, type AnyProtocol } from './templates';
import type { OperantParams } from './operantSession';
import { Rng } from './rng';

/** Animals per group when an experiment runs with several subjects. */
export const GROUP_SIZE = 30;

/** Coefficient of variation of each trait between animals. */
export const TRAIT_CV = 0.15;

export interface Traits {
  /** Multiplies salience and learning rates. */
  learning: number;
  /** Multiplies response rates (presses, pecks, licks, entries, startle). */
  activity: number;
}

/** The animal of the single-subject mode, exactly as the protocol says. */
export const TYPICAL: Traits = { learning: 1, activity: 1 };

/** Seed of one animal. Animal 0 has the group's own seed: it is the single-subject animal. */
export function subjectSeed(groupSeed: number, subject: number): number {
  return (Math.trunc(groupSeed) + Math.imul(subject, 0x85ebca6b)) | 0;
}

/** Log-normal traits with mean 1, limited to ±2.5 SD so that no animal is absurd. */
export function individualTraits(seed: number): Traits {
  // Another stream than the session's own, which starts from the same seed.
  const rng = new Rng(seed ^ 0x5bd1e995);
  const sd = Math.sqrt(Math.log(1 + TRAIT_CV ** 2));
  const draw = () => {
    const z = Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
    return Math.exp(sd * Math.max(-2.5, Math.min(2.5, z)) - (sd * sd) / 2);
  };
  return { learning: draw(), activity: draw() };
}

/**
 * A proportion (salience, learning rate, probability) for this animal. It
 * equals rate × trait for small rates and never passes 1, so one-trial
 * learning (rate 1) stays one-trial learning in every animal.
 */
export const scaled = (rate: number, trait: number) => (rate >= 1 ? rate : 1 - (1 - rate) ** trait);

/** Copy of a protocol with the parameters of one animal. The procedure itself never changes. */
export function individualize<P extends AnyProtocol>(protocol: P, traits: Traits): P {
  const { learning: L, activity: A } = traits;
  const q: AnyProtocol = structuredClone(protocol);
  const operant = (p: OperantParams) => {
    p.ratioRatePerMin *= A;
    p.intervalRatePerMin *= A;
    p.reinforcedRate = scaled(p.reinforcedRate, L);
    p.extinctionRate = scaled(p.extinctionRate, L);
  };
  if (isOperant(q) || isChoice(q)) operant(q.params);
  else if (isShaping(q)) q.params.learningRate *= L;
  else if (isDelayChoice(q)) q.params.valueLearningRate = scaled(q.params.valueLearningRate, L);
  else if (isAversive(q)) {
    const p = q.params;
    p.pressRatePerMin *= A;
    p.avoidanceLearningRate = scaled(p.avoidanceLearningRate, L);
    p.escapeLearningRate = scaled(p.escapeLearningRate, L);
    p.fearLearningRate = scaled(p.fearLearningRate, L);
    p.fearExtinctionRate = scaled(p.fearExtinctionRate, L);
  } else if (isPeriodic(q)) {
    q.params.terminalRate = scaled(q.params.terminalRate, L);
    q.params.interimRate = scaled(q.params.interimRate, L);
  } else if (isHabituation(q)) {
    const p = q.params;
    p.baseResponse = scaled(p.baseResponse, A);
    p.shortTermRate = scaled(p.shortTermRate, L);
    p.longTermRate = scaled(p.longTermRate, L);
  } else if (isTiming(q)) {
    q.params.highRatePerMin *= A;
    q.params.lowRatePerMin *= A;
    q.params.learningRate = scaled(q.params.learningRate, L);
  } else if (isPit(q)) {
    q.params.leverRatePerMin *= A;
    q.params.pavlovianRate = scaled(q.params.pavlovianRate, L);
    q.params.instrumentalRate = scaled(q.params.instrumentalRate, L);
  } else if (isEconomy(q)) {
    q.params.workRatePerMin *= A;
    // How much each rat wants of both goods.
    q.params.valueScale *= L;
  } else if (isMaze(q)) {
    q.params.mapRate = scaled(q.params.mapRate, L);
    q.params.placeRate = scaled(q.params.placeRate, L);
    q.params.responseRate = scaled(q.params.responseRate, L);
    q.params.speed *= A;
  } else if (isRegulation(q)) {
    // Each rat's bliss point already varies with its seed (regulationSession.ts).
  } else if (isDrink(q)) {
    q.params.baseLicksPerMin *= A;
    for (const c of q.cues) c.alpha = scaled(c.alpha, L);
  } else if (isGeneralization(q)) {
    q.params.maxPecksPerMin *= A;
    q.params.beta = scaled(q.params.beta, L);
  } else if (isDmts(q)) q.params.decayS *= L;
  else if (isCategory(q)) q.params.learningRate = scaled(q.params.learningRate, L);
  else {
    for (const s of q.stimuli) s.alpha = scaled(s.alpha, L);
    q.context.alpha = scaled(q.context.alpha, L);
    if (q.baseline) q.baseline.pressRatePerMin *= A;
    if (q.goalTracking) {
      q.goalTracking.baseEntriesPerMin *= A;
      q.goalTracking.gainEntriesPerMin *= A;
    }
    if (q.behaviorSystem) {
      q.behaviorSystem.baseCrossingsPerMin *= A;
      q.behaviorSystem.gainCrossingsPerMin *= A;
    }
    if (q.signTracking) q.signTracking.maxPecksPerMin *= A;
  }
  return q as P;
}

/**
 * Protocol of animal `subject` of a group. In hand shaping the student trains
 * animal 0; the others cannot be trained by the same clicks (a pellet must
 * follow what each rat is doing), so the automatic trainer shapes them.
 */
export function subjectProtocol<P extends AnyProtocol>(protocol: P, subject: number, seed: number): P {
  if (subject === 0) return protocol;
  const q = individualize(protocol, individualTraits(seed));
  if (isShaping(q) && q.trainer === 'manual') q.trainer = 'auto';
  return q;
}

export interface Summary {
  mean: number;
  /** Standard error of the mean; 0 with a single value. */
  sem: number;
  n: number;
}

/** Mean and standard error of the values present (null = that animal has no value). */
export function summarize(values: readonly (number | null | undefined)[]): Summary | null {
  let n = 0;
  let mean = 0;
  let ss = 0;
  for (const v of values) {
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    n++;
    const d = v - mean;
    mean += d / n;
    ss += d * (v - mean);
  }
  if (n === 0) return null;
  return { mean, sem: n > 1 ? Math.sqrt(ss / (n - 1) / n) : 0, n };
}
