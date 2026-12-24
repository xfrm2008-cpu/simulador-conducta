/**
 * Delayed matching-to-sample with pigeons (Bouton, 2016, pp. 326-328,
 * figs. 8.16 and 8.21): working memory of a well-trained bird.
 *
 * Model (signal detection with a fading trace; see docs/parametros.md):
 * - Pecking the sample n times writes a memory of strength
 *   d0 = base + gain · ln(n): more exposure, better memory (Roberts, 1972).
 * - The trace fades exponentially over the delay: d = d0 · exp(−delay / τ).
 * - Proactive interference: the trace of the previous trial's sample is
 *   still there, q = d0_prev · exp(−(time since it) / τ_interference). It
 *   helps when the previous sample was the same, hurts when it differed.
 * - P(correct) = Φ((d ± q) / √2), with Φ the standard normal CDF.
 * The bird is already trained: there is no learning within the session.
 */
import { secondsToTicks, TICK_MS } from "./fixedStep";
import { Rng } from "./rng";
import { Pacer, Thresholds } from "./steady";

export type SampleColor = "red" | "green";

export interface DmtsParams {
  memoryBase: number;
  memoryGain: number;
  decayS: number;
  interferenceDecayS: number;
  pecksPerS: number;
  choiceS: number;
  hopperS: number;
}

export const DEFAULT_DMTS_PARAMS: DmtsParams = {
  memoryBase: 1.09,
  memoryGain: 0.34,
  decayS: 3.9,
  interferenceDecayS: 15,
  pecksPerS: 2,
  choiceS: 1,
  hopperS: 3,
};

export interface DmtsPhaseDef {
  name: string;
  /** Trials per delay; delays are mixed at random. */
  trialsPerDelay: number;
  delaysS: number[];
  samplePecks: number;
  itiS: number;
  /** Manual lab: colour of the sample, instead of either at random. */
  sample?: SampleColor;
}

export interface DmtsProtocol {
  version: 1;
  kind: "dmts";
  name: string;
  params: DmtsParams;
  phases: DmtsPhaseDef[];
}

export interface DmtsTrial {
  trial: number;
  phaseIndex: number;
  phaseName: string;
  sample: SampleColor;
  /** Same sample as the previous trial (null on the first trial). */
  sameAsPrevious: boolean | null;
  samplePecks: number;
  delayS: number;
  itiS: number;
  pCorrect: number;
  correct: boolean;
}

export type DmtsStage =
  | "iti"
  | "sample"
  | "delay"
  | "choice"
  | "reward"
  | "timeout"
  | "done";

export interface DmtsSnapshot {
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  trial: number;
  totalTrials: number;
  stage: DmtsStage;
  sample: SampleColor | null;
  /** Comparison on top (the other one is below). */
  topComparison: SampleColor;
  pecks: number;
  correctSoFar: number;
  lastCorrect: boolean | null;
  pecking: boolean;
}

export type DmtsEvent =
  | { type: "phase_start"; tick: number; phaseIndex: number; name: string }
  | { type: "dmts_trial"; tick: number; record: DmtsTrial }
  | { type: "session_end"; tick: number };

const PECK_SHOWN_S = 0.2;

export function validateDmtsProtocol(p: DmtsProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== "dmts")
    fail("versión o tipo de protocolo no soportado");
  const k = { ...DEFAULT_DMTS_PARAMS, ...p.params };
  if (
    !(
      k.decayS > 0 &&
      k.interferenceDecayS > 0 &&
      k.pecksPerS > 0 &&
      k.choiceS > 0 &&
      k.hopperS > 0
    )
  )
    fail("los tiempos y la tasa de picoteo deben ser mayores que 0");
  if (p.phases.length === 0) fail("debe tener al menos una fase");
  for (const ph of p.phases) {
    if (!(Number.isInteger(ph.trialsPerDelay) && ph.trialsPerDelay > 0))
      fail(
        `los ensayos por demora de "${ph.name}" deben ser un entero mayor que 0`,
      );
    if (ph.delaysS.length === 0 || ph.delaysS.some((d) => !(d >= 0)))
      fail(`las demoras de "${ph.name}" no pueden ser negativas`);
    if (!(Number.isInteger(ph.samplePecks) && ph.samplePecks >= 1))
      fail(
        `los picotazos a la muestra de "${ph.name}" deben ser un entero mayor que 0`,
      );
    if (!(ph.itiS > 0))
      fail(`el intervalo entre ensayos de "${ph.name}" debe ser mayor que 0`);
  }
}

/** Standard normal CDF (Abramowitz and Stegun 7.1.26). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.3275911 * (Math.abs(z) / Math.SQRT2));
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
      t *
      Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/** Memory written by n pecks to the sample. */
export function initialMemory(k: DmtsParams, pecks: number): number {
  return k.memoryBase + k.memoryGain * Math.log(pecks);
}

/** Chance of a correct choice, without interference. */
export function retention(
  k: DmtsParams,
  pecks: number,
  delayS: number,
): number {
  return normalCdf(
    (initialMemory(k, pecks) * Math.exp(-delayS / k.decayS)) / Math.SQRT2,
  );
}

interface Planned {
  phaseIndex: number;
  delayS: number;
  sample: SampleColor;
  top: SampleColor;
}

export class DmtsSession {
  readonly protocol: DmtsProtocol;
  readonly seed: number;
  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  private readonly k: DmtsParams;
  private readonly rng: Rng;
  /** Pace of the responses (see steady.ts). */
  private readonly pacer: Pacer;
  /** Momentary thresholds of the decisions (see steady.ts). */
  private readonly thresholds: Thresholds;
  private readonly plan: Planned[] = [];
  private events: DmtsEvent[] = [];
  private tick = 0;
  private index = 0;
  private stage: DmtsStage = "iti";
  private ticksLeft: number;
  private finished = false;
  private pecksLeft = 0;
  private peckUntil = -1;
  private correctSoFar = 0;
  private lastCorrect: boolean | null = null;
  /** Previous sample, its memory and when its sample went off (tick). */
  private prev: { sample: SampleColor; d0: number; offTick: number } | null =
    null;
  private sampleOffTick = 0;

  constructor(protocol: DmtsProtocol, seed: number) {
    validateDmtsProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.k = { ...DEFAULT_DMTS_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.pacer = new Pacer(this.rng);
    this.thresholds = new Thresholds(this.rng);
    protocol.phases.forEach((ph, phaseIndex) => {
      const list: Planned[] = [];
      for (const delayS of ph.delaysS)
        for (let i = 0; i < ph.trialsPerDelay; i++)
          list.push({
            phaseIndex,
            delayS,
            sample: ph.sample ?? (this.rng.chance(0.5) ? "red" : "green"),
            top: this.rng.chance(0.5) ? "red" : "green",
          });
      this.rng.shuffle(list);
      this.plan.push(...list);
    });
    this.ticksLeft = secondsToTicks(protocol.phases[0]?.itiS ?? 1);
    if (this.plan.length === 0) this.finished = true;
    else
      this.events.push({
        type: "phase_start",
        tick: 0,
        phaseIndex: 0,
        name: protocol.phases[0]?.name ?? "",
      });
  }

  get done(): boolean {
    return this.finished;
  }

  drainEvents(): DmtsEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private get phase(): DmtsPhaseDef {
    return this.protocol.phases[
      this.plan[this.index]?.phaseIndex ?? 0
    ] as DmtsPhaseDef;
  }

  private peck(): void {
    this.pressTicks.push(this.tick);
    this.peckUntil = this.tick + secondsToTicks(PECK_SHOWN_S);
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    if (this.stage === "sample") {
      if (this.pacer.advance(this.k.pecksPerS * (TICK_MS / 1000))) {
        this.peck();
        this.pecksLeft--;
        if (this.pecksLeft <= 0) {
          this.sampleOffTick = this.tick;
          this.enter("delay", (this.plan[this.index] as Planned).delayS);
        }
      }
      return;
    }
    this.ticksLeft--;
    if (this.ticksLeft > 0) return;
    if (this.stage === "iti") {
      this.pecksLeft = this.phase.samplePecks;
      this.stage = "sample";
    } else if (this.stage === "delay") {
      this.enter("choice", this.k.choiceS);
    } else if (this.stage === "choice") {
      this.choose();
    } else {
      this.nextTrial();
    }
  }

  private enter(stage: DmtsStage, seconds: number): void {
    this.stage = stage;
    this.ticksLeft = Math.max(1, secondsToTicks(seconds));
  }

  private choose(): void {
    const cur = this.plan[this.index] as Planned;
    const ph = this.phase;
    const d0 = initialMemory(this.k, ph.samplePecks);
    const d = d0 * Math.exp(-cur.delayS / this.k.decayS);
    let q = 0;
    if (this.prev) {
      const sinceS = ((this.tick - this.prev.offTick) * TICK_MS) / 1000;
      q =
        this.prev.d0 *
        Math.exp(-sinceS / this.k.interferenceDecayS) *
        (this.prev.sample === cur.sample ? 1 : -1);
    }
    const pCorrect = normalCdf((d + q) / Math.SQRT2);
    const correct = this.thresholds.passes(pCorrect, `${cur.delayS}|${this.prev?.sample === cur.sample}`);
    this.peck();
    const record: DmtsTrial = {
      trial: this.index + 1,
      phaseIndex: cur.phaseIndex,
      phaseName: ph.name,
      sample: cur.sample,
      sameAsPrevious: this.prev ? this.prev.sample === cur.sample : null,
      samplePecks: ph.samplePecks,
      delayS: cur.delayS,
      itiS: ph.itiS,
      pCorrect,
      correct,
    };
    this.events.push({ type: "dmts_trial", tick: this.tick, record });
    this.prev = { sample: cur.sample, d0, offTick: this.sampleOffTick };
    this.lastCorrect = correct;
    if (correct) {
      this.correctSoFar++;
      this.reinforcerTicks.push(this.tick);
      this.enter("reward", this.k.hopperS);
    } else {
      this.enter("timeout", this.k.hopperS);
    }
  }

  private nextTrial(): void {
    const before = this.plan[this.index] as Planned;
    this.index++;
    const next = this.plan[this.index];
    if (!next) {
      this.finished = true;
      this.stage = "done";
      this.events.push({ type: "session_end", tick: this.tick });
      return;
    }
    if (next.phaseIndex !== before.phaseIndex)
      this.events.push({
        type: "phase_start",
        tick: this.tick,
        phaseIndex: next.phaseIndex,
        name: this.phase.name,
      });
    this.enter("iti", this.phase.itiS);
  }

  snapshot(): DmtsSnapshot {
    const cur = this.plan[Math.min(this.index, this.plan.length - 1)];
    const phaseIndex = cur?.phaseIndex ?? 0;
    return {
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex,
      phaseName: this.protocol.phases[phaseIndex]?.name ?? "",
      trial: Math.min(this.index + 1, this.plan.length),
      totalTrials: this.plan.length,
      stage: this.stage,
      sample: cur?.sample ?? null,
      topComparison: cur?.top ?? "red",
      pecks: this.pressTicks.length,
      correctSoFar: this.correctSoFar,
      lastCorrect: this.lastCorrect,
      pecking: this.tick < this.peckUntil,
    };
  }
}
