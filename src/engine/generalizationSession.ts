/**
 * Pigeons pecking a key on a variable-interval schedule, with key stimuli
 * that vary along a dimension (wavelength, tone frequency, line tilt):
 * stimulus generalization, discrimination training and peak shift (Bouton,
 * 2016, pp. 305-313, figs. 8.8-8.12).
 *
 * Model (Spence, 1937, in Rescorla-Wagner form; see docs/parametros.md):
 * - The dimension is coded by a row of units with Gaussian tuning; a
 *   stimulus at value x activates unit j by exp(−(x − c_j)² / 2σ²),
 *   normalised so the activations add up to 1. Discrete elements (the
 *   context, a white key) are on or off.
 * - V(stimulus) = Σ α-weighted activation · w. After each component the
 *   weights move by the delta rule toward λ = 1 (S+, VI schedule) or 0 (S−).
 *   Excitation and inhibition generalize along the dimension, so the net
 *   gradient peaks away from S− (peak shift).
 * - Pecks per minute = maxPecksPerMin · V / (V + halfV) · (1 + halfV), so
 *   rate is monotonic in V and close to maxPecksPerMin at V = 1.
 * - Test phases are in extinction without learning, as a stand-in for the
 *   short tests of the original studies.
 */
import { secondsToTicks, TICK_MS } from "./fixedStep";
import { Rng } from "./rng";
import { Pacer, Thresholds } from "./steady";

export type DimensionScale = "linear" | "log2" | "circular180";

export interface DimensionDef {
  /** Spanish name and unit, e.g. "Longitud de onda", "nm". */
  label: string;
  unit: string;
  scale: DimensionScale;
  /** Range covered by the units (in the dimension's own unit). */
  min: number;
  max: number;
  units: number;
  /** Width of the tuning (in scale units: nm, octaves or degrees). */
  sigma: number;
  /**
   * Optional second, narrow row of units over the same range (fine
   * channels). Discriminating very similar stimuli moves the control to them.
   */
  fineSigma?: number;
  /** Starting attention to the fine units (with `attentionRate`): little until a discrimination needs them. */
  fineAttention?: number;
  /** Salience of the dimension. */
  alpha: number;
}

export interface KeyElementDef {
  id: string;
  label: string;
  alpha: number;
}

export interface KeyStimulusDef {
  id: string;
  label: string;
  /** Value on the dimension, or null if the dimension is absent (e.g. no tone). */
  value: number | null;
  /** Discrete elements present (the context is always present). */
  elements: string[];
}

export interface KeyComponentDef {
  stimulus: string;
  reinforced: boolean;
  count: number;
  /**
   * Choice test (transposition): a second stimulus lit on another key at the
   * same time. The pigeon chooses one key and pecks it; only in extinction.
   */
  versus?: string;
}

export interface KeyPhaseDef {
  name: string;
  components: KeyComponentDef[];
  componentS: number;
  /** false = test in extinction, without learning. */
  learning: boolean;
}

export interface GeneralizationParams {
  contextAlpha: number;
  beta: number;
  viS: number;
  maxPecksPerMin: number;
  halfV: number;
  /** Gap between components (key dark), s. */
  gapS: number;
  /** Optional Mackintosh attention to each group of features (0 = off). */
  attentionRate?: number;
  /**
   * Choice tests: P(A over B) = 1 / (1 + exp(−(V_A − V_B) / temperature)),
   * Spence's rule that the stimulus with more net excitation wins. Default 0.15.
   */
  choiceTemperature?: number;
  /**
   * Pecking grows with V to this power: a peck rate falls faster than the
   * similarity between two stimuli (figs. 8.8 and 8.12). Default 1.
   */
  responseExponent?: number;
}

export const DEFAULT_GENERALIZATION_PARAMS: GeneralizationParams = {
  contextAlpha: 0.03,
  beta: 0.5,
  viS: 30,
  maxPecksPerMin: 60,
  halfV: 3,
  gapS: 5,
};

export interface GeneralizationProtocol {
  version: 1;
  kind: "generalization";
  name: string;
  dimension: DimensionDef;
  elements: KeyElementDef[];
  stimuli: KeyStimulusDef[];
  params: GeneralizationParams;
  phases: KeyPhaseDef[];
}

export interface KeyComponentRecord {
  component: number;
  phaseIndex: number;
  phaseName: string;
  stimulus: string;
  label: string;
  value: number | null;
  reinforced: boolean;
  test: boolean;
  pecks: number;
  durationS: number;
  reinforcers: number;
  strength: number;
  /** Choice tests: the other stimulus, its net strength and the one chosen (ids and labels). */
  versus?: string;
  versusLabel?: string;
  versusStrength?: number;
  chosen?: string;
  chosenLabel?: string;
}

export interface GeneralizationSnapshot {
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  component: number;
  totalComponents: number;
  /** Stimulus on the key, or null while the key is dark. */
  stimulus: string | null;
  /** Choice tests: the stimulus on the second key, and the one being pecked. */
  versus: string | null;
  chosen: string | null;
  hopperUp: boolean;
  pecking: boolean;
  pecks: number;
  reinforcers: number;
}

export type GeneralizationEvent =
  | { type: "phase_start"; tick: number; phaseIndex: number; name: string }
  | { type: "key_component"; tick: number; record: KeyComponentRecord }
  | { type: "session_end"; tick: number };

const HOPPER_S = 3;
/** Lowest attention a group of features can fall to. */
const ATTENTION_FLOOR = 0.05;
const PECK_SHOWN_S = 0.2;

export function validateGeneralizationProtocol(
  p: GeneralizationProtocol,
): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== "generalization")
    fail("versión o tipo de protocolo no soportado");
  const d = p.dimension;
  if (
    !(
      d.max > d.min &&
      Number.isInteger(d.units) &&
      d.units >= 2 &&
      d.units <= 200
    )
  )
    fail("la dimensión debe tener un rango y entre 2 y 200 unidades");
  if (d.scale === "log2" && !(d.min > 0))
    fail("una dimensión logarítmica debe empezar en un valor mayor que 0");
  if (!(d.sigma > 0 && (d.fineSigma ?? 1) > 0 && d.alpha > 0 && d.alpha <= 1))
    fail(
      "la generalización y la saliencia de la dimensión deben ser mayores que 0",
    );
  const k = { ...DEFAULT_GENERALIZATION_PARAMS, ...p.params };
  if (
    !(k.contextAlpha >= 0 && k.contextAlpha <= 1 && k.beta > 0 && k.beta <= 1)
  )
    fail("α del contexto y β deben estar entre 0 y 1");
  if (!(k.viS > 0 && k.maxPecksPerMin > 0 && k.halfV > 0 && k.gapS >= 0))
    fail("el programa y la tasa de picoteo deben ser positivos");
  if (!((k.responseExponent ?? 1) > 0))
    fail("el exponente de la respuesta debe ser mayor que 0");
  if (!((k.choiceTemperature ?? 0.15) > 0))
    fail("la temperatura de la elección debe ser mayor que 0");
  const elements = new Set(p.elements.map((e) => e.id));
  for (const e of p.elements)
    if (!(e.alpha > 0 && e.alpha <= 1))
      fail(`la saliencia de "${e.label}" debe estar entre 0 y 1`);
  const stimuli = new Set(p.stimuli.map((s) => s.id));
  for (const s of p.stimuli) {
    for (const e of s.elements)
      if (!elements.has(e)) fail(`el elemento "${e}" no está definido`);
    if (s.value !== null && !(s.value >= d.min && s.value <= d.max))
      fail(`"${s.label}" está fuera del rango de la dimensión`);
  }
  if (p.phases.length === 0) fail("debe tener al menos una fase");
  for (const ph of p.phases) {
    if (!(ph.componentS > 0))
      fail(
        `la duración de los componentes de "${ph.name}" debe ser mayor que 0`,
      );
    if (ph.components.length === 0)
      fail(`"${ph.name}" debe tener al menos un componente`);
    for (const c of ph.components) {
      if (!stimuli.has(c.stimulus))
        fail(`el estímulo "${c.stimulus}" no está definido`);
      if (!(Number.isInteger(c.count) && c.count >= 0))
        fail(`el número de componentes de "${ph.name}" debe ser un entero`);
      if (c.versus !== undefined) {
        if (!stimuli.has(c.versus))
          fail(`el estímulo "${c.versus}" no está definido`);
        if (ph.learning || c.reinforced)
          fail(`las pruebas de elección de "${ph.name}" deben ser en extinción`);
      }
    }
  }
}

/** Position of a value on the dimension's scale (nm, octaves or degrees). */
export function toScale(d: DimensionDef, x: number): number {
  return d.scale === "log2" ? Math.log2(x) : x;
}

function distance(d: DimensionDef, a: number, b: number): number {
  const diff = Math.abs(a - b);
  return d.scale === "circular180" ? Math.min(diff, 180 - diff) : diff;
}

/** Activation of every unit of the dimension by a value (adds up to 1). */
export function unitActivations(
  d: DimensionDef,
  value: number,
  sigma = d.sigma,
): number[] {
  const lo = toScale(d, d.min);
  const hi = toScale(d, d.max);
  const x = toScale(d, value);
  const out: number[] = [];
  let sum = 0;
  for (let j = 0; j < d.units; j++) {
    const c = lo + ((hi - lo) * j) / (d.units - 1);
    const a = Math.exp(-(distance(d, x, c) ** 2) / (2 * sigma ** 2));
    out.push(a);
    sum += a;
  }
  return out.map((a) => a / sum);
}

interface Feature {
  kind: "unit" | "element" | "context";
  index: number;
  id: string;
  a: number;
  alpha: number;
  /** Row of units (−1 for elements and the context). */
  pop: number;
}

/** Spence's model in delta-rule form: weights of the dimension units, the elements and the context. */
export class GradientModel {
  readonly unitWeights: number[];
  private readonly populations: number[];
  readonly elementWeights = new Map<string, number>();
  contextWeight = 0;

  constructor(
    private readonly p: GeneralizationProtocol,
    private readonly k: GeneralizationParams,
  ) {
    this.populations = p.dimension.fineSigma
      ? [p.dimension.sigma, p.dimension.fineSigma]
      : [p.dimension.sigma];
    this.unitWeights = new Array<number>(
      p.dimension.units * this.populations.length,
    ).fill(0);
    if (p.dimension.fineSigma && p.dimension.fineAttention !== undefined)
      this.attention.set("pop:1", p.dimension.fineAttention);
    for (const e of p.elements) this.elementWeights.set(e.id, 0);
  }

  private features(s: KeyStimulusDef): Feature[] {
    const out: Feature[] = [
      {
        kind: "context",
        index: 0,
        id: "",
        a: 1,
        alpha: this.k.contextAlpha,
        pop: -1,
      },
    ];
    for (const id of s.elements)
      out.push({
        kind: "element",
        index: 0,
        id,
        a: 1,
        alpha: this.p.elements.find((e) => e.id === id)?.alpha ?? 0,
        pop: -1,
      });
    const n = this.p.dimension.units;
    if (s.value !== null) {
      const value = s.value;
      this.populations.forEach((sigma, pop) =>
        unitActivations(this.p.dimension, value, sigma).forEach((a, j) =>
          out.push({
            kind: "unit",
            index: pop * n + j,
            id: "",
            a,
            alpha: this.p.dimension.alpha,
            pop,
          }),
        ),
      );
    }
    return out;
  }

  private weight(f: { kind: string; index: number; id: string }): number {
    return f.kind === "unit"
      ? (this.unitWeights[f.index] as number)
      : f.kind === "element"
        ? (this.elementWeights.get(f.id) ?? 0)
        : this.contextWeight;
  }

  /** Attention to each group of features (context, element, row of units): 1 unless `attentionRate` > 0. */
  readonly attention = new Map<string, number>();

  private group(f: Feature): string {
    return f.kind === "unit"
      ? `pop:${f.pop}`
      : f.kind === "element"
        ? `el:${f.id}`
        : "ctx";
  }

  private att(f: Feature): number {
    return this.attention.get(this.group(f)) ?? 1;
  }

  predict(s: KeyStimulusDef): number {
    return this.features(s).reduce(
      (v, f) => v + this.att(f) * f.a * this.weight(f),
      0,
    );
  }

  learn(s: KeyStimulusDef, lambda: number): void {
    const fs = this.features(s);
    const total = fs.reduce(
      (v, f) => v + this.att(f) * f.a * this.weight(f),
      0,
    );
    const error = lambda - total;
    // Mackintosh (1975): attention rises for the group that predicts the outcome better than the rest.
    const rate = this.k.attentionRate ?? 0;
    const byGroup = new Map<string, number>();
    if (rate > 0)
      for (const f of fs)
        byGroup.set(
          this.group(f),
          (byGroup.get(this.group(f)) ?? 0) + f.a * this.weight(f),
        );
    const peak = new Map<number, number>();
    for (const f of fs)
      if (f.kind === "unit")
        peak.set(f.pop, Math.max(peak.get(f.pop) ?? 0, f.a));
    for (const f of fs) {
      // Each row of units acts like one stimulus: its activations add up to 1 and are scaled by the row's peak.
      const dw =
        f.alpha *
        this.k.beta *
        error *
        (f.kind === "unit" ? f.a / (peak.get(f.pop) as number) : f.a);
      if (f.kind === "unit")
        this.unitWeights[f.index] = (this.unitWeights[f.index] as number) + dw;
      else if (f.kind === "element")
        this.elementWeights.set(
          f.id,
          (this.elementWeights.get(f.id) ?? 0) + dw,
        );
      else this.contextWeight += dw;
    }
    for (const [g, vg] of byGroup) {
      // Raw prediction of this group against the attended prediction of the others.
      const others = total - (this.attention.get(g) ?? 1) * vg;
      const next =
        (this.attention.get(g) ?? 1) +
        rate * (Math.abs(lambda - others) - Math.abs(lambda - vg));
      this.attention.set(g, Math.min(1, Math.max(ATTENTION_FLOOR, next)));
    }
  }
}

export function peckRate(k: GeneralizationParams, v: number): number {
  const x = Math.max(0, v) ** (k.responseExponent ?? 1);
  return (k.maxPecksPerMin * x * (1 + k.halfV)) / (x + k.halfV);
}

interface Scheduled {
  phaseIndex: number;
  stimulus: KeyStimulusDef;
  reinforced: boolean;
  versus?: KeyStimulusDef;
}

export class GeneralizationSession {
  readonly protocol: GeneralizationProtocol;
  readonly seed: number;
  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  readonly model: GradientModel;
  private readonly k: GeneralizationParams;
  private readonly rng: Rng;
  /** Pace of the responses (see steady.ts). */
  private readonly pacer: Pacer;
  /** Momentary thresholds of the decisions (see steady.ts). */
  private readonly thresholds: Thresholds;
  private readonly schedule: Scheduled[] = [];
  private events: GeneralizationEvent[] = [];
  private tick = 0;
  private index = 0;
  private inGap = true;
  private ticksLeft: number;
  private finished = false;
  private rate = 0;
  private armed = false;
  private armAt = 0;
  private pecksHere = 0;
  private reinforcersHere = 0;
  private hopperUntil = -1;
  private peckUntil = -1;
  private strength = 0;
  private versusStrength = 0;
  private chosen: KeyStimulusDef | null = null;

  /**
   * `scheduleSeed`: draw the order of the trials from its own stream, so that
   * the manual lab can add phases to a running session (by replaying a longer
   * protocol) without changing what has already happened.
   */
  constructor(protocol: GeneralizationProtocol, seed: number, scheduleSeed?: number) {
    validateGeneralizationProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.k = { ...DEFAULT_GENERALIZATION_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.pacer = new Pacer(this.rng);
    this.thresholds = new Thresholds(this.rng);
    this.model = new GradientModel(protocol, this.k);
    const byId = new Map(protocol.stimuli.map((s) => [s.id, s]));
    const planRng = scheduleSeed === undefined ? this.rng : new Rng(scheduleSeed);
    protocol.phases.forEach((ph, phaseIndex) => {
      const list: Scheduled[] = [];
      for (const c of ph.components)
        for (let i = 0; i < c.count; i++)
          list.push({
            phaseIndex,
            stimulus: byId.get(c.stimulus) as KeyStimulusDef,
            reinforced: c.reinforced,
            ...(c.versus ? { versus: byId.get(c.versus) as KeyStimulusDef } : {}),
          });
      planRng.shuffle(list);
      this.schedule.push(...list);
    });
    this.ticksLeft = secondsToTicks(this.k.gapS);
    if (this.schedule.length === 0) this.finished = true;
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

  drainEvents(): GeneralizationEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private get current(): Scheduled | undefined {
    return this.schedule[this.index];
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    const cur = this.current as Scheduled;
    if (!this.inGap && this.tick >= this.hopperUntil) {
      if (this.pacer.advance((this.rate / 60) * (TICK_MS / 1000))) {
        this.pressTicks.push(this.tick);
        this.pecksHere++;
        this.peckUntil = this.tick + secondsToTicks(PECK_SHOWN_S);
        if (this.armed) {
          this.armed = false;
          this.reinforcersHere++;
          this.reinforcerTicks.push(this.tick);
          this.hopperUntil = this.tick + secondsToTicks(HOPPER_S);
          this.armAt =
            this.tick +
            secondsToTicks(HOPPER_S) +
            secondsToTicks(this.rng.exponential(this.k.viS));
        }
      }
      if (cur.reinforced && !this.armed && this.tick >= this.armAt)
        this.armed = true;
    }
    this.ticksLeft--;
    if (this.ticksLeft > 0) return;
    if (this.inGap) {
      this.inGap = false;
      const ph = this.protocol.phases[cur.phaseIndex] as KeyPhaseDef;
      this.ticksLeft = secondsToTicks(ph.componentS);
      this.strength = this.model.predict(cur.stimulus);
      this.chosen = null;
      if (cur.versus) {
        // Choice test: the pigeon picks one key (Spence) and pecks it.
        this.versusStrength = this.model.predict(cur.versus);
        const t = this.k.choiceTemperature ?? 0.15;
        const pA = 1 / (1 + Math.exp(-(this.strength - this.versusStrength) / t));
        this.chosen = this.thresholds.passes(pA, cur.stimulus.id) ? cur.stimulus : cur.versus;
      }
      this.rate = peckRate(this.k, this.chosen === cur.versus ? this.versusStrength : this.strength);
      this.pecksHere = 0;
      this.reinforcersHere = 0;
      this.armed = false;
      this.armAt = this.tick + secondsToTicks(this.rng.exponential(this.k.viS));
      return;
    }
    this.endComponent(cur);
  }

  private endComponent(cur: Scheduled): void {
    const ph = this.protocol.phases[cur.phaseIndex] as KeyPhaseDef;
    if (ph.learning) this.model.learn(cur.stimulus, cur.reinforced ? 1 : 0);
    const record: KeyComponentRecord = {
      component: this.index + 1,
      phaseIndex: cur.phaseIndex,
      phaseName: ph.name,
      stimulus: cur.stimulus.id,
      label: cur.stimulus.label,
      value: cur.stimulus.value,
      reinforced: cur.reinforced,
      test: !ph.learning,
      pecks: this.pecksHere,
      durationS: ph.componentS,
      reinforcers: this.reinforcersHere,
      strength: this.strength,
      ...(cur.versus
        ? {
            versus: cur.versus.id,
            versusLabel: cur.versus.label,
            versusStrength: this.versusStrength,
            chosen: (this.chosen ?? cur.stimulus).id,
            chosenLabel: (this.chosen ?? cur.stimulus).label,
          }
        : {}),
    };
    this.events.push({ type: "key_component", tick: this.tick, record });
    this.index++;
    this.inGap = true;
    this.rate = 0;
    this.ticksLeft = secondsToTicks(this.k.gapS);
    const next = this.current;
    if (!next) {
      this.finished = true;
      this.events.push({ type: "session_end", tick: this.tick });
    } else if (next.phaseIndex !== cur.phaseIndex) {
      this.events.push({
        type: "phase_start",
        tick: this.tick,
        phaseIndex: next.phaseIndex,
        name: this.protocol.phases[next.phaseIndex]?.name ?? "",
      });
    }
  }

  snapshot(): GeneralizationSnapshot {
    const cur = this.current;
    const phaseIndex = cur?.phaseIndex ?? this.protocol.phases.length - 1;
    return {
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex,
      phaseName: this.protocol.phases[phaseIndex]?.name ?? "",
      component: this.index + (this.inGap ? 0 : 1),
      totalComponents: this.schedule.length,
      stimulus: this.finished || this.inGap || !cur ? null : cur.stimulus.id,
      versus: this.finished || this.inGap || !cur?.versus ? null : cur.versus.id,
      chosen: this.finished || this.inGap || !this.chosen ? null : this.chosen.id,
      hopperUp: this.tick < this.hopperUntil,
      pecking: this.tick < this.peckUntil,
      pecks: this.pressTicks.length,
      reinforcers: this.reinforcerTicks.length,
    };
  }
}
