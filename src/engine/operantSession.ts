/**
 * Free-operant session: a rat presses a lever under a schedule of
 * reinforcement (CRF, FR, VR, FI, VI) or extinction, phase by phase.
 *
 * The response model is descriptive: it combines a few recognised principles
 * so that the characteristic cumulative records of Bouton (2016, fig. 7.8)
 * and the extinction curve of fig. 2.14 emerge from the simulation instead of
 * being drawn by hand. See docs/parametros.md for every parameter.
 *
 * - Law of effect (Bouton, pp. 51-52): response strength S grows with each
 *   reinforced response, S += aR · (1 − S).
 * - Extinction (pp. 64-66): once reinforcers stop arriving when expected
 *   (time since the last one > 3 × the expected interval), every unreinforced
 *   response weakens S toward the operant level, S −= aN · (S − S0).
 * - Frustration (Amsel; Bouton, pp. 380-382): when an expected reinforcer is
 *   omitted the rat responds harder for a while, producing the extinction
 *   burst. The burst fades as S falls.
 * - Ratio schedules sustain higher rates than interval schedules (Catania et
 *   al., 1977; Bouton, p. 259).
 * - FR: post-reinforcement pause that grows with the ratio, then a fast run
 *   ("break and run", p. 258). VR: little pausing.
 * - FI: the rat times the interval (scalar timing noise per interval) and its
 *   rate accelerates as the next reinforcer nears: the scallop (p. 259).
 * - VI: steady, moderate rate (p. 259).
 *
 * Determinism: all randomness uses the seeded Rng.
 */
import { secondsToTicks, TICK_MS, type Steppable } from './fixedStep';
import type { BehaviorSnapshot, RatActivity } from './ratBehavior';
import { PRESS_DISPLAY_S } from './ratBehavior';
import { Rng } from './rng';

export type ScheduleType = 'CRF' | 'FR' | 'VR' | 'FI' | 'VI' | 'EXT';

export interface ScheduleDef {
  type: ScheduleType;
  /** Responses for FR/VR, seconds for FI/VI. Ignored for CRF and EXT. */
  value?: number;
}

export interface OperantPhaseDef {
  /** Spanish name shown in the UI. */
  name: string;
  schedule: ScheduleDef;
  durationS: number;
}

export interface OperantParams {
  /** Response strength at the start (0..1). 1 = well-trained rat, ~S0 = naive. */
  initialStrength: number;
  /** Operant level: strength of an untrained or fully extinguished response. */
  operantLevel: number;
  /** Running rate (presses/min) on ratio schedules at full strength. */
  ratioRatePerMin: number;
  /** Running rate (presses/min) on interval schedules and CRF at full strength. */
  intervalRatePerMin: number;
  /** Learning rate of the law of effect on each reinforced response. */
  reinforcedRate: number;
  /** Extinction rate on each unreinforced response once reinforcers are overdue. */
  extinctionRate: number;
  /** Extra responding at the peak of frustration (0.6 = up to +60 %). */
  frustrationGain: number;
  /** Post-reinforcement pause on FR per required response (s). */
  pausePerResponseS: number;
  /** Coefficient of variation of interval timing on FI (scalar timing). */
  timingCv: number;
  /** Time spent eating each pellet (s). */
  eatDurationS: number;
}

export interface OperantProtocol {
  version: 1;
  kind: 'operant';
  name: string;
  description?: string;
  params: OperantParams;
  phases: OperantPhaseDef[];
}

export const DEFAULT_OPERANT_PARAMS: OperantParams = {
  initialStrength: 1,
  operantLevel: 0.03,
  ratioRatePerMin: 80,
  intervalRatePerMin: 40,
  reinforcedRate: 0.03,
  extinctionRate: 0.004,
  frustrationGain: 0.6,
  pausePerResponseS: 0.25,
  timingCv: 0.2,
  eatDurationS: 3,
};

/** Spanish notation for a schedule, e.g. "RF 30", "IV 60 s", "Extinción". */
export function scheduleLabel(s: ScheduleDef): string {
  switch (s.type) {
    case 'CRF':
      return 'RFC (reforzamiento continuo)';
    case 'FR':
      return `RF ${s.value}`;
    case 'VR':
      return `RV ${s.value}`;
    case 'FI':
      return `IF ${s.value} s`;
    case 'VI':
      return `IV ${s.value} s`;
    case 'EXT':
      return 'Extinción';
  }
}

export function validateOperantProtocol(p: OperantProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== 'operant') fail('versión o tipo de protocolo no soportado');
  const k = p.params;
  const unit = (x: number) => Number.isFinite(x) && x >= 0 && x <= 1;
  if (!unit(k.initialStrength) || !unit(k.operantLevel)) fail('la fuerza de la respuesta debe estar entre 0 y 1');
  if (!unit(k.reinforcedRate) || !unit(k.extinctionRate)) fail('las tasas de aprendizaje deben estar entre 0 y 1');
  if (!(k.ratioRatePerMin > 0 && k.ratioRatePerMin <= 300)) fail('la tasa en programas de razón debe estar entre 0 y 300 por minuto');
  if (!(k.intervalRatePerMin > 0 && k.intervalRatePerMin <= 300)) fail('la tasa en programas de intervalo debe estar entre 0 y 300 por minuto');
  if (!(k.frustrationGain >= 0)) fail('la ganancia de la frustración no puede ser negativa');
  if (!(k.pausePerResponseS >= 0)) fail('la pausa posrefuerzo no puede ser negativa');
  if (!(k.timingCv >= 0 && k.timingCv < 1)) fail('la variabilidad de la estimación temporal debe estar entre 0 y 1');
  if (!(k.eatDurationS > 0)) fail('el tiempo de consumo del alimento debe ser mayor que 0');
  if (p.phases.length === 0) fail('debe tener al menos una fase');
  for (const ph of p.phases) {
    if (!(ph.durationS > 0)) fail(`la duración de "${ph.name}" debe ser mayor que 0`);
    const { type, value } = ph.schedule;
    if (type === 'FR' || type === 'VR') {
      if (!(Number.isInteger(value) && (value as number) >= 1)) fail(`el valor de ${type} en "${ph.name}" debe ser un entero ≥ 1`);
    } else if (type === 'FI' || type === 'VI') {
      if (!((value ?? 0) > 0)) fail(`el intervalo de ${type} en "${ph.name}" debe ser mayor que 0`);
    } else if (type !== 'CRF' && type !== 'EXT') {
      fail(`programa desconocido "${String(type)}" en "${ph.name}"`);
    }
  }
}

/** One row per simulated minute: the data behind rate plots and CSV export. */
export interface MinuteRecord {
  /** 1-based minute of the session. */
  minute: number;
  phaseIndex: number;
  phaseName: string;
  presses: number;
  reinforcers: number;
  /** Response strength at the end of the minute. */
  strength: number;
}

export interface OperantSnapshot {
  kind: 'operant';
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  schedule: string;
  /** Always empty / false: no Pavlovian stimuli in this procedure. */
  activeCues: string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
  strength: number;
  reinforcers: number;
}

export type OperantEvent =
  | { type: 'phase_start'; tick: number; phaseIndex: number; name: string }
  | { type: 'minute'; tick: number; record: MinuteRecord }
  | { type: 'session_end'; tick: number };

const TICKS_PER_MIN = (60 * 1000) / TICK_MS;
/**
 * Reinforcers count as overdue (and responses start to extinguish) after this
 * many expected intervals. With 3, the long tail of a VI schedule rarely
 * triggers extinction (an exponential interval exceeds 3× its mean only 5 %
 * of the time), while true extinction is detected within seconds to minutes.
 */
const OVERDUE_FACTOR = 3;
/** FI terminal rate relative to the interval running rate. */
const FI_TERMINAL_BOOST = 1.5;

export class OperantSession implements Steppable {
  readonly protocol: OperantProtocol;
  readonly seed: number;
  private readonly rng: Rng;
  private readonly p: OperantParams;
  private readonly phaseEnds: number[];

  /** Tick of every press and every reinforcer, in order. */
  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  private readonly minutes: MinuteRecord[] = [];
  private events: OperantEvent[] = [];

  private tick = 0;
  private phaseIdx = 0;
  private finished = false;
  private strength: number;
  /** Expected time between reinforcers (s), learned from experience. */
  private expectedIriS: number;
  private lastReinforcerTick = 0;
  /** Schedule bookkeeping. */
  private responsesSinceReinforcer = 0;
  private requirement = 1;
  private intervalArmTick = 0;
  /** FI: the rat's subjective estimate of this interval (scalar timing). */
  private timedIntervalS = 0;
  private pauseUntil = 0;
  private eatUntil = -1;
  private pressShownUntil = -1;
  /** Rate class of the last reinforced schedule; extinction keeps it. */
  private rateClass: 'ratio' | 'interval' = 'interval';
  private minutePresses = 0;
  private minuteReinforcers = 0;

  constructor(protocol: OperantProtocol, seed: number) {
    validateOperantProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.p = protocol.params;
    this.rng = new Rng(seed);
    this.strength = this.p.initialStrength;
    let end = 0;
    this.phaseEnds = protocol.phases.map((ph) => (end += secondsToTicks(ph.durationS)));
    this.expectedIriS = this.nominalIriS(protocol.phases[0] as OperantPhaseDef);
    this.enterPhase(0);
  }

  get done(): boolean {
    return this.finished;
  }

  get minuteLog(): readonly MinuteRecord[] {
    return this.minutes;
  }

  drainEvents(): OperantEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    this.behave();
    if (this.tick % TICKS_PER_MIN === 0) this.closeMinute();
    if (this.tick >= (this.phaseEnds[this.phaseIdx] as number)) {
      if (this.tick % TICKS_PER_MIN !== 0) this.closeMinute();
      if (this.phaseIdx + 1 < this.protocol.phases.length) {
        this.enterPhase(this.phaseIdx + 1);
      } else {
        this.finished = true;
        this.events.push({ type: 'session_end', tick: this.tick });
      }
    }
  }

  snapshot(): OperantSnapshot {
    const phase = this.protocol.phases[this.phaseIdx] as OperantPhaseDef;
    return {
      kind: 'operant',
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex: this.phaseIdx,
      phaseName: phase.name,
      schedule: scheduleLabel(phase.schedule),
      activeCues: [],
      usOn: false,
      rat: {
        activity: this.activity(),
        presses: this.pressTicks.length,
        pellets: this.reinforcerTicks.length,
        fear: 0,
      },
      strength: this.strength,
      reinforcers: this.reinforcerTicks.length,
    };
  }

  /** Current response rate (presses/min) the model would emit right now; exposed for tests. */
  currentRatePerMin(): number {
    if (this.tick < this.eatUntil || this.tick < this.pauseUntil) return 0;
    const schedule = (this.protocol.phases[this.phaseIdx] as OperantPhaseDef).schedule;
    const base = this.rateClass === 'ratio' ? this.p.ratioRatePerMin : this.p.intervalRatePerMin;
    let rate = base * this.strength * (1 + this.frustration());
    if (schedule.type === 'FI') {
      const t = this.secondsSinceReinforcer();
      // Scallop: slow after food, accelerating to a high terminal rate as the
      // (subjectively timed) interval ends.
      rate *= Math.min(FI_TERMINAL_BOOST, FI_TERMINAL_BOOST * (t / this.timedIntervalS) ** 2);
    }
    // Never below the operant level, so a naive rat still presses now and then.
    return Math.max(rate, base * this.p.operantLevel);
  }

  private activity(): RatActivity {
    if (this.tick < this.eatUntil) return 'eat';
    if (this.tick < this.pressShownUntil) return 'press';
    return 'explore';
  }

  private behave(): void {
    if (this.tick < this.eatUntil || this.tick < this.pauseUntil) return;
    const rate = this.currentRatePerMin();
    if (!this.rng.chance((rate / 60) * (TICK_MS / 1000))) return;

    this.pressTicks.push(this.tick);
    this.minutePresses++;
    this.pressShownUntil = this.tick + secondsToTicks(PRESS_DISPLAY_S);
    this.responsesSinceReinforcer++;
    if (this.isReinforced()) {
      this.reinforce();
    } else if (this.secondsSinceReinforcer() > OVERDUE_FACTOR * this.expectedIriS) {
      // Reinforcers are overdue: each unreinforced response extinguishes.
      this.strength -= this.p.extinctionRate * (this.strength - this.p.operantLevel);
    }
  }

  private isReinforced(): boolean {
    const { type } = (this.protocol.phases[this.phaseIdx] as OperantPhaseDef).schedule;
    switch (type) {
      case 'CRF':
        return true;
      case 'FR':
      case 'VR':
        return this.responsesSinceReinforcer >= this.requirement;
      case 'FI':
      case 'VI':
        return this.tick >= this.intervalArmTick;
      case 'EXT':
        return false;
    }
  }

  private reinforce(): void {
    const t = this.tick;
    const observed = this.secondsSinceReinforcer();
    if (this.reinforcerTicks.length > 0 || this.p.initialStrength < 0.5) {
      this.expectedIriS += 0.2 * (observed - this.expectedIriS);
    }
    this.reinforcerTicks.push(t);
    this.minuteReinforcers++;
    this.strength += this.p.reinforcedRate * (1 - this.strength);
    this.lastReinforcerTick = t;
    this.responsesSinceReinforcer = 0;
    this.eatUntil = t + secondsToTicks(this.p.eatDurationS);
    this.armSchedule(this.eatUntil);
  }

  /** Set up the next reinforcer requirement and, on FR/VR, the pause. */
  private armSchedule(fromTick: number): void {
    const { type, value = 1 } = (this.protocol.phases[this.phaseIdx] as OperantPhaseDef).schedule;
    this.rateClass = type === 'FR' || type === 'VR' ? 'ratio' : type === 'EXT' ? this.rateClass : 'interval';
    switch (type) {
      case 'FR':
        this.requirement = value;
        // Pause grows with the ratio; lognormal-ish variability between reinforcers.
        this.pauseUntil =
          fromTick + secondsToTicks(this.p.pausePerResponseS * value * Math.exp(0.4 * this.gaussian()));
        break;
      case 'VR':
        this.requirement = this.rng.int(1, 2 * value - 1);
        this.pauseUntil = fromTick + secondsToTicks(this.rng.exponential(1));
        break;
      case 'FI':
        this.intervalArmTick = this.lastReinforcerTick + secondsToTicks(value);
        this.timedIntervalS = Math.max(1, value * (1 + this.p.timingCv * this.gaussian()));
        break;
      case 'VI':
        this.intervalArmTick = fromTick + secondsToTicks(this.rng.exponential(value));
        break;
      default:
        this.requirement = 1;
    }
  }

  private enterPhase(index: number): void {
    this.phaseIdx = index;
    const phase = this.protocol.phases[index] as OperantPhaseDef;
    this.events.push({ type: 'phase_start', tick: this.tick, phaseIndex: index, name: phase.name });
    this.responsesSinceReinforcer = 0;
    // Timers of interval schedules start with the phase.
    this.lastReinforcerTick = this.tick;
    this.armSchedule(this.tick);
    this.pauseUntil = this.tick;
  }

  /** Expected seconds between reinforcers under a schedule, for a trained rat. */
  private nominalIriS(phase: OperantPhaseDef): number {
    const { type, value = 1 } = phase.schedule;
    const eat = this.p.eatDurationS;
    switch (type) {
      case 'CRF':
        return eat + 60 / this.p.intervalRatePerMin;
      case 'FR':
        return eat + this.p.pausePerResponseS * value + (60 * value) / this.p.ratioRatePerMin;
      case 'VR':
        return eat + 1 + (60 * value) / this.p.ratioRatePerMin;
      case 'FI':
      case 'VI':
        return value + eat;
      case 'EXT':
        return 60;
    }
  }

  /** Frustration: 0 while reinforcers arrive on time, up to frustrationGain · S when overdue. */
  private frustration(): number {
    const overdue = (this.secondsSinceReinforcer() - 1.5 * this.expectedIriS) / this.expectedIriS;
    const o = Math.min(1, Math.max(0, overdue));
    return this.p.frustrationGain * o * this.strength;
  }

  private secondsSinceReinforcer(): number {
    return ((this.tick - this.lastReinforcerTick) * TICK_MS) / 1000;
  }

  private gaussian(): number {
    // Box-Muller with the seeded RNG.
    const u = 1 - this.rng.next();
    const v = this.rng.next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  private closeMinute(): void {
    const phase = this.protocol.phases[this.phaseIdx] as OperantPhaseDef;
    const record: MinuteRecord = {
      minute: this.minutes.length + 1,
      phaseIndex: this.phaseIdx,
      phaseName: phase.name,
      presses: this.minutePresses,
      reinforcers: this.minuteReinforcers,
      strength: this.strength,
    };
    this.minutes.push(record);
    this.events.push({ type: 'minute', tick: this.tick, record });
    this.minutePresses = 0;
    this.minuteReinforcers = 0;
  }
}
