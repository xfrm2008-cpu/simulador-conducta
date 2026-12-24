/**
 * Behavioral regulation: the Premack principle, response deprivation and the
 * minimum distance model (Bouton, 2016, ch. 7, pp. 277-284; figs. 7.18-7.20;
 * Premack, 1963a, 1971a; Timberlake & Allison, 1974; Staddon, 1979;
 * Allison, 1989).
 *
 * The box has a lever, a food cup, a water bottle and a running wheel. In a
 * session with free access to everything, the rat spends a share of the time
 * on each activity: its baseline or "bliss point". A contingency ties one
 * activity (the instrumental one) to another (the contingent one): each unit
 * of the instrumental activity either gives access to some of the contingent
 * activity, which is otherwise not available ("access"), or makes the rat
 * engage in it, as in Weisman and Premack's motorized wheel ("forced").
 *
 * Model (minimum distance; Staddon, 1979): with a contingency of r seconds of
 * the contingent activity C per second of the instrumental one I, the rat
 * chooses the amount of I that brings it closest to its bliss point
 * (I0, C0), weighted by how much it minds departing from each one (wI, wC):
 *   minimize wI · (I − I0)² + wC · (C − C0)²  with  C = r · I
 *   →  I* = (wI · I0 + wC · r · C0) / (wI + wC · r²)
 * With access, C can stay below r · I: if the bliss point already fits
 * (C0 ≤ r · I0), the contingency changes nothing (no response deprivation).
 * Forced, C = r · I always: if C0 < r · I0 the instrumental activity falls
 * (punishment); if C0 > r · I0 it rises (reinforcement). The other
 * activities stay at their bliss points, within the time of the session.
 *
 * In real time the rat works through those targets in bouts, choosing each
 * time among the activities it still wants, in proportion to what is left.
 *
 * Determinism: all randomness uses the seeded Rng.
 */
import { secondsToTicks, TICK_MS, type Steppable } from "./fixedStep";
import type { BehaviorSnapshot, RatActivity } from "./ratBehavior";
import { Rng } from "./rng";

/** The activities of the box, in this order everywhere. */
export const REGULATION_ACTIVITIES = ["press", "eat", "drink", "wheel"] as const;
export type RegulationActivity = (typeof REGULATION_ACTIVITIES)[number];
export const REGULATION_LABEL: Record<RegulationActivity, string> = {
  press: "Presionar la palanca",
  eat: "Comer (comedero)",
  drink: "Beber (bebedero)",
  wheel: "Correr en la rueda",
};
/** Seconds of each unit: a press, a pellet, a second of drinking or of running. */
export const REGULATION_UNIT_S: Record<RegulationActivity, number> = {
  press: 1,
  eat: 3,
  drink: 1,
  wheel: 1,
};
export const REGULATION_UNIT_NAME: Record<RegulationActivity, [string, string]> = {
  press: ["presión", "presiones"],
  eat: ["bolita", "bolitas"],
  drink: ["s bebiendo", "s bebiendo"],
  wheel: ["s en la rueda", "s en la rueda"],
};

export interface RegulationContingency {
  instrumental: RegulationActivity;
  contingent: RegulationActivity;
  /** Units of the instrumental activity required... */
  requirement: number;
  /** ...for these units of the contingent one. */
  amount: number;
  /** access: the contingent activity only as earned; forced: the rat is made to do it (motorized wheel). */
  mode: "access" | "forced";
}

export interface RegulationPhaseDef {
  name: string;
  durationS: number;
  /** No contingency: free access to every activity (the baseline). */
  contingency?: RegulationContingency;
}

export interface RegulationParams {
  /** Bliss point: share of the session spent on each activity with free access (REGULATION_ACTIVITIES order). */
  baseline: [number, number, number, number];
  /** How much the rat minds departing from each bliss level (same order). */
  weights: [number, number, number, number];
  /** Mean bout of an activity (s). */
  boutS: number;
}

export const DEFAULT_REGULATION_PARAMS: RegulationParams = {
  baseline: [0.02, 0, 0.1, 0.2],
  weights: [1, 1, 1, 1],
  boutS: 4,
};

export interface RegulationProtocol {
  version: 1;
  kind: "regulation";
  name: string;
  description?: string;
  params: RegulationParams;
  phases: RegulationPhaseDef[];
}

export interface RegulationRecord {
  session: number;
  phaseIndex: number;
  phaseName: string;
  /** Seconds spent on each activity (REGULATION_ACTIVITIES order). */
  seconds: number[];
  /** The same in units: presses, pellets, seconds. */
  units: number[];
  /** The model's targets in seconds. */
  target: number[];
  durationS: number;
}

export interface RegulationSnapshot {
  kind: "regulation";
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  activeCues: string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
  /** Seconds and targets of the current session. */
  seconds: number[];
  target: number[];
  /** Seconds of the contingent activity earned and not yet used (access). */
  credit: number;
  /** The wheel is turning by itself (forced running). */
  motor: boolean;
  /** Activities the rat can reach now (false = locked). */
  available: boolean[];
}

export type RegulationEvent =
  | { type: "phase_start"; tick: number; phaseIndex: number; name: string }
  | { type: "regulation_session"; tick: number; record: RegulationRecord }
  | { type: "session_end"; tick: number };

export function validateRegulationProtocol(p: RegulationProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== "regulation")
    fail("versión o tipo de protocolo no soportado");
  const k = { ...DEFAULT_REGULATION_PARAMS, ...p.params };
  if (k.baseline.length !== 4 || !k.baseline.every((x) => x >= 0 && x <= 1))
    fail("cada nivel base debe estar entre 0 y 1");
  if (k.baseline.reduce((a, b) => a + b, 0) > 1)
    fail("los niveles base no pueden sumar más del 100 % del tiempo");
  if (k.weights.length !== 4 || !k.weights.every((x) => x > 0))
    fail("los pesos deben ser mayores que 0");
  if (!(k.boutS > 0)) fail("la duración de los episodios debe ser mayor que 0");
  if (p.phases.length === 0) fail("debe tener al menos una fase");
  for (const ph of p.phases) {
    if (!(ph.durationS >= 60))
      fail(`la sesión "${ph.name}" debe durar al menos un minuto`);
    const c = ph.contingency;
    if (!c) continue;
    if (!REGULATION_ACTIVITIES.includes(c.instrumental) || !REGULATION_ACTIVITIES.includes(c.contingent))
      fail(`actividad desconocida en "${ph.name}"`);
    if (c.instrumental === c.contingent)
      fail(`en "${ph.name}" la actividad instrumental y la contingente deben ser distintas`);
    if (!(c.requirement > 0 && c.amount > 0))
      fail(`el requisito y la cantidad de "${ph.name}" deben ser mayores que 0`);
    if (c.mode !== "access" && c.mode !== "forced") fail(`modo desconocido en "${ph.name}"`);
    if (c.mode === "forced" && c.contingent !== "wheel")
      fail(`en "${ph.name}" solo la rueda motorizada puede obligar a la rata`);
  }
}

/** Seconds of the contingent activity per second of the instrumental one. */
export function contingencyRate(c: RegulationContingency): number {
  return (c.amount * REGULATION_UNIT_S[c.contingent]) / (c.requirement * REGULATION_UNIT_S[c.instrumental]);
}

/**
 * Targets of a session (seconds per activity) by the minimum distance model.
 * `bliss` in seconds.
 */
export function regulationTargets(
  bliss: readonly number[],
  weights: readonly number[],
  durationS: number,
  c: RegulationContingency | undefined,
): number[] {
  const out = [...bliss];
  if (c) {
    const i = REGULATION_ACTIVITIES.indexOf(c.instrumental);
    const j = REGULATION_ACTIVITIES.indexOf(c.contingent);
    const r = contingencyRate(c);
    const [I0, C0] = [bliss[i] as number, bliss[j] as number];
    const [wI, wC] = [weights[i] as number, weights[j] as number];
    if (c.mode === "access" && C0 <= r * I0) {
      // The bliss point is within reach: the contingency does not bind.
    } else {
      // The rest of the session caps the pair: I + C ≤ time not taken by the others.
      const free = durationS - out.reduce((a, x, k) => (k === i || k === j ? a : a + x), 0);
      const I = Math.min((wI * I0 + wC * r * C0) / (wI + wC * r * r), free / (1 + r));
      out[i] = Math.max(0, I);
      out[j] = Math.max(0, r * I);
    }
  }
  return out;
}

const NONE = -1;

export class RegulationSession implements Steppable {
  readonly protocol: RegulationProtocol;
  readonly seed: number;
  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  private readonly rng: Rng;
  private readonly k: RegulationParams;
  private events: RegulationEvent[] = [];
  private readonly phaseEnds: number[];
  /** This rat's bliss point (shares): the template's, with a little individual variation. */
  private readonly bliss: number[];

  private tick = 0;
  private phaseIdx = 0;
  private finished = false;
  private target: number[] = [0, 0, 0, 0];
  private doneTicks: number[] = [0, 0, 0, 0];
  private activity = NONE;
  private boutUntil = 0;
  /** Contingent ticks earned and not yet used (access), or still to run (forced). */
  private credit = 0;
  /** Instrumental ticks since the last unit was completed. */
  private partial = 0;
  private presses = 0;
  private pellets = 0;

  constructor(protocol: RegulationProtocol, seed: number) {
    validateRegulationProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.k = { ...DEFAULT_REGULATION_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.bliss = this.k.baseline.map((b) => b * Math.max(0.5, 1 + 0.08 * this.gaussian()));
    let end = 0;
    this.phaseEnds = protocol.phases.map((ph) => (end += secondsToTicks(ph.durationS)));
    this.enterPhase(0);
  }

  get done(): boolean {
    return this.finished;
  }

  drainEvents(): RegulationEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private get phase(): RegulationPhaseDef {
    return this.protocol.phases[this.phaseIdx] as RegulationPhaseDef;
  }

  private gaussian(): number {
    const u = Math.max(1e-12, this.rng.next());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * this.rng.next());
  }

  /** Activities the rat can do now (a contingent one only with credit; the forced wheel is never free). */
  private available(): boolean[] {
    const c = this.phase.contingency;
    return REGULATION_ACTIVITIES.map((a) => {
      if (a === "eat" && this.target[1] === 0 && !(c && c.contingent === "eat")) return false;
      if (!c || a !== c.contingent) return true;
      return c.mode === "access" && this.credit >= 1;
    });
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    const c = this.phase.contingency;
    // Forced: as soon as a unit of the instrumental activity is done, the motor turns the wheel.
    const forcedNow = c?.mode === "forced" && this.credit >= 1;
    if (forcedNow) {
      // The motor turns the wheel: the rat runs.
      this.activity = REGULATION_ACTIVITIES.indexOf("wheel");
      this.boutUntil = this.tick + 1;
    } else if (this.tick >= this.boutUntil) this.chooseActivity();
    else if (c && this.activity === REGULATION_ACTIVITIES.indexOf(c.contingent) && c.mode === "access" && this.credit < 1) this.chooseActivity();
    if (this.activity !== NONE) this.perform(this.activity);
    if (this.tick >= (this.phaseEnds[this.phaseIdx] as number)) {
      this.closeSession();
      if (this.phaseIdx + 1 < this.protocol.phases.length) this.enterPhase(this.phaseIdx + 1);
      else {
        this.finished = true;
        this.events.push({ type: "session_end", tick: this.tick });
      }
    }
  }

  private perform(ai: number): void {
    const a = REGULATION_ACTIVITIES[ai] as RegulationActivity;
    this.doneTicks[ai] = (this.doneTicks[ai] as number) + 1;
    const c = this.phase.contingency;
    if (c && a === c.contingent) this.credit = Math.max(0, this.credit - 1);
    const unitTicks = secondsToTicks(REGULATION_UNIT_S[a]);
    if (a === "press" && this.doneTicks[ai]! % unitTicks === 0) {
      this.presses++;
      this.pressTicks.push(this.tick);
    }
    if (a === "eat" && this.doneTicks[ai]! % unitTicks === 1) {
      this.pellets++;
      this.reinforcerTicks.push(this.tick);
    }
    if (c && a === c.instrumental) {
      this.partial++;
      const need = secondsToTicks(c.requirement * REGULATION_UNIT_S[c.instrumental]);
      if (this.partial >= need) {
        this.partial = 0;
        this.credit += secondsToTicks(c.amount * REGULATION_UNIT_S[c.contingent]);
      }
    }
  }

  private chooseActivity(): void {
    const left = (this.phaseEnds[this.phaseIdx] as number) - this.tick;
    const can = this.available();
    const c = this.phase.contingency;
    const want = this.target.map((t, i) => Math.max(0, secondsToTicks(t) - (this.doneTicks[i] as number)));
    // Access: a rat that wants the contingent activity and has no credit works for it.
    if (c && c.mode === "access") {
      const j = REGULATION_ACTIVITIES.indexOf(c.contingent);
      const i = REGULATION_ACTIVITIES.indexOf(c.instrumental);
      if (!can[j] && (want[j] as number) > 0) want[i] = Math.max(want[i] as number, Math.min(want[j] as number, secondsToTicks(this.k.boutS)));
    }
    const w = want.map((x, i) => (can[i] ? x : 0));
    const busy = w.reduce((a, b) => a + b, 0);
    const other = Math.max(0, left - busy);
    let r = this.rng.next() * (busy + other);
    this.activity = NONE;
    for (let i = 0; i < w.length; i++) {
      if ((w[i] as number) > 0 && r < (w[i] as number)) {
        this.activity = i;
        break;
      }
      r -= w[i] as number;
    }
    const bout = Math.max(1, secondsToTicks(this.rng.exponential(this.k.boutS)));
    // A bout does not go much past what the rat still wants of that activity.
    const cap = this.activity === NONE ? bout : Math.max(secondsToTicks(1), w[this.activity] as number);
    this.boutUntil = this.tick + Math.min(bout, cap);
  }

  private closeSession(): void {
    const ph = this.phase;
    const seconds = this.doneTicks.map((t) => (t * TICK_MS) / 1000);
    this.events.push({
      type: "regulation_session",
      tick: this.tick,
      record: {
        session: this.phaseIdx + 1,
        phaseIndex: this.phaseIdx,
        phaseName: ph.name,
        seconds,
        units: REGULATION_ACTIVITIES.map((a, i) => (a === "press" ? this.presses : a === "eat" ? this.pellets : (seconds[i] as number) / REGULATION_UNIT_S[a])),
        target: [...this.target],
        durationS: ph.durationS,
      },
    });
  }

  private enterPhase(index: number): void {
    this.phaseIdx = index;
    const ph = this.phase;
    this.doneTicks = [0, 0, 0, 0];
    this.credit = 0;
    this.partial = 0;
    this.presses = 0;
    this.pellets = 0;
    this.activity = NONE;
    this.boutUntil = this.tick;
    this.target = regulationTargets(
      this.bliss.map((b) => b * ph.durationS),
      this.k.weights,
      ph.durationS,
      ph.contingency,
    );
    this.events.push({ type: "phase_start", tick: this.tick, phaseIndex: index, name: ph.name });
  }

  snapshot(): RegulationSnapshot {
    const ph = this.phase;
    const a = this.activity === NONE ? null : REGULATION_ACTIVITIES[this.activity];
    const ratActivity: RatActivity = a === "press" ? "press" : a === "eat" ? "eat" : a === "drink" ? "drink" : a === "wheel" ? "wheel" : "explore";
    const c = ph.contingency;
    return {
      kind: "regulation",
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex: this.phaseIdx,
      phaseName: ph.name,
      activeCues: [],
      usOn: false,
      rat: { activity: ratActivity, presses: this.presses, pellets: this.pellets, fear: 0 },
      seconds: this.doneTicks.map((t) => (t * TICK_MS) / 1000),
      target: [...this.target],
      credit: (this.credit * TICK_MS) / 1000,
      motor: c?.mode === "forced" && a === "wheel",
      available: this.available(),
    };
  }
}
