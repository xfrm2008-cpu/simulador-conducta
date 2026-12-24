/**
 * Interval timing (Bouton, 2016, ch. 8, pp. 336-342).
 *
 * Peak procedure (Catania, 1970; Roberts, 1981; fig. 8.28): a light comes on
 * and the first lever press after a fixed interval T is reinforced. On some
 * "empty" (probe) trials the light stays on for several times T and no food
 * comes; the response rate peaks around T and then declines.
 *
 * Temporal bisection (Church & Deluty, 1977): after a short or a long light,
 * pressing the left lever is reinforced after the short one and the right
 * lever after the long one. Intermediate durations are then tested.
 *
 * Model (scalar expectancy theory, information-processing version, fig. 8.30;
 * Gibbon & Church, 1984; Church, Meck & Gibbon, 1994):
 * - Peak: on every trial the rat retrieves a remembered interval
 *   T* = T_mem · (1 + cv·z) and responds at a high rate between a start and a
 *   stop point, both fixed fractions of T* with their own noise. Because all
 *   the noise is proportional to T*, the curves for different intervals
 *   superpose on a relative time axis (the scalar property). T_mem is a
 *   running average of the reinforced times, and the high rate grows with
 *   reinforced trials.
 * - Bisection: the rat compares the perceived duration with remembered short
 *   and long durations by their ratio, and says "long" when
 *   d*² > S* · L* (the geometric mean is the point of indifference).
 *
 * Determinism: all randomness uses the seeded Rng.
 */
import { secondsToTicks, TICK_MS, type Steppable } from "./fixedStep";
import type { BehaviorSnapshot, RatActivity } from "./ratBehavior";
import { Rng } from "./rng";
import { Pacer } from "./steady";

export interface PeakPhaseDef {
  name: string;
  task: "peak";
  /** Reinforced interval T (s). */
  intervalS: number;
  trials: number;
  /** Share of empty (probe) trials, 0..1. */
  probeFraction: number;
  /** Length of an empty trial, in multiples of T. */
  probeFactor: number;
  itiMeanS: number;
}

export interface BisectionPhaseDef {
  name: string;
  task: "bisection";
  shortS: number;
  longS: number;
  trials: number;
  /** Test durations (s), presented without reinforcement among the training trials. */
  testDurationsS?: number[];
  /** Manual lab: every training trial lasts this long (`shortS` or `longS`) instead of either at random. */
  trainDurationS?: number;
  /** Share of test trials when there are test durations, 0..1. */
  testFraction?: number;
  itiMeanS: number;
}

export type TimingPhaseDef = PeakPhaseDef | BisectionPhaseDef;

export interface TimingParams {
  /** Scalar noise of the remembered interval (coefficient of variation). */
  memoryCv: number;
  /** Start and stop of the high-rate state, as fractions of T*. */
  startFraction: number;
  stopFraction: number;
  /** Extra noise of the start and stop points (coefficient of variation). */
  thresholdCv: number;
  /** Presses per minute in the high and low states. */
  highRatePerMin: number;
  lowRatePerMin: number;
  /** Growth of the high rate (peak) or of choice accuracy (bisection) per reinforced trial. */
  learningRate: number;
  /** Scalar noise of perceived and remembered durations in bisection. */
  bisectionCv: number;
  eatDurationS: number;
}

export const DEFAULT_TIMING_PARAMS: TimingParams = {
  memoryCv: 0.15,
  startFraction: 0.6,
  stopFraction: 1.45,
  thresholdCv: 0.15,
  highRatePerMin: 60,
  lowRatePerMin: 3,
  learningRate: 0.05,
  bisectionCv: 0.25,
  eatDurationS: 3,
};

export interface TimingProtocol {
  version: 1;
  kind: "timing";
  name: string;
  description?: string;
  params: TimingParams;
  phases: TimingPhaseDef[];
}

/** Bins per reinforced interval in the peak record. */
export const PEAK_BINS_PER_INTERVAL = 10;

export interface TimingTrial {
  trial: number;
  phaseIndex: number;
  phaseName: string;
  task: "peak" | "bisection";
  timeS: number;
  /** Peak: empty trial (no food, long light). */
  probe?: boolean;
  intervalS?: number;
  /** Peak: presses in each bin of T/10 since the light came on. */
  bins?: number[];
  binS?: number;
  /** Bisection: light duration, the lever chosen and whether it was a test trial. */
  durationS?: number;
  choseLong?: boolean;
  correct?: boolean;
  test?: boolean;
  reinforced: boolean;
}

export interface TimingSnapshot {
  kind: "timing";
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  task: "peak" | "bisection";
  trial: number;
  totalTrials: number;
  /** What is happening now. */
  segment: "signal" | "choice" | "iti";
  probe: boolean;
  secondsIntoSignal: number;
  activeCues: string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
  side?: 0 | 1;
  pellets: number;
}

export type TimingEvent =
  | { type: "phase_start"; tick: number; phaseIndex: number; name: string }
  | { type: "timing_trial"; tick: number; record: TimingTrial }
  | { type: "session_end"; tick: number };

/** The signal is a light. */
export const TIMING_SIGNAL = "L";
/** Bisection: how long the rat takes to choose a lever after the light (s). */
const CHOICE_S = 1.5;
/** How long a single press is shown (s). */
const PRESS_SHOW_S = 0.3;

export function validateTimingProtocol(p: TimingProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== "timing")
    fail("versión o tipo de protocolo no soportado");
  const k = { ...DEFAULT_TIMING_PARAMS, ...p.params };
  if (![k.memoryCv, k.thresholdCv, k.bisectionCv].every((x) => x >= 0 && x < 1))
    fail("la variabilidad de la estimación temporal debe estar entre 0 y 1");
  if (!(k.startFraction >= 0 && k.stopFraction > k.startFraction))
    fail("el punto de parada debe ser posterior al de inicio");
  if (
    !(
      k.highRatePerMin > k.lowRatePerMin &&
      k.lowRatePerMin >= 0 &&
      k.highRatePerMin <= 300
    )
  )
    fail(
      "las tasas de respuesta deben cumplir 0 ≤ baja < alta ≤ 300 por minuto",
    );
  if (!(k.learningRate > 0 && k.learningRate <= 1))
    fail("la tasa de aprendizaje debe estar entre 0 y 1");
  if (!(k.eatDurationS > 0)) fail("el tiempo de consumo debe ser mayor que 0");
  if (p.phases.length === 0) fail("debe tener al menos una fase");
  for (const ph of p.phases) {
    if (!(Number.isInteger(ph.trials) && ph.trials > 0))
      fail(
        `el número de ensayos de "${ph.name}" debe ser un entero mayor que 0`,
      );
    if (!(ph.itiMeanS > 0))
      fail(`el intervalo entre ensayos de "${ph.name}" debe ser mayor que 0`);
    if (ph.task === "peak") {
      if (!(ph.intervalS > 0))
        fail(`el intervalo reforzado de "${ph.name}" debe ser mayor que 0`);
      if (!(ph.probeFraction >= 0 && ph.probeFraction <= 1))
        fail(
          `la proporción de ensayos vacíos de "${ph.name}" debe estar entre 0 y 1`,
        );
      if (!(ph.probeFactor > 1))
        fail(
          `los ensayos vacíos de "${ph.name}" deben durar más que el intervalo`,
        );
    } else if (ph.task === "bisection") {
      if (!(ph.shortS > 0 && ph.longS > ph.shortS))
        fail(`la señal larga de "${ph.name}" debe durar más que la corta`);
      if (ph.testDurationsS && !ph.testDurationsS.every((d) => d > 0))
        fail(
          `las duraciones de prueba de "${ph.name}" deben ser mayores que 0`,
        );
      if (
        ph.testFraction !== undefined &&
        !(ph.testFraction >= 0 && ph.testFraction <= 1)
      )
        fail(`la proporción de pruebas de "${ph.name}" debe estar entre 0 y 1`);
    } else fail(`tarea desconocida en "${(ph as TimingPhaseDef).name}"`);
  }
}

interface PlannedTrial {
  phaseIndex: number;
  /** Peak: empty trial. Bisection: test trial. */
  probe: boolean;
  /** Bisection: light duration. */
  durationS: number;
  itiS: number;
}

export class TimingSession implements Steppable {
  readonly protocol: TimingProtocol;
  readonly seed: number;
  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  private readonly rng: Rng;
  /** Pace of the responses (see steady.ts). */
  private readonly pacer: Pacer;
  private readonly p: TimingParams;
  private events: TimingEvent[] = [];
  private readonly plan: PlannedTrial[] = [];

  private tick = 0;
  private trialIdx = -1;
  private finished = false;
  private segment: "signal" | "choice" | "iti" = "iti";
  private segmentStart = 0;
  private segmentEnd = 0;
  private eatUntil = -1;
  private pressShowUntil = -1;
  private side: 0 | 1 = 0;
  /** Peak: learned interval per phase interval, the high-rate strength and this trial's start/stop (s). */
  private readonly memory = new Map<number, number>();
  private strength = 0;
  private startS = 0;
  private stopS = 0;
  private bins: number[] = [];
  private reinforced = false;
  /** Bisection: choice accuracy (0 = random). */
  private accuracy = 0;

  /**
   * `scheduleSeed`: draw the order of the trials from its own stream, so that
   * the manual lab can add phases to a running session (by replaying a longer
   * protocol) without changing what has already happened.
   */
  constructor(protocol: TimingProtocol, seed: number, scheduleSeed?: number) {
    validateTimingProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.p = { ...DEFAULT_TIMING_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.pacer = new Pacer(this.rng);
    const planRng = scheduleSeed === undefined ? this.rng : new Rng(scheduleSeed);
    protocol.phases.forEach((ph, phaseIndex) => {
      const trials: PlannedTrial[] = [];
      for (let i = 0; i < ph.trials; i++) {
        const itiS = Math.max(5, planRng.exponential(ph.itiMeanS));
        if (ph.task === "peak") {
          // The first few trials of a phase are always reinforced (unless each one is given by hand).
          trials.push({
            phaseIndex,
            probe: (i >= 5 || scheduleSeed !== undefined) && planRng.chance(ph.probeFraction),
            durationS: ph.intervalS,
            itiS,
          });
        } else {
          const tests = ph.testDurationsS ?? [];
          const test =
            tests.length > 0 && planRng.chance(ph.testFraction ?? 0.3);
          const durationS = test
            ? (tests[planRng.int(0, tests.length - 1)] as number)
            : ph.trainDurationS !== undefined
              ? ph.trainDurationS
              : planRng.chance(0.5)
              ? ph.shortS
              : ph.longS;
          trials.push({ phaseIndex, probe: test, durationS, itiS });
        }
      }
      this.plan.push(...trials);
    });
    this.nextTrial();
  }

  get done(): boolean {
    return this.finished;
  }

  drainEvents(): TimingEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private get trial(): PlannedTrial {
    return this.plan[this.trialIdx] as PlannedTrial;
  }

  private get phase(): TimingPhaseDef {
    return this.protocol.phases[this.trial.phaseIndex] as TimingPhaseDef;
  }

  private gaussian(): number {
    const u = 1 - this.rng.next();
    const v = this.rng.next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  private scalar(value: number, cv: number): number {
    return value * Math.max(0.1, 1 + cv * this.gaussian());
  }

  private secondsInSegment(): number {
    return ((this.tick - this.segmentStart) * TICK_MS) / 1000;
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    if (this.segment === "signal" && this.phase.task === "peak")
      this.peakStep();
    else if (this.segment === "signal" && this.tick >= this.segmentEnd)
      this.startSegment("choice", secondsToTicks(CHOICE_S));
    else if (this.segment === "choice" && this.tick >= this.segmentEnd)
      this.choose();
    else if (this.segment === "iti" && this.tick >= this.segmentEnd)
      this.nextTrial();
  }

  private peakStep(): void {
    const ph = this.phase as PeakPhaseDef;
    const t = this.secondsInSegment();
    if (this.tick >= this.eatUntil) {
      const high = t >= this.startS && t <= this.stopS;
      const perMin =
        this.p.lowRatePerMin +
        (high
          ? this.strength * (this.p.highRatePerMin - this.p.lowRatePerMin)
          : 0);
      if (this.pacer.advance((perMin / 60) * (TICK_MS / 1000))) {
        this.press(0);
        const bin = Math.floor(t / (ph.intervalS / PEAK_BINS_PER_INTERVAL));
        if (bin < this.bins.length)
          this.bins[bin] = (this.bins[bin] as number) + 1;
        if (!this.trial.probe && t >= ph.intervalS) {
          this.deliver();
          this.endTrial();
          return;
        }
      }
    }
    if (this.tick >= this.segmentEnd) this.endTrial();
  }

  private press(side: 0 | 1): void {
    this.pressTicks.push(this.tick);
    this.side = side;
    this.pressShowUntil = this.tick + secondsToTicks(PRESS_SHOW_S);
  }

  private deliver(): void {
    this.reinforcerTicks.push(this.tick);
    this.reinforced = true;
    this.eatUntil = this.tick + secondsToTicks(this.p.eatDurationS);
  }

  private choose(): void {
    const ph = this.phase as BisectionPhaseDef;
    const d = this.trial.durationS;
    let choseLong: boolean;
    if (this.rng.chance(this.accuracy)) {
      const cv = this.p.bisectionCv;
      const perceived = this.scalar(d, cv);
      choseLong =
        perceived * perceived >
        this.scalar(ph.shortS, cv) * this.scalar(ph.longS, cv);
    } else choseLong = this.rng.chance(0.5);
    this.press(choseLong ? 1 : 0);
    const isLong = d === ph.longS;
    const correct = this.trial.probe ? undefined : choseLong === isLong;
    if (correct) {
      this.deliver();
      this.accuracy += this.p.learningRate * (1 - this.accuracy);
    }
    this.endTrial({
      durationS: d,
      choseLong,
      ...(correct === undefined ? {} : { correct }),
      test: this.trial.probe,
    });
  }

  private startSegment(
    segment: "signal" | "choice" | "iti",
    ticks: number,
  ): void {
    this.segment = segment;
    this.segmentStart = this.tick;
    this.segmentEnd = this.tick + Math.max(1, ticks);
  }

  private nextTrial(): void {
    const prev = this.trialIdx >= 0 ? this.trial.phaseIndex : -1;
    this.trialIdx++;
    if (this.trialIdx >= this.plan.length) {
      this.finished = true;
      this.segment = "iti";
      this.events.push({ type: "session_end", tick: this.tick });
      return;
    }
    const tr = this.trial;
    if (tr.phaseIndex !== prev)
      this.events.push({
        type: "phase_start",
        tick: this.tick,
        phaseIndex: tr.phaseIndex,
        name: this.phase.name,
      });
    this.reinforced = false;
    const ph = this.phase;
    if (ph.task === "peak") {
      // A naive rat expects food at about twice the interval; then the memory
      // follows the reinforced times.
      const mem =
        this.memory.get(ph.intervalS) ??
        this.memory.values().next().value ??
        2 * ph.intervalS;
      this.memory.set(ph.intervalS, mem);
      const recalled = this.scalar(mem, this.p.memoryCv);
      this.startS =
        recalled *
        Math.max(
          0,
          this.p.startFraction +
            this.p.thresholdCv * this.gaussian() * this.p.startFraction,
        );
      this.stopS = Math.max(
        this.startS,
        recalled *
          (this.p.stopFraction +
            this.p.thresholdCv * this.gaussian() * this.p.stopFraction),
      );
      const lengthS = tr.probe
        ? ph.probeFactor * ph.intervalS
        : Math.max(ph.probeFactor, 4) * ph.intervalS;
      this.bins = new Array<number>(
        Math.ceil(ph.probeFactor * PEAK_BINS_PER_INTERVAL),
      ).fill(0);
      this.startSegment("signal", secondsToTicks(lengthS));
    } else {
      this.startSegment("signal", secondsToTicks(tr.durationS));
    }
  }

  private endTrial(extra: Partial<TimingTrial> = {}): void {
    const ph = this.phase;
    const record: TimingTrial = {
      trial: this.trialIdx + 1,
      phaseIndex: this.trial.phaseIndex,
      phaseName: ph.name,
      task: ph.task,
      timeS: (this.tick * TICK_MS) / 1000,
      reinforced: this.reinforced,
      ...extra,
    };
    if (ph.task === "peak") {
      record.probe = this.trial.probe;
      record.intervalS = ph.intervalS;
      record.binS = ph.intervalS / PEAK_BINS_PER_INTERVAL;
      record.bins = this.bins;
      if (this.reinforced) {
        const t = this.secondsInSegment();
        const mem = this.memory.get(ph.intervalS) as number;
        this.memory.set(ph.intervalS, mem + 0.2 * (t - mem));
        this.strength += this.p.learningRate * (1 - this.strength);
      }
    }
    this.events.push({ type: "timing_trial", tick: this.tick, record });
    this.startSegment("iti", secondsToTicks(this.trial.itiS));
  }

  snapshot(): TimingSnapshot {
    const ph =
      this.trialIdx < this.plan.length
        ? this.phase
        : (this.protocol.phases.at(-1) as TimingPhaseDef);
    const signal = this.segment === "signal" && !this.finished;
    return {
      kind: "timing",
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex:
        Math.min(this.trialIdx, this.plan.length - 1) >= 0
          ? (
              this.plan[
                Math.min(this.trialIdx, this.plan.length - 1)
              ] as PlannedTrial
            ).phaseIndex
          : 0,
      phaseName: ph.name,
      task: ph.task,
      trial: Math.min(this.trialIdx + 1, this.plan.length),
      totalTrials: this.plan.length,
      segment: this.finished ? "iti" : this.segment,
      probe:
        !this.finished && this.trialIdx < this.plan.length && this.trial.probe,
      secondsIntoSignal: signal ? this.secondsInSegment() : 0,
      activeCues: signal ? [TIMING_SIGNAL] : [],
      usOn: false,
      rat: {
        activity: this.activity(),
        presses: this.pressTicks.length,
        pellets: this.reinforcerTicks.length,
        fear: 0,
      },
      ...(ph.task === "bisection" ? { side: this.side } : {}),
      pellets: this.reinforcerTicks.length,
    };
  }

  private activity(): RatActivity {
    if (this.tick < this.eatUntil) return "eat";
    if (this.tick < this.pressShowUntil) return "press";
    if (this.segment === "signal" && this.phase.task === "peak") {
      const t = this.secondsInSegment();
      return t >= this.startS && t <= this.stopS && this.strength > 0.3
        ? "approach"
        : "explore";
    }
    return this.segment === "choice" ? "approach" : "explore";
  }
}

/**
 * Mean response rate (per minute) in each bin of the empty trials, using the
 * empty trials of the second half of the session (after acquisition).
 */
export function peakCurve(
  trials: readonly TimingTrial[],
): { binS: number; intervalS: number; rates: number[]; probes: number } | null {
  const last = trials.at(-1);
  const total = last ? last.trial : 0;
  const probes = trials.filter(
    (t) => t.task === "peak" && t.probe && t.bins && t.trial > total / 2,
  );
  const first = probes[0];
  if (!first?.bins || !first.binS) return null;
  const binS = first.binS;
  const rates = first.bins.map(
    (_, b) =>
      (probes.reduce((a, t) => a + (t.bins?.[b] ?? 0), 0) /
        probes.length /
        binS) *
      60,
  );
  return {
    binS,
    intervalS: first.intervalS ?? binS * PEAK_BINS_PER_INTERVAL,
    rates,
    probes: probes.length,
  };
}

/** Bisection: share of "long" choices for each duration in the last phase, sorted by duration. */
export function bisectionCurve(
  trials: readonly TimingTrial[],
): { durationS: number; long: number; n: number }[] {
  const rows = trials.filter(
    (t) => t.task === "bisection" && t.durationS !== undefined,
  );
  const lastPhase = rows.at(-1)?.phaseIndex;
  const by = new Map<number, { long: number; n: number }>();
  for (const t of rows.filter((r) => r.phaseIndex === lastPhase)) {
    const cur = by.get(t.durationS as number) ?? { long: 0, n: 0 };
    cur.n++;
    if (t.choseLong) cur.long++;
    by.set(t.durationS as number, cur);
  }
  return [...by]
    .sort((a, b) => a[0] - b[0])
    .map(([durationS, c]) => ({ durationS, long: c.long / c.n, n: c.n }));
}
