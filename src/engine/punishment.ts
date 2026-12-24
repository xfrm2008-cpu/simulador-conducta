/**
 * Punishment: a shock on the grid floor that follows a response (Bouton,
 * 2016, ch. 2, pp. 66-68 and ch. 10, pp. 442-445).
 *
 * Two things are learned at the same time, as Bolles, Holz, Dunn and Hill
 * (1980) showed (figs. 10.14-10.15):
 * - S-O (Pavlovian): the box itself becomes a signal for shock. Context fear
 *   F grows with each shock like a Rescorla-Wagner association,
 *   F += aF · (λ − F − P), and fades during shock-free time. Fear makes the rat
 *   freeze, which suppresses every response in the box. It is learned fast.
 * - R-O (instrumental): the punished response is associated with the shock.
 *   P grows with each shock, P += aP · d · (λ − P), more slowly and only for
 *   that response; d = 1 / (1 + k · delay) discounts a delayed shock as a
 *   delayed reinforcer is discounted (Church, 1969; fig. 2.15B). Every
 *   response that goes unpunished weakens P a little, so responding recovers
 *   when punishment stops. P multiplies the response's rate by exp(−gP · P).
 *
 * The context fear is not discounted by the delay: a delayed shock still
 * happens in the box. That is why a delayed punisher still suppresses
 * somewhat (the 5-s delay group of fig. 2.15B lies between the immediate
 * group and the control).
 *
 * Parameters and sources: docs/parametros.md.
 */
import { secondsToTicks, TICK_MS } from "./fixedStep";
import type { ScheduleDef } from "./operantSession";
import type { Rng } from "./rng";

export interface PunishmentDef {
  /**
   * Which responses are punished: CRF (every one), FR/VR n (every n-th on
   * average) or FI/VI t (the first one after an interval).
   */
  schedule: ScheduleDef;
  /** Shock intensity, the λ of the shock (1 = moderate, about 0.5 mA). */
  intensity: number;
  /** Delay between the punished response and the shock (s). Default 0. */
  delayS?: number;
}

/** Context fear learning rate per shock (S-O, fast). */
export const CONTEXT_FEAR_RATE = 0.05;
/** How much the response, once it predicts the shock, takes over from the box as its signal. */
export const RESPONSE_COMPETITION = 1;
/** Time constant (s) of the extinction of context fear while no shock arrives. */
export const CONTEXT_FEAR_DECAY_S = 600;
/** Response-shock learning rate per shock (R-O, slower than S-O). */
export const PUNISH_RATE = 0.03;
/** Weakening of R-O per unpunished response. */
export const PUNISH_EXTINCTION = 0.004;
/** Hyperbolic discount of a delayed shock per second (Church, 1969). */
export const PUNISH_DELAY_DISCOUNT = 1;
/** How strongly R-O suppresses the punished response: rate × exp(−gP · P). */
export const PUNISH_GAIN = 3;
/** Fraction of time spent freezing: 1 − exp(−gF · F). */
export const FEAR_FREEZE_GAIN = 1.5;
/** Mean length of a freezing bout (s). */
export const PUNISH_FREEZE_BOUT_S = 2;
/** Duration of each shock (s). */
export const SHOCK_S = 0.5;

export const PUNISHABLE: ScheduleDef["type"][] = [
  "CRF",
  "FR",
  "VR",
  "FI",
  "VI",
];

/** Spanish error for an invalid punishment definition, or null. */
export function punishmentError(p: PunishmentDef): string | null {
  const { type, value } = p.schedule;
  if (!PUNISHABLE.includes(type))
    return "el castigo admite RFC, RF, RV, IF o IV";
  if (
    (type === "FR" || type === "VR") &&
    !(Number.isInteger(value) && (value as number) >= 1)
  )
    return `el valor de ${type} del castigo debe ser un entero ≥ 1`;
  if ((type === "FI" || type === "VI") && !((value ?? 0) > 0))
    return `el intervalo de ${type} del castigo debe ser mayor que 0`;
  if (!(p.intensity > 0 && p.intensity <= 3))
    return "la intensidad del choque debe estar entre 0 y 3";
  if (!((p.delayS ?? 0) >= 0))
    return "la demora del castigo no puede ser negativa";
  return null;
}

/**
 * The shock schedule of one punished response, plus the learning about the
 * box and about each response. `responses` is the number of distinct
 * responses (1 lever, or 2 in the choice box).
 */
export class PunishmentLearner {
  /** Context fear (S-O). */
  fear = 0;
  /** Response-shock association of each response (R-O). */
  readonly ro: number[];
  /** Shocks delivered so far. */
  shocks = 0;

  private readonly pendingShocks: {
    tick: number;
    response: number;
    delayS: number;
    intensity: number;
  }[] = [];
  private shockUntil = -1;
  private freezeUntil = -1;
  private count = 0;
  private requirement = 1;
  private armTick = 0;
  private def: PunishmentDef | null = null;

  constructor(
    responses: number,
    /** Separate random stream, so protocols without punishment keep their exact sequence. */
    private readonly rng: Rng,
  ) {
    this.ro = new Array<number>(responses).fill(0);
  }

  /** A new phase starts: set (or clear) its punishment contingency. */
  setPhase(def: PunishmentDef | undefined, tick: number): void {
    this.def = def ?? null;
    this.count = 0;
    this.arm(tick);
  }

  shockOn(tick: number): boolean {
    return tick < this.shockUntil;
  }

  frozen(tick: number): boolean {
    return tick < this.freezeUntil;
  }

  /** Rate multiplier of a response from its R-O association. */
  factor(response: number): number {
    return Math.exp(-PUNISH_GAIN * (this.ro[response] ?? 0));
  }

  /**
   * Advance one tick. Returns true if a shock starts now. Context fear fades
   * and the rat may start a freezing bout.
   */
  step(tick: number): boolean {
    this.fear *= Math.exp(-TICK_MS / 1000 / CONTEXT_FEAR_DECAY_S);
    let started = false;
    while (
      this.pendingShocks.length > 0 &&
      (this.pendingShocks[0] as { tick: number }).tick <= tick
    ) {
      const s = this.pendingShocks.shift() as {
        tick: number;
        response: number;
        delayS: number;
        intensity: number;
      };
      this.deliver(tick, s.response, s.delayS, s.intensity);
      started = true;
    }
    if (
      this.fear > 0.005 &&
      tick >= this.freezeUntil &&
      tick >= this.shockUntil
    ) {
      // Bouts start at a rate that keeps the rat frozen a fraction f of the time.
      const f = Math.min(0.97, 1 - Math.exp(-FEAR_FREEZE_GAIN * this.fear));
      const startsPerS = f / (PUNISH_FREEZE_BOUT_S * (1 - f));
      if (this.rng.chance(startsPerS * (TICK_MS / 1000))) {
        this.freezeUntil =
          tick +
          Math.max(
            1,
            secondsToTicks(this.rng.exponential(PUNISH_FREEZE_BOUT_S)),
          );
      }
    }
    return started;
  }

  /** The rat made a response (index `response`). Returns true if it will be shocked. */
  respond(tick: number, response: number, punishedResponse = 0): boolean {
    const def = this.def;
    if (!def || response !== punishedResponse) {
      this.weaken(response);
      return false;
    }
    this.count++;
    const { type } = def.schedule;
    const punished =
      type === "CRF" ||
      ((type === "FR" || type === "VR") && this.count >= this.requirement) ||
      ((type === "FI" || type === "VI") && tick >= this.armTick);
    if (!punished) {
      this.weaken(response);
      return false;
    }
    const delayS = def.delayS ?? 0;
    this.pendingShocks.push({
      tick: tick + Math.max(0, secondsToTicks(delayS)),
      response,
      delayS,
      intensity: def.intensity,
    });
    this.count = 0;
    this.arm(tick);
    return true;
  }

  private weaken(response: number): void {
    this.ro[response] = (this.ro[response] as number) * (1 - PUNISH_EXTINCTION);
  }

  private deliver(
    tick: number,
    response: number,
    delayS: number,
    intensity: number,
  ): void {
    this.shocks++;
    this.shockUntil = tick + secondsToTicks(SHOCK_S);
    this.freezeUntil = this.shockUntil;
    const d = 1 / (1 + PUNISH_DELAY_DISCOUNT * delayS);
    const p = this.ro[response] as number;
    // The box competes with the response as a signal for the shock: once the
    // response predicts it, fear of the box fades (Bolles et al., 1980).
    const surprise = intensity - this.fear - RESPONSE_COMPETITION * d * p;
    this.fear = Math.max(0, this.fear + CONTEXT_FEAR_RATE * surprise);
    this.ro[response] = p + PUNISH_RATE * d * (intensity - p);
  }

  private arm(tick: number): void {
    const def = this.def;
    if (!def) return;
    const { type, value = 1 } = def.schedule;
    if (type === "FR") this.requirement = value;
    else if (type === "VR") this.requirement = this.rng.int(1, 2 * value - 1);
    else if (type === "FI") this.armTick = tick + secondsToTicks(value);
    else if (type === "VI")
      this.armTick = tick + secondsToTicks(this.rng.exponential(value));
  }
}
