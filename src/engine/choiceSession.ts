/**
 * Choice between two levers on concurrent schedules (Bouton, 2016, ch. 7,
 * pp. 260-264). Each lever has its own schedule (VI, VR, FR, FI, CRF or
 * extinction) and both run at the same time: an interval schedule keeps its
 * reinforcer waiting until the rat collects it.
 *
 * The response model, like the single-lever one, is descriptive:
 * - The rat presses at a rate set by its response strength (law of effect),
 *   the ratio/interval class of the schedules and hunger.
 * - The rat works in bouts on one lever; each time it chooses again, it
 *   picks the left lever with probability
 *     p = rL^s / (rL^s + rR^s),
 *   where rL and rR are the rat's running estimates of the reinforcers it has
 *   obtained on each side per minute, and s the sensitivity to reinforcement
 *   (the generalized matching law; s = 1 is strict matching, s < 1
 *   undermatching, Baum, 1974). The estimates decay with time, so the rat
 *   tracks changes in the schedules.
 * - Because p depends on *obtained* reinforcers, matching on concurrent VI VI
 *   and near-exclusive preference for the richer lever on concurrent VR VR
 *   (Herrnstein & Loveland, 1975) both emerge from the same rule.
 * - Changeover delay (COD): a reinforcer is not delivered for a press made
 *   less than COD seconds after switching levers, as in Herrnstein's (1961)
 *   procedure; it waits for a later press.
 *
 * Determinism: all randomness uses the seeded Rng. Parameters and sources:
 * docs/parametros.md.
 */
import { secondsToTicks, TICK_MS, type Steppable } from './fixedStep';
import { DEFAULT_OPERANT_PARAMS, scheduleLabel, type OperantParams, type ScheduleDef } from './operantSession';
import type { StimulusDef } from './protocol';
import type { BehaviorSnapshot, RatActivity } from './ratBehavior';
import { PRESS_DISPLAY_S } from './ratBehavior';
import { PunishmentLearner, punishmentError, type PunishmentDef } from './punishment';
import { actionValueFactor } from './habit';
import { Rng } from './rng';
import { Pacer, Thresholds } from './steady';

export type Side = 0 | 1;
export const SIDE_LABEL = ['izquierda', 'derecha'] as const;

export interface ChoicePhaseDef {
  name: string;
  /** Schedules of the left [0] and right [1] levers (no MULT). */
  schedules: [ScheduleDef, ScheduleDef];
  durationS: number;
  /** Changeover delay (s). Default 2. */
  changeoverDelayS?: number;
  /** Punishment of the presses on one lever (Bolles et al., 1980; ch. 10, pp. 442-445). */
  punishment?: PunishmentDef & { side: Side };
  /**
   * Current value of each lever's reinforcer (each lever earns a different
   * outcome; 1 = as in training, near 0 = devalued). Default [1, 1].
   */
  outcomeValues?: [number, number];
  /**
   * Discriminative stimuli that say which lever earns which outcome (S-(R-O);
   * Colwill and Rescorla, 1990b; fig. 10.22). The components alternate, each
   * `componentS` long (a multiple of 60 s, so that each minute has one).
   * `outcomes[i]` is the outcome that lever i earns in that component; then
   * `outcomeValues` is indexed by outcome, not by lever.
   */
  signals?: { componentS: number; components: ChoiceSignal[] };
}

export type ChoiceOutcome = 0 | 1;
export const CHOICE_OUTCOME_LABEL = ['bolitas', 'agua azucarada'] as const;

export interface ChoiceSignal {
  /** Id of a stimulus of the protocol (`stimuli`). */
  stimulus: string;
  outcomes: [ChoiceOutcome, ChoiceOutcome];
}

export interface ChoiceParams {
  /** Sensitivity s of the generalized matching law. */
  sensitivity: number;
  /** Time constant (s) of the rat's estimate of the reinforcers obtained on each side. */
  memoryS: number;
}

export interface ChoiceProtocol {
  version: 1;
  kind: 'choice';
  name: string;
  description?: string;
  params: OperantParams & ChoiceParams;
  phases: ChoicePhaseDef[];
  /** Stimuli of the box, for the signals of the phases. */
  stimuli?: StimulusDef[];
}

export const DEFAULT_CHOICE_PARAMS: ChoiceParams = {
  sensitivity: 0.85,
  memoryS: 600,
};

/** One row per minute, split by lever. */
export interface ChoiceMinute {
  minute: number;
  phaseIndex: number;
  phaseName: string;
  pressesBySide: [number, number];
  reinforcersBySide: [number, number];
  /** Punishment: shocks received during the minute. */
  shocks?: number;
  /** Signal on during the minute (S-(R-O)). */
  stimulus?: string;
  /** Only when a change of phase cut the minute short: how long it lasted (s). */
  seconds?: number;
}

export interface ChoiceSnapshot {
  kind: 'choice';
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  /** Labels of the two schedules in force. */
  schedules: [string, string];
  activeCues: string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
  /** Lever the rat is working on now. */
  side: Side;
  /** Probability that the next press goes to the left lever. */
  pLeft: number;
  strength: number;
  /** Punishment: shocks so far, context fear (S-O) and response-shock association of each lever (R-O). */
  shocks?: number;
  punishment?: { fear: number; ro: [number, number] };
}

export type ChoiceEvent =
  | { type: 'phase_start'; tick: number; phaseIndex: number; name: string }
  | { type: 'minute'; tick: number; record: ChoiceMinute }
  | { type: 'session_end'; tick: number };

const TICKS_PER_MIN = (60 * 1000) / TICK_MS;
/** The rat never stops sampling a lever completely. */
const MIN_SIDE_P = 0.05;
/**
 * Probability that a press stays on the current lever without a new choice
 * (mean bout of 1 / (1 − 0.8) = 5 presses). Bouts longer than the changeover
 * delay let the rat collect the reinforcers that wait on the leaner lever.
 */
const BOUT_STAY = 0.8;

export function validateChoiceProtocol(p: ChoiceProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== 'choice') fail('versión o tipo de protocolo no soportado');
  const k = { ...DEFAULT_OPERANT_PARAMS, ...DEFAULT_CHOICE_PARAMS, ...p.params };
  if (!(k.sensitivity > 0 && k.sensitivity <= 3)) fail('la sensibilidad al reforzamiento debe estar entre 0 y 3');
  if (!(k.memoryS > 0)) fail('la memoria de los reforzadores debe ser mayor que 0 s');
  if (p.phases.length === 0) fail('debe tener al menos una fase');
  for (const ph of p.phases) {
    if (!(ph.durationS > 0)) fail(`la duración de "${ph.name}" debe ser mayor que 0`);
    if (!((ph.changeoverDelayS ?? 2) >= 0)) fail(`la demora de cambio en "${ph.name}" no puede ser negativa`);
    for (const s of ph.schedules) {
      if (s.type === 'MULT') fail(`no se admite un programa múltiple en una palanca ("${ph.name}")`);
      if ((s.type === 'FR' || s.type === 'VR') && !(Number.isInteger(s.value) && (s.value as number) >= 1)) {
        fail(`el valor de ${s.type} en "${ph.name}" debe ser un entero ≥ 1`);
      }
      if ((s.type === 'FI' || s.type === 'VI') && !((s.value ?? 0) > 0)) fail(`el intervalo de ${s.type} en "${ph.name}" debe ser mayor que 0`);
    }
    if (ph.punishment) {
      const err = punishmentError(ph.punishment);
      if (err) fail(`${err} ("${ph.name}")`);
      if (ph.punishment.side !== 0 && ph.punishment.side !== 1) fail(`palanca castigada desconocida en "${ph.name}"`);
    }
    if (ph.outcomeValues && !ph.outcomeValues.every((v) => v >= 0 && v <= 1)) fail(`el valor de los reforzadores en "${ph.name}" debe estar entre 0 y 1`);
    if (ph.signals) {
      const { componentS, components } = ph.signals;
      if (!(componentS >= 60 && componentS % 60 === 0)) fail(`cada componente de "${ph.name}" debe durar un número entero de minutos`);
      if (components.length === 0) fail(`"${ph.name}" debe tener al menos un componente`);
      for (const c of components) {
        if (!(p.stimuli ?? []).some((x) => x.id === c.stimulus)) fail(`el estímulo "${c.stimulus}" de "${ph.name}" no está definido`);
        if (!c.outcomes.every((o) => o === 0 || o === 1)) fail(`resultado desconocido en "${ph.name}"`);
      }
    }
  }
}

export class ChoiceSession implements Steppable {
  readonly protocol: ChoiceProtocol;
  readonly seed: number;
  private readonly rng: Rng;
  /** Pace of the responses (see steady.ts). */
  private readonly pacer: Pacer;
  /** Momentary thresholds of the decisions (see steady.ts). */
  private readonly thresholds: Thresholds;
  private readonly p: OperantParams & ChoiceParams;
  private readonly phaseEnds: number[];

  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  private readonly minutes: ChoiceMinute[] = [];
  private events: ChoiceEvent[] = [];

  private tick = 0;
  private phaseIdx = 0;
  private finished = false;
  private strength: number;
  /** Running estimate of reinforcers per minute obtained on each side. */
  private readonly obtained: [number, number] = [1, 1];
  private side: Side = 0;
  private codUntil = 0;
  /** Per side: tick at which an interval schedule arms, and responses since its last reinforcer. */
  private readonly armTick: [number, number] = [0, 0];
  private readonly requirement: [number, number] = [1, 1];
  private readonly count: [number, number] = [0, 0];
  private readonly lastReinforcer: [number, number] = [0, 0];
  /** Reinforcers earned on each lever so far (habit strength grows with them). */
  private readonly earned: [number, number] = [0, 0];
  private eatUntil = -1;
  private pressShownUntil = -1;
  private minuteStart = 0;
  private minutePresses: [number, number] = [0, 0];
  private minuteReinforcers: [number, number] = [0, 0];
  /** Punishment learning; null when no phase punishes (keeps the random sequence of other protocols). */
  private readonly punisher: PunishmentLearner | null;
  private minuteShocks = 0;
  private phaseStartTick = 0;
  private lastSignal: ChoiceSignal | null = null;

  constructor(protocol: ChoiceProtocol, seed: number) {
    validateChoiceProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.p = { ...DEFAULT_OPERANT_PARAMS, ...DEFAULT_CHOICE_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.pacer = new Pacer(this.rng);
    this.thresholds = new Thresholds(this.rng);
    this.strength = this.p.initialStrength;
    this.punisher = protocol.phases.some((ph) => ph.punishment) ? new PunishmentLearner(2, new Rng(seed ^ 0x5bd1e995)) : null;
    let end = 0;
    this.phaseEnds = protocol.phases.map((ph) => (end += secondsToTicks(ph.durationS)));
    this.enterPhase(0);
  }

  get done(): boolean {
    return this.finished;
  }

  get minuteLog(): readonly ChoiceMinute[] {
    return this.minutes;
  }

  drainEvents(): ChoiceEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private get phase(): ChoicePhaseDef {
    return this.protocol.phases[this.phaseIdx] as ChoicePhaseDef;
  }

  /** Probability that a press goes to the left lever (generalized matching on obtained reinforcers). */
  pLeft(): number {
    const s = this.p.sensitivity;
    // A punished lever loses value in proportion to its response-shock association.
    const l = this.obtained[0] ** s * (this.punisher?.factor(0) ?? 1) * this.valueFactor(0);
    const r = this.obtained[1] ** s * (this.punisher?.factor(1) ?? 1) * this.valueFactor(1);
    return Math.min(1 - MIN_SIDE_P, Math.max(MIN_SIDE_P, l / (l + r)));
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    // Estimates of obtained reinforcement decay with time.
    const decay = Math.exp(-TICK_MS / 1000 / this.p.memoryS);
    this.obtained[0] *= decay;
    this.obtained[1] *= decay;
    if (this.punisher?.step(this.tick)) this.minuteShocks++;
    this.behave();
    if (this.tick % TICKS_PER_MIN === 0) this.closeMinute();
    if (this.tick >= (this.phaseEnds[this.phaseIdx] as number)) {
      if (this.tick % TICKS_PER_MIN !== 0) this.closeMinute();
      if (this.phaseIdx + 1 < this.protocol.phases.length) this.enterPhase(this.phaseIdx + 1);
      else {
        this.finished = true;
        this.events.push({ type: 'session_end', tick: this.tick });
      }
    }
  }

  snapshot(): ChoiceSnapshot {
    return {
      kind: 'choice',
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      schedules: [scheduleLabel(this.phase.schedules[0]), scheduleLabel(this.phase.schedules[1])],
      activeCues: this.signal() ? [(this.signal() as ChoiceSignal).stimulus] : [],
      usOn: this.punisher?.shockOn(this.tick) ?? false,
      rat: { activity: this.activity(), presses: this.pressTicks.length, pellets: this.reinforcerTicks.length, fear: this.punisher?.fear ?? 0 },
      side: this.side,
      pLeft: this.pLeft(),
      strength: this.strength,
      ...(this.punisher
        ? {
            shocks: this.punisher.shocks,
            punishment: { fear: this.punisher.fear, ro: [this.punisher.ro[0] as number, this.punisher.ro[1] as number] as [number, number] },
          }
        : {}),
    };
  }

  private activity(): RatActivity {
    if (this.punisher?.shockOn(this.tick)) return 'shock';
    if (this.tick < this.eatUntil) return 'eat';
    if (this.punisher?.frozen(this.tick)) return 'freeze';
    if (this.tick < this.pressShownUntil) return 'press';
    return 'explore';
  }

  private behave(): void {
    if (this.tick < this.eatUntil) return;
    // Shocked or freezing with fear of the box: no pressing.
    if (this.punisher && (this.punisher.shockOn(this.tick) || this.punisher.frozen(this.tick))) return;
    const ratio = this.phase.schedules.every((s) => s.type === 'FR' || s.type === 'VR');
    const base = ratio ? this.p.ratioRatePerMin : this.p.intervalRatePerMin;
    let rate = Math.max(base * this.strength, base * this.p.operantLevel);
    // Working on a punished lever is slower too.
    if (this.punisher) rate *= this.punisher.factor(this.side);
    // ...and so is working for a devalued outcome.
    rate *= this.valueFactor(this.side);
    if (!this.pacer.advance((rate / 60) * (TICK_MS / 1000))) return;

    // The rat works in bouts: most presses stay on the current lever; now and
    // then it chooses again, with the matching probability.
    // A new signal starts a new choice (S-(R-O)): the bout does not carry over.
    const sig = this.signal();
    const fresh = sig !== this.lastSignal;
    this.lastSignal = sig;
    const side: Side = !fresh && this.rng.chance(BOUT_STAY) ? this.side : this.thresholds.passes(this.pLeft()) ? 0 : 1;
    if (side !== this.side) {
      this.side = side;
      this.codUntil = this.tick + secondsToTicks(this.phase.changeoverDelayS ?? 2);
    }
    this.pressTicks.push(this.tick);
    this.minutePresses[side]++;
    this.count[side]++;
    this.punisher?.respond(this.tick, side, this.phase.punishment?.side ?? 0);
    this.pressShownUntil = this.tick + secondsToTicks(PRESS_DISPLAY_S);
    if (this.tick >= this.codUntil && this.isReinforced(side)) this.reinforce(side);
    // Extinction on both levers: every unpaid press weakens responding (figs. 10.17 and 10.19).
    else if (this.phase.schedules.every((s) => s.type === 'EXT'))
      this.strength -= this.p.extinctionRate * (this.strength - this.p.operantLevel);
  }

  private isReinforced(side: Side): boolean {
    const { type } = this.phase.schedules[side];
    switch (type) {
      case 'CRF':
        return true;
      case 'FR':
      case 'VR':
        return this.count[side] >= this.requirement[side];
      case 'FI':
      case 'VI':
        return this.tick >= this.armTick[side];
      default:
        return false;
    }
  }

  /** Signal in force, if the phase has signals. */
  private signal(): ChoiceSignal | null {
    const sg = this.phase.signals;
    if (!sg) return null;
    const k = Math.floor((this.tick - this.phaseStartTick) / secondsToTicks(sg.componentS));
    return sg.components[k % sg.components.length] as ChoiceSignal;
  }

  /**
   * Devaluation factor of a lever: the current value of the outcome it earns
   * (under the signal in force), weighed against its habit.
   */
  private valueFactor(side: Side): number {
    const sig = this.signal();
    const v = this.phase.outcomeValues?.[sig ? sig.outcomes[side] : side] ?? 1;
    return v === 1 ? 1 : actionValueFactor(v, this.earned[side]);
  }

  private reinforce(side: Side): void {
    this.earned[side]++;
    this.reinforcerTicks.push(this.tick);
    this.minuteReinforcers[side]++;
    // One more reinforcer per minute-equivalent of memory on this side.
    this.obtained[side] += 60 / this.p.memoryS;
    this.strength += this.p.reinforcedRate * (1 - this.strength);
    this.lastReinforcer[side] = this.tick;
    this.count[side] = 0;
    this.eatUntil = this.tick + secondsToTicks(this.p.eatDurationS);
    this.arm(side, this.tick);
  }

  private arm(side: Side, from: number): void {
    const { type, value = 1 } = this.phase.schedules[side];
    if (type === 'FR') this.requirement[side] = value;
    else if (type === 'VR') this.requirement[side] = this.rng.int(1, 2 * value - 1);
    else if (type === 'FI') this.armTick[side] = from + secondsToTicks(value);
    else if (type === 'VI') this.armTick[side] = from + secondsToTicks(this.rng.exponential(value));
    else if (type === 'EXT') this.armTick[side] = Infinity;
  }

  private enterPhase(index: number): void {
    this.phaseIdx = index;
    this.phaseStartTick = this.tick;
    this.events.push({ type: 'phase_start', tick: this.tick, phaseIndex: index, name: this.phase.name });
    for (const side of [0, 1] as const) {
      this.count[side] = 0;
      this.arm(side, this.tick);
    }
    this.punisher?.setPhase(this.phase.punishment, this.tick);
  }

  private closeMinute(): void {
    const record: ChoiceMinute = {
      minute: this.minutes.length + 1,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      pressesBySide: this.minutePresses,
      reinforcersBySide: this.minuteReinforcers,
    };
    const seconds = ((this.tick - this.minuteStart) * TICK_MS) / 1000;
    if (seconds < 60) record.seconds = seconds;
    this.minuteStart = this.tick;
    if (this.punisher) record.shocks = this.minuteShocks;
    this.minuteShocks = 0;
    if (this.phase.signals) {
      // The signal of the minute that ends (the one in force a tick ago).
      this.tick--;
      record.stimulus = (this.signal() as ChoiceSignal).stimulus;
      this.tick++;
    }
    this.minutes.push(record);
    this.events.push({ type: 'minute', tick: this.tick, record });
    this.minutePresses = [0, 0];
    this.minuteReinforcers = [0, 0];
  }
}
