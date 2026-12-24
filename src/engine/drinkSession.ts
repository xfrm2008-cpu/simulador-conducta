/**
 * Drinking from a water bottle: taste aversion and preparedness (Bouton,
 * 2016, ch. 2, pp. 55-56 and 68-73; ch. 6, pp. 208-215).
 *
 * Each trial is one day. The rat drinks from the bottle for a while; the
 * water can carry a taste (saccharin, vinegar) and/or be "bright-noisy"
 * (each lick flashes a light and clicks, Garcia & Koelling, 1966). After the
 * drink, or during it, an outcome may follow: illness (a lithium chloride
 * injection, possibly hours later) or a shock to the feet. Licks are counted
 * in every drink; fewer licks mean a stronger aversion.
 *
 * Model: Rescorla-Wagner learning through Bouton's retrieval model (with
 * extinction tied to time and context only when the protocol asks for it, for
 * spontaneous recovery), with an effective salience on each trial
 *   α_eff = α · relevance(cue kind, outcome) · delay(outcome, delay),
 * where relevance encodes preparedness (taste goes with illness, sights and
 * sounds with shock; Garcia & Koelling, 1966) and delay is how much of the
 * cue's trace is left when the outcome arrives: minutes for shock, hours for
 * illness (Smith & Roll, 1967). Licks per minute = base · (1 − V), never
 * below a small floor.
 *
 * Long waits (hours between the drink and the illness, days between trials)
 * are compressed: a few seconds of simulation stand for them, and the clock
 * shown to the student adds the full time.
 *
 * Determinism: all randomness uses the seeded Rng.
 */
import { secondsToTicks, TICK_MS, type Steppable } from "./fixedStep";
import {
  DEFAULT_RETRIEVAL_PARAMS,
  RetrievalModel,
  type AssociativeModel,
  type ModelSetup,
} from "./associativeModel";
import type { BehaviorSnapshot, RatActivity } from "./ratBehavior";
import { Rng } from "./rng";
import { Pacer } from "./steady";

export type DrinkCueKind = "taste" | "audiovisual";
export type DrinkOutcome = "illness" | "shock";

export interface DrinkCueDef {
  id: string;
  label: string;
  kind: DrinkCueKind;
  alpha: number;
}

export interface DrinkDef {
  /** Cues carried by the water (empty = plain water). */
  cues: string[];
  durationS: number;
}

export interface DrinkPhaseDef {
  name: string;
  trials: number;
  /** Drinks of each trial, in order, with `gapS` between them. */
  drinks: DrinkDef[];
  gapS?: number;
  /** Outcome after the last drink (illness after `delayS`) or during it (shock: delayS 0). */
  outcome?: DrinkOutcome;
  delayS?: number;
  /** Days in the home cage before the phase (on top of one day between trials). */
  restDaysBefore?: number;
}

export interface DrinkParams {
  baseLicksPerMin: number;
  /** Fewest licks per minute, as a share of the base (the rat always tastes a little). */
  lickFloor: number;
  betaReinforced: number;
  betaNonreinforced: number;
  /** Salience multiplier of a cue with an outcome it does not "belong" with. */
  mismatchRelevance: number;
  /** Delay (s) at which half of the trace is left, for shock and for illness. */
  shockHalfDelayS: number;
  illnessHalfDelayS: number;
}

export const DEFAULT_DRINK_PARAMS: DrinkParams = {
  baseLicksPerMin: 300,
  lickFloor: 0.03,
  betaReinforced: 1,
  betaNonreinforced: 0.44,
  mismatchRelevance: 0.1,
  shockHalfDelayS: 10,
  illnessHalfDelayS: 12 * 3600,
};

export interface DrinkProtocol {
  version: 1;
  kind: "drink";
  name: string;
  description?: string;
  cues: DrinkCueDef[];
  params: DrinkParams;
  /** Extinction as context-dependent learning (spontaneous recovery). Default: plain RW. */
  extinction?: "retrieval";
  phases: DrinkPhaseDef[];
}

export interface DrinkRecord {
  trial: number;
  phaseIndex: number;
  phaseName: string;
  trialInPhase: number;
  cues: string[];
  licks: number;
  licksPerMin: number;
  /** Aversion (ΣV) to what was in the water when the drink started. */
  aversion: number;
  outcome?: DrinkOutcome;
  /** Clock (s since the start of the experiment, waits included). */
  clockS: number;
}

export interface DrinkSnapshot {
  kind: "drink";
  tick: number;
  timeS: number;
  /** Experiment clock, compressed waits included (s). */
  clockS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  segment: "drink" | "wait" | "sick" | "shock" | "done";
  waitLabel: string;
  activeCues: string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
  strengths: Record<string, number>;
  licks: number;
}

export type DrinkEvent =
  | { type: "phase_start"; tick: number; phaseIndex: number; name: string }
  | { type: "drink_record"; tick: number; record: DrinkRecord }
  | { type: "session_end"; tick: number };

/** Simulated seconds shown for any compressed wait. */
const WAIT_SHOWN_S = 3;
const SICK_SHOWN_S = 4;
const SHOCK_S = 0.5;
const DAY_S = 86400;
/**
 * Days for the extinction of a taste aversion to fade: slower than for fear,
 * since Rosas and Bouton (1996) found a modest recovery after 28 days.
 * Illustrative.
 */
const TASTE_EXTINCTION_FORGETTING_DAYS = 70;

export function validateDrinkProtocol(p: DrinkProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== "drink")
    fail("versión o tipo de protocolo no soportado");
  const k = { ...DEFAULT_DRINK_PARAMS, ...p.params };
  if (!(k.baseLicksPerMin > 0 && k.lickFloor >= 0 && k.lickFloor < 1))
    fail("la tasa de lametones debe ser positiva");
  if (
    ![k.betaReinforced, k.betaNonreinforced, k.mismatchRelevance].every(
      (x) => x >= 0 && x <= 1,
    )
  )
    fail("β y la relevancia deben estar entre 0 y 1");
  if (!(k.shockHalfDelayS > 0 && k.illnessHalfDelayS > 0))
    fail("las demoras de la huella deben ser mayores que 0");
  const ids = new Set(p.cues.map((c) => c.id));
  for (const c of p.cues)
    if (!(c.alpha > 0 && c.alpha <= 1))
      fail(`la saliencia de "${c.label}" debe estar entre 0 y 1`);
  if (p.phases.length === 0) fail("debe tener al menos una fase");
  for (const ph of p.phases) {
    if (!(Number.isInteger(ph.trials) && ph.trials > 0))
      fail(
        `el número de ensayos de "${ph.name}" debe ser un entero mayor que 0`,
      );
    if (ph.drinks.length === 0)
      fail(`"${ph.name}" debe tener al menos una bebida`);
    for (const d of ph.drinks) {
      if (!(d.durationS > 0))
        fail(`la duración de las bebidas de "${ph.name}" debe ser mayor que 0`);
      for (const c of d.cues)
        if (!ids.has(c)) fail(`el estímulo "${c}" no está definido`);
    }
    if (
      !(
        (ph.delayS ?? 0) >= 0 &&
        (ph.restDaysBefore ?? 0) >= 0 &&
        (ph.gapS ?? 0) >= 0
      )
    )
      fail(`los tiempos de "${ph.name}" no pueden ser negativos`);
    if (ph.outcome && ph.outcome !== "illness" && ph.outcome !== "shock")
      fail(`consecuencia desconocida en "${ph.name}"`);
  }
}

/** Share of a cue's trace left when the outcome arrives `delayS` after it. */
export function traceLeft(
  params: DrinkParams,
  outcome: DrinkOutcome,
  delayS: number,
): number {
  const half =
    outcome === "illness" ? params.illnessHalfDelayS : params.shockHalfDelayS;
  return 1 / (1 + (delayS / half) ** 3);
}

/** Preparedness: how readily a cue kind is associated with an outcome. */
export function relevance(
  params: DrinkParams,
  kind: DrinkCueKind,
  outcome: DrinkOutcome,
): number {
  return (kind === "taste") === (outcome === "illness")
    ? 1
    : params.mismatchRelevance;
}

interface Step {
  kind: "drink" | "wait" | "sick" | "shock";
  ticks: number;
  /** Clock time the step stands for (s). */
  clockS: number;
  cues: string[];
  label: string;
}

export class DrinkSession implements Steppable {
  readonly protocol: DrinkProtocol;
  readonly seed: number;
  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  private readonly rng: Rng;
  /** Pace of the responses (see steady.ts). */
  private readonly pacer: Pacer;
  private readonly k: DrinkParams;
  private readonly model: AssociativeModel;
  private readonly alpha: Record<string, number> = {};
  private events: DrinkEvent[] = [];

  private tick = 0;
  private clockS = 0;
  private finished = false;
  private phaseIdx = 0;
  private trialInPhase = 0;
  private trialCount = 0;
  private steps: Step[] = [];
  private stepIdx = 0;
  private stepStartTick = 0;
  private stepStartClock = 0;
  private licks = 0;
  private totalLicks = 0;
  private lickShowUntil = -1;
  private lickRatePerTick = 0;
  private drinkAversion = 0;
  private drinkIndex = 0;

  constructor(protocol: DrinkProtocol, seed: number) {
    validateDrinkProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.k = { ...DEFAULT_DRINK_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.pacer = new Pacer(this.rng);
    for (const c of protocol.cues) this.alpha[c.id] = c.alpha;
    const setup: ModelSetup = {
      alpha: this.alpha,
      betaReinforced: this.k.betaReinforced,
      betaNonreinforced: this.k.betaNonreinforced,
      contextAlpha: null,
    };
    // The retrieval model reads α on every trial, so the effective salience can
    // change per trial. Without 'retrieval', extinction is permanent and
    // context-free (no spontaneous recovery).
    this.model = new RetrievalModel(
      setup,
      protocol.extinction === "retrieval"
        ? {
            ...DEFAULT_RETRIEVAL_PARAMS,
            forgettingDays: TASTE_EXTINCTION_FORGETTING_DAYS,
          }
        : { contextSimilarity: 1, forgettingDays: Number.POSITIVE_INFINITY },
    );
    this.enterPhase(0, true);
  }

  get done(): boolean {
    return this.finished;
  }

  drainEvents(): DrinkEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private get phase(): DrinkPhaseDef {
    return this.protocol.phases[this.phaseIdx] as DrinkPhaseDef;
  }

  private enterPhase(index: number, first = false): void {
    this.phaseIdx = index;
    this.trialInPhase = 0;
    this.events.push({
      type: "phase_start",
      tick: this.tick,
      phaseIndex: index,
      name: this.phase.name,
    });
    const rest = this.phase.restDaysBefore ?? 0;
    if (rest > 0) this.model.rest(rest);
    this.startTrial(
      first ? 0 : DAY_S + rest * DAY_S,
      rest > 0 ? `${rest} días en la jaula hogar` : "un día en la jaula hogar",
    );
  }

  /** Builds the steps of the next trial, preceded by a compressed wait of `waitS`. */
  private startTrial(waitS: number, waitLabel: string): void {
    const ph = this.phase;
    this.trialInPhase++;
    const steps: Step[] = [];
    if (waitS > 0)
      steps.push({
        kind: "wait",
        ticks: secondsToTicks(WAIT_SHOWN_S),
        clockS: waitS,
        cues: [],
        label: waitLabel,
      });
    ph.drinks.forEach((d, i) => {
      if (i > 0 && (ph.gapS ?? 0) > 0) steps.push(this.wait(ph.gapS as number));
      const ticks = secondsToTicks(d.durationS);
      steps.push({
        kind: "drink",
        ticks,
        clockS: d.durationS,
        cues: [...d.cues],
        label: "",
      });
      if (i === ph.drinks.length - 1 && ph.outcome === "shock")
        steps.push({
          kind: "shock",
          ticks: secondsToTicks(SHOCK_S),
          clockS: SHOCK_S,
          cues: [...d.cues],
          label: "",
        });
    });
    if (ph.outcome === "illness") {
      if ((ph.delayS ?? 0) > 0) steps.push(this.wait(ph.delayS as number));
      steps.push({
        kind: "sick",
        ticks: secondsToTicks(SICK_SHOWN_S),
        clockS: 3600,
        cues: [],
        label: "malestar (cloruro de litio)",
      });
    }
    this.steps = steps;
    this.stepIdx = 0;
    this.drinkIndex = 0;
    this.enterStep();
  }

  private wait(seconds: number): Step {
    const label =
      seconds >= 3600
        ? `espera de ${+(seconds / 3600).toFixed(1)} h`
        : `espera de ${Math.round(seconds / 60)} min`;
    return {
      kind: "wait",
      ticks:
        seconds <= WAIT_SHOWN_S
          ? secondsToTicks(seconds)
          : secondsToTicks(WAIT_SHOWN_S),
      clockS: seconds,
      cues: [],
      label,
    };
  }

  private get step_(): Step {
    return this.steps[this.stepIdx] as Step;
  }

  private enterStep(): void {
    const s = this.step_;
    this.stepStartTick = this.tick;
    this.stepStartClock = this.clockS;
    if (s.kind === "drink") {
      this.licks = 0;
      this.drinkAversion = Math.max(0, this.model.predict(s.cues, "A"));
      const perMin =
        this.k.baseLicksPerMin *
        Math.max(this.k.lickFloor, 1 - this.drinkAversion);
      this.lickRatePerTick = (perMin / 60) * (TICK_MS / 1000);
    }
    if (s.kind === "shock" || s.kind === "sick")
      this.reinforcerTicks.push(this.tick);
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    const s = this.step_;
    const elapsed = this.tick - this.stepStartTick;
    this.clockS = this.stepStartClock + (s.clockS * elapsed) / s.ticks;
    if (
      s.kind === "drink" &&
      this.pacer.advance(Math.min(1, this.lickRatePerTick))
    ) {
      this.licks++;
      this.totalLicks++;
      this.lickShowUntil = this.tick + 2;
    }
    if (elapsed < s.ticks) return;
    this.clockS = this.stepStartClock + s.clockS;
    if (s.kind === "drink") this.endDrink(s);
    this.stepIdx++;
    if (this.stepIdx < this.steps.length) {
      this.enterStep();
      return;
    }
    this.learn();
    if (this.trialInPhase < this.phase.trials) {
      this.model.rest(1);
      this.startTrial(DAY_S, "un día en la jaula hogar");
    } else if (this.phaseIdx + 1 < this.protocol.phases.length) {
      this.model.rest(1);
      this.enterPhase(this.phaseIdx + 1);
    } else {
      this.finished = true;
      this.events.push({ type: "session_end", tick: this.tick });
    }
  }

  private endDrink(s: Step): void {
    this.trialCount++;
    const ph = this.phase;
    const isLast = this.drinkIndex === ph.drinks.length - 1;
    this.events.push({
      type: "drink_record",
      tick: this.tick,
      record: {
        trial: this.trialCount,
        phaseIndex: this.phaseIdx,
        phaseName: ph.name,
        trialInPhase: this.trialInPhase,
        cues: [...s.cues],
        licks: this.licks,
        licksPerMin: this.licks / (s.clockS / 60),
        aversion: this.drinkAversion,
        ...(isLast && ph.outcome ? { outcome: ph.outcome } : {}),
        clockS: this.clockS,
      },
    });
    this.drinkIndex++;
  }

  /** End of the trial: every drink's cues learn about the outcome (or its absence). */
  private learn(): void {
    const ph = this.phase;
    const outcome = ph.outcome;
    const cues = [...new Set(ph.drinks.flatMap((d) => d.cues))];
    if (cues.length === 0) return;
    // Delay from the end of each cue's last drink to the outcome.
    const delays = new Map<string, number>();
    let t = 0;
    const ends: number[] = [];
    ph.drinks.forEach((d, i) => {
      if (i > 0) t += ph.gapS ?? 0;
      t += d.durationS;
      ends.push(t);
    });
    const outcomeAt = outcome === "shock" ? t : t + (ph.delayS ?? 0);
    ph.drinks.forEach((d, i) => {
      for (const c of d.cues)
        delays.set(c, Math.max(0, outcomeAt - (ends[i] as number)));
    });
    for (const c of this.protocol.cues) {
      const base = c.alpha;
      this.alpha[c.id] = outcome
        ? base *
          relevance(this.k, c.kind, outcome) *
          traceLeft(this.k, outcome, delays.get(c.id) ?? 0)
        : base;
    }
    this.model.trial(cues, outcome ? 1 : 0, "A");
    for (const c of this.protocol.cues) this.alpha[c.id] = c.alpha;
  }

  snapshot(): DrinkSnapshot {
    const s = this.finished ? null : this.step_;
    return {
      kind: "drink",
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      clockS: this.clockS,
      done: this.finished,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      segment: s ? s.kind : "done",
      waitLabel: s?.label ?? "",
      activeCues:
        s && (s.kind === "drink" || s.kind === "shock")
          ? s.cues.filter(
              (c) =>
                this.protocol.cues.find((x) => x.id === c)?.kind !==
                  "audiovisual" || this.tick < this.lickShowUntil,
            )
          : [],
      usOn: s?.kind === "shock",
      rat: { activity: this.activity(s), presses: 0, pellets: 0, fear: 0 },
      strengths: this.model.snapshot("A"),
      licks: this.totalLicks,
    };
  }

  private activity(s: Step | null): RatActivity {
    if (!s) return "explore";
    if (s.kind === "shock") return "shock";
    if (s.kind === "sick") return "freeze";
    if (s.kind === "drink")
      return this.lickRatePerTick * 20 * 60 > 0.3 * this.k.baseLicksPerMin
        ? "drink"
        : "explore";
    return "explore";
  }
}
