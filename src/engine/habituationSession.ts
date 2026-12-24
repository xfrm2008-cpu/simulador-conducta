/**
 * Habituation and sensitization (Bouton, 2016, ch. 2, pp. 47-50; ch. 4,
 * pp. 147-149; ch. 9, pp. 403-404). A stimulus that elicits a response (a
 * burst of noise that startles the rat, a light it orients to) is presented
 * over and over, and the response declines.
 *
 * Model (dual-process theory, Groves & Thompson, 1970, with the short- and
 * long-term habituation of Davis, 1970, and Wagner's priming account):
 * - Each stimulus has an innate response strength R0 = baseResponse · intensity.
 * - Short-term habituation (per stimulus) grows with each presentation and
 *   fades within seconds to minutes. Massed presentations keep it high.
 * - Long-term habituation (per stimulus) grows with each presentation, but
 *   less when the stimulus is still in short-term memory (it is less
 *   surprising, Wagner, 1976/1981): spaced presentations build more of it.
 *   It fades over days, so habituation recovers only partly (spontaneous
 *   recovery, fig. 2.3C).
 * - Sensitization is a general state of arousal raised by intense stimuli
 *   (above intensity 1) and fading within minutes. It adds to responding to
 *   any stimulus: early increases with intense stimuli, and dishabituation
 *   when a strong novel stimulus is presented.
 * - P(response) = R0 · (1 − short) · (1 − long) + sensitizationGain · arousal,
 *   capped at 1. Habituation is stimulus-specific: a new stimulus starts fresh.
 *
 * Determinism: all randomness uses the seeded Rng.
 */
import { secondsToTicks, TICK_MS, type Steppable } from "./fixedStep";
import type { BehaviorSnapshot, RatActivity } from "./ratBehavior";
import type { StimulusDef } from "./protocol";
import { Rng } from "./rng";
import { Reactivity, Thresholds } from "./steady";

export interface HabituationStimulusDef {
  id: string;
  label: string;
  kind: "noise" | "tone" | "light";
  /** 1 = moderate. Above 1 the stimulus also sensitizes. */
  intensity: number;
  /** What the rat does when it responds to this stimulus. */
  response: "startle" | "orient";
}

export interface HabituationPhaseDef {
  name: string;
  stimulus: string;
  count: number;
  /** Interval between stimulus onsets (s). */
  isiS: number;
  /** Time in the home cage before this phase (s): 3600 = 1 h, 86400 = 1 day. */
  restBeforeS?: number;
  /** Manual lab (one phase per presentation): whether it belongs to the block of the previous phase. */
  continues?: boolean;
}

export interface HabituationParams {
  /** P(response) of a moderate stimulus (intensity 1) in a naive rat. */
  baseResponse: number;
  shortTermRate: number;
  /** Time constant of the decay of short-term habituation (s). */
  shortTermDecayS: number;
  longTermRate: number;
  /** Time constant of the decay of long-term habituation (days). */
  longTermForgetDays: number;
  sensitizationRate: number;
  /** Time constant of the decay of arousal (s). */
  sensitizationDecayS: number;
  sensitizationGain: number;
}

export const DEFAULT_HABITUATION_PARAMS: HabituationParams = {
  baseResponse: 0.5,
  shortTermRate: 0.3,
  shortTermDecayS: 15,
  longTermRate: 0.008,
  longTermForgetDays: 3,
  sensitizationRate: 0.25,
  sensitizationDecayS: 120,
  sensitizationGain: 0.6,
};

export interface HabituationProtocol {
  version: 1;
  kind: "habituation";
  name: string;
  description?: string;
  stimuli: HabituationStimulusDef[];
  params: HabituationParams;
  phases: HabituationPhaseDef[];
  /** Trials per block in the charts (fig. 2.3 uses blocks). */
  blockSize: number;
}

export interface HabituationTrial {
  trial: number;
  phaseIndex: number;
  phaseName: string;
  trialInPhase: number;
  /** 1-based block over the session (blocks do not cross phases). */
  block: number;
  stimulus: string;
  responded: boolean;
  probability: number;
  shortTerm: number;
  longTerm: number;
  arousal: number;
  /** Simulated time (s), rest periods included. */
  timeS: number;
}

export interface HabituationSnapshot {
  kind: "habituation";
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  trial: number;
  totalTrials: number;
  activeCues: string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
  /** Current state of the processes, for the stimulus of the current phase. */
  shortTerm: number;
  longTerm: number;
  arousal: number;
  probability: number;
}

export type HabituationEvent =
  | { type: "phase_start"; tick: number; phaseIndex: number; name: string }
  | { type: "habituation_trial"; tick: number; record: HabituationTrial }
  | { type: "session_end"; tick: number };

/** How long the stimulus is shown (s); a startle burst is shorter in reality. */
export const STIMULUS_S = 1;
/** How long the response is shown in the box (s). */
const RESPONSE_S = 0.8;
const DAY_S = 86400;

export function validateHabituationProtocol(p: HabituationProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== "habituation")
    fail("versión o tipo de protocolo no soportado");
  const k = { ...DEFAULT_HABITUATION_PARAMS, ...p.params };
  for (const [v, label] of [
    [k.baseResponse, "la respuesta inicial"],
    [k.shortTermRate, "la tasa de habituación a corto plazo"],
    [k.longTermRate, "la tasa de habituación a largo plazo"],
    [k.sensitizationRate, "la tasa de sensibilización"],
  ] as const) {
    if (!(v >= 0 && v <= 1)) fail(`${label} debe estar entre 0 y 1`);
  }
  if (
    !(
      k.shortTermDecayS > 0 &&
      k.longTermForgetDays > 0 &&
      k.sensitizationDecayS > 0
    )
  )
    fail("los tiempos de recuperación deben ser mayores que 0");
  if (!(k.sensitizationGain >= 0))
    fail("la ganancia de la sensibilización no puede ser negativa");
  if (!(Number.isInteger(p.blockSize) && p.blockSize > 0))
    fail("el tamaño del bloque debe ser un entero mayor que 0");
  const ids = new Set<string>();
  for (const s of p.stimuli) {
    if (!s.id || ids.has(s.id))
      fail(`id de estímulo repetido o vacío: "${s.id}"`);
    if (!(s.intensity > 0 && s.intensity <= 3))
      fail(`la intensidad de "${s.label}" debe estar entre 0 y 3`);
    ids.add(s.id);
  }
  if (p.phases.length === 0) fail("debe tener al menos una fase");
  for (const ph of p.phases) {
    if (!ids.has(ph.stimulus))
      fail(`estímulo desconocido "${ph.stimulus}" en "${ph.name}"`);
    if (!(Number.isInteger(ph.count) && ph.count > 0))
      fail(`número de presentaciones no válido en "${ph.name}"`);
    if (!(ph.isiS > STIMULUS_S))
      fail(
        `el intervalo entre estímulos en "${ph.name}" debe ser mayor que ${STIMULUS_S} s`,
      );
    if (!((ph.restBeforeS ?? 0) >= 0))
      fail(`el descanso antes de "${ph.name}" no puede ser negativo`);
  }
}

/** The stimuli as the Skinner box view expects them. */
export function habituationBoxStimuli(p: HabituationProtocol): StimulusDef[] {
  return p.stimuli.map((s) => ({
    id: s.id,
    label: s.label,
    kind: s.kind,
    alpha: 0,
  }));
}

interface Planned {
  phaseIndex: number;
  trialInPhase: number;
  stimulus: HabituationStimulusDef;
  /** Ticks from the previous onset (or phase start) to this onset. */
  waitTicks: number;
}

export class HabituationSession implements Steppable {
  readonly protocol: HabituationProtocol;
  readonly seed: number;
  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  private readonly rng: Rng;
  /** Momentary thresholds of the decisions (see steady.ts). */
  private readonly thresholds: Thresholds;
  /** Slow drift of its reactivity (see steady.ts). */
  private readonly reactivity: Reactivity;
  private readonly k: HabituationParams;
  private readonly plan: Planned[] = [];
  private readonly records: HabituationTrial[] = [];
  private events: HabituationEvent[] = [];

  private tick = 0;
  private finished = false;
  private next = 0;
  private waitLeft = 0;
  private stimulusUntil = -1;
  private responseUntil = -1;
  private current?: Planned;
  private block = 0;
  private blockCount = 0;
  /** Seconds of home-cage rest added so far (not simulated tick by tick). */
  private restS = 0;
  /** Time (s) at which the processes were last brought up to date. */
  private updatedS = 0;
  private readonly short = new Map<string, number>();
  private readonly long = new Map<string, number>();
  private arousal = 0;

  constructor(protocol: HabituationProtocol, seed: number) {
    validateHabituationProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.k = { ...DEFAULT_HABITUATION_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.thresholds = new Thresholds(this.rng);
    this.reactivity = new Reactivity(this.rng);
    const byId = new Map(protocol.stimuli.map((s) => [s.id, s]));
    protocol.phases.forEach((ph, phaseIndex) => {
      for (let i = 0; i < ph.count; i++) {
        this.plan.push({
          phaseIndex,
          trialInPhase: i + 1,
          stimulus: byId.get(ph.stimulus) as HabituationStimulusDef,
          // The first presentation of a phase comes a few seconds after it starts.
          waitTicks: secondsToTicks(i === 0 ? Math.min(ph.isiS, 10) : ph.isiS),
        });
      }
    });
    this.enterTrial(0);
  }

  get done(): boolean {
    return this.finished;
  }

  get trialLog(): readonly HabituationTrial[] {
    return this.records;
  }

  drainEvents(): HabituationEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private get nowS(): number {
    return (this.tick * TICK_MS) / 1000 + this.restS;
  }

  /** Let the processes decay up to now. */
  private decay(): void {
    const dt = this.nowS - this.updatedS;
    if (dt <= 0) return;
    const fs = Math.exp(-dt / this.k.shortTermDecayS);
    const fl = Math.exp(-dt / DAY_S / this.k.longTermForgetDays);
    for (const [id, v] of this.short) this.short.set(id, v * fs);
    for (const [id, v] of this.long) this.long.set(id, v * fl);
    this.arousal *= Math.exp(-dt / this.k.sensitizationDecayS);
    this.updatedS = this.nowS;
  }

  probability(s: HabituationStimulusDef): number {
    const r0 = Math.min(1, this.k.baseResponse * s.intensity);
    const p =
      r0 *
        (1 - (this.short.get(s.id) ?? 0)) *
        (1 - (this.long.get(s.id) ?? 0)) +
      this.k.sensitizationGain * this.arousal;
    return Math.min(1, p);
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    if (this.stimulusUntil >= 0 && this.tick >= this.stimulusUntil) {
      this.stimulusUntil = -1;
      if (this.next + 1 < this.plan.length) this.enterTrial(this.next + 1);
      else {
        this.finished = true;
        this.events.push({ type: "session_end", tick: this.tick });
      }
      return;
    }
    if (this.stimulusUntil < 0) {
      this.waitLeft--;
      if (this.waitLeft <= 0) this.present();
    }
  }

  private enterTrial(index: number): void {
    const prev = this.plan[index - 1];
    const t = this.plan[index] as Planned;
    this.next = index;
    if (!prev || prev.phaseIndex !== t.phaseIndex) {
      const ph = this.protocol.phases[t.phaseIndex] as HabituationPhaseDef;
      this.restS += ph.restBeforeS ?? 0;
      this.events.push({
        type: "phase_start",
        tick: this.tick,
        phaseIndex: t.phaseIndex,
        name: ph.name,
      });
      if (this.blockCount > 0 && !ph.continues) this.blockCount = this.protocol.blockSize;
    }
    // Onset-to-onset interval: the stimulus itself takes STIMULUS_S.
    this.waitLeft =
      t.trialInPhase === 1
        ? t.waitTicks
        : Math.max(1, t.waitTicks - secondsToTicks(STIMULUS_S));
  }

  private present(): void {
    const t = this.plan[this.next] as Planned;
    this.current = t;
    this.decay();
    const s = t.stimulus;
    const p = this.probability(s);
    const responded = this.thresholds.passes(p * this.reactivity.next(), s.id);
    if (responded) this.responseUntil = this.tick + secondsToTicks(RESPONSE_S);
    const short = this.short.get(s.id) ?? 0;
    const long = this.long.get(s.id) ?? 0;
    if (this.blockCount >= this.protocol.blockSize || this.block === 0) {
      this.block++;
      this.blockCount = 0;
    }
    this.blockCount++;
    const ph = this.protocol.phases[t.phaseIndex] as HabituationPhaseDef;
    this.records.push({
      trial: this.records.length + 1,
      phaseIndex: t.phaseIndex,
      phaseName: ph.name,
      trialInPhase: t.trialInPhase,
      block: this.block,
      stimulus: s.label,
      responded,
      probability: p,
      shortTerm: short,
      longTerm: long,
      arousal: this.arousal,
      timeS: this.nowS,
    });
    this.events.push({
      type: "habituation_trial",
      tick: this.tick,
      record: this.records.at(-1) as HabituationTrial,
    });
    // Learning from this presentation. Long-term habituation needs the
    // stimulus to be surprising: it grows less while it is still primed.
    // Intense stimuli habituate more slowly (Thompson & Spencer, 1966).
    const ease = 1 / Math.max(1, s.intensity);
    this.long.set(
      s.id,
      long + ease * this.k.longTermRate * (1 - short) * (1 - long),
    );
    this.short.set(s.id, short + ease * this.k.shortTermRate * (1 - short));
    this.arousal +=
      this.k.sensitizationRate *
      Math.max(0, s.intensity - 1) *
      (1 - this.arousal);
    this.stimulusUntil = this.tick + secondsToTicks(STIMULUS_S);
  }

  private ratActivity(): RatActivity {
    if (this.tick < this.responseUntil && this.current)
      return this.current.stimulus.response;
    return "explore";
  }

  snapshot(): HabituationSnapshot {
    const t = this.plan[this.next] as Planned;
    const ph = this.protocol.phases[t.phaseIndex] as HabituationPhaseDef;
    const s = t.stimulus;
    // Read-only view of the processes now (without changing the state).
    const dt = this.nowS - this.updatedS;
    const short =
      (this.short.get(s.id) ?? 0) * Math.exp(-dt / this.k.shortTermDecayS);
    const long =
      (this.long.get(s.id) ?? 0) *
      Math.exp(-dt / DAY_S / this.k.longTermForgetDays);
    const arousal = this.arousal * Math.exp(-dt / this.k.sensitizationDecayS);
    const r0 = Math.min(1, this.k.baseResponse * s.intensity);
    return {
      kind: "habituation",
      tick: this.tick,
      timeS: this.nowS,
      done: this.finished,
      phaseIndex: t.phaseIndex,
      phaseName: ph.name,
      trial: this.records.length,
      totalTrials: this.plan.length,
      activeCues: this.stimulusUntil >= 0 && !this.finished ? [s.id] : [],
      usOn: false,
      rat: { activity: this.ratActivity(), presses: 0, pellets: 0, fear: 0 },
      shortTerm: short,
      longTerm: long,
      arousal,
      probability: Math.min(
        1,
        r0 * (1 - short) * (1 - long) + this.k.sensitizationGain * arousal,
      ),
    };
  }
}
