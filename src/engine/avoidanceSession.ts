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
 * - 'pavlovian': the lever is out and the rat is confined; a tone and a
 *   light are paired with shock or not (Rescorla & LoLordo, 1965; fig. 9.15).
 * - 'transfer': Sidman avoidance as in 'sidman', with the tone and the light
 *   presented now and then (the Pavlovian-instrumental transfer test).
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
 * - Transfer: in the 'pavlovian' phases each cue learns fear by
 *   Rescorla-Wagner (a light presented with the tone and no shock becomes a
 *   fear inhibitor). In the test the cue adds its fear (or takes it away) to
 *   the fear of the clock, and fear is what motivates the avoidance response.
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
  | "rest"
  | "pavlovian"
  | "transfer"
  | "freeze-avoid"
  | "freeze-punish";

/** The avoidance response: pressing a lever, crossing a two-way shuttle box or turning a running wheel (Bolles, 1972a). */
export type AvoidanceResponse = "lever" | "shuttle" | "wheel";
export const AVOIDANCE_RESPONSE_LABEL: Record<AvoidanceResponse, string> = {
  lever: "Presionar la palanca",
  shuttle: "Cruzar al otro lado (caja de dos compartimentos)",
  wheel: "Girar la rueda (un cuarto de vuelta)",
};

/** Cues of the transfer procedures: the tone (also the warning signal) and a light. */
export type AversiveCue = "T" | "L";
export const AVERSIVE_CUE_LABEL: Record<AversiveCue, string> = { T: "Tono", L: "Luz" };

export interface AversivePavlovianTrial {
  cues: AversiveCue[];
  shock: boolean;
  count: number;
  /** Fear the shock supports (λ of Rescorla-Wagner, 0..1): a mild shock conditions less fear. Default 1. */
  intensity?: number;
}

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
  /** 'pavlovian': the trials, in random order. */
  pavlovianTrials?: AversivePavlovianTrial[];
  /** 'transfer': cues presented during the avoidance session, each `count` times, in random order. */
  probes?: { cues: AversiveCue[]; count: number }[];
  /** Transfer test given by hand: the first stimulus starts at once. */
  probeNow?: boolean;
  /** 'pavlovian' and 'transfer': duration of each cue (s). Default 10 ('pavlovian') or 30 ('transfer'). */
  csS?: number;
  /** 'signaled': the response prevents the shock. Default true (Bolles, Stokes & Younger, 1966: false in half the groups). */
  avoidable?: boolean;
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
  /** Strengthening of the response, per unit of fear of the signal, when it prevents the shock (independent of turning the signal off). Default 0. */
  omissionRate?: number;
  /** Weakening of the response, per unit of fear of the signal, when a shock it could not prevent follows it. Default: `omissionRate`. */
  unavoidablePunishRate?: number;
  /** The avoidance response (for the box drawn and its labels). Default "lever". */
  response?: AvoidanceResponse;
}

/**
 * Parameters of each avoidance response (Bolles, 1970, 1972a; figs. 10.5-10.6):
 * running in a wheel is close to flight, a species-specific defence reaction,
 * so it is likely from the start, freezing hardly competes with it and the
 * mere omission of the shock strengthens it. Crossing a two-way shuttle box
 * means going back where the rat was shocked: less likely, more held back by
 * freezing and more dependent on turning the signal off. Lever pressing is
 * the hardest. See docs/parametros.md.
 */
export const AVOIDANCE_RESPONSE_PARAMS: Record<AvoidanceResponse, Partial<AversiveParams>> = {
  lever: {},
  shuttle: { initialStrength: 0.05, pressRatePerMin: 20, freezeGain: 0.8, avoidanceLearningRate: 0.12, omissionRate: 0.03, unavoidablePunishRate: 0.3 },
  wheel: { initialStrength: 0.25, pressRatePerMin: 20, freezeGain: 0.4, avoidanceLearningRate: 0.04, omissionRate: 0.3, unavoidablePunishRate: 0.3 },
};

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

export type AversiveOutcome = "avoid" | "warned" | "escape" | "fail" | "inescapable" | "pavlovian" | "probe";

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
  /** 'pavlovian' and 'probe': the cues of the trial. */
  cues?: AversiveCue[];
  /** 'probe': presses per minute during the cue and in the same time just before it. */
  rateCs?: number;
  ratePre?: number;
}

/** One record per minute (all procedures). */
export interface AversiveMinute {
  minute: number;
  phaseIndex: number;
  phaseName: string;
  presses: number;
  shocks: number;
  /** Seconds frozen in the minute. */
  freezeS: number;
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
/** Bolles & Riley (1973), fig. 10.8B: activity burst after a shock and freezing after it, means (s). */
const FREEZE_BURST_S = 10;
const FREEZE_ELICITED_S = 15 * 60;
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
  if (!unit(k.omissionRate ?? 0) || !unit(k.unavoidablePunishRate ?? 0))
    fail("el reforzamiento por evitar el choque debe estar entre 0 y 1");
  if (p.phases.length === 0) fail("debe tener al menos una fase");
  for (const ph of p.phases) {
    const pos = (x: number | undefined, what: string) => {
      if (x !== undefined && !(x > 0))
        fail(`${what} en "${ph.name}" debe ser mayor que 0`);
    };
    if (
      !["signaled", "sidman", "escape", "inescapable", "rest", "pavlovian", "transfer", "freeze-avoid", "freeze-punish"].includes(
        ph.procedure,
      )
    )
      fail(`procedimiento desconocido en "${ph.name}"`);
    if (ph.procedure === "pavlovian") {
      const ts = ph.pavlovianTrials ?? [];
      if (ts.length === 0 || !ts.every((t) => Number.isInteger(t.count) && t.count >= 1 && t.cues.length > 0 && t.cues.every((c) => c === "T" || c === "L") && (t.intensity ?? 1) > 0 && (t.intensity ?? 1) <= 1))
        fail(`los ensayos de "${ph.name}" deben tener al menos un estímulo y un número entero de ensayos`);
    } else if (ph.procedure === "transfer") {
      if (!((ph.durationS ?? 0) > 0))
        fail(`la duración de "${ph.name}" debe ser mayor que 0`);
      const ps = ph.probes ?? [];
      if (ps.length === 0 || !ps.every((t) => Number.isInteger(t.count) && t.count >= 1 && t.cues.length > 0 && t.cues.every((c) => c === "T" || c === "L")))
        fail(`las presentaciones de "${ph.name}" deben tener al menos un estímulo`);
      const total = ps.reduce((a, t) => a + t.count, 0);
      const cs = ph.csS ?? 30;
      if (total * (2 * cs + 10) > (ph.durationS ?? 0))
        fail(`en "${ph.name}" no caben tantas presentaciones del estímulo`);
    } else if (ph.procedure === "sidman" || ph.procedure === "rest" || ph.procedure === "freeze-avoid" || ph.procedure === "freeze-punish") {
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
    pos(ph.csS, "la duración del estímulo");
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
    case "pavlovian":
      return "condicionamiento pavloviano (sin palanca)";
    case "freeze-avoid":
      return `congelarse evita el choque (C-C ${ph.ssS ?? 5} s, congelado-choque ${ph.rsS ?? 15} s)`;
    case "freeze-punish":
      return `congelarse se castiga (choque tras ${ph.rsS ?? 15} s congelada y cada ${ph.ssS ?? 5} s mientras siga)`;
    case "transfer":
      return `prueba de transferencia durante la evitación de Sidman (C-C ${ph.ssS ?? 5} s, R-C ${ph.rsS ?? 20} s)`;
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
  private minuteFreezeTicks = 0;
  /** 'signaled' with an unavoidable shock: the rat responded during this trial's warning. */
  private trialWarned = false;
  /** ...and its response turned the signal off before the shock. */
  private warningCut = false;
  /** Freezing procedures: activity burst after a shock, then freezing (Bolles & Riley, 1973; fig. 10.8B). */
  private burstUntil = -1;
  private frozenSince = -1;
  private minuteNumber = 0;

  /** Fear (Rescorla-Wagner) of the tone and the light, for 'pavlovian' and 'transfer'. */
  private readonly cueV: Record<AversiveCue, number> = { T: 0, L: 0 };
  /** Cues on now, until `cueEnd`; the queue of trials or probes still to come. */
  private cuesOn: AversiveCue[] = [];
  private cueEnd = -1;
  private nextCueTick = Infinity;
  private pavQueue: AversivePavlovianTrial[] = [];
  private probeQueue: AversiveCue[][] = [];
  private probeStart = 0;
  private pavShock = false;
  private pavIntensity = 1;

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

  /** Fear (or relief, if negative) carried by the cues on now. */
  get cueFear(): number {
    return this.cuesOn.reduce((a, c) => a + this.cueV[c], 0);
  }

  /** Fear of the tone and the light (Rescorla-Wagner). */
  get cueStrengths(): Readonly<Record<AversiveCue, number>> {
    return this.cueV;
  }

  private get warningOn(): boolean {
    return (
      (this.state === "warning" && !this.warningCut) ||
      (this.csOffTick > this.tick && this.phase.procedure === "signaled")
    );
  }

  /** Fear right now: box + warning signal or Sidman clock. */
  fearNow(): number {
    let f = this.fearCtx;
    if (this.warningOn) f += this.fearCs;
    const proc = this.phase.procedure;
    if (proc === "sidman" || proc === "transfer")
      f += this.clockFear(this.secondsToShock());
    if (this.cuesOn.length > 0) f += this.cueFear;
    return Math.max(0, Math.min(1.5, f));
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    this.fearCtx *= Math.exp(-TICK_MS / 1000 / CONTEXT_FEAR_DECAY_S);
    this.advanceProcedure();
    this.behave();
    if (this.activity() === "freeze") this.minuteFreezeTicks++;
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
        proc === "sidman" || proc === "rest" || proc === "transfer" || proc === "pavlovian" || proc === "freeze-avoid" || proc === "freeze-punish"
          ? this.shockOn
            ? "shock"
            : "free"
          : this.state,
      activeCues: this.cuesOn.length > 0 ? [...this.cuesOn] : this.warningOn ? [WARNING_CUE] : [],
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
    const proc = this.phase.procedure;
    if (proc === "freeze-avoid" || proc === "freeze-punish")
      return this.tick < this.burstUntil ? "explore" : this.tick < this.freezeUntil ? "freeze" : "explore";
    if (this.tick < this.pressShownUntil) return "press";
    if (this.tick < this.freezeUntil) return "freeze";
    return "explore";
  }

  private phaseDone(): boolean {
    const proc = this.phase.procedure;
    if (proc === "sidman" || proc === "rest" || proc === "transfer" || proc === "freeze-avoid" || proc === "freeze-punish")
      return this.tick >= this.phaseEndTick;
    if (proc === "pavlovian")
      return this.pavQueue.length === 0 && this.cuesOn.length === 0 && this.tick >= this.nextCueTick;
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
    this.cuesOn = [];
    this.cueEnd = -1;
    this.nextCueTick = Infinity;
    if (ph.procedure === "pavlovian") {
      this.phaseEndTick = Infinity;
      this.trialsLeft = 0;
      this.pavQueue = this.shuffle((ph.pavlovianTrials ?? []).flatMap((t) => Array.from({ length: t.count }, () => t)));
      this.nextCueTick = this.tick + this.itiTicks();
    } else if (ph.procedure === "transfer") {
      this.phaseEndTick = this.tick + secondsToTicks(ph.durationS ?? 600);
      this.trialsLeft = 0;
      this.startClock(ph.ssS ?? 5);
      this.probeQueue = this.shuffle((ph.probes ?? []).flatMap((t) => Array.from({ length: t.count }, () => t.cues)));
      // The probes are spread over the session, after a warm-up as long as one gap.
      this.nextCueTick = this.tick + (ph.probeNow ? 1 : this.probeGapTicks());
    } else if (ph.procedure === "freeze-avoid" || ph.procedure === "freeze-punish") {
      this.phaseEndTick = this.tick + secondsToTicks(ph.durationS ?? 600);
      this.trialsLeft = 0;
      this.nextShockTick = ph.procedure === "freeze-avoid" ? this.tick + secondsToTicks(ph.ssS ?? 5) : Infinity;
    } else if (ph.procedure === "sidman" || ph.procedure === "rest") {
      this.phaseEndTick = this.tick + secondsToTicks(ph.durationS ?? 600);
      this.trialsLeft = 0;
      if (ph.procedure === "sidman") this.startClock(ph.ssS ?? 5);
    } else {
      this.phaseEndTick = Infinity;
      this.trialsLeft = ph.trials ?? 0;
      this.stateEnd = this.tick + this.itiTicks();
    }
  }

  /** Fisher-Yates with the session's Rng. */
  private shuffle<T>(xs: T[]): T[] {
    for (let i = xs.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng.next() * (i + 1));
      [xs[i], xs[j]] = [xs[j] as T, xs[i] as T];
    }
    return xs;
  }

  /** 'transfer': time from the end of a probe to the start of the next, uniform ±25 % around an even spread. */
  private probeGapTicks(): number {
    const ph = this.phase;
    const total = (ph.probes ?? []).reduce((a, t) => a + t.count, 0);
    const cs = ph.csS ?? 30;
    const gap = Math.max(2 * cs, (ph.durationS ?? 600) / (total + 1) - cs);
    const drawn = secondsToTicks(this.rng.uniform(0.75 * gap, 1.25 * gap));
    // Several long gaps in a row must not push the last probe past the end of the session:
    // leave room for the probes still to come, each after at least the shortest gap.
    const left = this.probeQueue.length;
    const latest = this.phaseEndTick - this.tick - secondsToTicks(left * cs + (left - 1) * 0.75 * gap) - 2;
    return Math.max(1, Math.min(drawn, Math.max(secondsToTicks(0.75 * gap), latest)));
  }

  /** 'pavlovian' and 'transfer': start, end and learning of the cues. */
  private advanceCues(ph: AversivePhaseDef): void {
    if (this.cuesOn.length > 0) {
      if (this.tick < this.cueEnd) return;
      if (ph.procedure === "pavlovian") {
        // Rescorla-Wagner: the cues share the error of the trial.
        const error = (this.pavShock ? this.pavIntensity : 0) - this.cueFear;
        for (const c of this.cuesOn) this.cueV[c] += this.p.fearLearningRate * error;
        if (this.pavShock) this.shock(SIDMAN_SHOCK_S);
        this.endCueTrial("pavlovian", null);
        this.nextCueTick = this.pavQueue.length > 0 ? this.tick + this.itiTicks() : this.tick;
      } else {
        const csTicks = this.cueEnd - this.probeStart;
        const inWindow = (from: number, to: number) => this.pressTicks.filter((t) => t >= from && t < to).length;
        const perMin = (n: number) => (n * TICKS_PER_MIN) / Math.max(1, csTicks);
        this.endCueTrial("probe", null, perMin(inWindow(this.probeStart, this.cueEnd)), perMin(inWindow(this.probeStart - csTicks, this.probeStart)));
        this.nextCueTick = this.probeQueue.length > 0 ? this.tick + (ph.probeNow ? secondsToTicks(2 * (ph.csS ?? 30)) : this.probeGapTicks()) : Infinity;
      }
      this.cuesOn = [];
      return;
    }
    if (this.tick < this.nextCueTick) return;
    if (ph.procedure === "pavlovian") {
      const t = this.pavQueue.shift();
      if (!t) return;
      this.cuesOn = [...t.cues];
      this.pavShock = t.shock;
      this.pavIntensity = t.intensity ?? 1;
      this.cueEnd = this.tick + secondsToTicks(ph.csS ?? 10);
    } else {
      const cues = this.probeQueue.shift();
      if (!cues) return;
      this.cuesOn = [...cues];
      this.probeStart = this.tick;
      this.cueEnd = this.tick + secondsToTicks(ph.csS ?? 30);
    }
  }

  private endCueTrial(outcome: "pavlovian" | "probe", latency: number | null, rateCs?: number, ratePre?: number): void {
    const record: AversiveTrial = {
      trial: this.trials.length + 1,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      outcome,
      latencyS: latency,
      fearCs: this.cueFear,
      control: this.control,
      strength: this.strength,
      cues: [...this.cuesOn],
      ...(rateCs !== undefined ? { rateCs, ratePre } : {}),
    };
    this.trials.push(record);
    this.events.push({ type: "aversive_trial", tick: this.tick, record });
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
    const proc = this.phase.procedure;
    if (proc === "freeze-avoid" || proc === "freeze-punish") {
      // Each shock elicits a burst of activity, then long freezing (fig. 10.8B).
      this.burstUntil = this.shockUntil + Math.max(1, secondsToTicks(this.rng.exponential(FREEZE_BURST_S)));
      this.freezeUntil = this.burstUntil + Math.max(1, secondsToTicks(this.rng.uniform(0.6 * FREEZE_ELICITED_S, 1.4 * FREEZE_ELICITED_S)));
      this.frozenSince = -1;
    }
    this.fearCtx += CONTEXT_FEAR_RATE * (1 - this.fearCtx);
  }

  private advanceProcedure(): void {
    const ph = this.phase;
    switch (ph.procedure) {
      case "rest":
        return;
      case "pavlovian":
        this.advanceCues(ph);
        return;
      case "freeze-avoid":
      case "freeze-punish":
        this.advanceFreezing(ph);
        return;
      case "transfer":
      case "sidman":
        // In the transfer test the avoidance schedule runs as in 'sidman', with the probes on top.
        if (ph.procedure === "transfer") this.advanceCues(ph);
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
      this.trialWarned = false;
      this.warningCut = false;
      if (ph.procedure === "signaled") {
        this.state = "warning";
        this.stateEnd = this.tick + secondsToTicks(ph.warningS ?? 10);
      } else {
        this.startShockState(ph);
      }
    } else if (this.state === "warning") {
      // The response did not prevent the shock: the response loses what preventing it would have given it.
      if (this.trialWarned) this.strength -= Math.min(1, (this.p.unavoidablePunishRate ?? this.p.omissionRate ?? 0) * this.fearCs) * this.strength;
      // No press during the warning (or an unavoidable shock): the signal is paired with shock.
      this.fearCs += this.p.fearLearningRate * (1 - this.fearCs);
      this.startShockState(ph);
    } else if (this.state === "shock") {
      // The shock ended by itself: not by the rat's response.
      this.uncontrolled++;
      this.endTrial(ph.procedure === "inescapable" ? "inescapable" : "fail");
    }
  }

  /**
   * Bolles and Riley (1973): freezing is the response. Avoid: shocks every S-S
   * seconds while the rat moves; freezing postpones the next one (R-S after
   * the last moment it was moving). Punish: once the rat has been frozen for
   * R-S seconds, a shock, and another every S-S seconds while it stays frozen.
   */
  private advanceFreezing(ph: AversivePhaseDef): void {
    const frozen = this.tick < this.freezeUntil && this.tick >= this.burstUntil;
    if (ph.procedure === "freeze-avoid") {
      if (frozen) this.nextShockTick = Math.max(this.nextShockTick, this.tick + secondsToTicks(ph.rsS ?? 15));
      if (this.tick >= this.nextShockTick) {
        this.shock(SIDMAN_SHOCK_S);
        this.nextShockTick = this.tick + secondsToTicks(ph.ssS ?? 5);
      }
      return;
    }
    if (!frozen) {
      this.frozenSince = -1;
      return;
    }
    if (this.frozenSince < 0) {
      this.frozenSince = this.tick;
      this.nextShockTick = this.tick + secondsToTicks(ph.rsS ?? 15);
    }
    if (this.tick >= this.nextShockTick) {
      this.shock(SIDMAN_SHOCK_S);
      this.nextShockTick = this.tick + secondsToTicks(ph.ssS ?? 5);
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
    // Responded during the warning, but the shock could not be avoided (Bolles et al., 1966).
    if (this.trialWarned && (outcome === "escape" || outcome === "fail")) outcome = "warned";
    this.trialWarned = false;
    this.warningCut = false;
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
    const proc = this.phase.procedure;
    // Freezing procedures: freezing is elicited by the shocks, not driven by fear; no lever.
    if (proc === "freeze-avoid" || proc === "freeze-punish") return;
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
    // Confined for Pavlovian conditioning: the lever is out.
    if (this.phase.procedure === "pavlovian") return;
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
    if (ph.procedure === "sidman" || ph.procedure === "transfer") {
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
      if (this.trialAvoided || this.trialWarned) return;
      this.trialLatency = latency;
      const avoidable = ph.avoidable !== false;
      const csAfter =
        ph.csTerminates === false ? (ph.csAfterResponseS ?? 10) : 0;
      // Factor 2: the end of the signal removes its fear; a delayed end reinforces less.
      // Preventing the shock also strengthens the response, more for some responses than others.
      // With an unavoidable shock and a signal that stays on, the response changes nothing at all.
      const offset = avoidable || ph.csTerminates !== false ? (k.avoidanceLearningRate * this.fearCs) / (1 + OFFSET_DELAY_DISCOUNT * csAfter) : 0;
      this.reinforce(offset + (avoidable ? (k.omissionRate ?? 0) * this.fearCs : 0));
      if (!avoidable) {
        // The shock will come anyway at the end of the warning interval.
        this.trialWarned = true;
        if (ph.csTerminates !== false) this.warningCut = true;
        return;
      }
      this.trialAvoided = true;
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
      freezeS: (this.minuteFreezeTicks * TICK_MS) / 1000,
    };
    this.minutePresses = 0;
    this.minuteShocks = 0;
    this.minuteFreezeTicks = 0;
    this.events.push({ type: "aversive_minute", tick: this.tick, record });
  }
}
