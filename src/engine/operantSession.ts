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
 * - Motivation (ch. 2, pp. 66-70; ch. 9, pp. 364-387): hunger (Drive)
 *   multiplies performance (Hull: D × H); bigger reinforcers are learned
 *   faster and sustain an incentive expectation that multiplies the rate; a
 *   smaller reinforcer than expected depresses responding for a while
 *   (successive negative contrast, Crespi); delayed reinforcers are learned
 *   hyperbolically less; after partial reinforcement, nonreinforcement is
 *   familiar and extinction is slower (partial reinforcement extinction
 *   effect).
 *
 * Determinism: all randomness uses the seeded Rng.
 */
import { secondsToTicks, TICK_MS, type Steppable } from './fixedStep';
import type { StimulusDef } from './protocol';
import { PunishmentLearner, punishmentError, type PunishmentDef } from './punishment';
import { actionValueFactor } from './habit';
import type { BehaviorSnapshot, RatActivity } from './ratBehavior';
import { PRESS_DISPLAY_S } from './ratBehavior';
import { Rng } from './rng';
import { Pacer } from './steady';

export type ScheduleType = 'CRF' | 'FR' | 'VR' | 'FI' | 'VI' | 'EXT' | 'MULT' | 'CHAIN';

export interface ScheduleDef {
  type: ScheduleType;
  /** Responses for FR/VR, seconds for FI/VI. Ignored for CRF and EXT. */
  value?: number;
  /**
   * MULT: components that alternate by time, each signalled by its own
   * stimulus (a discriminative stimulus, SD) or by its absence (null).
   * CHAIN: links in order; completing a link's schedule turns on the next
   * link's stimulus, and completing the last one delivers food and restarts
   * the chain.
   */
  components?: { stimulus: string | null; schedule: ScheduleDef }[];
  /** MULT only: duration of each component (s). */
  componentS?: number;
}

export interface OperantPhaseDef {
  /** Spanish name shown in the UI. */
  name: string;
  schedule: ScheduleDef;
  durationS: number;
  /** Hunger (Drive) during the phase: 1 = usual deprivation (about 85 % of body weight). Default 1. */
  drive?: number;
  /** Pellets per reinforcer. Default 1. */
  magnitude?: number;
  /**
   * Closed economy: pellets that sate the rat within the phase (one daily
   * session). Hunger falls as it eats: drive × (1 − pellets eaten / satiation).
   * Default: none (open economy, hunger stays constant).
   */
  satiation?: number;
  /** Delay between the reinforced response and the pellet (s). Default 0. */
  delayS?: number;
  /**
   * The feeder clicks at the reinforced response, before a delayed pellet
   * drops: a conditioned reinforcer that bridges the delay. Default false.
   */
  delayCue?: boolean;
  /** Punishment: some presses are followed by a shock on the grid (ch. 10, pp. 442-445). */
  punishment?: PunishmentDef;
  /**
   * Current value of the reinforcer for the rat (1 = as in training; near 0 =
   * devalued, e.g. after pairing it with illness outside the box). Default 1.
   */
  outcomeValue?: number;
  /**
   * Incentive exposure (Balleine, 1992): the lever is retracted and this many
   * pellets drop at even intervals, so the rat tastes them in this phase's
   * hunger state. The schedule must be EXT.
   */
  freePellets?: number;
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
  /**
   * Multiple schedules: fraction of a change in strength in one stimulus
   * condition that generalises to the others (0 = none, 1 = no discrimination).
   */
  stimulusGeneralization: number;
  /** How fast the incentive expectation follows the reinforcers obtained (0..1). */
  incentiveRate: number;
  /** Depression of responding when the reinforcer is smaller than expected (0..1). */
  contrastGain: number;
  /** Hyperbolic discount of delayed reinforcers per second: value = 1 / (1 + k · delay). */
  delayDiscount: number;
  /**
   * Herrnstein's Re: reinforcers per minute from everything else the rat can
   * do in the box. On interval schedules the rate follows R / (R + Re).
   */
  extraneousReinforcersPerMin: number;
}

export interface OperantProtocol {
  version: 1;
  kind: 'operant';
  name: string;
  description?: string;
  /** Stimuli used as SDs by multiple schedules (shown in the box). */
  stimuli?: StimulusDef[];
  params: OperantParams;
  phases: OperantPhaseDef[];
  /**
   * Incentive learning (Bouton, 2016, pp. 367-370): hunger motivates the
   * response only through the value the rat has learned for the pellets in
   * that hunger state, by eating them in it. Without it (default), hunger
   * multiplies the rate directly, as Hull's Drive.
   */
  incentiveLearning?: boolean;
}

export const DEFAULT_OPERANT_PARAMS: OperantParams = {
  initialStrength: 1,
  operantLevel: 0.03,
  ratioRatePerMin: 80,
  intervalRatePerMin: 40,
  reinforcedRate: 0.03,
  extinctionRate: 0.007,
  frustrationGain: 0.9,
  pausePerResponseS: 0.25,
  timingCv: 0.2,
  eatDurationS: 3,
  stimulusGeneralization: 0.1,
  incentiveRate: 0.1,
  contrastGain: 1,
  delayDiscount: 0.3,
  extraneousReinforcersPerMin: 0.5,
};

/**
 * Herrnstein's hyperbola (Bouton, pp. 264-266, fig. 7.11): the rate of one
 * response is B = k · R / (R + Re), where R is the reinforcement it earns and
 * Re the reinforcement earned by everything else. Normalised to 1 at one
 * reinforcer per minute (VI 60 s), where `intervalRatePerMin` was calibrated,
 * so k = intervalRatePerMin · (1 + Re). With Re = 0 the factor is always 1.
 */
export function herrnsteinFactor(reinforcersPerMin: number, re: number): number {
  if (re <= 0) return 1;
  const r = Math.max(0, reinforcersPerMin);
  return (r / (r + re)) * (1 + re);
}

/**
 * Partial reinforcement extinction effect: `extinctionRate` is the rate after
 * intermittent reinforcement (where almost no single response is reinforced);
 * it is multiplied by 1 + CRF_EXTINCTION_BOOST · p, where p is the share of
 * responses that were reinforced in training (1 on CRF, 1/n on FR/VR n).
 * After CRF, nonreinforcement is new and extinction is fast (see
 * docs/parametros.md).
 */
const CRF_EXTINCTION_BOOST = 3;
/** Hunger levels are kept away from 0 so that a sated rat still presses now and then. */
const MIN_DRIVE = 0.1;
/** Incentive learning: hunger levels closer than this count as the same state. */
const INCENTIVE_STATE_TOLERANCE = 0.15;
/** A sated rat (closed economy) still presses very rarely. */
const MIN_SATED = 0.005;

/** Incentive factor of an expected reinforcer size I: 1 for one pellet, saturating for big ones. */
export const incentiveFactor = (i: number) => (2 * i) / (i + 1);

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
    case 'MULT':
      return `Múltiple ${(s.components ?? []).map((c) => scheduleLabel(c.schedule)).join(' / ')}`;
    case 'CHAIN':
      return `Encadenado ${(s.components ?? []).map((c) => scheduleLabel(c.schedule)).join(' → ')}`;
  }
}

export function validateOperantProtocol(p: OperantProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== 'operant') fail('versión o tipo de protocolo no soportado');
  const k = { ...DEFAULT_OPERANT_PARAMS, ...p.params };
  const unit = (x: number) => Number.isFinite(x) && x >= 0 && x <= 1;
  if (!unit(k.initialStrength) || !unit(k.operantLevel)) fail('la fuerza de la respuesta debe estar entre 0 y 1');
  if (!unit(k.reinforcedRate) || !unit(k.extinctionRate)) fail('las tasas de aprendizaje deben estar entre 0 y 1');
  if (!(k.ratioRatePerMin > 0 && k.ratioRatePerMin <= 300)) fail('la tasa en programas de razón debe estar entre 0 y 300 por minuto');
  if (!(k.intervalRatePerMin > 0 && k.intervalRatePerMin <= 300)) fail('la tasa en programas de intervalo debe estar entre 0 y 300 por minuto');
  if (!(k.frustrationGain >= 0)) fail('la ganancia de la frustración no puede ser negativa');
  if (!(k.pausePerResponseS >= 0)) fail('la pausa posrefuerzo no puede ser negativa');
  if (!(k.timingCv >= 0 && k.timingCv < 1)) fail('la variabilidad de la estimación temporal debe estar entre 0 y 1');
  if (!(k.eatDurationS > 0)) fail('el tiempo de consumo del alimento debe ser mayor que 0');
  if (!unit(k.stimulusGeneralization)) fail('la generalización entre estímulos debe estar entre 0 y 1');
  if (!(k.extraneousReinforcersPerMin >= 0 && k.extraneousReinforcersPerMin <= 60)) fail('Re (reforzamiento de otras conductas) debe estar entre 0 y 60 por minuto');
  if (!unit(k.incentiveRate) || !unit(k.contrastGain)) fail('los parámetros de incentivo y contraste deben estar entre 0 y 1');
  if (!(k.delayDiscount >= 0)) fail('el descuento por demora no puede ser negativo');
  const stimulusIds = new Set((p.stimuli ?? []).map((st) => st.id));
  if (p.phases.length === 0) fail('debe tener al menos una fase');
  for (const ph of p.phases) {
    if (!(ph.durationS > 0)) fail(`la duración de "${ph.name}" debe ser mayor que 0`);
    if (!((ph.drive ?? 1) >= 0 && (ph.drive ?? 1) <= 2)) fail(`el hambre en "${ph.name}" debe estar entre 0 y 2`);
    if (!((ph.satiation ?? 1) > 0)) fail(`la saciedad en "${ph.name}" debe ser mayor que 0 bolitas`);
    if (!((ph.magnitude ?? 1) > 0)) fail(`la magnitud del reforzador en "${ph.name}" debe ser mayor que 0`);
    if (!((ph.delayS ?? 0) >= 0)) fail(`la demora del reforzador en "${ph.name}" no puede ser negativa`);
    if (!((ph.outcomeValue ?? 1) >= 0 && (ph.outcomeValue ?? 1) <= 1)) fail(`el valor del reforzador en "${ph.name}" debe estar entre 0 y 1`);
    if (ph.freePellets !== undefined) {
      if (!(Number.isInteger(ph.freePellets) && ph.freePellets > 0)) fail(`las bolitas gratis de "${ph.name}" deben ser un número entero mayor que 0`);
      if (ph.schedule.type !== 'EXT') fail(`en "${ph.name}" la palanca está retirada: el programa debe ser extinción`);
    }
    if (ph.punishment) {
      const err = punishmentError(ph.punishment);
      if (err) fail(`${err} ("${ph.name}")`);
    }
    const check = (sch: ScheduleDef, nested: boolean): void => {
      const { type, value } = sch;
      if (type === 'FR' || type === 'VR') {
        if (!(Number.isInteger(value) && (value as number) >= 1)) fail(`el valor de ${type} en "${ph.name}" debe ser un entero ≥ 1`);
      } else if (type === 'FI' || type === 'VI') {
        if (!((value ?? 0) > 0)) fail(`el intervalo de ${type} en "${ph.name}" debe ser mayor que 0`);
      } else if (type === 'MULT' || type === 'CHAIN') {
        const what = type === 'MULT' ? 'El programa múltiple' : 'El programa encadenado';
        if (nested) fail(`un programa compuesto no puede contener otro en "${ph.name}"`);
        const comps = sch.components ?? [];
        // In the manual lab the student switches the stimulus: one component at a time.
        if (comps.length < (type === 'MULT' ? 1 : 2)) fail(`${what.toLowerCase()} de "${ph.name}" necesita al menos dos componentes`);
        if (type === 'MULT' && !((sch.componentS ?? 0) > 0)) fail(`la duración de los componentes en "${ph.name}" debe ser mayor que 0`);
        for (const c of comps) {
          if (c.stimulus !== null && !stimulusIds.has(c.stimulus)) fail(`estímulo desconocido "${c.stimulus}" en "${ph.name}"`);
          check(c.schedule, true);
        }
      } else if (type !== 'CRF' && type !== 'EXT') {
        fail(`programa desconocido "${String(type)}" en "${ph.name}"`);
      }
    };
    check(ph.schedule, false);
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
  /** Multiple schedules: index of the component active during the minute. */
  component?: number;
  /** Multiple schedules: stimulus of that component (null = no stimulus). */
  stimulus?: string | null;
  /** Chained schedules: presses in each link during the minute. */
  linkPresses?: number[];
  /** Chained schedules: seconds spent in each link during the minute. */
  linkSeconds?: number[];
  /** Punishment: shocks received during the minute. */
  shocks?: number;
  /** Only when a change of phase cut the minute short: how long it lasted (s). */
  seconds?: number;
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
  /** Delay with a click: feeder clicks so far (absent when there are none). */
  clicks?: number;
  /** Punishment: shocks so far, context fear (S-O) and response-shock association (R-O). */
  shocks?: number;
  punishment?: { fear: number; ro: number };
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
/**
 * On variable schedules (VI, VR) the gaps between reinforcers are random, so a
 * well-trained rat would see a gap of 3× the mean every few minutes and lose
 * strength for no reason. There the threshold is 5×: VI intervals follow the
 * Fleshler-Hoffman progression (at most 3.5× the mean) and VR requirements
 * are at most 2× the mean, so only real extinction crosses it.
 */
const OVERDUE_FACTOR_VARIABLE = 5;
/** FI terminal rate relative to the interval running rate. */
const FI_TERMINAL_BOOST = 1.5;
/**
 * Conditioned value of stimuli (Pavlovian, learned like a TD value): each
 * pellet moves the value of the stimulus present toward 1, entering the next
 * link of a chain moves the value of the previous link's stimulus toward
 * CHAIN_DISCOUNT × the value of the new one, and a multiple-schedule component
 * that ends without food moves its stimulus toward 0.
 */
const CONDITIONED_VALUE_RATE = 0.2;
/** Manual lab: shorter visits to a stimulus do not count as time without food. */
const MIN_HAND_VISIT_TICKS = secondsToTicks(5);
/** Value lost per link of distance from food in a chain (Bouton, pp. 255-256). */
const CHAIN_DISCOUNT = 0.7;
/** Value of the feeder click, paired with food during magazine training (p. 255). */
const CLICK_VALUE = 0.8;

export class OperantSession implements Steppable {
  readonly protocol: OperantProtocol;
  readonly seed: number;
  private readonly rng: Rng;
  /** Pace of the responses (see steady.ts). */
  private readonly pacer: Pacer;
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
  /**
   * Per stimulus condition (component of a multiple schedule; index 0 when
   * there is only one): response strength, expected interval between
   * reinforcers (s), ticks spent without reinforcement, rate class.
   */
  private readonly S: number[] = [];
  private readonly iri: number[] = [];
  private readonly dry: number[] = [];
  private readonly rateClasses: ('ratio' | 'interval')[] = [];
  /** Conditioned (Pavlovian) value of each stimulus condition, 0..1. */
  private readonly cv: number[] = [];
  /** Stimulus (null = none) → index of its stimulus condition. */
  private readonly slotOf = new Map<string | null, number>();
  /** Pellets eaten in the current phase (closed economy). */
  private phasePellets = 0;
  /** Incentive learning: hunger states in which the rat has eaten the pellets, the last one, and free pellets. */
  private readonly tastedDrives: number[] = [];
  private freePelletTicks: number[] = [];
  private freeEaten = 0;
  /** Whether a pellet arrived in the current visit to a multiple-schedule component. */
  private foodThisVisit = false;
  /** Chained schedules: presses and ticks in each link during the current minute. */
  private linkPresses: number[] = [];
  private linkTicks: number[] = [];
  /** Current component of a multiple schedule (0 otherwise). */
  private comp = 0;
  private compEndTick = Infinity;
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

  private minuteStart = 0;
  private minutePresses = 0;
  private minuteReinforcers = 0;

  /** Expected reinforcer size (pellets), learned from the reinforcers obtained. */
  private incentive = 1;
  /** Disappointment left by the last reinforcer when it was smaller than expected (0..1). */
  private disappointment = 0;
  /** Running estimate of the probability that a response is reinforced. */
  private reinforcedFraction = 1;
  /** Tick at which a delayed pellet will drop (-1 = none pending). */
  private pelletDueTick = -1;
  /** Feeder clicks so far (delayed reinforcement with a click, p. 255); display only. */
  private clicks = 0;
  /** Punishment learning; null when no phase punishes (keeps the random sequence of other protocols). */
  private readonly punisher: PunishmentLearner | null;
  private minuteShocks = 0;

  constructor(protocol: OperantProtocol, seed: number) {
    validateOperantProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    // Protocols saved before a parameter existed get its default.
    this.p = { ...DEFAULT_OPERANT_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.pacer = new Pacer(this.rng);
    this.punisher = protocol.phases.some((ph) => ph.punishment) ? new PunishmentLearner(1, new Rng(seed ^ 0x5bd1e995)) : null;
    let end = 0;
    this.phaseEnds = protocol.phases.map((ph) => (end += secondsToTicks(ph.durationS)));
    // One stimulus condition per stimulus used anywhere in the protocol, plus "no stimulus".
    this.slotOf.set(null, 0);
    for (const ph of protocol.phases) {
      for (const c of ph.schedule.components ?? []) if (!this.slotOf.has(c.stimulus)) this.slotOf.set(c.stimulus, this.slotOf.size);
    }
    const first = protocol.phases[0] as OperantPhaseDef;
    const iri0 = this.nominalIriS(first.schedule);
    // A trained rat expects what it was trained with; a naive one expects nothing in particular (1 pellet).
    this.incentive = first.magnitude ?? 1;
    this.reinforcedFraction = this.nominalReinforcedFraction(first.schedule);
    for (let i = 0; i < this.slotOf.size; i++) {
      this.S.push(this.p.initialStrength);
      this.iri.push(iri0);
      this.dry.push(0);
      this.rateClasses.push('interval');
      // A trained rat has eaten in the box with no stimulus on.
      this.cv.push(i === 0 && this.p.initialStrength >= 0.5 ? 1 : 0);
    }
    this.enterPhase(0);
  }

  get done(): boolean {
    return this.finished;
  }

  /** Index of the stimulus condition in force right now. */
  private get slot(): number {
    return this.slotOf.get(this.currentStimulus()) ?? 0;
  }

  private get strength(): number {
    return this.S[this.slot] as number;
  }

  /** Change the strength of the current condition; part of the change generalises to the others. */
  private adjustStrength(delta: number): void {
    for (let i = 0; i < this.S.length; i++) {
      const d = i === this.slot ? delta : delta * this.p.stimulusGeneralization;
      this.S[i] = Math.min(1, Math.max(this.p.operantLevel, (this.S[i] as number) + d));
    }
  }

  private get expectedIriS(): number {
    return this.iri[this.slot] as number;
  }

  private get rateClass(): 'ratio' | 'interval' {
    return this.rateClasses[this.slot] as 'ratio' | 'interval';
  }

  /** Schedule in force right now (the active component of a multiple schedule). */
  private currentSchedule(): ScheduleDef {
    const sch = (this.protocol.phases[this.phaseIdx] as OperantPhaseDef).schedule;
    return sch.type === 'MULT' || sch.type === 'CHAIN' ? ((sch.components ?? [])[this.comp]?.schedule as ScheduleDef) : sch;
  }

  /** Stimulus present right now (multiple schedules), or null. */
  private currentStimulus(): string | null {
    const sch = (this.protocol.phases[this.phaseIdx] as OperantPhaseDef).schedule;
    return sch.type === 'MULT' || sch.type === 'CHAIN' ? ((sch.components ?? [])[this.comp]?.stimulus ?? null) : null;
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
    this.dry[this.slot] = (this.dry[this.slot] as number) + 1;
    if (this.linkTicks.length > this.comp) this.linkTicks[this.comp] = (this.linkTicks[this.comp] as number) + 1;
    if (this.tick === this.pelletDueTick) this.deliverPellet();
    if (this.freePelletTicks[0] === this.tick) this.freePellet();
    if (this.punisher?.step(this.tick)) this.minuteShocks++;
    this.behave();
    if (this.tick % TICKS_PER_MIN === 0) this.closeMinute();
    if (this.tick >= this.compEndTick) this.nextComponent();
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
      schedule: scheduleLabel(this.currentSchedule()),
      activeCues: this.currentStimulus() === null ? [] : [this.currentStimulus() as string],
      usOn: this.punisher?.shockOn(this.tick) ?? false,
      rat: {
        activity: this.activity(),
        presses: this.pressTicks.length,
        pellets: this.reinforcerTicks.length + this.freeEaten,
        fear: this.punisher?.fear ?? 0,
      },
      strength: this.strength,
      reinforcers: this.reinforcerTicks.length,
      ...(this.clicks > 0 ? { clicks: this.clicks } : {}),
      ...(this.punisher
        ? { shocks: this.punisher.shocks, punishment: { fear: this.punisher.fear, ro: this.punisher.ro[0] as number } }
        : {}),
    };
  }

  /** Current response rate (presses/min) the model would emit right now; exposed for tests. */
  currentRatePerMin(): number {
    if (this.tick < this.eatUntil || this.tick < this.pauseUntil) return 0;
    const schedule = this.currentSchedule();
    const base = this.rateClass === 'ratio' ? this.p.ratioRatePerMin : this.p.intervalRatePerMin;
    const drive = this.effectiveDrive();
    const contrast = 1 - this.p.contrastGain * this.disappointment;
    let rate = base * this.strength * (this.protocol.incentiveLearning ? this.motivation() : drive) * incentiveFactor(this.incentive) * contrast * (1 + this.frustration());
    if (this.rateClass === 'interval') rate *= herrnsteinFactor(60 / this.expectedIriS, this.p.extraneousReinforcersPerMin);
    // Chains: the rat works harder the closer the stimulus it sees is to food.
    // (In a tandem nothing tells the links apart, so all share one value.)
    if (this.inChain()) rate *= this.cv[this.slot] as number;
    if (schedule.type === 'FI') {
      const t = this.secondsSinceReinforcer();
      // Scallop: slow after food, accelerating to a high terminal rate as the
      // (subjectively timed) interval ends.
      rate *= Math.min(FI_TERMINAL_BOOST, FI_TERMINAL_BOOST * (t / this.timedIntervalS) ** 2);
    }
    // Devaluation: the goal-directed part of the response follows the outcome's
    // current value; the habit part (grown with training) does not.
    const value = (this.protocol.phases[this.phaseIdx] as OperantPhaseDef).outcomeValue ?? 1;
    if (value !== 1) rate *= actionValueFactor(value, this.reinforcerTicks.length);
    // Never below the operant level, so a naive rat still presses now and then.
    rate = Math.max(rate, base * this.p.operantLevel * this.satedFactor());
    // Punishment: the response-shock association suppresses this response.
    return this.punisher ? rate * this.punisher.factor(0) : rate;
  }

  private activity(): RatActivity {
    if (this.punisher?.shockOn(this.tick)) return 'shock';
    if (this.tick < this.eatUntil) return 'eat';
    if (this.punisher?.frozen(this.tick)) return 'freeze';
    if (this.tick < this.pressShownUntil) return 'press';
    return 'explore';
  }

  private behave(): void {
    if (this.tick < this.eatUntil || this.tick < this.pauseUntil) return;
    // Incentive exposure: the lever is retracted.
    if ((this.protocol.phases[this.phaseIdx] as OperantPhaseDef).freePellets) return;
    // Shocked or freezing with fear of the box: no pressing.
    if (this.punisher && (this.punisher.shockOn(this.tick) || this.punisher.frozen(this.tick))) return;
    const rate = this.currentRatePerMin();
    if (!this.pacer.advance((rate / 60) * (TICK_MS / 1000))) return;

    this.pressTicks.push(this.tick);
    this.minutePresses++;
    this.pressShownUntil = this.tick + secondsToTicks(PRESS_DISPLAY_S);
    this.responsesSinceReinforcer++;
    this.punisher?.respond(this.tick, 0);
    if (this.linkPresses.length > this.comp) this.linkPresses[this.comp] = (this.linkPresses[this.comp] as number) + 1;
    const reinforced = this.isReinforced();
    if (reinforced && !this.inTerminalLink()) {
      this.advanceLink();
      return;
    }
    if (this.currentSchedule().type !== 'EXT') {
      this.reinforcedFraction += 0.02 * ((reinforced ? 1 : 0) - this.reinforcedFraction);
    }
    if (reinforced) {
      this.reinforce();
    } else if (this.secondsDry() > this.overdueAfterS()) {
      // Reinforcers are overdue: each unreinforced response extinguishes,
      // more slowly when nonreinforcement was common in training (PREE) and
      // when the rat is hungry (fig. 9.1).
      const novelty = 1 + CRF_EXTINCTION_BOOST * this.reinforcedFraction;
      const hunger = this.protocol.incentiveLearning ? Math.max(MIN_DRIVE, this.motivation()) : this.effectiveDrive();
      const rate = Math.min(1, (this.p.extinctionRate * novelty) / hunger);
      this.adjustStrength(-rate * (this.strength - this.p.operantLevel));
    }
  }

  private overdueFactor(): number {
    const { type } = this.currentSchedule();
    return type === 'VI' || type === 'VR' ? OVERDUE_FACTOR_VARIABLE : OVERDUE_FACTOR;
  }

  /**
   * Seconds without reinforcement after which reinforcers count as overdue.
   * On VI the running estimate of the interval dips after a run of short
   * intervals; the programmed mean is used as a floor so that a normal long
   * interval right after them does not look like extinction.
   */
  private overdueAfterS(): number {
    const { type, value = 1 } = this.currentSchedule();
    const base = type === 'VI' ? Math.max(this.expectedIriS, value) : this.expectedIriS;
    return this.overdueFactor() * base;
  }

  private isReinforced(): boolean {
    const { type } = this.currentSchedule();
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
      case 'MULT':
      case 'CHAIN':
        return false;
    }
  }

  /** Probability that a response is reinforced under a schedule, for a trained rat. */
  private nominalReinforcedFraction(schedule: ScheduleDef): number {
    const { type, value = 1 } = schedule;
    if (type === 'CRF') return 1;
    if (type === 'FR' || type === 'VR') return 1 / value;
    if (type === 'EXT') return 1;
    if (type === 'MULT' || type === 'CHAIN') return this.nominalReinforcedFraction((schedule.components ?? [])[0]?.schedule ?? { type: 'EXT' });
    // Interval schedules: about one reinforcer per (interval × rate) responses.
    return Math.min(1, 1 / Math.max(1, (value * this.p.intervalRatePerMin) / 60));
  }

  /** The reinforced response: the pellet drops now, or after the phase's delay. */
  private reinforce(): void {
    const delay = (this.protocol.phases[this.phaseIdx] as OperantPhaseDef).delayS ?? 0;
    if (delay > 0) {
      // Nothing more is reinforced until the pellet has dropped and been eaten.
      this.pelletDueTick = this.tick + Math.max(1, secondsToTicks(delay));
      if ((this.protocol.phases[this.phaseIdx] as OperantPhaseDef).delayCue) this.clicks++;
      this.intervalArmTick = Infinity;
      this.requirement = Infinity;
      this.responsesSinceReinforcer = 0;
      return;
    }
    this.deliverPellet();
  }

  private deliverPellet(): void {
    this.pelletDueTick = -1;
    const phase = this.protocol.phases[this.phaseIdx] as OperantPhaseDef;
    const magnitude = phase.magnitude ?? 1;
    const delay = phase.delayS ?? 0;
    const t = this.tick;
    const observed = this.secondsDry();
    if (this.reinforcerTicks.length > 0 || this.p.initialStrength < 0.5) {
      this.iri[this.slot] = this.expectedIriS + 0.2 * (observed - this.expectedIriS);
    }
    this.dry[this.slot] = 0;
    this.reinforcerTicks.push(t);
    this.tastedDrives.push(this.effectiveDrive());
    this.foodThisVisit = true;
    this.phasePellets += magnitude;
    this.minuteReinforcers++;
    // Law of effect, scaled by the size of the reinforcer and discounted by its
    // delay, unless a click bridged the delay (a conditioned reinforcer at once).
    const discounted = 1 / (1 + this.p.delayDiscount * delay);
    const value = Math.sqrt(magnitude) * (phase.delayCue && delay > 0 ? Math.max(discounted, CLICK_VALUE) : discounted);
    const here = this.slot;
    this.cv[here] = (this.cv[here] as number) + CONDITIONED_VALUE_RATE * (1 - (this.cv[here] as number));
    this.adjustStrength(Math.min(1, this.p.reinforcedRate * value) * (1 - this.strength));
    // Incentive: a smaller reward than expected disappoints (negative contrast).
    this.disappointment = magnitude < this.incentive ? (this.incentive - magnitude) / this.incentive : 0;
    this.incentive += this.p.incentiveRate * (magnitude - this.incentive);
    this.lastReinforcerTick = t;
    this.responsesSinceReinforcer = 0;
    this.eatUntil = t + secondsToTicks(this.p.eatDurationS);
    // A chain starts again from its first link after food.
    if (phase.schedule.type === 'CHAIN') {
      this.comp = 0;
      this.dry[this.slot] = 0;
    }
    this.armSchedule(this.eatUntil);
  }

  private inChain(): boolean {
    return (this.protocol.phases[this.phaseIdx] as OperantPhaseDef).schedule.type === 'CHAIN';
  }

  /** Incentive exposure: a free pellet drops; the rat eats it and learns its value in this hunger state. */
  private freePellet(): void {
    this.freePelletTicks.shift();
    this.freeEaten++;
    this.tastedDrives.push(this.effectiveDrive());
    this.eatUntil = this.tick + secondsToTicks(this.p.eatDurationS);
  }

  /**
   * Incentive learning: the value of the pellets in the current hunger state,
   * if the rat has eaten them in a similar state; otherwise the value it
   * learned the last time it ate them (Balleine, 1992).
   */
  private motivation(): number {
    const d = this.effectiveDrive();
    if (this.tastedDrives.length === 0 || this.tastedDrives.some((e) => Math.abs(e - d) <= INCENTIVE_STATE_TOLERANCE)) return d;
    return this.tastedDrives.at(-1) as number;
  }

  /** Hunger now: the phase's drive, reduced by what the rat has eaten in a closed economy. */
  private effectiveDrive(): number {
    const phase = this.protocol.phases[this.phaseIdx] as OperantPhaseDef;
    return Math.max(MIN_DRIVE, phase.drive ?? 1) * this.satedFactor();
  }

  /** 1 while hungry; falls to almost 0 as the rat eats its fill in a closed economy. */
  private satedFactor(): number {
    const phase = this.protocol.phases[this.phaseIdx] as OperantPhaseDef;
    return phase.satiation ? Math.max(MIN_SATED, 1 - this.phasePellets / phase.satiation) : 1;
  }

  /** True unless the rat is in an early link of a chained schedule. */
  private inTerminalLink(): boolean {
    const sch = (this.protocol.phases[this.phaseIdx] as OperantPhaseDef).schedule;
    return sch.type !== 'CHAIN' || this.comp === (sch.components?.length ?? 1) - 1;
  }

  /**
   * A link of a chain is complete: its response is reinforced by the next
   * link's stimulus (a conditioned reinforcer, pp. 254-256), whose value in
   * turn gives value to the stimulus of the completed link.
   */
  private advanceLink(): void {
    const from = this.slot;
    const observed = this.secondsDry();
    this.iri[from] = this.expectedIriS + 0.2 * (observed - this.expectedIriS);
    this.comp++;
    const to = this.slot;
    const next = this.cv[to] as number;
    this.comp--;
    this.adjustStrength(Math.min(1, this.p.reinforcedRate * next) * (1 - this.strength));
    this.cv[from] = (this.cv[from] as number) + CONDITIONED_VALUE_RATE * (CHAIN_DISCOUNT * next - (this.cv[from] as number));
    this.dry[from] = 0;
    this.comp++;
    this.dry[to] = 0;
    this.responsesSinceReinforcer = 0;
    this.lastReinforcerTick = this.tick;
    this.armSchedule(this.tick);
    this.pauseUntil = this.tick;
  }

  /** Set up the next reinforcer requirement and, on FR/VR, the pause. */
  private armSchedule(fromTick: number): void {
    const { type, value = 1 } = this.currentSchedule();
    if (type !== 'EXT') this.rateClasses[this.slot] = type === 'FR' || type === 'VR' ? 'ratio' : 'interval';
    switch (type) {
      case 'FR':
        this.requirement = value;
        // Pause grows with the ratio; lognormal-ish variability between reinforcers.
        // ...and with how little the rat wants the next pellet (sated or a luxury).
        this.pauseUntil =
          fromTick + secondsToTicks((this.p.pausePerResponseS * value * Math.exp(0.4 * this.gaussian())) / this.effectiveDrive());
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
        this.intervalArmTick = fromTick + secondsToTicks(this.rng.fleshlerHoffman(value));
        break;
      default:
        this.requirement = 1;
    }
  }

  private enterPhase(index: number): void {
    const switched = this.endHandVisit(index);
    this.phaseIdx = index;
    const phase = this.protocol.phases[index] as OperantPhaseDef;
    this.events.push({ type: 'phase_start', tick: this.tick, phaseIndex: index, name: phase.name });
    this.responsesSinceReinforcer = 0;
    // Timers of interval schedules start with the phase.
    this.lastReinforcerTick = this.tick;
    if (!switched) this.dry.fill(0);
    this.comp = 0;
    this.compEndTick = phase.schedule.type === 'MULT' ? this.tick + secondsToTicks(phase.schedule.componentS ?? 60) : Infinity;
    this.foodThisVisit = false;
    if (!switched) this.phasePellets = 0;
    const links = phase.schedule.type === 'CHAIN' ? (phase.schedule.components ?? []).length : 0;
    this.linkPresses = new Array<number>(links).fill(0);
    this.linkTicks = new Array<number>(links).fill(0);
    this.pelletDueTick = -1;
    this.freePelletTicks = [];
    if (phase.freePellets) {
      const every = secondsToTicks(phase.durationS) / phase.freePellets;
      for (let i = 0; i < phase.freePellets; i++) this.freePelletTicks.push(this.tick + Math.max(1, Math.round((i + 0.5) * every)));
    }
    this.punisher?.setPhase(phase.punishment, this.tick);
    this.armSchedule(this.tick);
    this.pauseUntil = this.tick;
  }

  /** Manual lab: each single-component phase is a visit to its stimulus, as the components of a multiple schedule. Returns whether only the visit changes. */
  private endHandVisit(next: number): boolean {
    const stimulus = (i: number) => {
      const sch = this.protocol.phases[i]?.schedule;
      return sch?.type === 'MULT' && sch.components?.length === 1 ? sch.components[0]?.stimulus : undefined;
    };
    const now = stimulus(this.phaseIdx);
    const then = stimulus(next);
    if (this.tick === 0 || now === undefined || then === undefined || now === then) return false;
    if (!this.foodThisVisit && this.tick - this.lastReinforcerTick >= MIN_HAND_VISIT_TICKS) this.cv[this.slot] = (this.cv[this.slot] as number) * (1 - CONDITIONED_VALUE_RATE);
    return true;
  }

  private nextComponent(): void {
    const sch = (this.protocol.phases[this.phaseIdx] as OperantPhaseDef).schedule;
    const n = sch.components?.length ?? 1;
    // A component that ended without food loses conditioned value.
    if (!this.foodThisVisit) this.cv[this.slot] = (this.cv[this.slot] as number) * (1 - CONDITIONED_VALUE_RATE);
    this.foodThisVisit = false;
    this.comp = (this.comp + 1) % n;
    this.compEndTick = this.tick + secondsToTicks(sch.componentS ?? 60);
    this.responsesSinceReinforcer = 0;
    this.lastReinforcerTick = this.tick;
    this.armSchedule(this.tick);
    this.pauseUntil = this.tick;
  }

  /** Expected seconds between reinforcers under a schedule, for a trained rat. */
  private nominalIriS(schedule: ScheduleDef): number {
    const { type, value = 1 } = schedule;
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
      case 'MULT':
      case 'CHAIN':
        return this.nominalIriS((schedule.components ?? [])[0]?.schedule ?? { type: 'EXT' });
    }
  }

  /** Frustration: 0 while reinforcers arrive on time, up to frustrationGain · S when overdue. */
  private frustration(): number {
    // Starts halfway to the overdue threshold (1.5× the expected interval, 2.5× on variable schedules).
    const overdue = (this.secondsDry() - 0.5 * this.overdueAfterS()) / ((this.overdueAfterS() / this.overdueFactor()));
    const o = Math.min(1, Math.max(0, overdue));
    return this.p.frustrationGain * o * this.strength;
  }

  /** Seconds spent in the current stimulus condition since its last reinforcer. */
  private secondsDry(): number {
    return ((this.dry[this.slot] as number) * TICK_MS) / 1000;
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
    const seconds = ((this.tick - this.minuteStart) * TICK_MS) / 1000;
    if (seconds < 60) record.seconds = seconds;
    this.minuteStart = this.tick;
    if (this.punisher) record.shocks = this.minuteShocks;
    if (phase.schedule.type === 'MULT') {
      record.component = this.comp;
      record.stimulus = this.currentStimulus();
    }
    if (phase.schedule.type === 'CHAIN') {
      record.linkPresses = this.linkPresses.slice();
      record.linkSeconds = this.linkTicks.map((t) => (t * TICK_MS) / 1000);
      this.linkPresses.fill(0);
      this.linkTicks.fill(0);
    }
    this.minutes.push(record);
    this.events.push({ type: 'minute', tick: this.tick, record });
    this.minutePresses = 0;
    this.minuteReinforcers = 0;
    this.minuteShocks = 0;
  }
}
