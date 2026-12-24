/**
 * Pavlovian-instrumental transfer, outcome-specific and general (Bouton, 2016,
 * ch. 9, pp. 389-394; Corbit, Janak & Balleine, 2007; fig. 9.16).
 *
 * Three phases, each optional and in any number:
 * - Pavlovian: the levers are retracted; each cue (tone, light, noise) comes
 *   on for a while and its own outcome (pellets, sucrose, polycose) drops
 *   during it. Each cue learns V by Rescorla-Wagner.
 * - Instrumental: the left lever earns outcome 0 and the right lever outcome 1,
 *   each on its own random-interval schedule; each lever's strength grows by
 *   the law of effect.
 * - Test, in extinction: the rat presses both levers and the cues come on now
 *   and then. During a cue, the rate on each lever is multiplied by
 *     1 + specific · V        if the cue's outcome is the lever's outcome,
 *     1 + general · V · drive if the cue's outcome is not earned by either lever,
 *     1                       otherwise (the rat learned that this lever does
 *                             not give that outcome; Laurent & Balleine, 2015).
 *   Outcome-specific transfer works through the sensory representation of the
 *   outcome and does not depend on hunger; general transfer works through the
 *   motivational (emotive) node and shrinks when the rat is not hungry
 *   (Konorski, 1967; Wagner & Brandon, 1989).
 *
 * Determinism: all randomness uses the seeded Rng.
 */
import { secondsToTicks, TICK_MS, type Steppable } from "./fixedStep";
import type { BehaviorSnapshot, RatActivity } from "./ratBehavior";
import type { StimulusDef } from "./protocol";
import { Rng } from "./rng";
import { Pacer } from "./steady";

export interface PitCueDef {
  stimulus: string;
  /** Index of the outcome the cue predicts (0, 1 or 2). */
  outcome: number;
}

export interface PitPhaseDef {
  name: string;
  kind: "pavlovian" | "instrumental" | "test";
  /** Pavlovian and test: presentations of each cue. */
  presentationsPerCue?: number;
  /** Instrumental: phase length (s). */
  durationS?: number;
  /**
   * Manual lab: 'pavlovian' and 'test' phases with a single presentation of
   * this stimulus, at once, or (null) with none for `durationS`.
   */
  cue?: string | null;
  /** Hunger (1 = usual deprivation). Default 1. */
  drive?: number;
}

export interface PitParams {
  csDurationS: number;
  itiMeanS: number;
  /** Pavlovian: outcomes per cue presentation. */
  outcomesPerCs: number;
  /** Instrumental: mean interval of each lever's random-interval schedule (s). */
  riS: number;
  /** Learning rates of the cues (RW) and of the levers (law of effect). */
  pavlovianRate: number;
  instrumentalRate: number;
  /** Presses per minute on each lever at full strength. */
  leverRatePerMin: number;
  /** Gains of outcome-specific and general transfer. */
  specificGain: number;
  generalGain: number;
  eatDurationS: number;
}

export const DEFAULT_PIT_PARAMS: PitParams = {
  csDurationS: 30,
  itiMeanS: 60,
  outcomesPerCs: 3,
  riS: 30,
  pavlovianRate: 0.15,
  instrumentalRate: 0.03,
  leverRatePerMin: 8,
  specificGain: 0.8,
  generalGain: 0.8,
  eatDurationS: 3,
};

export interface PitProtocol {
  version: 1;
  kind: "pit";
  name: string;
  description?: string;
  params: PitParams;
  stimuli: StimulusDef[];
  cues: PitCueDef[];
  /** Names of the outcomes, in order (the left lever earns 0, the right lever 1). */
  outcomes: string[];
  phases: PitPhaseDef[];
}

/** One test presentation: presses on each lever before and during the cue. */
export interface PitTrial {
  trial: number;
  phaseIndex: number;
  phaseName: string;
  cue: string;
  /** How the cue relates to each lever: 'same', 'different' or 'general'. */
  relation: [PitRelation, PitRelation];
  preCs: [number, number];
  cs: [number, number];
  durationS: number;
  timeS: number;
}

export type PitRelation = "same" | "different" | "general";

export interface PitSnapshot {
  kind: "pit";
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  phaseKind: PitPhaseDef["kind"];
  activeCues: string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
  side?: 0 | 1;
  strengths: Record<string, number>;
  leverStrength: [number, number];
  pellets: number;
}

export type PitEvent =
  | { type: "phase_start"; tick: number; phaseIndex: number; name: string }
  | { type: "pit_trial"; tick: number; record: PitTrial }
  | { type: "session_end"; tick: number };

/** Lowest multiplier of the baseline rate when sated: the levers keep some habit (ch. 10). */
const SATED_FLOOR = 0.5;
const PRESS_SHOW_S = 0.3;

export function validatePitProtocol(p: PitProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== "pit")
    fail("versión o tipo de protocolo no soportado");
  const k = { ...DEFAULT_PIT_PARAMS, ...p.params };
  if (!(k.csDurationS > 0 && k.itiMeanS > 0 && k.riS > 0 && k.eatDurationS > 0))
    fail("las duraciones deben ser mayores que 0");
  if (![k.pavlovianRate, k.instrumentalRate].every((x) => x > 0 && x <= 1))
    fail("las tasas de aprendizaje deben estar entre 0 y 1");
  if (!(k.specificGain >= 0 && k.generalGain >= 0))
    fail("las ganancias de la transferencia no pueden ser negativas");
  if (p.outcomes.length < 2)
    fail("se necesitan al menos dos resultados (uno por palanca)");
  const ids = new Set(p.stimuli.map((s) => s.id));
  for (const c of p.cues) {
    if (!ids.has(c.stimulus))
      fail(`el estímulo "${c.stimulus}" no está definido`);
    if (
      !(
        Number.isInteger(c.outcome) &&
        c.outcome >= 0 &&
        c.outcome < p.outcomes.length
      )
    )
      fail(`el resultado del estímulo "${c.stimulus}" no existe`);
  }
  if (p.phases.length === 0) fail("debe tener al menos una fase");
  for (const ph of p.phases) {
    if (!((ph.drive ?? 1) >= 0 && (ph.drive ?? 1) <= 2))
      fail(`el hambre en "${ph.name}" debe estar entre 0 y 2`);
    if (ph.cue !== undefined && ph.cue !== null) {
      if (!p.cues.some((c) => c.stimulus === ph.cue)) fail(`el estímulo "${ph.cue}" no está definido`);
    } else if (ph.kind === "instrumental" || ph.cue === null) {
      if (!((ph.durationS ?? 0) > 0))
        fail(`la duración de "${ph.name}" debe ser mayor que 0`);
    } else if (ph.kind === "pavlovian" || ph.kind === "test") {
      if (
        !(
          Number.isInteger(ph.presentationsPerCue) &&
          (ph.presentationsPerCue as number) > 0
        )
      )
        fail(
          `las presentaciones de cada estímulo en "${ph.name}" deben ser un entero mayor que 0`,
        );
    } else fail(`tipo de fase desconocido en "${(ph as PitPhaseDef).name}"`);
  }
}

export class PitSession implements Steppable {
  readonly protocol: PitProtocol;
  readonly seed: number;
  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  private readonly rng: Rng;
  /** Pace of the presses on each lever (see steady.ts). */
  private readonly pacers: [Pacer, Pacer];
  private readonly p: PitParams;
  private events: PitEvent[] = [];

  private tick = 0;
  private phaseIdx = 0;
  private finished = false;
  /** Cue presentations of the current phase, in order, and the current one. */
  private queue: string[] = [];
  private cue: string | null = null;
  private segmentEnd = 0;
  private csStart = 0;
  private phaseEnd = Infinity;
  private outcomeTicks: number[] = [];
  private eatUntil = -1;
  private pressShowUntil = -1;
  private side: 0 | 1 = 0;
  private readonly v = new Map<string, number>();
  private readonly lever: [number, number] = [0.05, 0.05];
  private readonly armed: [number, number] = [0, 0];
  private readonly sidePresses: [number[], number[]] = [[], []];
  private trialCount = 0;

  constructor(protocol: PitProtocol, seed: number) {
    validatePitProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.p = { ...DEFAULT_PIT_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.pacers = [new Pacer(this.rng), new Pacer(this.rng)];
    for (const c of protocol.cues) this.v.set(c.stimulus, 0);
    this.enterPhase(0);
  }

  get done(): boolean {
    return this.finished;
  }

  drainEvents(): PitEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private get phase(): PitPhaseDef {
    return this.protocol.phases[this.phaseIdx] as PitPhaseDef;
  }

  private drive(): number {
    return Math.max(0, this.phase.drive ?? 1);
  }

  private outcomeOf(cue: string): number {
    return this.protocol.cues.find((c) => c.stimulus === cue)?.outcome ?? -1;
  }

  /** How a cue relates to a lever's response (left earns outcome 0, right outcome 1). */
  relation(cue: string, side: 0 | 1): PitRelation {
    const o = this.outcomeOf(cue);
    if (o === side) return "same";
    return o === 0 || o === 1 ? "different" : "general";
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
    this.cue = null;
    this.outcomeTicks = [];
    if (ph.cue !== undefined) {
      this.queue = [];
      this.phaseEnd = this.tick + secondsToTicks(ph.cue === null ? (ph.durationS as number) : this.p.csDurationS);
      this.segmentEnd = this.phaseEnd;
      if (ph.cue !== null) this.startCs(ph.cue);
    } else if (ph.kind === "instrumental") {
      this.queue = [];
      this.phaseEnd = this.tick + secondsToTicks(ph.durationS as number);
      this.armed[0] =
        this.tick + secondsToTicks(this.rng.exponential(this.p.riS));
      this.armed[1] =
        this.tick + secondsToTicks(this.rng.exponential(this.p.riS));
    } else {
      const order: string[] = [];
      for (let i = 0; i < (ph.presentationsPerCue as number); i++)
        order.push(
          ...this.rng.shuffle(this.protocol.cues.map((c) => c.stimulus)),
        );
      this.queue = order;
      this.phaseEnd = Infinity;
      this.segmentEnd = this.tick + secondsToTicks(this.iti());
    }
  }

  private iti(): number {
    return Math.max(this.p.csDurationS, this.rng.exponential(this.p.itiMeanS));
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    const ph = this.phase;
    if (this.outcomeTicks[0] === this.tick) this.deliver(null);
    if (ph.kind !== "pavlovian" && this.tick >= this.eatUntil) this.press();
    let next = false;
    if (ph.cue !== undefined) {
      next = this.tick >= this.phaseEnd;
      if (next && this.cue !== null) this.endCs();
    } else if (ph.kind === "instrumental") next = this.tick >= this.phaseEnd;
    else if (this.tick >= this.segmentEnd) {
      if (this.cue === null) {
        const c = this.queue.shift();
        if (c === undefined) next = true;
        else this.startCs(c);
      } else this.endCs();
    }
    if (next) {
      if (this.phaseIdx + 1 < this.protocol.phases.length)
        this.enterPhase(this.phaseIdx + 1);
      else {
        this.finished = true;
        this.events.push({ type: "session_end", tick: this.tick });
      }
    }
  }

  private startCs(cue: string): void {
    this.cue = cue;
    this.csStart = this.tick;
    const ticks = secondsToTicks(this.p.csDurationS);
    this.segmentEnd = this.tick + ticks;
    if (this.phase.kind === "pavlovian") {
      this.outcomeTicks = Array.from(
        { length: this.p.outcomesPerCs },
        () => this.tick + 1 + this.rng.int(0, ticks - 2),
      ).sort((a, b) => a - b);
    }
  }

  private endCs(): void {
    const cue = this.cue as string;
    const ph = this.phase;
    if (ph.kind === "pavlovian") {
      const v = this.v.get(cue) ?? 0;
      this.v.set(cue, v + this.p.pavlovianRate * (1 - v));
    } else {
      const ticks = this.tick - this.csStart;
      const count = (side: 0 | 1, from: number, to: number) =>
        this.sidePresses[side].filter((t) => t > from && t <= to).length;
      this.trialCount++;
      this.events.push({
        type: "pit_trial",
        tick: this.tick,
        record: {
          trial: this.trialCount,
          phaseIndex: this.phaseIdx,
          phaseName: ph.name,
          cue,
          relation: [this.relation(cue, 0), this.relation(cue, 1)],
          preCs: [
            count(0, this.csStart - ticks, this.csStart),
            count(1, this.csStart - ticks, this.csStart),
          ],
          cs: [
            count(0, this.csStart, this.tick),
            count(1, this.csStart, this.tick),
          ],
          durationS: (ticks * TICK_MS) / 1000,
          timeS: (this.tick * TICK_MS) / 1000,
        },
      });
    }
    this.cue = null;
    this.outcomeTicks = [];
    this.segmentEnd = this.tick + secondsToTicks(this.iti());
  }

  /** Presses per minute on one lever now. */
  rate(side: 0 | 1): number {
    const drive = this.drive();
    let rate =
      this.p.leverRatePerMin *
      (this.lever[side] as number) *
      Math.max(SATED_FLOOR, Math.min(1, drive));
    if (this.phase.kind === "test" && this.cue !== null) {
      const v = Math.max(0, this.v.get(this.cue) ?? 0);
      const rel = this.relation(this.cue, side);
      if (rel === "same") rate *= 1 + this.p.specificGain * v;
      else if (rel === "general")
        rate *= 1 + this.p.generalGain * v * Math.min(1, drive);
    }
    return rate;
  }

  private press(): void {
    for (const side of [0, 1] as const) {
      if (!this.pacers[side].advance((this.rate(side) / 60) * (TICK_MS / 1000))) continue;
      this.pressTicks.push(this.tick);
      this.sidePresses[side].push(this.tick);
      this.side = side;
      this.pressShowUntil = this.tick + secondsToTicks(PRESS_SHOW_S);
      if (
        this.phase.kind === "instrumental" &&
        this.tick >= (this.armed[side] as number)
      ) {
        this.lever[side] =
          (this.lever[side] as number) +
          this.p.instrumentalRate * (1 - (this.lever[side] as number));
        this.armed[side] =
          this.tick +
          secondsToTicks(
            this.p.eatDurationS + this.rng.exponential(this.p.riS),
          );
        this.deliver(side);
      }
      return;
    }
  }

  private deliver(side: 0 | 1 | null): void {
    if (side === null) this.outcomeTicks.shift();
    this.reinforcerTicks.push(this.tick);
    this.eatUntil = this.tick + secondsToTicks(this.p.eatDurationS);
  }

  snapshot(): PitSnapshot {
    const ph = this.phase;
    return {
      kind: "pit",
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex: this.phaseIdx,
      phaseName: ph.name,
      phaseKind: ph.kind,
      activeCues: this.cue && !this.finished ? [this.cue] : [],
      usOn: false,
      rat: {
        activity: this.activity(),
        presses: this.pressTicks.length,
        pellets: this.reinforcerTicks.length,
        fear: 0,
      },
      side: this.side,
      strengths: Object.fromEntries(this.v),
      leverStrength: [this.lever[0], this.lever[1]],
      pellets: this.reinforcerTicks.length,
    };
  }

  private activity(): RatActivity {
    if (this.tick < this.eatUntil) return "eat";
    if (this.tick < this.pressShowUntil) return "press";
    if (this.phase.kind === "pavlovian" && this.cue !== null) return "feeder";
    return "explore";
  }
}

/** Mean presses per minute per lever: baseline (before the cues) and during each kind of cue. */
export function pitSummary(
  trials: readonly PitTrial[],
): {
  baseline: number;
  same: number;
  different: number;
  general: number;
} | null {
  if (trials.length === 0) return null;
  const acc = {
    baseline: [0, 0],
    same: [0, 0],
    different: [0, 0],
    general: [0, 0],
  };
  for (const t of trials) {
    const min = t.durationS / 60;
    for (const side of [0, 1] as const) {
      acc.baseline[0] = (acc.baseline[0] as number) + (t.preCs[side] as number);
      acc.baseline[1] = (acc.baseline[1] as number) + min;
      const r = acc[t.relation[side]];
      r[0] = (r[0] as number) + (t.cs[side] as number);
      r[1] = (r[1] as number) + min;
    }
  }
  const per = (x: number[]) =>
    (x[1] as number) > 0 ? (x[0] as number) / (x[1] as number) : 0;
  return {
    baseline: per(acc.baseline),
    same: per(acc.same),
    different: per(acc.different),
    general: per(acc.general),
  };
}
