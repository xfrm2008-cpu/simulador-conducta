/**
 * Impulsiveness and self-control (Bouton, 2016, ch. 7, pp. 266-271): discrete
 * trials in which the rat chooses between a small, sooner reward (one lever)
 * and a large, later reward (the other lever).
 *
 * Model:
 * - The value of a reward of m pellets delivered D seconds after the choice
 *   is discounted hyperbolically, V = m / (1 + k·D) (Mazur, 1987; fig. 7.12).
 *   k is the rat's discount rate (steeper = more impulsive).
 * - The rat learns the value of each lever from the rewards it gets after
 *   pressing it: Q ← Q + a·(V − Q). The first outcome sets Q directly.
 * - On a free-choice trial it presses the large-reward lever with probability
 *   Q1^s / (Q0^s + Q1^s) (a sharpened matching rule; s = sensitivity).
 * - Each block starts with forced trials, alternating sides, so the rat
 *   samples both outcomes, as in Green et al. (1981).
 * - The Ainslie-Rachlin preference reversal (fig. 7.13-7.14) follows: adding
 *   the same delay to both rewards makes the large one relatively more
 *   valuable.
 *
 * Determinism: all randomness uses the seeded Rng. Parameters and sources:
 * docs/parametros.md.
 */
import { secondsToTicks, TICK_MS, type Steppable } from './fixedStep';
import type { BehaviorSnapshot, RatActivity } from './ratBehavior';
import { PRESS_DISPLAY_S } from './ratBehavior';
import { Rng } from './rng';
import { Thresholds } from './steady';

export type Lever = 0 | 1;

export interface DelayOption {
  /** Pellets. */
  magnitude: number;
  /** Seconds from the choice to the pellets. */
  delayS: number;
}

export interface DelayChoicePhaseDef {
  /** Spanish name shown in the UI. */
  name: string;
  /** Free-choice trials in the block (forced trials come on top). */
  trials: number;
  /** Left lever: usually the small, sooner reward; right lever: the large, later one. */
  options: [DelayOption, DelayOption];
  /** Forced trials at the start of the block (alternating levers). Default 4. */
  forcedTrials?: number;
  /** Interval between the end of eating and the next trial (s). Default 20. */
  itiS?: number;
}

export interface DelayChoiceParams {
  /** Hyperbolic discount rate k (per second of delay). */
  delayDiscount: number;
  /** Sharpness of choice between the learned values. */
  sensitivity: number;
  /** Learning rate of the lever values. */
  valueLearningRate: number;
  /** Time spent eating each pellet (s). */
  eatPerPelletS: number;
}

export const DEFAULT_DELAY_CHOICE_PARAMS: DelayChoiceParams = {
  delayDiscount: 1,
  sensitivity: 4,
  valueLearningRate: 0.3,
  eatPerPelletS: 1.5,
};

export interface DelayChoiceProtocol {
  version: 1;
  kind: 'delay-choice';
  name: string;
  description?: string;
  params: DelayChoiceParams;
  phases: DelayChoicePhaseDef[];
}

export interface DelayChoiceTrial {
  /** 1-based trial number in the session. */
  trial: number;
  phaseIndex: number;
  phaseName: string;
  forced: boolean;
  /** Lever pressed: 0 = left, 1 = right. */
  choice: Lever;
  latencyS: number;
  /** Learned values of the two levers after the outcome. */
  values: [number, number];
}

export interface DelayChoiceSnapshot {
  kind: 'delay-choice';
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  options: [DelayOption, DelayOption];
  /** What the trial is doing now. */
  state: 'iti' | 'choose' | 'delay' | 'eat';
  /** Lever pressed in this trial (or the last one). */
  side: Lever;
  /** Levers available now (both on free trials, one on forced trials, none otherwise). */
  available: Lever[];
  values: [number, number];
  activeCues: string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
}

export type DelayChoiceEvent =
  | { type: 'phase_start'; tick: number; phaseIndex: number; name: string }
  | { type: 'choice_trial'; tick: number; record: DelayChoiceTrial }
  | { type: 'session_end'; tick: number };

/** Mean choice latency once the levers come out (s). */
const MEAN_LATENCY_S = 2;

export function discountedValue(o: DelayOption, k: number): number {
  return o.magnitude / (1 + k * o.delayS);
}

export function validateDelayChoiceProtocol(p: DelayChoiceProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== 'delay-choice') fail('versión o tipo de protocolo no soportado');
  const k = { ...DEFAULT_DELAY_CHOICE_PARAMS, ...p.params };
  if (!(k.delayDiscount >= 0 && k.delayDiscount <= 20)) fail('la tasa de descuento debe estar entre 0 y 20 por segundo');
  if (!(k.sensitivity > 0 && k.sensitivity <= 10)) fail('la sensibilidad debe estar entre 0 y 10');
  if (!(k.valueLearningRate > 0 && k.valueLearningRate <= 1)) fail('la tasa de aprendizaje debe estar entre 0 y 1');
  if (!(k.eatPerPelletS > 0)) fail('el tiempo de consumo debe ser mayor que 0');
  if (p.phases.length === 0) fail('debe tener al menos una fase');
  for (const ph of p.phases) {
    if (!(Number.isInteger(ph.trials) && ph.trials >= ((ph.forcedTrials ?? 0) > 0 ? 0 : 1))) fail(`el número de ensayos de "${ph.name}" debe ser un entero ≥ 1`);
    if (!(Number.isInteger(ph.forcedTrials ?? 4) && (ph.forcedTrials ?? 4) >= 0)) fail(`los ensayos forzados de "${ph.name}" deben ser un entero ≥ 0`);
    if (!((ph.itiS ?? 20) >= 0)) fail(`el intervalo entre ensayos de "${ph.name}" no puede ser negativo`);
    for (const o of ph.options) {
      if (!(o.magnitude > 0)) fail(`las bolitas de cada opción en "${ph.name}" deben ser más de 0`);
      if (!(o.delayS >= 0)) fail(`la demora de cada opción en "${ph.name}" no puede ser negativa`);
    }
  }
}

export class DelayChoiceSession implements Steppable {
  readonly protocol: DelayChoiceProtocol;
  readonly seed: number;
  private readonly rng: Rng;
  /** Momentary thresholds of the decisions (see steady.ts). */
  private readonly thresholds: Thresholds;
  private readonly p: DelayChoiceParams;

  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  private readonly trials: DelayChoiceTrial[] = [];
  private events: DelayChoiceEvent[] = [];

  private tick = 0;
  private phaseIdx = 0;
  private finished = false;
  private trialInPhase = 0;
  private state: DelayChoiceSnapshot['state'] = 'iti';
  /** Tick at which the current state ends (ITI, choice latency, delay or eating). */
  private stateEnd = 0;
  private side: Lever = 0;
  private forcedSide: Lever | null = null;
  private choiceTick = 0;
  private pressShownUntil = -1;
  private readonly q: [number, number] = [0, 0];
  private readonly sampled: [boolean, boolean] = [false, false];

  constructor(protocol: DelayChoiceProtocol, seed: number) {
    validateDelayChoiceProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.p = { ...DEFAULT_DELAY_CHOICE_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.thresholds = new Thresholds(this.rng);
    this.enterPhase(0);
  }

  get done(): boolean {
    return this.finished;
  }

  get trialLog(): readonly DelayChoiceTrial[] {
    return this.trials;
  }

  drainEvents(): DelayChoiceEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private get phase(): DelayChoicePhaseDef {
    return this.protocol.phases[this.phaseIdx] as DelayChoicePhaseDef;
  }

  private get forcedCount(): number {
    return this.phase.forcedTrials ?? 4;
  }

  /** Probability of choosing the right lever on a free trial. */
  pRight(): number {
    const s = this.p.sensitivity;
    const l = Math.max(1e-6, this.q[0]) ** s;
    const r = Math.max(1e-6, this.q[1]) ** s;
    return r / (l + r);
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    if (this.tick < this.stateEnd) return;
    switch (this.state) {
      case 'iti':
        this.startTrial();
        break;
      case 'choose':
        this.press();
        break;
      case 'delay':
        this.deliver();
        break;
      case 'eat':
        this.endTrial();
        break;
    }
  }

  private startTrial(): void {
    const forced = this.trialInPhase < this.forcedCount;
    this.forcedSide = forced ? ((this.trialInPhase % 2) as Lever) : null;
    this.state = 'choose';
    this.stateEnd = this.tick + Math.max(1, secondsToTicks(0.3 + this.rng.exponential(MEAN_LATENCY_S - 0.3)));
    this.choiceTick = this.tick;
  }

  private press(): void {
    this.side = this.forcedSide ?? (this.thresholds.passes(this.pRight()) ? 1 : 0);
    this.pressTicks.push(this.tick);
    this.pressShownUntil = this.tick + secondsToTicks(PRESS_DISPLAY_S);
    this.state = 'delay';
    this.stateEnd = this.tick + Math.max(1, secondsToTicks(this.phase.options[this.side].delayS));
    this.latencyS = ((this.tick - this.choiceTick) * TICK_MS) / 1000;
  }

  private latencyS = 0;

  private deliver(): void {
    const option = this.phase.options[this.side];
    this.reinforcerTicks.push(this.tick);
    const v = discountedValue(option, this.p.delayDiscount);
    if (!this.sampled[this.side]) {
      this.q[this.side] = v;
      this.sampled[this.side] = true;
    } else {
      this.q[this.side] += this.p.valueLearningRate * (v - this.q[this.side]);
    }
    this.state = 'eat';
    this.stateEnd = this.tick + secondsToTicks(this.p.eatPerPelletS * option.magnitude);
  }

  private endTrial(): void {
    const record: DelayChoiceTrial = {
      trial: this.trials.length + 1,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      forced: this.forcedSide !== null,
      choice: this.side,
      latencyS: this.latencyS,
      values: [this.q[0], this.q[1]],
    };
    this.trials.push(record);
    this.events.push({ type: 'choice_trial', tick: this.tick, record });
    this.trialInPhase++;
    if (this.trialInPhase >= this.forcedCount + this.phase.trials) {
      if (this.phaseIdx + 1 < this.protocol.phases.length) {
        this.enterPhase(this.phaseIdx + 1);
        return;
      }
      this.finished = true;
      this.events.push({ type: 'session_end', tick: this.tick });
      return;
    }
    this.state = 'iti';
    this.stateEnd = this.tick + secondsToTicks(this.phase.itiS ?? 20);
  }

  private enterPhase(index: number): void {
    this.phaseIdx = index;
    this.trialInPhase = 0;
    // A new pair of outcomes: the rat samples both levers again.
    this.sampled[0] = false;
    this.sampled[1] = false;
    this.events.push({ type: 'phase_start', tick: this.tick, phaseIndex: index, name: this.phase.name });
    this.state = 'iti';
    this.stateEnd = this.tick + secondsToTicks(this.phase.itiS ?? 20);
  }

  private activity(): RatActivity {
    if (this.state === 'eat') return 'eat';
    if (this.tick < this.pressShownUntil) return 'press';
    return 'explore';
  }

  snapshot(): DelayChoiceSnapshot {
    const available: Lever[] = this.state !== 'choose' ? [] : this.forcedSide === null ? [0, 1] : [this.forcedSide];
    return {
      kind: 'delay-choice',
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      options: this.phase.options,
      state: this.state,
      side: this.side,
      available,
      values: [this.q[0], this.q[1]],
      activeCues: [],
      usOn: false,
      rat: { activity: this.activity(), presses: this.pressTicks.length, pellets: this.reinforcerTicks.length, fear: 0 },
    };
  }
}
