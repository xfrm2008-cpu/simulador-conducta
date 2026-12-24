/**
 * Two commodities in a closed economy: substitutes, independents and
 * complements (Bouton, 2016, ch. 7, pp. 274-275; fig. 7.16; Rachlin et al.,
 * 1976; Hursh, 1980).
 *
 * The rat has two levers. The left one earns commodity A and the right one
 * commodity B, each on its own fixed ratio (the price). Each session is one
 * day, and the rat gets everything it consumes in the box.
 *
 * Model (behavioral economics): at the start of each day the rat settles on
 * the bundle (qA, qB) that maximizes
 *   U(qA, qB) − c · (pA · qA + pB · qB)
 * within what it can press in the session, where U depends on how the two
 * commodities relate:
 *   substitutes:  U = h(qA + qB) + w · (h(qA) + h(qB))
 *   independents: U = h(qA) + h(qB)
 *   complements:  U = h(min(qA, qB / r)) + w · (h(qA) + h(qB)),
 *                 where r units of B go with each unit of A
 * with h(q) = 1 − exp(−q / K) (diminishing value, satiation) and a small
 * preference for variety w. The rat then works for that bundle in real time,
 * pressing the lever that is furthest behind its target.
 *
 * Determinism: all randomness uses the seeded Rng.
 */
import { secondsToTicks, TICK_MS, type Steppable } from "./fixedStep";
import type { BehaviorSnapshot, RatActivity } from "./ratBehavior";
import { Rng } from "./rng";
import { Pacer } from "./steady";

export type CommodityRelation = "substitutes" | "independents" | "complements";

export interface EconomyPhaseDef {
  name: string;
  /** Fixed ratios (presses per unit) of the left (A) and right (B) levers. */
  prices: [number, number];
  durationS: number;
}

export interface EconomyParams {
  relation: CommodityRelation;
  /** Scale of the diminishing value h(q) (units). */
  valueScale: number;
  /** Preference for variety, w. */
  variety: number;
  /** Cost of one press, c. */
  pressCost: number;
  /** Presses per minute while working. */
  workRatePerMin: number;
  /** Complements: units of B the rat wants with each unit of A. */
  complementRatio: number;
  /** Most units of each commodity the rat will take in a day. */
  maxUnits: number;
  eatDurationS: number;
}

export const DEFAULT_ECONOMY_PARAMS: Omit<EconomyParams, "relation"> = {
  valueScale: 30,
  variety: 0.15,
  pressCost: 0.0005,
  workRatePerMin: 40,
  complementRatio: 0.6,
  maxUnits: 100,
  eatDurationS: 3,
};

export interface EconomyProtocol {
  version: 1;
  kind: "economy";
  name: string;
  description?: string;
  /** Names of commodities A and B. */
  commodities: [string, string];
  params: EconomyParams;
  phases: EconomyPhaseDef[];
}

export interface EconomyDay {
  day: number;
  phaseName: string;
  prices: [number, number];
  /** Units obtained and presses on each lever. */
  units: [number, number];
  presses: [number, number];
  /** The bundle the rat aimed for. */
  target: [number, number];
}

export interface EconomySnapshot {
  kind: "economy";
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  prices: [number, number];
  target: [number, number];
  units: [number, number];
  activeCues: string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
  side: 0 | 1;
}

export type EconomyEvent =
  | { type: "phase_start"; tick: number; phaseIndex: number; name: string }
  | { type: "economy_day"; tick: number; record: EconomyDay }
  | { type: "session_end"; tick: number };

const PRESS_SHOW_S = 0.3;
/** Share of the session the rat counts on when it plans its bundle. */
const PLANNING_SLACK = 0.8;

export function validateEconomyProtocol(p: EconomyProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== "economy")
    fail("versión o tipo de protocolo no soportado");
  const k = p.params;
  if (!["substitutes", "independents", "complements"].includes(k.relation))
    fail("relación entre reforzadores desconocida");
  if (
    !(
      k.valueScale > 0 &&
      k.pressCost >= 0 &&
      k.variety >= 0 &&
      k.workRatePerMin > 0 &&
      k.eatDurationS > 0
    )
  )
    fail("los parámetros económicos deben ser positivos");
  if (!(Number.isInteger(k.maxUnits) && k.maxUnits > 0 && k.maxUnits <= 500))
    fail("el consumo máximo debe ser un entero entre 1 y 500");
  if (!(k.complementRatio > 0))
    fail("la proporción de los complementos debe ser mayor que 0");
  if (p.phases.length === 0) fail("debe tener al menos una fase");
  for (const ph of p.phases) {
    if (!(ph.durationS > 0))
      fail(`la duración de "${ph.name}" debe ser mayor que 0`);
    if (!ph.prices.every((x) => Number.isInteger(x) && x >= 1))
      fail(
        `los precios de "${ph.name}" deben ser razones fijas enteras de 1 o más`,
      );
  }
}

/** Value of the bundle (qA, qB) for each kind of relation. */
export function bundleUtility(
  k: EconomyParams,
  qA: number,
  qB: number,
): number {
  const h = (q: number) => 1 - Math.exp(-q / k.valueScale);
  const variety = k.variety * (h(qA) + h(qB));
  if (k.relation === "substitutes") return h(qA + qB) + variety;
  if (k.relation === "independents") return h(qA) + h(qB);
  return h(Math.min(qA, qB / k.complementRatio)) + variety;
}

/** The bundle that maximizes U − cost, within the presses possible in `durationS`. */
export function bestBundle(
  k: EconomyParams,
  prices: [number, number],
  durationS: number,
): [number, number] {
  // Time per unit: the presses plus eating.
  const pressS = 60 / k.workRatePerMin;
  // The rat plans with some slack: pressing is irregular.
  const budgetS = PLANNING_SLACK * durationS;
  let best: [number, number] = [0, 0];
  let bestValue = -Infinity;
  for (let a = 0; a <= k.maxUnits; a++) {
    for (let b = 0; b <= k.maxUnits; b++) {
      const timeS =
        a * (prices[0] * pressS + k.eatDurationS) +
        b * (prices[1] * pressS + k.eatDurationS);
      if (timeS > budgetS) break;
      const value =
        bundleUtility(k, a, b) - k.pressCost * (prices[0] * a + prices[1] * b);
      if (value > bestValue + 1e-12) {
        bestValue = value;
        best = [a, b];
      }
    }
  }
  return best;
}

/** Largest day-to-day change in how much of each commodity the rat takes. */
export const DAILY_VARIATION = 0.1;

export class EconomySession implements Steppable {
  readonly protocol: EconomyProtocol;
  readonly seed: number;
  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  private readonly rng: Rng;
  /** Pace of the responses (see steady.ts). */
  private readonly pacer: Pacer;
  private readonly k: EconomyParams;
  private events: EconomyEvent[] = [];
  private readonly phaseEnds: number[];

  private tick = 0;
  private phaseIdx = 0;
  private finished = false;
  private target: [number, number] = [0, 0];
  private units: [number, number] = [0, 0];
  private presses: [number, number] = [0, 0];
  private run: [number, number] = [0, 0];
  private eatUntil = -1;
  private pressShowUntil = -1;
  private side: 0 | 1 = 0;

  constructor(protocol: EconomyProtocol, seed: number) {
    validateEconomyProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.k = { ...DEFAULT_ECONOMY_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.pacer = new Pacer(this.rng);
    let end = 0;
    this.phaseEnds = protocol.phases.map(
      (ph) => (end += secondsToTicks(ph.durationS)),
    );
    this.enterPhase(0);
  }

  get done(): boolean {
    return this.finished;
  }

  drainEvents(): EconomyEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private get phase(): EconomyPhaseDef {
    return this.protocol.phases[this.phaseIdx] as EconomyPhaseDef;
  }

  private enterPhase(index: number): void {
    this.phaseIdx = index;
    this.events.push({
      type: "phase_start",
      tick: this.tick,
      phaseIndex: index,
      name: this.phase.name,
    });
    const best = bestBundle(this.k, this.phase.prices, this.phase.durationS);
    // Appetite varies a little from day to day.
    const appetite = (units: number) =>
      Math.round(units * (1 + this.rng.uniform(-DAILY_VARIATION, DAILY_VARIATION)));
    this.target = [appetite(best[0]), appetite(best[1])];
    this.units = [0, 0];
    this.presses = [0, 0];
    this.run = [0, 0];
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    if (this.tick >= this.eatUntil) this.work();
    if (this.tick >= (this.phaseEnds[this.phaseIdx] as number)) {
      this.events.push({
        type: "economy_day",
        tick: this.tick,
        record: {
          day: this.phaseIdx + 1,
          phaseName: this.phase.name,
          prices: [...this.phase.prices],
          units: [...this.units],
          presses: [...this.presses],
          target: [...this.target],
        },
      });
      if (this.phaseIdx + 1 < this.protocol.phases.length)
        this.enterPhase(this.phaseIdx + 1);
      else {
        this.finished = true;
        this.events.push({ type: "session_end", tick: this.tick });
      }
    }
  }

  /** Works on the lever furthest behind its target (an unfinished ratio first). */
  private work(): void {
    const left = [
      this.target[0] - this.units[0],
      this.target[1] - this.units[1],
    ];
    if ((left[0] as number) <= 0 && (left[1] as number) <= 0) return;
    if (!this.pacer.advance((this.k.workRatePerMin / 60) * (TICK_MS / 1000)))
      return;
    let side: 0 | 1;
    if (this.run[0] > 0) side = 0;
    else if (this.run[1] > 0) side = 1;
    else {
      const need = (s: 0 | 1) =>
        (left[s] as number) / Math.max(1, this.target[s]);
      side = need(0) >= need(1) ? 0 : 1;
      if ((left[side] as number) <= 0) side = side === 0 ? 1 : 0;
    }
    this.pressTicks.push(this.tick);
    this.presses[side]++;
    this.run[side]++;
    this.side = side;
    this.pressShowUntil = this.tick + secondsToTicks(PRESS_SHOW_S);
    if (this.run[side] >= this.phase.prices[side]) {
      this.run[side] = 0;
      this.units[side]++;
      this.reinforcerTicks.push(this.tick);
      this.eatUntil = this.tick + secondsToTicks(this.k.eatDurationS);
    }
  }

  snapshot(): EconomySnapshot {
    return {
      kind: "economy",
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      prices: [...this.phase.prices],
      target: [...this.target],
      units: [...this.units],
      activeCues: [],
      usOn: false,
      rat: {
        activity: this.activity(),
        presses: this.pressTicks.length,
        pellets: this.reinforcerTicks.length,
        fear: 0,
      },
      side: this.side,
    };
  }

  private activity(): RatActivity {
    if (this.tick < this.eatUntil) return "eat";
    if (this.tick < this.pressShowUntil) return "press";
    return "explore";
  }
}
