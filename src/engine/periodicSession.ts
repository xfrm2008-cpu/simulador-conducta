/**
 * Periodic free food and "superstition" (Bouton, 2016, ch. 10, pp. 437-440;
 * ch. 7). Food drops at fixed (FT) or variable (VT) times, whatever the rat
 * does. The box has a feeder, a water bottle and a running wheel.
 *
 * Skinner (1948) thought that accidental pairings of food with whatever the
 * animal was doing would strengthen arbitrary "superstitious" behaviors.
 * Staddon and Simmelhag (1971) and Staddon and Ayres (1975) watched more
 * closely and found an orderly pattern across the interval (fig. 10.13):
 * interim (adjunctive) behaviors early, such as drinking and running, and a
 * terminal behavior near the end, being at the feeder when food is due.
 *
 * Model (behavior systems, Timberlake; timing, ch. 8):
 * - The rat learns the interval between food deliveries (a running average,
 *   timed with scalar noise in each interval) and where in the interval it is,
 *   x = time since food / expected interval.
 * - Each activity has a weight that depends on x. The terminal one (feeder:
 *   focal search) rises as food becomes due and grows with Pavlovian
 *   learning of the time-food relation. The interim ones (drinking, then the
 *   wheel: post-food and general search) occupy the early part of the
 *   interval and grow as periodic food keeps coming (schedule-induced
 *   behavior, Falk, 1961). Exploring has a constant weight.
 * - With variable times, food is equally likely at any moment: the feeder
 *   weight does not rise with time, so there is no terminal peak.
 * - The rat picks an activity in bouts, with probabilities proportional to
 *   the weights. After each pellet it eats for a few seconds.
 *
 * Determinism: all randomness uses the seeded Rng.
 */
import { secondsToTicks, TICK_MS, type Steppable } from "./fixedStep";
import type { BehaviorSnapshot, RatActivity } from "./ratBehavior";
import { Rng } from "./rng";

export interface PeriodicPhaseDef {
  name: string;
  /** FT: food every `intervalS`; VT: on average every `intervalS` (exponential). */
  schedule: "FT" | "VT";
  intervalS: number;
  durationS: number;
}

export interface PeriodicParams {
  /** Time spent eating each pellet (s). */
  eatDurationS: number;
  /** Mean bout length of an activity (s). */
  boutS: number;
  /** Learning rate of the terminal (feeder) and interim weights per pellet. */
  terminalRate: number;
  interimRate: number;
  /** Scalar timing noise (coefficient of variation). */
  timingCv: number;
}

export const DEFAULT_PERIODIC_PARAMS: PeriodicParams = {
  eatDurationS: 3,
  boutS: 1.5,
  terminalRate: 0.05,
  interimRate: 0.03,
  timingCv: 0.15,
};

export interface PeriodicProtocol {
  version: 1;
  kind: "periodic";
  name: string;
  description?: string;
  params: PeriodicParams;
  phases: PeriodicPhaseDef[];
}

/** Activities in the periodic-food box, in the order of the profile. */
export const PERIODIC_ACTIVITIES = [
  "drink",
  "wheel",
  "feeder",
  "explore",
] as const;
export type PeriodicActivity = (typeof PERIODIC_ACTIVITIES)[number];
export const PERIODIC_LABEL: Record<PeriodicActivity, string> = {
  drink: "Bebiendo (bebedero)",
  wheel: "En la rueda",
  feeder: "En el comedero",
  explore: "Otras conductas",
};

/** Width of the bins of the time-since-food profile (s), and how many. */
export const PROFILE_BIN_S = 2;
export const PROFILE_BINS = 30;

export interface PeriodicMinute {
  minute: number;
  phaseIndex: number;
  phaseName: string;
  pellets: number;
  /** Seconds spent in each activity (eating excluded), in PERIODIC_ACTIVITIES order. */
  seconds: number[];
}

export interface PeriodicSnapshot {
  kind: "periodic";
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  schedule: string;
  activeCues: string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
  pellets: number;
  secondsSinceFood: number;
  /**
   * Behaviour profile of the current phase: for each 2-s bin of time since
   * food, the share of time in each activity (rows in PERIODIC_ACTIVITIES
   * order; null where there is no time yet).
   */
  profile: (number | null)[][];
}

export type PeriodicEvent =
  | { type: "phase_start"; tick: number; phaseIndex: number; name: string }
  | { type: "periodic_minute"; tick: number; record: PeriodicMinute }
  | { type: "session_end"; tick: number };

const TICKS_PER_MIN = (60 * 1000) / TICK_MS;
/** Weight of "other behaviour" (exploring). */
const EXPLORE_WEIGHT = 0.3;
/** Starting weights of the terminal and interim systems (a naive rat). */
const START_WEIGHT = 0.15;

export function validatePeriodicProtocol(p: PeriodicProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== "periodic")
    fail("versión o tipo de protocolo no soportado");
  const k = { ...DEFAULT_PERIODIC_PARAMS, ...p.params };
  if (!(k.eatDurationS > 0 && k.boutS > 0))
    fail(
      "el tiempo de consumo y la duración de los episodios deben ser mayores que 0",
    );
  if (![k.terminalRate, k.interimRate].every((x) => x >= 0 && x <= 1))
    fail("las tasas de aprendizaje deben estar entre 0 y 1");
  if (!(k.timingCv >= 0 && k.timingCv < 1))
    fail("la variabilidad de la estimación temporal debe estar entre 0 y 1");
  if (p.phases.length === 0) fail("debe tener al menos una fase");
  for (const ph of p.phases) {
    if (ph.schedule !== "FT" && ph.schedule !== "VT")
      fail(`programa desconocido en "${ph.name}"`);
    if (!(ph.intervalS > k.eatDurationS))
      fail(
        `el intervalo entre comidas en "${ph.name}" debe ser mayor que el tiempo de consumo`,
      );
    if (!(ph.durationS > 0))
      fail(`la duración de "${ph.name}" debe ser mayor que 0`);
  }
}

const gauss = (x: number, mu: number, sd: number) =>
  Math.exp(-0.5 * ((x - mu) / sd) ** 2);

export class PeriodicSession implements Steppable {
  readonly protocol: PeriodicProtocol;
  readonly seed: number;
  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  private readonly rng: Rng;
  private readonly p: PeriodicParams;
  private events: PeriodicEvent[] = [];
  private readonly phaseEnds: number[];

  private tick = 0;
  private phaseIdx = 0;
  private finished = false;
  private nextFoodTick = 0;
  private lastFoodTick = 0;
  private eatUntil = -1;
  private boutUntil = 0;
  private activity: PeriodicActivity = "explore";
  /** Learned expected interval between pellets (s) and this interval's subjective scale. */
  private expectedS: number;
  private timedS: number;
  private terminal = START_WEIGHT;
  private interim = START_WEIGHT;
  /** Ticks per activity and bin in the current phase, and total ticks per bin. */
  private profileTicks: number[][] = [];
  private binTicks: number[] = [];
  private minuteTicks: number[] = [0, 0, 0, 0];
  private minutePellets = 0;
  private minuteNumber = 0;

  constructor(protocol: PeriodicProtocol, seed: number) {
    validatePeriodicProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.p = { ...DEFAULT_PERIODIC_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    let end = 0;
    this.phaseEnds = protocol.phases.map(
      (ph) => (end += secondsToTicks(ph.durationS)),
    );
    // A naive rat has no idea when food comes: its first guess is twice the interval.
    this.expectedS = 2 * (protocol.phases[0] as PeriodicPhaseDef).intervalS;
    this.timedS = this.expectedS;
    this.enterPhase(0);
  }

  get done(): boolean {
    return this.finished;
  }

  drainEvents(): PeriodicEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private get phase(): PeriodicPhaseDef {
    return this.protocol.phases[this.phaseIdx] as PeriodicPhaseDef;
  }

  private secondsSinceFood(): number {
    return ((this.tick - this.lastFoodTick) * TICK_MS) / 1000;
  }

  /** Weights of the activities at x = time since food / expected interval. */
  weights(x: number): number[] {
    // Terminal: focal search at the feeder as food becomes due (FT); flat when
    // food can come at any moment (VT).
    const feeder =
      this.phase.schedule === "FT"
        ? this.terminal * (0.1 + 2.4 * Math.min(1, x) ** 3)
        : this.terminal * 0.6;
    // Interim: drinking right after eating, then the wheel.
    const drink = this.interim * 2.2 * gauss(x, 0.22, 0.12);
    const wheel = this.interim * 1.4 * gauss(x, 0.5, 0.16);
    return [drink, wheel, feeder, EXPLORE_WEIGHT];
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    if (this.tick >= this.nextFoodTick) this.deliverFood();
    if (this.tick >= this.eatUntil) {
      if (this.tick >= this.boutUntil) this.chooseActivity();
      const ai = PERIODIC_ACTIVITIES.indexOf(this.activity);
      const bin = Math.floor(this.secondsSinceFood() / PROFILE_BIN_S);
      if (bin < PROFILE_BINS) {
        const row = this.profileTicks[ai] as number[];
        row[bin] = (row[bin] as number) + 1;
        this.binTicks[bin] = (this.binTicks[bin] as number) + 1;
      }
      this.minuteTicks[ai] = (this.minuteTicks[ai] as number) + 1;
    }
    if (this.tick % TICKS_PER_MIN === 0) this.closeMinute();
    if (this.tick >= (this.phaseEnds[this.phaseIdx] as number)) {
      if (this.tick % TICKS_PER_MIN !== 0) this.closeMinute();
      if (this.phaseIdx + 1 < this.protocol.phases.length)
        this.enterPhase(this.phaseIdx + 1);
      else {
        this.finished = true;
        this.events.push({ type: "session_end", tick: this.tick });
      }
    }
  }

  snapshot(): PeriodicSnapshot {
    const ph = this.phase;
    return {
      kind: "periodic",
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex: this.phaseIdx,
      phaseName: ph.name,
      schedule: `${ph.schedule === "FT" ? "TF" : "TV"} ${ph.intervalS} s`,
      activeCues: [],
      usOn: false,
      rat: {
        activity: this.ratActivity(),
        presses: 0,
        pellets: this.reinforcerTicks.length,
        fear: 0,
      },
      pellets: this.reinforcerTicks.length,
      secondsSinceFood: this.secondsSinceFood(),
      profile: this.profileTicks.map((row) =>
        row.map((t, b) =>
          (this.binTicks[b] as number) > 0
            ? t / (this.binTicks[b] as number)
            : null,
        ),
      ),
    };
  }

  private ratActivity(): RatActivity {
    if (this.tick < this.eatUntil) return "eat";
    return this.activity === "explore" ? "explore" : this.activity;
  }

  private chooseActivity(): void {
    const x = this.secondsSinceFood() / this.timedS;
    const w = this.weights(x);
    const total = w.reduce((a, b) => a + b, 0);
    let r = this.rng.next() * total;
    let i = 0;
    while (i < w.length - 1 && r >= (w[i] as number)) r -= w[i++] as number;
    this.activity = PERIODIC_ACTIVITIES[i] as PeriodicActivity;
    this.boutUntil =
      this.tick +
      Math.max(1, secondsToTicks(this.rng.exponential(this.p.boutS)));
  }

  private deliverFood(): void {
    const ph = this.phase;
    const observed = this.secondsSinceFood();
    if (this.reinforcerTicks.length > 0)
      this.expectedS += 0.2 * (observed - this.expectedS);
    this.reinforcerTicks.push(this.tick);
    this.minutePellets++;
    this.lastFoodTick = this.tick;
    this.eatUntil = this.tick + secondsToTicks(this.p.eatDurationS);
    this.boutUntil = this.eatUntil;
    // Pavlovian learning of when food comes, and induction of interim behaviour.
    this.terminal += this.p.terminalRate * (1 - this.terminal);
    this.interim += this.p.interimRate * (1 - this.interim);
    this.timedS = Math.max(
      this.p.eatDurationS + 1,
      this.expectedS * (1 + this.p.timingCv * this.gaussian()),
    );
    const gap =
      ph.schedule === "FT"
        ? ph.intervalS
        : Math.max(
            this.p.eatDurationS + 0.5,
            this.rng.exponential(ph.intervalS),
          );
    this.nextFoodTick = this.tick + secondsToTicks(gap);
  }

  private enterPhase(index: number): void {
    this.phaseIdx = index;
    const ph = this.phase;
    this.events.push({
      type: "phase_start",
      tick: this.tick,
      phaseIndex: index,
      name: ph.name,
    });
    this.profileTicks = PERIODIC_ACTIVITIES.map(() =>
      new Array<number>(PROFILE_BINS).fill(0),
    );
    this.binTicks = new Array<number>(PROFILE_BINS).fill(0);
    const first =
      ph.schedule === "FT" ? ph.intervalS : this.rng.exponential(ph.intervalS);
    this.nextFoodTick = this.tick + Math.max(1, secondsToTicks(first));
  }

  private gaussian(): number {
    const u = 1 - this.rng.next();
    const v = this.rng.next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  private closeMinute(): void {
    this.minuteNumber++;
    const record: PeriodicMinute = {
      minute: this.minuteNumber,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      pellets: this.minutePellets,
      seconds: this.minuteTicks.map((t) => (t * TICK_MS) / 1000),
    };
    this.minuteTicks = [0, 0, 0, 0];
    this.minutePellets = 0;
    this.events.push({ type: "periodic_minute", tick: this.tick, record });
  }
}
