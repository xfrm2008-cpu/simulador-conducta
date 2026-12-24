/**
 * Avoidance, escape and learned helplessness with the grid floor and the
 * lever (Bouton, 2016, ch. 10, pp. 412-436).
 *
 * Procedures, phase by phase:
 * - 'signaled': a warning signal (tone) comes on; if the rat presses during
 *   the signal, the shock is avoided (and the tone goes off, unless
 *   `csTerminates` is false); otherwise the shock comes at the end of the
 *   warning interval and stays on until a press (escape) or `maxShockS`.
 * - 'sidman': free-operant avoidance (Sidman, 1953; fig. 10.4). Brief shocks
 *   every S-S seconds; each press postpones the next shock by R-S seconds.
 * - 'escape': shock trials without a signal; a press turns the shock off.
 * - 'inescapable': the same shocks, but presses do nothing; each shock lasts
 *   `shockS` on average (the mean escape latency of a trained escapable rat,
 *   see docs/parametros.md for this simplification of yoking).
 * - 'rest': time in the box without shocks.
 *
 * Model (Mowrer's two-factor theory, pp. 412-418, plus controllability,
 * pp. 431-436):
 * - Factor 1, Pavlovian fear: the warning signal (Vcs) and the box (Vctx)
 *   gain fear with each shock (Rescorla-Wagner) and lose it when the signal
 *   ends without shock. In Sidman avoidance the time since the last response
 *   or shock is the signal (Anger, 1963): fear grows as the R-S interval runs.
 * - Factor 2, reinforcement by fear reduction: a press that removes fear
 *   (turns off the signal, resets the Sidman clock) strengthens the
 *   avoidance response A in proportion to the fear removed; a press that
 *   turns off the shock (escape) strengthens it too. A delayed end of the
 *   signal reinforces less (Mowrer & Lamoureaux, 1942).
 * - Fear also makes the rat freeze (a species-specific defence reaction,
 *   Bolles, 1970), which competes with pressing: lever-press avoidance is
 *   slow and incomplete (p. 420).
 * - Controllability: the rat keeps counts of shock endings that followed its
 *   response and of those that did not; their ratio C (a Beta estimate)
 *   scales how much it tries and learns during shock (motivational and
 *   cognitive deficits of learned helplessness). Counts are not forgotten, so
 *   earlier escapable shocks protect against later inescapable ones (the
 *   immunization effect).
 *
 * Determinism: all randomness uses the seeded Rng.
 */
import { secondsToTicks, TICK_MS, type Steppable } from "./fixedStep";
import type { BehaviorSnapshot, RatActivity } from "./ratBehavior";
import { PRESS_DISPLAY_S } from "./ratBehavior";
import { Rng } from "./rng";
import { Pacer } from "./steady";

export type AversiveProcedure =
  | "signaled"
  | "sidman"
  | "escape"
  | "inescapable"
  | "rest";

export interface AversivePhaseDef {
  /** Spanish name shown in the UI. */
  name: string;
  procedure: AversiveProcedure;
  /** Duration (s) of 'sidman' and 'rest' phases. */
  durationS?: number;
  /** Trials of 'signaled', 'escape' and 'inescapable' phases. */
  trials?: number;
  /** Mean interval between trials (s), uniform ±50 %. Default 60. */
  itiMeanS?: number;
  /** 'signaled': warning signal before the shock (s). Default 10. */
  warningS?: number;
  /** 'signaled': the press turns the signal off. Default true. */
  csTerminates?: boolean;
  /** 'signaled': when the signal does not go off with the press, how long it stays on afterwards (s). Default 10. */
  csAfterResponseS?: number;
  /** 'signaled' and 'escape': the shock ends by itself after this many seconds. Default 30. */
  maxShockS?: number;
  /** 'inescapable': mean shock duration (s). Default 5. */
  shockS?: number;
  /** 'sidman': shock-shock interval (s). Default 5. */
  ssS?: number;
  /** 'sidman': response-shock interval (s). Default 20. */
  rsS?: number;
  /** Box where the phase runs ("A", "B"...). A new box starts without context fear. Default "A". */
  box?: string;
  /**
   * The response that works in this phase is another one (nose panel in phase
   * 1, jumping the barrier in phase 2; Seligman & Maier, 1967): it starts at
   * its initial strength. What was learned about control is kept.
   */
  newResponse?: boolean;
}

export interface AversiveParams {
  /** Strength of the lever press as an avoidance/escape response at the start (0..1). */
  initialStrength: number;
  /** Presses per minute at full strength and full fear. */
  pressRatePerMin: number;
  /** Shock-elicited activity: share of the full rate the rat presses by chance while shocked. */
  shockActivity: number;
  /** Strengthening of the response per unit of fear removed by a press. */
  avoidanceLearningRate: number;
  /** Strengthening of the response per escape. */
  escapeLearningRate: number;
  /** Fear learning rate of the warning signal and of the Sidman clock per shock. */
  fearLearningRate: number;
  /** Fear extinction rate of the warning signal when it ends without shock. */
  fearExtinctionRate: number;
  /** Freezing: fraction of time frozen = 1 − exp(−gain · fear). */
  freezeGain: number;
}

export const DEFAULT_AVERSIVE_PARAMS: AversiveParams = {
  initialStrength: 0.02,
  pressRatePerMin: 40,
  shockActivity: 0.1,
  avoidanceLearningRate: 0.15,
  escapeLearningRate: 0.004,
  fearLearningRate: 0.25,
  fearExtinctionRate: 0.05,
  freezeGain: 1.6,
};

export interface AversiveProtocol {
  version: 1;
  kind: "aversive";
  name: string;
  description?: string;
  params: AversiveParams;
  phases: AversivePhaseDef[];
}

export type AversiveOutcome = "avoid" | "escape" | "fail" | "inescapable";

/** One record per shock trial ('signaled', 'escape', 'inescapable'). */
export interface AversiveTrial {
  trial: number;
  phaseIndex: number;
  phaseName: string;
  outcome: AversiveOutcome;
  /** Seconds from the start of the signal (or shock) to the press; null if none. */
  latencyS: number | null;
  /** Fear of the warning signal after the trial. */
  fearCs: number;
  /** Estimated control over shock (0..1) after the trial. */
  control: number;
  /** Strength of the avoidance response after the trial. */
  strength: number;
}

/** One record per minute (all procedures). */
export interface AversiveMinute {
  minute: number;
  phaseIndex: number;
  phaseName: string;
  presses: number;
  shocks: number;
}

export interface AversiveSnapshot {
  kind: "aversive";
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  procedure: AversiveProcedure;
  /** What is happening now. */
  state: "iti" | "warning" | "shock" | "free";
  activeCues: string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
  shocks: number;
  strength: number;
  fearCs: number;
  fearContext: number;
  control: number;
}

export type AversiveEvent =
  | { type: "phase_start"; tick: number; phaseIndex: number; name: string }
  | { type: "aversive_trial"; tick: number; record: AversiveTrial }
  | { type: "aversive_minute"; tick: number; record: AversiveMinute }
  | { type: "session_end"; tick: number };

/** Warning signal id (shown as the tone in the box). */
export const WARNING_CUE = "T";
/** Brief Sidman shock (s). */
const SIDMAN_SHOCK_S = 0.5;
/** Context fear per shock and its time constant without shocks (s). */
const CONTEXT_FEAR_RATE = 0.1;
const CONTEXT_FEAR_DECAY_S = 600;
/** Hyperbolic discount (per s) of a delayed end of the warning signal. */
const OFFSET_DELAY_DISCOUNT = 0.6;
/** Weakening of the response per press that removes no fear. */
const UNREINFORCED_DECAY = 0.003;
/** Prior counts of controlled and uncontrolled shock endings (C starts at 0.5). */
const CONTROL_PRIOR = 2;
/** Sidman: fear of the clock falls off with the time left to the next shock (s). */
const SIDMAN_FEAR_TAU_S = 5;
/** Lowest share of its activity a rat keeps when it has learned it has no control (fig. 10.11). */
const HELPLESSNESS_FLOOR = 0.3;
/** Mean freezing bout (s). */
const FREEZE_BOUT_S = 2;
const TICKS_PER_MIN = (60 * 1000) / TICK_MS;

export function validateAversiveProtocol(p: AversiveProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== "aversive")
    fail("versión o tipo de protocolo no soportado");
  const k = { ...DEFAULT_AVERSIVE_PARAMS, ...p.params };
  const unit = (x: number) => Number.isFinite(x) && x >= 0 && x <= 1;
  if (!unit(k.initialStrength) || !unit(k.shockActivity))
    fail(
      "la fuerza inicial y la actividad durante el choque deben estar entre 0 y 1",
    );
  if (!(k.pressRatePerMin > 0 && k.pressRatePerMin <= 300))
    fail("la tasa de presiones debe estar entre 0 y 300 por minuto");
  if (
    ![
      k.avoidanceLearningRate,
      k.escapeLearningRate,
      k.fearLearningRate,
      k.fearExtinctionRate,
    ].every(unit)
  )
    fail("las tasas de aprendizaje deben estar entre 0 y 1");
  if (!(k.freezeGain >= 0))
    fail("la ganancia del congelamiento no puede ser negativa");
  if (p.phases.length === 0) fail("debe tener al menos una fase");
  for (const ph of p.phases) {
    const pos = (x: number | undefined, what: string) => {
      if (x !== undefined && !(x > 0))
        fail(`${what} en "${ph.name}" debe ser mayor que 0`);
    };
    if (
      !["signaled", "sidman", "escape", "inescapable", "rest"].includes(
        ph.procedure,
      )
    )
      fail(`procedimiento desconocido en "${ph.name}"`);
    if (ph.procedure === "sidman" || ph.procedure === "rest") {
      if (!((ph.durationS ?? 0) > 0))
        fail(`la duración de "${ph.name}" debe ser mayor que 0`);
    } else if (!(Number.isInteger(ph.trials) && (ph.trials as number) >= 1)) {
      fail(`el número de ensayos de "${ph.name}" debe ser un entero ≥ 1`);
    }
    pos(ph.itiMeanS, "el intervalo entre ensayos");
    pos(ph.warningS, "la duración del aviso");
    pos(ph.maxShockS, "la duración máxima del choque");
    pos(ph.shockS, "la duración del choque");
    pos(ph.ssS, "el intervalo choque-choque");
    pos(ph.rsS, "el intervalo respuesta-choque");
    if (ph.csAfterResponseS !== undefined && !(ph.csAfterResponseS >= 0))
      fail(`el aviso tras la respuesta en "${ph.name}" no puede ser negativo`);
  }
}

/** Spanish label of a procedure, e.g. for the status line. */
export function procedureLabel(ph: AversivePhaseDef): string {
  switch (ph.procedure) {
    case "signaled":
      return `evitación señalada (aviso de ${ph.warningS ?? 10} s)`;
    case "sidman":
      return `evitación de Sidman (C-C ${ph.ssS ?? 5} s, R-C ${ph.rsS ?? 20} s)`;
    case "escape":
      return "choques escapables";
    case "inescapable":
      return "choques inescapables";
    case "rest":
      return "sin choques";
  }
}

type TrialState = "iti" | "warning" | "shock";

export class AversiveSession implements Steppable {
  readonly protocol: AversiveProtocol;
  readonly seed: number;
  readonly pressTicks: number[] = [];
  /** No food in this procedure (kept for the host's common interface). */
  readonly reinforcerTicks: number[] = [];
  private readonly rng: Rng;
  /** Pace of the responses (see steady.ts). */
  private readonly pacer: Pacer;
  private readonly p: AversiveParams;
  private events: AversiveEvent[] = [];
  private readonly trials: AversiveTrial[] = [];

  private tick = 0;
  private phaseIdx = 0;
  private phaseEndTick = Infinity;
  private finished = false;

  /** Learned state. */
  private strength: number;
  private fearCs = 0;
  private fearCtx = 0;
  /** Sidman: fear reached when the R-S (or S-S) interval runs out. */
  private fearClock = 0;
  private controlled = CONTROL_PRIOR;
  private uncontrolled = CONTROL_PRIOR;
  private box = "A";

  /** Trial bookkeeping. */
  private state: TrialState = "iti";
  private stateEnd = 0;
  private trialsLeft = 0;
  private trialStart = 0;
  private trialLatency: number | null = null;
  private trialAvoided = false;
  /** 'signaled' without CS termination: the signal stays on until this tick after the press. */
  private csOffTick = -1;
  /** Sidman: tick of the next shock. */
  private nextShockTick = 0;

  private shockUntil = -1;
  private freezeUntil = -1;
  private pressShownUntil = -1;
  private shocks = 0;
  private minutePresses = 0;
  private minuteShocks = 0;
  private minuteNumber = 0;

  constructor(protocol: AversiveProtocol, seed: number) {
    validateAversiveProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.p = { ...DEFAULT_AVERSIVE_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.pacer = new Pacer(this.rng);
    this.strength = this.p.initialStrength;
    this.box = protocol.phases[0]?.box ?? "A";
    this.enterPhase(0);
  }

  get done(): boolean {
    return this.finished;
  }

  get trialLog(): readonly AversiveTrial[] {
    return this.trials;
  }

  drainEvents(): AversiveEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private get phase(): AversivePhaseDef {
    return this.protocol.phases[this.phaseIdx] as AversivePhaseDef;
  }

  /** Estimated control over shock offset (Beta mean). */
  get control(): number {
    return this.controlled / (this.controlled + this.uncontrolled);
  }

  /** Helplessness factor: 1 with average or good control, down to HELPLESSNESS_FLOOR with none. */
  private get helplessness(): number {
    return Math.max(HELPLESSNESS_FLOOR, Math.min(1, 2 * this.control));
  }

  private get shockOn(): boolean {
    return this.tick < this.shockUntil;
  }

  private get warningOn(): boolean {
    return (
      this.state === "warning" ||
      (this.csOffTick > this.tick && this.phase.procedure === "signaled")
    );
  }

  /** Fear right now: box + warning signal or Sidman clock. */
  fearNow(): number {
    let f = this.fearCtx;
    if (this.warningOn) f += this.fearCs;
    if (this.phase.procedure === "sidman")
      f += this.clockFear(this.secondsToShock());
    return Math.min(1.5, f);
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    this.fearCtx *= Math.exp(-TICK_MS / 1000 / CONTEXT_FEAR_DECAY_S);
    this.advanceProcedure();
    this.behave();
    if (this.tick % TICKS_PER_MIN === 0) this.closeMinute();
    if (this.phaseDone()) {
      if (this.tick % TICKS_PER_MIN !== 0) this.closeMinute();
      if (this.phaseIdx + 1 < this.protocol.phases.length)
        this.enterPhase(this.phaseIdx + 1);
      else {
        this.finished = true;
        this.events.push({ type: "session_end", tick: this.tick });
      }
    }
  }

  snapshot(): AversiveSnapshot {
    const proc = this.phase.procedure;
    return {
      kind: "aversive",
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      procedure: proc,
      state:
        proc === "sidman" || proc === "rest"
          ? this.shockOn
            ? "shock"
            : "free"
          : this.state,
      activeCues: this.warningOn ? [WARNING_CUE] : [],
      usOn: this.shockOn,
      rat: {
        activity: this.activity(),
        presses: this.pressTicks.length,
        pellets: 0,
        fear: this.fearNow(),
      },
      shocks: this.shocks,
      strength: this.strength,
      fearCs: this.fearCs,
      fearContext: this.fearCtx,
      control: this.control,
    };
  }

  private activity(): RatActivity {
    if (this.shockOn) return "shock";
    if (this.tick < this.pressShownUntil) return "press";
    if (this.tick < this.freezeUntil) return "freeze";
    return "explore";
  }

  private phaseDone(): boolean {
    const proc = this.phase.procedure;
    if (proc === "sidman" || proc === "rest")
      return this.tick >= this.phaseEndTick;
    return (
      this.trialsLeft === 0 &&
      this.state === "iti" &&
      this.tick >= this.stateEnd
    );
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
    const box = ph.box ?? "A";
    if (box !== this.box) this.fearCtx = 0;
    this.box = box;
    if (ph.newResponse) this.strength = this.p.initialStrength;
    this.csOffTick = -1;
    this.state = "iti";
    if (ph.procedure === "sidman" || ph.procedure === "rest") {
      this.phaseEndTick = this.tick + secondsToTicks(ph.durationS ?? 600);
      this.trialsLeft = 0;
      if (ph.procedure === "sidman") this.startClock(ph.ssS ?? 5);
    } else {
      this.phaseEndTick = Infinity;
      this.trialsLeft = ph.trials ?? 0;
      this.stateEnd = this.tick + this.itiTicks();
    }
  }

  private itiTicks(): number {
    const m = this.phase.itiMeanS ?? 60;
    return Math.max(1, secondsToTicks(this.rng.uniform(0.5 * m, 1.5 * m)));
  }

  /** Sidman: seconds left until the next scheduled shock. */
  private secondsToShock(): number {
    return (Math.max(0, this.nextShockTick - this.tick) * TICK_MS) / 1000;
  }

  /** Sidman: fear of the clock when the next shock is `remainingS` away (Anger, 1963). */
  private clockFear(remainingS: number): number {
    return this.fearClock * Math.exp(-remainingS / SIDMAN_FEAR_TAU_S);
  }

  private startClock(lengthS: number): void {
    this.nextShockTick = this.tick + Math.max(1, secondsToTicks(lengthS));
  }

  /** Deliver the start of a shock lasting `seconds`. */
  private shock(seconds: number): void {
    this.shocks++;
    this.minuteShocks++;
    this.shockUntil = this.tick + Math.max(1, secondsToTicks(seconds));
    this.freezeUntil = -1;
    this.fearCtx += CONTEXT_FEAR_RATE * (1 - this.fearCtx);
  }

  private advanceProcedure(): void {
    const ph = this.phase;
    switch (ph.procedure) {
      case "rest":
        return;
      case "sidman":
        if (this.tick >= this.nextShockTick) {
          this.shock(SIDMAN_SHOCK_S);
          // The clock predicted this shock: its fear grows.
          this.fearClock += this.p.fearLearningRate * (1 - this.fearClock);
          this.startClock(ph.ssS ?? 5);
        }
        return;
      default:
        this.advanceTrial(ph);
    }
  }

  private advanceTrial(ph: AversivePhaseDef): void {
    if (this.tick < this.stateEnd) return;
    if (this.state === "iti") {
      if (this.trialsLeft === 0) return;
      this.trialsLeft--;
      this.trialStart = this.tick;
      this.trialLatency = null;
      this.trialAvoided = false;
      if (ph.procedure === "signaled") {
        this.state = "warning";
        this.stateEnd = this.tick + secondsToTicks(ph.warningS ?? 10);
      } else {
        this.startShockState(ph);
      }
    } else if (this.state === "warning") {
      // No press during the warning: the signal is paired with shock.
      this.fearCs += this.p.fearLearningRate * (1 - this.fearCs);
      this.startShockState(ph);
    } else if (this.state === "shock") {
      // The shock ended by itself: not by the rat's response.
      this.uncontrolled++;
      this.endTrial(ph.procedure === "inescapable" ? "inescapable" : "fail");
    }
  }

  private startShockState(ph: AversivePhaseDef): void {
    const seconds =
      ph.procedure === "inescapable"
        ? Math.max(0.5, this.rng.exponential(ph.shockS ?? 5))
        : (ph.maxShockS ?? 30);
    this.state = "shock";
    this.shock(seconds);
    this.stateEnd = this.shockUntil;
  }

  private endTrial(outcome: AversiveOutcome): void {
    this.state = "iti";
    this.shockUntil = Math.min(this.shockUntil, this.tick);
    this.stateEnd = this.tick + this.itiTicks();
    const record: AversiveTrial = {
      trial: this.trials.length + 1,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      outcome,
      latencyS: this.trialLatency,
      fearCs: this.fearCs,
      control: this.control,
      strength: this.strength,
    };
    this.trials.push(record);
    this.events.push({ type: "aversive_trial", tick: this.tick, record });
  }

  private behave(): void {
    const k = this.p;
    let rate: number;
    if (this.shockOn) {
      // Shock elicits activity; a strong response and a sense of control make escape quick.
      rate =
        k.pressRatePerMin *
        Math.min(1, k.shockActivity + this.strength) *
        this.helplessness;
    } else {
      const fear = this.fearNow();
      if (this.tick >= this.freezeUntil && fear > 0.01) {
        const f = Math.min(0.95, 1 - Math.exp(-k.freezeGain * fear));
        if (
          this.rng.chance((f / (FREEZE_BOUT_S * (1 - f))) * (TICK_MS / 1000))
        ) {
          this.freezeUntil =
            this.tick +
            Math.max(1, secondsToTicks(this.rng.exponential(FREEZE_BOUT_S)));
        }
      }
      if (this.tick < this.freezeUntil) return;
      // Fear motivates the avoidance response (and a little exploratory pressing always happens).
      rate =
        k.pressRatePerMin * (0.02 + this.strength * fear * this.helplessness);
    }
    if (!this.pacer.advance((rate / 60) * (TICK_MS / 1000))) return;
    this.pressTicks.push(this.tick);
    this.minutePresses++;
    this.pressShownUntil = this.tick + secondsToTicks(PRESS_DISPLAY_S);
    this.press();
  }

  private reinforce(amount: number): void {
    this.strength +=
      Math.min(1, amount * this.helplessness) * (1 - this.strength);
  }

  private press(): void {
    const ph = this.phase;
    const k = this.p;
    if (ph.procedure === "sidman") {
      // The press resets the clock to the R-S interval. If that moves the next
      // shock further away, fear falls and the press is reinforced; if it brings
      // the shock closer (R-S shorter than the time left), fear rises and the
      // press is punished.
      const before = this.clockFear(this.secondsToShock());
      const rs = ph.rsS ?? 20;
      const change = before - this.clockFear(rs);
      if (change > 0.02) this.reinforce(k.avoidanceLearningRate * change);
      else if (change < -0.02)
        this.strength -=
          Math.min(1, k.avoidanceLearningRate * -change) *
          (this.strength - 0.005);
      else this.strength *= 1 - UNREINFORCED_DECAY;
      this.startClock(rs);
      return;
    }
    if (ph.procedure === "rest" || this.state === "iti") {
      this.strength *= 1 - UNREINFORCED_DECAY;
      return;
    }
    const latency = ((this.tick - this.trialStart) * TICK_MS) / 1000;
    if (this.state === "warning") {
      if (this.trialAvoided) return;
      this.trialAvoided = true;
      this.trialLatency = latency;
      const csAfter =
        ph.csTerminates === false ? (ph.csAfterResponseS ?? 10) : 0;
      // Factor 2: the end of the signal removes its fear; a delayed end reinforces less.
      this.reinforce(
        (k.avoidanceLearningRate * this.fearCs) /
          (1 + OFFSET_DELAY_DISCOUNT * csAfter),
      );
      // The signal ended without shock: some fear extinction.
      this.fearCs += k.fearExtinctionRate * (0 - this.fearCs);
      if (csAfter > 0) this.csOffTick = this.tick + secondsToTicks(csAfter);
      this.endTrial("avoid");
      return;
    }
    if (this.state === "shock") {
      if (ph.procedure === "inescapable") {
        this.strength *= 1 - UNREINFORCED_DECAY;
        return;
      }
      this.trialLatency = latency;
      this.controlled++;
      this.reinforce(k.escapeLearningRate);
      this.endTrial("escape");
    }
  }

  private closeMinute(): void {
    this.minuteNumber++;
    const record: AversiveMinute = {
      minute: this.minuteNumber,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      presses: this.minutePresses,
      shocks: this.minuteShocks,
    };
    this.minutePresses = 0;
    this.minuteShocks = 0;
    this.events.push({ type: "aversive_minute", tick: this.tick, record });
  }
}
