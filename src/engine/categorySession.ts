/**
 * Categorization in pigeons (Bouton, 2016, ch. 8, pp. 295-305; figs. 8.4-8.5).
 *
 * A picture is shown on the screen; the pigeon pecks it a few times and then
 * pecks one of four keys, one per category (cars, chairs, flowers, cats; Bhatt,
 * Wasserman, Reynolds & Knauss, 1988). Only the key of the picture's category
 * gives food.
 *
 * Feature theory with the Rescorla-Wagner rule (pp. 302-303): every picture is
 * a compound of many features. Each category has typical features that its
 * pictures carry often but not always ("polymorphous" categories); other
 * features are idiosyncratic details shared by chance with any picture. Each
 * key has an associative strength with every feature; the strengths of the
 * features present add up, and the key with more summed strength is more
 * likely to be chosen. After each trial every key learns toward 1 if it was
 * the right one and toward 0 otherwise (a connectionist network, ch. 1 and 6).
 *
 * Training with one picture per category is learned fast but leans on the
 * picture's idiosyncratic details, so new pictures are classified near chance.
 * With 12 pictures per category the details cancel out and the typical
 * features carry the strength: slower learning, better transfer (fig. 8.5).
 */
import { secondsToTicks, TICK_MS } from "./fixedStep";
import { Rng } from "./rng";
import { Pacer, Thresholds } from "./steady";

export const CATEGORY_NAMES = ["Autos", "Sillas", "Flores", "Gatos"] as const;
export const CATEGORY_ICONS = ["🚗", "🪑", "🌸", "🐈"] as const;

export interface CategoryParams {
  /** Typical features of each category. */
  typicalFeatures: number;
  /** Idiosyncratic features (details any picture may have). */
  detailFeatures: number;
  /** Chance that a picture carries each typical feature of its category. */
  pTypical: number;
  /** Chance that it carries a typical feature of another category. */
  pOther: number;
  /** Chance that it carries each detail feature. */
  pDetail: number;
  /** Learning rate (α·β) of the Rescorla-Wagner rule. */
  learningRate: number;
  /** Softness of the choice between keys (softmax temperature). */
  temperature: number;
  /** Pecks to the picture before the keys work. */
  observingPecks: number;
  pecksPerS: number;
  hopperS: number;
  itiS: number;
}

export const DEFAULT_CATEGORY_PARAMS: CategoryParams = {
  typicalFeatures: 8,
  detailFeatures: 40,
  pTypical: 0.5,
  pOther: 0.1,
  pDetail: 0.25,
  learningRate: 0.0015,
  temperature: 0.25,
  observingPecks: 5,
  pecksPerS: 2,
  hopperS: 3,
  itiS: 6,
};

export interface CategoryPhaseDef {
  name: string;
  /** Sessions; each shows every training picture `trialsPerPicture` times, in random order. */
  sessions: number;
  trialsPerPicture: number;
  /** Test phases: old pictures plus `newPictures` never seen per category, in extinction. */
  test?: { newPictures: number };
  /** Manual lab: show only this many pictures of one category, chosen at random. */
  show?: { category: number; trials: number };
}

export interface CategoryProtocol {
  version: 1;
  kind: "category";
  name: string;
  description?: string;
  /** Different pictures of each category used in training (Bhatt, 1988: 1, 4 or 12). */
  picturesPerCategory: number;
  params: CategoryParams;
  phases: CategoryPhaseDef[];
}

export interface CategoryTrial {
  trial: number;
  phaseIndex: number;
  phaseName: string;
  session: number;
  category: number;
  /** Picture number within its category; new pictures are numbered after the training ones. */
  picture: number;
  isNew: boolean;
  test: boolean;
  chosen: number;
  correct: boolean;
  pCorrect: number;
}

export type CategoryStage = "iti" | "picture" | "reward" | "timeout" | "done";

export interface CategorySnapshot {
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  session: number;
  trial: number;
  totalTrials: number;
  stage: CategoryStage;
  category: number | null;
  isNew: boolean;
  chosen: number | null;
  pecks: number;
  pecking: boolean;
  correctSoFar: number;
}

export type CategoryEvent =
  | { type: "phase_start"; tick: number; phaseIndex: number; name: string }
  | { type: "category_trial"; tick: number; record: CategoryTrial }
  | { type: "session_end"; tick: number };

const PECK_SHOWN_S = 0.2;
const CATEGORIES = CATEGORY_NAMES.length;

export function validateCategoryProtocol(p: CategoryProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== "category")
    fail("versión o tipo de protocolo no soportado");
  if (
    !(
      Number.isInteger(p.picturesPerCategory) &&
      p.picturesPerCategory >= 1 &&
      p.picturesPerCategory <= 100
    )
  )
    fail("las imágenes por categoría deben ser un entero entre 1 y 100");
  const k = { ...DEFAULT_CATEGORY_PARAMS, ...p.params };
  const unit = (x: number) => x >= 0 && x <= 1;
  if (
    !(
      Number.isInteger(k.typicalFeatures) &&
      k.typicalFeatures >= 1 &&
      Number.isInteger(k.detailFeatures) &&
      k.detailFeatures >= 0
    )
  )
    fail("el número de rasgos debe ser un entero positivo");
  if (![k.pTypical, k.pOther, k.pDetail, k.learningRate].every(unit))
    fail("las probabilidades y la tasa de aprendizaje deben estar entre 0 y 1");
  if (
    !(
      k.temperature > 0 &&
      k.pecksPerS > 0 &&
      k.hopperS > 0 &&
      k.itiS > 0 &&
      k.observingPecks >= 1
    )
  )
    fail(
      "los tiempos, la tasa de picoteo y la temperatura deben ser mayores que 0",
    );
  if (p.phases.length === 0) fail("debe tener al menos una fase");
  for (const ph of p.phases) {
    if (
      !(
        Number.isInteger(ph.sessions) &&
        ph.sessions >= 1 &&
        Number.isInteger(ph.trialsPerPicture) &&
        ph.trialsPerPicture >= 1
      )
    )
      fail(
        `las sesiones y los ensayos de "${ph.name}" deben ser enteros mayores que 0`,
      );
    if (
      ph.test &&
      !(Number.isInteger(ph.test.newPictures) && ph.test.newPictures >= 0)
    )
      fail(`las imágenes nuevas de "${ph.name}" deben ser un entero`);
  }
}

/** A picture: which features it carries (indices into the feature vector). */
export type Picture = number[];

/** Features 0..C·T−1 are typical (T per category, in order); the rest are details. */
export function makePicture(
  k: CategoryParams,
  category: number,
  rng: Rng,
): Picture {
  const out: number[] = [];
  const T = k.typicalFeatures;
  for (let c = 0; c < CATEGORIES; c++)
    for (let i = 0; i < T; i++)
      if (rng.chance(c === category ? k.pTypical : k.pOther))
        out.push(c * T + i);
  // At least one typical feature, so every picture is recognizably of its kind.
  if (!out.some((f) => Math.floor(f / T) === category))
    out.push(category * T + rng.int(0, T - 1));
  for (let i = 0; i < k.detailFeatures; i++)
    if (rng.chance(k.pDetail)) out.push(CATEGORIES * T + i);
  return out.sort((a, b) => a - b);
}

/** Rescorla-Wagner network: one output (key) per category. */
export class CategoryModel {
  /** weights[key][feature] */
  readonly weights: number[][];

  constructor(private readonly k: CategoryParams) {
    const n = CATEGORIES * k.typicalFeatures + k.detailFeatures + 1; // + context, always present
    this.weights = Array.from({ length: CATEGORIES }, () =>
      new Array<number>(n).fill(0),
    );
  }

  private present(p: Picture): number[] {
    return [...p, this.weights[0]!.length - 1];
  }

  strengths(p: Picture): number[] {
    const f = this.present(p);
    return this.weights.map((w) => f.reduce((a, i) => a + (w[i] ?? 0), 0));
  }

  /** Choice probabilities (softmax over the keys' summed strengths). */
  choice(p: Picture): number[] {
    const v = this.strengths(p);
    const m = Math.max(...v);
    const e = v.map((x) => Math.exp((x - m) / this.k.temperature));
    const s = e.reduce((a, b) => a + b, 0);
    return e.map((x) => x / s);
  }

  learn(p: Picture, category: number): void {
    const f = this.present(p);
    const v = this.strengths(p);
    this.weights.forEach((w, key) => {
      const delta =
        this.k.learningRate * ((key === category ? 1 : 0) - (v[key] as number));
      for (const i of f) w[i] = (w[i] as number) + delta;
    });
  }
}

interface Planned {
  phaseIndex: number;
  session: number;
  category: number;
  picture: number;
  isNew: boolean;
  test: boolean;
}

export class CategorySession {
  readonly protocol: CategoryProtocol;
  readonly seed: number;
  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  readonly model: CategoryModel;
  private readonly k: CategoryParams;
  private readonly rng: Rng;
  /** Pace of the responses (see steady.ts). */
  private readonly pacer: Pacer;
  /** Momentary thresholds of the decisions (see steady.ts). */
  private readonly thresholds: Thresholds;
  /** pictures[category][i]: training pictures first, then new test pictures. */
  private readonly pictures: Picture[][];
  private readonly plan: Planned[] = [];
  private events: CategoryEvent[] = [];
  private tick = 0;
  private index = 0;
  private stage: CategoryStage = "iti";
  private ticksLeft: number;
  private finished = false;
  private pecksLeft = 0;
  private peckUntil = -1;
  private chosen: number | null = null;
  private correctSoFar = 0;

  /**
   * `scheduleSeed`: draw the order of the trials from its own stream, so that
   * the manual lab can add phases to a running session (by replaying a longer
   * protocol) without changing what has already happened.
   */
  constructor(protocol: CategoryProtocol, seed: number, scheduleSeed?: number) {
    validateCategoryProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.k = { ...DEFAULT_CATEGORY_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.pacer = new Pacer(this.rng);
    this.thresholds = new Thresholds(this.rng);
    this.model = new CategoryModel(this.k);
    const planRng = scheduleSeed === undefined ? this.rng : new Rng(scheduleSeed);
    const n = protocol.picturesPerCategory;
    const extra = Math.max(
      0,
      ...protocol.phases.map((ph) => ph.test?.newPictures ?? 0),
    );
    this.pictures = Array.from({ length: CATEGORIES }, (_, c) => {
      // With its own stream per category, asking for new pictures later adds to the same ones.
      const rng = scheduleSeed === undefined ? this.rng : new Rng(scheduleSeed + c + 1);
      return Array.from({ length: n + extra }, () => makePicture(this.k, c, rng));
    });
    protocol.phases.forEach((ph, phaseIndex) => {
      for (let session = 1; session <= ph.sessions; session++) {
        const list: Planned[] = [];
        for (let c = 0; c < CATEGORIES; c++) {
          for (let i = 0; i < n; i++)
            for (let t = 0; t < ph.trialsPerPicture; t++)
              list.push({
                phaseIndex,
                session,
                category: c,
                picture: i,
                isNew: false,
                test: !!ph.test,
              });
          if (ph.test)
            for (let i = 0; i < ph.test.newPictures; i++)
              for (let t = 0; t < ph.trialsPerPicture; t++)
                list.push({
                  phaseIndex,
                  session,
                  category: c,
                  picture: n + i,
                  isNew: true,
                  test: true,
                });
        }
        planRng.shuffle(list);
        const { show } = ph;
        this.plan.push(...(show ? list.filter((t) => t.category === show.category && t.isNew === (ph.test?.newPictures ?? 0) > 0).slice(0, show.trials) : list));
      }
    });
    this.ticksLeft = secondsToTicks(this.k.itiS);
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

  drainEvents(): CategoryEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private peck(): void {
    this.pressTicks.push(this.tick);
    this.peckUntil = this.tick + secondsToTicks(PECK_SHOWN_S);
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    if (this.stage === "picture") {
      if (this.pacer.advance(this.k.pecksPerS * (TICK_MS / 1000))) {
        this.peck();
        this.pecksLeft--;
        if (this.pecksLeft <= 0) this.choose();
      }
      return;
    }
    this.ticksLeft--;
    if (this.ticksLeft > 0) return;
    if (this.stage === "iti") {
      this.pecksLeft = this.k.observingPecks;
      this.chosen = null;
      this.stage = "picture";
    } else {
      this.nextTrial();
    }
  }

  private choose(): void {
    const cur = this.plan[this.index] as Planned;
    const ph = this.protocol.phases[cur.phaseIndex] as CategoryPhaseDef;
    const pic = (this.pictures[cur.category] as Picture[])[
      cur.picture
    ] as Picture;
    const p = this.model.choice(pic);
    // The threshold sweeps the keys starting from the correct one, so its
    // steadiness (see steady.ts) shows in the percentage of correct choices.
    let r = this.thresholds.next(cur.test ? `test-${cur.isNew}` : "training");
    let chosen = (cur.category + CATEGORIES - 1) % CATEGORIES;
    for (let n = 0; n < CATEGORIES; n++) {
      const i = (cur.category + n) % CATEGORIES;
      r -= p[i] as number;
      if (r < 0) {
        chosen = i;
        break;
      }
    }
    const correct = chosen === cur.category;
    if (!cur.test) this.model.learn(pic, cur.category);
    this.chosen = chosen;
    const record: CategoryTrial = {
      trial: this.index + 1,
      phaseIndex: cur.phaseIndex,
      phaseName: ph.name,
      session: cur.session,
      category: cur.category,
      picture: cur.picture + 1,
      isNew: cur.isNew,
      test: cur.test,
      chosen,
      correct,
      pCorrect: p[cur.category] as number,
    };
    this.events.push({ type: "category_trial", tick: this.tick, record });
    // Test trials run in extinction: no food, but no time-out either.
    if (correct && !cur.test) {
      this.correctSoFar++;
      this.reinforcerTicks.push(this.tick);
      this.stage = "reward";
    } else {
      if (correct) this.correctSoFar++;
      this.stage = "timeout";
    }
    this.ticksLeft = secondsToTicks(this.k.hopperS);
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
        name: this.protocol.phases[next.phaseIndex]?.name ?? "",
      });
    this.stage = "iti";
    this.ticksLeft = secondsToTicks(this.k.itiS);
  }

  snapshot(): CategorySnapshot {
    const cur = this.plan[this.index];
    const phaseIndex = cur?.phaseIndex ?? this.protocol.phases.length - 1;
    const showing = !this.finished && cur && this.stage !== "iti";
    return {
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex,
      phaseName: this.protocol.phases[phaseIndex]?.name ?? "",
      session: cur?.session ?? 0,
      trial: Math.min(this.index + 1, this.plan.length),
      totalTrials: this.plan.length,
      stage: this.stage,
      category: showing ? cur.category : null,
      isNew: showing ? cur.isNew : false,
      chosen:
        this.stage === "reward" || this.stage === "timeout"
          ? this.chosen
          : null,
      pecks: this.pressTicks.length,
      pecking: this.tick < this.peckUntil,
      correctSoFar: this.correctSoFar,
    };
  }
}
