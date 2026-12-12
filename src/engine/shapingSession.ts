/**
 * Shaping by successive approximations (Bouton, 2016, pp. 52-54, fig. 2.7).
 *
 * The rat's behaviour is a sequence of short bouts, each drawn from a ladder
 * of response classes that get closer and closer to a lever press:
 *
 *   0 far from the lever · 1 near the lever · 2 sniffing the lever ·
 *   3 rearing in front of the lever · 4 hovering over / touching the lever ·
 *   5 pressing the lever
 *
 * A bout of class i is chosen with probability proportional to its strength
 * w_i. When the student delivers a pellet, the class being performed (or the
 * one that just ended, if the pellet comes within a short grace period) gains
 * strength, and so do its neighbours: "induction", the response generalising
 * to nearby values (p. 53). Classes that are not reinforced drift back toward
 * their initial strength (extinction). Once pressing is strong, presses also
 * earn pellets automatically (CRF), as in the book's description.
 *
 * Reinforcement can come from the student (the "Dar bolita" button, sent as a
 * command) or from an automatic trainer that raises its criterion after a few
 * reinforcers at each step, which also makes the procedure testable.
 *
 * Determinism: behaviour uses the seeded Rng; manual pellets are external
 * input, so a manual session is reproducible only given the same clicks.
 */
import { secondsToTicks, TICK_MS, type Steppable } from './fixedStep';
import type { BehaviorSnapshot, RatActivity } from './ratBehavior';
import { Rng } from './rng';

export const SHAPING_CLASSES = ['far', 'near', 'sniff', 'rear', 'touch', 'press'] as const;
export type ShapingClass = (typeof SHAPING_CLASSES)[number];

export const SHAPING_LABEL: Record<ShapingClass, string> = {
  far: 'lejos de la palanca',
  near: 'cerca de la palanca',
  sniff: 'olfateando la palanca',
  rear: 'erguida frente a la palanca',
  touch: 'sobre la palanca, tocándola',
  press: 'presionando la palanca',
};

const ACTIVITY_OF: Record<ShapingClass, RatActivity> = {
  far: 'explore',
  near: 'approach',
  sniff: 'sniff',
  rear: 'rear',
  touch: 'touch',
  press: 'press',
};

export interface ShapingParams {
  /** Initial strength of each class (operant level). */
  initialWeights: number[];
  /** Mean bout length (s). */
  boutS: number;
  /** Strength added to the reinforced class. */
  learningRate: number;
  /** Fraction of that gain that spreads to the next / previous class (induction). */
  inductionUp: number;
  inductionDown: number;
  /** Per-bout drift of every class back to its initial strength (extinction). */
  extinctionRate: number;
  /** A pellet up to this long after a bout ends still reinforces that bout (s). */
  graceS: number;
  eatDurationS: number;
  /** Presses earn pellets automatically (CRF) once the press class has this share of behaviour. */
  autoCrfShare: number;
}

export interface ShapingProtocol {
  version: 1;
  kind: 'shaping';
  name: string;
  durationS: number;
  /** 'manual': only the student's clicks; 'auto': the built-in trainer; 'none': no reinforcement (control). */
  trainer: 'manual' | 'auto' | 'none';
  params: ShapingParams;
}

export const DEFAULT_SHAPING_PARAMS: ShapingParams = {
  initialWeights: [6, 3, 1.5, 0.6, 0.2, 0.05],
  boutS: 2,
  learningRate: 1.2,
  inductionUp: 0.5,
  inductionDown: 0.3,
  extinctionRate: 0.01,
  graceS: 1,
  eatDurationS: 3,
  autoCrfShare: 0.15,
};

/** Automatic trainer: reinforcers needed at each criterion before raising it. */
const AUTO_STEP_REINFORCERS = 4;

export function validateShapingProtocol(p: ShapingProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== 'shaping') fail('versión o tipo de protocolo no soportado');
  if (!(p.durationS > 0)) fail('la duración debe ser mayor que 0');
  if (!['manual', 'auto', 'none'].includes(p.trainer)) fail('modo de reforzamiento desconocido');
  const k = p.params;
  if (k.initialWeights.length !== SHAPING_CLASSES.length || k.initialWeights.some((w) => !(w > 0))) {
    fail(`se necesitan ${SHAPING_CLASSES.length} fuerzas iniciales positivas`);
  }
  if (!(k.boutS > 0) || !(k.eatDurationS > 0)) fail('las duraciones deben ser mayores que 0');
  if (!(k.learningRate >= 0) || !(k.inductionUp >= 0) || !(k.inductionDown >= 0)) fail('las tasas no pueden ser negativas');
  if (!(k.extinctionRate >= 0 && k.extinctionRate < 1)) fail('la tasa de extinción debe estar entre 0 y 1');
}

export interface ShapingMinute {
  minute: number;
  presses: number;
  reinforcers: number;
  /** Bouts of each class during the minute (the distribution of fig. 2.7). */
  bouts: number[];
}

export interface ShapingSnapshot {
  kind: 'shaping';
  tick: number;
  timeS: number;
  done: boolean;
  activeCues: string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
  behavior: ShapingClass;
  /** Share of each class in the current distribution (normalised strengths). */
  distribution: number[];
  reinforcers: number;
  /** Automatic trainer criterion (index into SHAPING_CLASSES), or null. */
  criterion: number | null;
  autoCrf: boolean;
}

export type ShapingEvent = { type: 'minute'; tick: number; record: ShapingMinute } | { type: 'session_end'; tick: number };

const TICKS_PER_MIN = (60 * 1000) / TICK_MS;
const PRESS = SHAPING_CLASSES.length - 1;

export class ShapingSession implements Steppable {
  readonly protocol: ShapingProtocol;
  private readonly rng: Rng;
  private readonly p: ShapingParams;
  private readonly endTick: number;
  private readonly weights: number[];

  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  private readonly minutes: ShapingMinute[] = [];
  private events: ShapingEvent[] = [];

  private tick = 0;
  private finished = false;
  private current = 0;
  private previous = 0;
  private boutEndTick = 0;
  private previousEndTick = -Infinity;
  private eatUntil = -1;
  private criterion: number;
  private atCriterion = 0;
  private minutePresses = 0;
  private minuteReinforcers = 0;
  private minuteBouts: number[];
  private pendingPellet = false;

  constructor(protocol: ShapingProtocol, seed: number) {
    validateShapingProtocol(protocol);
    this.protocol = protocol;
    this.p = protocol.params;
    this.rng = new Rng(seed);
    this.endTick = secondsToTicks(protocol.durationS);
    this.weights = [...this.p.initialWeights];
    this.criterion = 1;
    this.minuteBouts = new Array<number>(SHAPING_CLASSES.length).fill(0);
    this.startBout();
  }

  get done(): boolean {
    return this.finished;
  }

  get minuteLog(): readonly ShapingMinute[] {
    return this.minutes;
  }

  drainEvents(): ShapingEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  /** The student pressed "Dar bolita". Applied on the next tick. */
  deliverPellet(): void {
    if (!this.finished) this.pendingPellet = true;
  }

  /** Normalised strengths: the current distribution of behaviour. */
  distribution(): number[] {
    const total = this.weights.reduce((a, b) => a + b, 0);
    return this.weights.map((w) => w / total);
  }

  get autoCrf(): boolean {
    return (this.distribution()[PRESS] as number) >= this.p.autoCrfShare;
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    const eating = this.tick < this.eatUntil;

    if (!eating && this.tick >= this.boutEndTick) this.startBout();

    if (this.pendingPellet) {
      this.pendingPellet = false;
      this.pellet(this.reinforcedClass());
    } else if (!eating && this.protocol.trainer === 'auto' && this.current >= this.criterion && this.isBoutStart()) {
      this.pellet(this.current);
      if (++this.atCriterion >= AUTO_STEP_REINFORCERS && this.criterion < PRESS) {
        this.criterion++;
        this.atCriterion = 0;
      }
    }

    if (this.tick % TICKS_PER_MIN === 0 || (this.tick >= this.endTick && this.tick % TICKS_PER_MIN !== 0)) this.closeMinute();
    if (this.tick >= this.endTick) {
      this.finished = true;
      this.events.push({ type: 'session_end', tick: this.tick });
    }
  }

  snapshot(): ShapingSnapshot {
    const eating = this.tick < this.eatUntil;
    const behavior = SHAPING_CLASSES[this.current] as ShapingClass;
    return {
      kind: 'shaping',
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      activeCues: [],
      usOn: false,
      rat: {
        activity: eating ? 'eat' : ACTIVITY_OF[behavior],
        presses: this.pressTicks.length,
        pellets: this.reinforcerTicks.length,
        fear: 0,
      },
      behavior,
      distribution: this.distribution(),
      reinforcers: this.reinforcerTicks.length,
      criterion: this.protocol.trainer === 'auto' ? this.criterion : null,
      autoCrf: this.autoCrf,
    };
  }

  private isBoutStart(): boolean {
    return this.boutStartTick === this.tick;
  }

  private boutStartTick = 0;

  private startBout(): void {
    // Extinction: every class drifts back toward its operant level.
    for (let i = 0; i < this.weights.length; i++) {
      const w0 = this.p.initialWeights[i] as number;
      this.weights[i] = (this.weights[i] as number) + this.p.extinctionRate * (w0 - (this.weights[i] as number));
    }
    this.previous = this.current;
    this.previousEndTick = this.tick;
    const dist = this.distribution();
    let u = this.rng.next();
    let k = 0;
    while (k < dist.length - 1 && u >= (dist[k] as number)) u -= dist[k++] as number;
    this.current = k;
    this.boutStartTick = this.tick;
    this.boutEndTick = this.tick + secondsToTicks(this.rng.exponential(this.p.boutS) + 0.5);
    this.minuteBouts[k] = (this.minuteBouts[k] as number) + 1;
    if (k === PRESS) {
      this.pressTicks.push(this.tick);
      this.minutePresses++;
      // Once pressing is established the apparatus reinforces it by itself (CRF).
      if (this.protocol.trainer !== 'none' && this.autoCrf) this.pellet(PRESS);
    }
  }

  /** Bout that a manual pellet reinforces: the current one, or the one that just ended (grace period). */
  private reinforcedClass(): number {
    const sinceSwitch = ((this.tick - this.previousEndTick) * TICK_MS) / 1000;
    return sinceSwitch < this.p.graceS && this.previous > this.current ? this.previous : this.current;
  }

  private pellet(k: number): void {
    if (this.tick < this.eatUntil) return; // still eating: the extra pellet is wasted
    const gain = this.p.learningRate;
    this.weights[k] = (this.weights[k] as number) + gain;
    if (k + 1 < this.weights.length) this.weights[k + 1] = (this.weights[k + 1] as number) + gain * this.p.inductionUp;
    if (k > 0) this.weights[k - 1] = (this.weights[k - 1] as number) + gain * this.p.inductionDown;
    this.reinforcerTicks.push(this.tick);
    this.minuteReinforcers++;
    this.eatUntil = this.tick + secondsToTicks(this.p.eatDurationS);
    this.boutEndTick = this.eatUntil; // a new bout starts after eating
  }

  private closeMinute(): void {
    const record: ShapingMinute = {
      minute: this.minutes.length + 1,
      presses: this.minutePresses,
      reinforcers: this.minuteReinforcers,
      bouts: this.minuteBouts,
    };
    this.minutes.push(record);
    this.events.push({ type: 'minute', tick: this.tick, record });
    this.minutePresses = 0;
    this.minuteReinforcers = 0;
    this.minuteBouts = new Array<number>(SHAPING_CLASSES.length).fill(0);
  }
}
