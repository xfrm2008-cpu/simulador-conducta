/**
 * Live practice: a session with no protocol. The student turns stimuli on and
 * off, drops food, gives a shock and connects or disconnects the lever (or the
 * pigeon's key), and the animal learns from whatever actually happened.
 *
 * It combines the models used by the programmed experiments instead of adding
 * new ones:
 * - Pavlovian learning: the context-dependent Rescorla-Wagner model of
 *   associativeModel.ts, one for food and one for shock.
 * - Fear, freezing and the reaction to the shock: RatBehavior.
 * - Food-cup entries: the goal-tracking rates. Pigeons: the sign-tracking rule.
 * - Operant behaviour: the ladder of response classes of shapingSession.ts,
 *   kept per stimulus condition so that stimuli can acquire control over it.
 *
 * What is new is how free events become learning trials. Stimuli that overlap
 * (or follow each other within JOIN_S) form an episode. A US credits every
 * stimulus that is on, or whose trace is still active; an episode that ends
 * without the US is a nonreinforced trial. Long stimuli, and the empty box,
 * are cut into slices that count as nonreinforced time, in the spirit of the
 * contingency analysis of Rescorla (Bouton, 2016, ch. 3). See docs/parametros.md.
 *
 * A Pavlovian protocol of the book can be given as the setup: then the session
 * uses its stimuli and exactly its learning model (SOP, attention, configural,
 * occasion setting, retrieval...) and behaviour, and only the schedule of
 * events is left to the student. Its trial records have the same format as
 * those of PavlovianSession, so the same charts show them.
 *
 * Determinism: the same seed and the same actions at the same ticks give the
 * same session.
 */
import { AttentionModel, DEFAULT_BOX, DEFAULT_RETRIEVAL_PARAMS, RetrievalModel, RWModel, type AssociativeModel, type ModelSetup } from './associativeModel';
import { DEFAULT_REPLACEMENT, ElementModel, PearceModel } from './configuralModel';
import { secondsToTicks, TICK_MS, type Steppable } from './fixedStep';
import { OccasionSettingModel, SERIAL_FEATURE_WEIGHT } from './occasionSetting';
import { DEFAULT_OPERANT_PARAMS } from './operantSession';
import { CROSSING_S, CS_PARTS, SECOND_ORDER_GAIN, SS_LINK_RATE, US_VALUE_FLOOR, type PigeonActivity, type SessionSnapshot, type TrialRecord } from './pavlovianSession';
import { BOXES, CONTEXT_CUE, TRIAL_SPACING_K, trialLabel, type DrugDef, type GoalTrackingDef, type OperantBaselineDef, type PavlovianProtocol, type SignTrackingDef, type StimulusDef } from './protocol';
import { fearFromStrength, NO_BASELINE, PRESS_DISPLAY_S, RatBehavior, suppressionRatio, type RatActivity } from './ratBehavior';
import { Rng } from './rng';
import { DEFAULT_SHAPING_PARAMS } from './shapingSession';
import { SOPModel } from './sopModel';
import { Pacer, Thresholds } from './steady';

export type Animal = 'rat' | 'pigeon';
/** 'naive': never in the box. 'trained': already presses the lever (or pecks the red key) for food. */
export type Experience = 'naive' | 'trained';
export type UsKind = 'food' | 'shock';
/** What the lever (or key) earns: nothing, food every time, 1 in 5 on average, or every 30 s on average. */
export type Contingency = 'none' | 'crf' | 'vr5' | 'vi30';

export interface ManualConfig {
  animal: Animal;
  experience: Experience;
  /** Setup of a book experiment: stimuli, learning model and behaviour (its phases are not run). */
  protocol?: PavlovianProtocol;
  /** Salience of some stimuli, instead of their default. */
  alpha?: Record<string, number>;
  /** Free box: how active this animal is (population.ts); 1 if absent. */
  activity?: number;
}

/** A trial for the session to carry out by itself. */
export interface ProgramTrial {
  /** None: a US alone, or the empty box. */
  cues: string[];
  /** Stimuli that replace `cues` when these go off (serial compound). */
  then?: string[];
  us?: UsKind;
  magnitude?: number;
  /** Duration of the stimuli (s), of each part in a serial compound. */
  csS: number;
  /** From the end of the stimuli to the US (s); 0 = the US comes as they end. */
  traceS?: number;
  /** The US comes first and the stimuli start this long after it began (s). */
  backwardS?: number;
  /** Interval without anything before the trial (s). */
  gapS: number;
}

export type ManualAction =
  /** `forS`: turns itself off after this long (s). */
  | { type: 'cue'; id: string; on: boolean; forS?: number }
  /** Pellets given at once (or how long the hopper stays up, for the pigeon); the λ of food is its size. */
  | { type: 'food'; magnitude?: number }
  /** λ of the shock: 1 = moderate. */
  | { type: 'shock'; magnitude?: number }
  /** false = test: the animal responds, but learns nothing. */
  | { type: 'learning'; on: boolean }
  /** Current value of the food (1 = as always, 0 = devalued by satiety or illness). */
  | { type: 'foodValue'; value: number }
  /** A new phase of the student's plan (only labels the records). */
  | { type: 'phase'; name: string; /** Phase of the setup (default: the next number). */ index?: number; reminder?: boolean; /** Time in the empty box is a trial of this phase (setups). */ boxAlone?: boolean }
  /** Repeat the last `trials` trials `times` times, with the same durations and intervals. */
  | { type: 'repeat'; trials: number; times: number }
  /** Carry out these trials one after the other. */
  | { type: 'program'; trials: ProgramTrial[] }
  | { type: 'stopRepeat' }
  /** Nothing (time in the empty box, within a program). */
  | { type: 'idle' }
  | { type: 'contingency'; value: Contingency }
  | { type: 'box'; box: string }
  /** Days in the home cage before going on. */
  | { type: 'rest'; days: number };

export const MANUAL_STIMULI: Record<Animal, readonly StimulusDef[]> = {
  rat: [
    { id: 'T', label: 'Tono', kind: 'tone', alpha: 0.4 },
    { id: 'L', label: 'Luz', kind: 'light', alpha: 0.4 },
    { id: 'N', label: 'Ruido', kind: 'noise', alpha: 0.4 },
  ],
  pigeon: [
    { id: 'R', label: 'Tecla roja', kind: 'key', color: '#d1495b', alpha: 0.3 },
    { id: 'V', label: 'Tecla verde', kind: 'key', color: '#3a9d5d', alpha: 0.3 },
  ],
};

/** As in the conditioned suppression experiments (see CER_BASELINE in templates.ts). */
const BETA = 0.5;
const BETA_NONREINFORCED = 0.3;
export const CONTEXT_ALPHA = 0.1;
/** Decay of a stimulus trace per second after it goes off (same as A1 of a CS in sopModel.ts). */
export const TRACE_DECAY = 0.1;
/** Time constant (s) for a stimulus to be fully processed after its onset: a US at onset teaches little. */
export const ONSET_S = 1;
/** Traces weaker than this get no credit. */
const MIN_CREDIT = 0.05;
/** After the last stimulus goes off, a US up to this long after still belongs to the trial (s); more if the setup has longer traces. */
const TRACE_WINDOW_S = 10;
/** Stimuli separated by less than this belong to the same trial (s). */
const JOIN_S = 3;
/** A stimulus left on without the US counts as one more nonreinforced trial every this long (s). */
const CUE_SLICE_S = 30;
/** After a US, stimulus time shorter than this is not extinction (s). */
const LEFTOVER_S = 10;
/** The empty box counts as nonreinforced context time every this long (s). */
const CONTEXT_SLICE_S = 10;
/** How much of the food value of the box itself shows up as food-cup entries. */
const CONTEXT_ENTRY_WEIGHT = 0.25;
export const MANUAL_SHOCK_S = 0.5;
const ENTRY_S = 1;
const PECK_SHOWN_S = 0.2;
/** Longest session (s). */
export const MANUAL_MAX_S = 24 * 3600;
/** Ticks of behaviour kept to measure a trial (about 1.8 h). */
const HISTORY_TICKS = 2 ** 17;

/** Associability of a stimulus in the free box (Pearce-Hall rule: surprise renews it, familiarity wears it out). */
const ASSOCIABILITY_RATE = 0.1;
/** Fear of the free rat: twice ΣV, as in the conditioned suppression experiments. */
const FREE_FEAR_GAIN = 2;
/** Without a trace-sensitive model, a stimulus with less credit than this is treated as absent. */
const CREDIT_PRESENT = 0.3;
/** Longest automatic repetition of trials. */
export const MANUAL_MAX_REPEAT = 200;

const GOAL: GoalTrackingDef = { baseEntriesPerMin: 3, gainEntriesPerMin: 60, eatDurationS: 3 };
const SIGN: SignTrackingDef = { nearBase: 0.2, approachGain: 0.75, maxPecksPerMin: 60, peckThreshold: 0.45 };
const GRAIN_S = 4;

/** Rat: the six classes of shapingSession.ts. Pigeon: away, near the key, pecking it. */
const RAT_ACTIVITY: readonly RatActivity[] = ['explore', 'approach', 'sniff', 'rear', 'touch', 'press'];
const LADDER: Record<Animal, { naive: number[]; trained: number[] }> = {
  rat: { naive: DEFAULT_SHAPING_PARAMS.initialWeights, trained: [6, 3, 2, 2, 6, 30] },
  pigeon: { naive: [6, 1.5, 0.1], trained: [6, 4, 20] },
};

export interface ManualTrial {
  /** Same format as the programmed experiments (prediction, strengths, suppression ratio...). */
  record: TrialRecord;
  day: number;
  /** From the first stimulus on to the last one off. */
  durationS: number;
  startS: number;
  /** Consequences given by hand during the trial, in order. */
  us: UsKind[];
  /** From the start of the trial to the first consequence. */
  usDelayS: number | null;
  /** The first consequence came this long after the stimuli were off (trace), or null. */
  traceS: number | null;
  /** Food earned by the animal itself during the trial. */
  earned: number;
  /** Seconds measured: from the start to the first consequence (or to the end). */
  measuredS: number;
  /** Behaviour during the stimulus and in the same time just before it. */
  during: ManualMeasures;
  before: ManualMeasures;
  /** Strength of each stimulus after the trial. */
  strengths: Record<UsKind, Record<string, number>>;
}

export interface ManualMeasures {
  freezingPct: number;
  /** Lever presses or key pecks. */
  responses: number;
  entries: number;
  nearKeyPct: number;
}

export type ManualEventType = 'cueOn' | 'cueOff' | 'food' | 'shock' | 'response' | 'entry' | 'freezeOn' | 'freezeOff' | 'contingency' | 'box' | 'rest' | 'phase';

export interface ManualEvent {
  tick: number;
  type: ManualEventType;
  /** Stimulus, contingency, box or days. */
  id?: string;
  /** Food: earned by a response rather than given by hand. */
  earned?: boolean;
}

export interface ManualSnapshot {
  animal: Animal;
  tick: number;
  timeS: number;
  day: number;
  done: boolean;
  box: string;
  activeCues: string[];
  /** Seconds each active stimulus has been on. */
  cueOnS: Record<string, number>;
  /** Seconds since the last stimulus went off or since the start (null while one is on). */
  quietS: number | null;
  shockOn: boolean;
  hopperUp: boolean;
  rat: { activity: RatActivity; presses: number; pellets: number; fear: number };
  pigeon: { activity: PigeonActivity; pecks: number };
  contingency: Contingency;
  /** Time left to give a consequence that still counts for the last trial (trace), or null. */
  traceLeftS: number | null;
  strengths: Record<UsKind, Record<string, number>>;
  phaseName: string;
  learning: boolean;
  foodValue: number;
  /** Automatic trials left (repeat), or 0. */
  repeating: number;
}

interface Episode {
  /** Stimuli in order of appearance; those of a serial compound's first element are `features`. */
  cues: string[];
  features: string[];
  prediction: number;
  onTick: number;
  /** Tick at which every stimulus was off, or -1. */
  offTick: number;
  us: UsKind[];
  firstUsTick: number;
  traceTicks: number | null;
  earned: number;
  /** Size of each US given by hand. */
  lambda: Partial<Record<UsKind, number>>;
  /** Per US: start of the current stretch without it, and whether it occurred at all. */
  since: Record<UsKind, number>;
}

const KINDS: readonly UsKind[] = ['food', 'shock'];
const sec = (ticks: number) => (ticks * TICK_MS) / 1000;
const perTick = (perMin: number) => (perMin / 60) * (TICK_MS / 1000);

export class ManualSession implements Steppable {
  readonly stimuli: readonly StimulusDef[];
  private readonly rng: Rng;
  private readonly rat: RatBehavior;
  /** Pace of entries, crossings and pecks, and the pigeon's choice of place (see steady.ts). */
  private readonly entryPacer: Pacer;
  private readonly crossPacer: Pacer;
  private readonly peckPacer: Pacer;
  private readonly thresholds: Thresholds;
  /** Effective salience of each stimulus on the trial being learned; the models read it by reference. */
  private readonly alpha: Record<string, number> = {};
  private readonly models: Record<UsKind, AssociativeModel>;
  private readonly setup: PavlovianProtocol | undefined;
  private readonly baseline: OperantBaselineDef | null;
  private readonly goal: GoalTrackingDef;
  private readonly sign: SignTrackingDef;
  private readonly fearGain: number;
  /** How time without the US is cut (s); setups keep the durations of their experiment whole. */
  private readonly traceWindowS: number;
  private readonly cueSliceS: number;
  private readonly contextSliceS: number;
  /** Duration of each shock (s). */
  readonly shockS: number;
  /** US whose learning the records show. */
  readonly mainUs: UsKind;
  /** Drug tolerance (Siegel): the "shock" button gives a morphine injection, measured on a hot plate. */
  readonly drug: DrugDef | null;
  private readonly drugRng: Rng;
  private readonly maxTicks = secondsToTicks(MANUAL_MAX_S);

  private tick = 0;
  private day = 1;
  private box = DEFAULT_BOX;
  private readonly active = new Set<string>();
  private readonly onTick = new Map<string, number>();
  private readonly offTick = new Map<string, number>();
  private quietSince = 0;
  private episode: Episode | null = null;
  private readonly lastUs: Record<UsKind, number> = { food: -Infinity, shock: -Infinity };
  private contextSince = 0;

  private contingency: Contingency = 'none';
  private responsesNeeded = 1;
  private armTick = 0;

  /** Response ladder: one set of strengths per stimulus condition. */
  private readonly ladder: Map<string, number[]> = new Map();
  private current = 0;
  private previous = 0;
  private sinceSwitch = 0;
  private boutLeft = 0;

  private fear = 0;
  private foodValue = 0;
  private keyValue = 0;
  private shockUntil = -1;
  private foodWaiting = 0;
  private eatUntil = -1;
  private entryUntil = -1;
  private responseShownUntil = -1;
  private signNear = false;
  private pushedAway = false;
  private activity: RatActivity = 'explore';
  private bird: PigeonActivity = 'away';

  readonly responseTicks: number[] = [];
  private readonly entryTicks: number[] = [];
  private pellets = 0;
  /** Ticks spent freezing / near the key up to each tick. */
  private readonly freezeCum = new Uint32Array(HISTORY_TICKS);
  private readonly nearCum = new Uint32Array(HISTORY_TICKS);
  /** Tick at which a stimulus turns itself off. */
  private readonly autoOff = new Map<string, number>();
  private wasFreezing = false;

  /** Free box: associability of each stimulus with each US. */
  private readonly assoc: Record<UsKind, Map<string, number>> = { food: new Map(), shock: new Map() };
  /** Stimulus-stimulus links X → Y (sensory preconditioning). */
  private readonly links: Map<string, Map<string, number>> = new Map();
  /** Value of the shock (falls when it is repeated alone) and of the food. */
  private readonly usValue: Record<UsKind, number> = { food: 1, shock: 1 };
  private learning = true;
  private phaseIndex = 0;
  /** Stimuli presented in the current phase (memories retrieved in it). */
  private readonly phaseCues = new Set<string>();
  private phaseName = 'Sesión';
  private trialInPhase = 0;
  /** The trials of this phase remind the animal of its training. */
  private reminding = false;
  private boxAlone = false;
  /** Retention: day of the last training and of the last reminder, and the training box. */
  private trainDay = 0;
  private reminderDay = -Infinity;
  private trainBox = DEFAULT_BOX;
  /** Learned interval from the start of the stimulus to the US (s) and trials that taught it. */
  private expectedS = 0;
  private timedTrials = 0;
  private lateStart = -1;
  private lastTrialEnd = 0;
  private readonly crossTicks: number[] = [];
  private crossUntil = -1;
  private foodMagnitude = 1;

  /** What the student did in each trial, to repeat it: actions relative to its start. */
  private readonly history: { startTick: number; actions: { at: number; action: ManualAction }[] }[] = [];
  private queue: { tick: number; action: ManualAction; last: boolean }[] = [];
  private queuedTrials = 0;

  private trialCount = 0;
  private events: ManualEvent[] = [];
  private trials: ManualTrial[] = [];

  constructor(
    readonly config: ManualConfig,
    seed: number,
  ) {
    const p = config.protocol;
    this.setup = p;
    this.stimuli = (p?.stimuli ?? MANUAL_STIMULI[config.animal]).map((st) => ({ ...st, alpha: config.alpha?.[st.id] ?? st.alpha }));
    for (const st of this.stimuli) this.alpha[st.id] = st.alpha;
    this.baseline = p?.baseline ?? null;
    const active = config.activity ?? 1;
    this.goal = p?.goalTracking ?? { ...GOAL, baseEntriesPerMin: GOAL.baseEntriesPerMin * active, gainEntriesPerMin: GOAL.gainEntriesPerMin * active };
    this.sign = p?.signTracking ?? { ...SIGN, maxPecksPerMin: SIGN.maxPecksPerMin * active };
    this.fearGain = p ? (p.baseline ?? NO_BASELINE).fearGain : FREE_FEAR_GAIN;
    this.mainUs = p ? (p.goalTracking || p.signTracking ? 'food' : 'shock') : config.animal === 'pigeon' ? 'food' : 'shock';
    const phases = p?.phases ?? [];
    this.traceWindowS = Math.max(TRACE_WINDOW_S, ...phases.map((ph) => (ph.traceIntervalS ?? 0) + 5));
    this.cueSliceS = Math.max(CUE_SLICE_S, ...phases.map((ph) => 1.25 * ph.csDurationS + 5));
    // In the experiments of the book the box only extinguishes on trials with the box alone.
    const boxAlone = phases.filter((ph) => ph.trials.some((t) => t.cues.length === 0 && !t.us && t.count > 0));
    this.contextSliceS = !p ? CONTEXT_SLICE_S : Math.min(Infinity, ...boxAlone.map((ph) => ph.csDurationS + ph.itiMeanS));
    this.shockS = p && this.mainUs === 'shock' ? Math.min(4, phases[0]?.usDurationS ?? MANUAL_SHOCK_S) : MANUAL_SHOCK_S;
    this.models = { food: this.createModel(), shock: this.createModel() };
    this.rng = new Rng(seed);
    this.drug = p?.drug ?? null;
    this.drugRng = new Rng(seed ^ 0x7f4a7c15);
    this.entryPacer = new Pacer(new Rng(seed ^ 0x2545f491));
    this.crossPacer = new Pacer(new Rng(seed ^ 0x68e31da4));
    this.peckPacer = new Pacer(new Rng(seed ^ 0x1b873593));
    this.thresholds = new Thresholds(new Rng(seed ^ 0x3c6ef372));
    this.rat = new RatBehavior(this.baseline ?? NO_BASELINE, new Rng(seed ^ 0x5bd1e995));
    const first = phases[0];
    if (first) {
      this.phaseName = first.name;
      this.box = first.box ?? DEFAULT_BOX;
      this.learning = first.learning !== false;
      this.reminding = first.reminder ?? false;
      this.boxAlone = boxAlone.includes(first);
    }
    this.ladder.set('', [...LADDER[config.animal][config.experience]]);
    if (config.experience === 'trained') this.setContingency('vi30');
    this.startBout();
  }

  /** Same choice of model as PavlovianSession; the free box uses Bouton's retrieval model. */
  private createModel(): AssociativeModel {
    const p = this.setup;
    const setup: ModelSetup = {
      alpha: this.alpha,
      betaReinforced: p?.rw.betaReinforced ?? BETA,
      betaNonreinforced: p?.rw.betaNonreinforced ?? BETA_NONREINFORCED,
      contextAlpha: !p ? CONTEXT_ALPHA : p.context.enabled ? p.context.alpha : null,
    };
    if (!p) return new RetrievalModel(setup, DEFAULT_RETRIEVAL_PARAMS);
    if (p.occasionSetting) return new OccasionSettingModel(setup);
    if (p.compound) return p.compound.model === 'pearce' ? new PearceModel(setup) : new ElementModel(setup, p.compound.model, p.compound.replacement ?? DEFAULT_REPLACEMENT);
    if (p.timing) return new SOPModel(setup);
    if (p.extinction) return new RetrievalModel(setup, p.extinction);
    if (p.attention) return new AttentionModel(setup, p.attention);
    return new RWModel(setup);
  }

  get done(): boolean {
    return this.tick >= this.maxTicks;
  }

  /** Automatic trials are running. */
  get busy(): boolean {
    return this.queue.length > 0;
  }

  /** A trial is open: stimuli on, or their trace can still be reinforced. */
  get inTrial(): boolean {
    return this.episode !== null;
  }

  drainEvents(): ManualEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  drainTrials(): ManualTrial[] {
    const out = this.trials;
    this.trials = [];
    return out;
  }

  /** The student does something. Takes effect at once, at the current tick. */
  act(a: ManualAction): void {
    if (this.done) return;
    // Doing something by hand takes over from the automatic trials.
    if (a.type === 'cue' || a.type === 'phase' || a.type === 'food' || a.type === 'shock' || a.type === 'box' || a.type === 'rest') this.stopRepeat();
    this.perform(a);
  }

  private perform(a: ManualAction): void {
    this.remember(a);
    switch (a.type) {
      case 'cue':
        if (!this.stimuli.some((s) => s.id === a.id) || this.active.has(a.id) === a.on) return;
        if (a.on) {
          this.cueOn(a.id);
          this.phaseCues.add(a.id);
        } else this.cueOff(a.id);
        if (a.on && a.forS) this.autoOff.set(a.id, this.tick + Math.max(1, secondsToTicks(a.forS)));
        else this.autoOff.delete(a.id);
        break;
      case 'food':
        this.food(false, a.magnitude ?? 1);
        break;
      case 'shock':
        if (this.config.animal === 'rat') this.shock(a.magnitude ?? 1);
        break;
      case 'learning':
        this.learning = a.on;
        break;
      case 'foodValue':
        this.usValue.food = Math.min(1, Math.max(0, a.value));
        break;
      case 'phase': {
        this.closeEpisode();
        // Anisomycin at the end of the phase: the memories retrieved in it are not stored again (fig. 5.8).
        const block = this.setup?.phases[this.phaseIndex]?.reconsolidationBlock;
        if (block) for (const k of KINDS) this.models[k].scale?.([...this.phaseCues], 1 - block);
        this.phaseCues.clear();
        this.phaseIndex = a.index ?? this.phaseIndex + 1;
        this.trialInPhase = 0;
        this.phaseName = a.name;
        this.reminding = a.reminder ?? false;
        this.boxAlone = a.boxAlone ?? false;
        this.contextSince = this.tick;
        this.log('phase', a.name);
        break;
      }
      case 'repeat':
        this.repeat(a.trials, a.times);
        break;
      case 'program':
        this.program(a.trials);
        break;
      case 'stopRepeat':
        this.stopRepeat();
        break;
      case 'contingency':
        this.setContingency(a.value);
        this.log('contingency', a.value);
        break;
      case 'box':
        if (!(BOXES as readonly string[]).includes(a.box) || a.box === this.box) return;
        this.leaveBox();
        this.box = a.box;
        this.log('box', a.box);
        break;
      case 'rest':
        if (!(a.days > 0)) return;
        this.leaveBox();
        for (const k of KINDS) this.models[k].rest(a.days);
        this.day += a.days;
        this.log('rest', String(a.days));
        break;
    }
    this.predict();
  }

  step(): void {
    if (this.done) return;
    this.tick++;
    // A trial can close during this step, before the behaviour of the tick is known: start from the last count.
    const now = this.tick % HISTORY_TICKS;
    const last = (this.tick - 1) % HISTORY_TICKS;
    this.freezeCum[now] = this.freezeCum[last] as number;
    this.nearCum[now] = this.nearCum[last] as number;
    while (this.queue[0] && this.queue[0].tick <= this.tick) {
      const q = this.queue.shift() as { action: ManualAction; last: boolean };
      this.perform(q.action);
      if (q.last) this.queuedTrials--;
    }
    for (const [id, at] of [...this.autoOff]) if (at <= this.tick) this.perform({ type: 'cue', id, on: false });
    this.passTime();
    if (this.config.animal === 'rat') this.ratStep();
    else this.pigeonStep();
    const freezing = this.config.animal === 'rat' && this.activity === 'freeze';
    if (freezing !== this.wasFreezing) this.log(freezing ? 'freezeOn' : 'freezeOff');
    this.wasFreezing = freezing;
    this.freezeCum[now] = (this.freezeCum[last] as number) + (freezing ? 1 : 0);
    const near = this.config.animal === 'pigeon' && (this.bird === 'near' || this.bird === 'peck');
    this.nearCum[now] = (this.nearCum[last] as number) + (near ? 1 : 0);
  }

  snapshot(): ManualSnapshot {
    const cueOnS: Record<string, number> = {};
    for (const id of this.active) cueOnS[id] = sec(this.tick - (this.onTick.get(id) as number));
    const ep = this.episode;
    const n = this.responseTicks.length;
    return {
      animal: this.config.animal,
      tick: this.tick,
      timeS: sec(this.tick),
      day: this.day,
      done: this.done,
      box: this.box,
      activeCues: [...this.active],
      cueOnS,
      quietS: this.active.size > 0 ? null : sec(this.tick - this.quietSince),
      shockOn: this.tick < this.shockUntil,
      hopperUp: this.config.animal === 'pigeon' && this.tick < this.eatUntil,
      rat: { activity: this.activity, presses: n, pellets: this.pellets + this.rat.pellets, fear: this.fear },
      pigeon: { activity: this.bird, pecks: n },
      contingency: this.contingency,
      traceLeftS: ep && ep.offTick >= 0 ? Math.max(0, this.traceWindowS - sec(this.tick - ep.offTick)) : null,
      strengths: this.strengths(),
      phaseName: this.phaseName,
      learning: this.learning,
      foodValue: this.usValue.food,
      repeating: this.queuedTrials,
    };
  }

  /** The state in the format of PavlovianSession, for its charts. */
  sessionSnapshot(): SessionSnapshot {
    const s = this.snapshot();
    return {
      tick: s.tick,
      timeS: s.timeS,
      done: s.done,
      phaseIndex: this.phaseIndex,
      phaseName: s.phaseName,
      trial: this.trialCount,
      totalTrials: this.trialCount,
      segment: s.activeCues.length > 0 ? 'cs' : 'iti',
      activeCues: s.activeCues,
      usOn: s.shockOn,
      strengths: s.strengths[this.mainUs],
      box: s.box,
      usValue: this.usValue[this.mainUs],
      usKind: this.drug ? 'drug' : this.mainUs,
      entries: this.entryTicks.length,
      ...(this.config.animal === 'pigeon' ? { pigeon: s.pigeon } : {}),
      rat: s.rat,
    };
  }

  // --- Repeating trials -----------------------------------------------------

  /** Keep what was done in each trial. A trial starts with its first stimulus (or with a US on its own). */
  private remember(a: ManualAction): void {
    const starts = (a.type === 'cue' && a.on) || a.type === 'food' || a.type === 'shock';
    if (!starts && !(a.type === 'cue')) return;
    const ep = this.episode;
    const joins = ep !== null && (ep.offTick < 0 || a.type !== 'cue' || !a.on || sec(this.tick - ep.offTick) <= JOIN_S);
    const last = this.history.at(-1);
    if (!joins && starts) this.history.push({ startTick: this.tick, actions: [{ at: 0, action: a }] });
    else last?.actions.push({ at: this.tick - last.startTick, action: a });
  }

  private repeat(trials: number, times: number): void {
    this.stopRepeat();
    if (this.active.size > 0) return;
    const block = this.history.slice(-Math.max(1, Math.round(trials)));
    const first = block[0];
    if (!first) return;
    const n = Math.min(MANUAL_MAX_REPEAT, Math.max(1, Math.round(times)));
    // The interval before the block's first trial is the one it had, or the usual one of the block.
    const endOf = (t: (typeof block)[number]) => t.startTick + (t.actions.at(-1)?.at ?? 0);
    const before = this.history[this.history.length - block.length - 1];
    const gaps = block.map((t, i) => (i > 0 ? t.startTick - endOf(block[i - 1] as typeof t) : before ? t.startTick - endOf(before) : t.startTick));
    const minGap = secondsToTicks(JOIN_S + 1);
    let at = Math.max(this.tick, endOf(block.at(-1) as typeof first));
    const queue: typeof this.queue = [];
    for (let k = 0; k < n; k++) {
      block.forEach((t, i) => {
        at += Math.max(minGap, gaps[i] as number);
        const start = at;
        t.actions.forEach((x, j) => queue.push({ tick: start + x.at, action: x.action, last: j === t.actions.length - 1 }));
        at = start + (t.actions.at(-1)?.at ?? 0);
      });
    }
    this.queue = queue;
    this.queuedTrials = n * block.length;
  }

  private program(trials: readonly ProgramTrial[]): void {
    this.stopRepeat();
    let at = this.tick;
    const queue: typeof this.queue = [];
    const add = (action: ManualAction) => queue.push({ tick: at, action, last: false });
    const wait = (s: number) => (at += Math.max(1, secondsToTicks(s)));
    for (const t of trials) {
      if (t.gapS > 0) wait(t.gapS);
      const us: ManualAction | null = t.us ? { type: t.us, ...(t.magnitude === undefined ? {} : { magnitude: t.magnitude }) } : null;
      if (us && t.backwardS !== undefined) {
        add(us);
        wait(t.backwardS);
      }
      const parts = [t.cues, t.then ?? []].filter((cues) => cues.length > 0);
      parts.forEach((cues, i) => {
        for (const id of cues) add({ type: 'cue', id, on: true });
        wait(t.csS);
        // Delay conditioning: the US comes with the stimuli still on.
        if (us && t.backwardS === undefined && !t.traceS && i === parts.length - 1) add(us);
        for (const id of cues) add({ type: 'cue', id, on: false });
      });
      if (us && t.backwardS === undefined && t.traceS && parts.length > 0) {
        wait(t.traceS);
        add(us);
      }
      if (parts.length === 0) {
        if (us && t.backwardS === undefined) add(us);
        else if (!us) {
          wait(t.csS);
          add({ type: 'idle' });
        }
      }
      (queue.at(-1) as (typeof queue)[number]).last = true;
      this.queuedTrials++;
    }
    this.queue = queue;
  }

  private stopRepeat(): void {
    if (this.queue.length === 0) return;
    // Do not leave a stimulus of an unfinished trial on.
    const pending = this.queue;
    this.queue = [];
    this.queuedTrials = 0;
    for (const q of pending) {
      if (q.action.type === 'cue' && q.action.on) break;
      if (q.action.type === 'cue') this.perform(q.action);
    }
  }

  // --- Stimuli and consequences -------------------------------------------

  private cueOn(id: string): void {
    if (this.episode && this.episode.offTick >= 0 && sec(this.tick - this.episode.offTick) > JOIN_S) this.closeEpisode();
    this.active.add(id);
    this.onTick.set(id, this.tick);
    this.log('cueOn', id);
    // Meeting the stimuli again, even without the US, reminds the animal of its training.
    if (this.reminding && this.day > this.trainDay) this.reminderDay = this.day;
    const ep: Episode = (this.episode ??= {
      cues: [],
      features: [],
      prediction: 0,
      lambda: {},
      onTick: this.tick,
      offTick: -1,
      us: [],
      firstUsTick: -1,
      traceTicks: null,
      earned: 0,
      since: { food: this.tick, shock: this.tick },
    });
    if (!ep.cues.includes(id)) {
      // Everything before it was already off: a serial compound X → Y.
      if (ep.offTick >= 0) ep.features = [...ep.cues];
      ep.cues.push(id);
    }
    ep.offTick = -1;
    // Expectation when every stimulus of the trial has appeared; in X → Y trials, the one to X.
    if (ep.features.length === 0 || this.models.food instanceof OccasionSettingModel) ep.prediction = this.response(this.mainUs, ep.cues);
    if (ep.onTick !== this.tick) return;
    const d = this.setup?.delayTiming;
    if (d && this.timedTrials > 0) {
      // Normal deviate (Box-Muller) for the scalar noise of the start.
      const z = Math.sqrt(-2 * Math.log(1 - this.rng.next())) * Math.cos(2 * Math.PI * this.rng.next());
      const fraction = Math.min(1, Math.max(0, d.startFraction * (1 + d.cv * z)));
      this.lateStart = this.tick + Math.round(fraction * secondsToTicks(this.expectedS));
    }
  }

  private cueOff(id: string): void {
    this.active.delete(id);
    this.offTick.set(id, this.tick);
    this.log('cueOff', id);
    if (this.active.size > 0) return;
    this.quietSince = this.tick;
    this.contextSince = this.tick;
    const ep = this.episode as Episode;
    ep.offTick = this.tick;
    this.lateStart = -1;
    if (ep.us.length > 0) this.closeEpisode();
  }

  /** Moving the animal ends the current trial and turns everything off. */
  private leaveBox(): void {
    for (const id of [...this.active]) this.cueOff(id);
    this.autoOff.clear();
    this.closeEpisode();
    for (const id of this.offTick.keys()) this.offTick.set(id, -Infinity);
    this.foodWaiting = 0;
    this.eatUntil = -1;
    this.entryUntil = -1;
    this.shockUntil = -1;
    this.contextSince = this.tick;
    this.quietSince = this.tick;
  }

  /** How much of a stimulus is there to be associated with a US that comes now (0..1). */
  private credit(id: string): number {
    const on = this.onTick.get(id);
    if (on === undefined) return 0;
    const off = this.active.has(id) ? this.tick : (this.offTick.get(id) ?? -Infinity);
    if (off === -Infinity) return 0;
    return (1 - Math.exp(-sec(off - on) / ONSET_S)) * Math.exp(-TRACE_DECAY * sec(this.tick - off));
  }

  /**
   * One learning trial. `cues` with less than full `credit` (trace, or a US
   * right at onset) learn less: through their salience, or through the
   * learning rate in plain Rescorla-Wagner, which keeps its own saliences.
   */
  private learn(kind: UsKind, lambda: number, credits: ReadonlyMap<string, number>, features: readonly string[], spacing = 1): void {
    if (!this.learning) return;
    const model = this.models[kind];
    const byRate = model instanceof RWModel;
    const cues = [...credits].filter(([, c]) => c >= (byRate ? CREDIT_PRESENT : MIN_CREDIT)).map(([id]) => id);
    const assoc = this.setup ? null : this.assoc[kind];
    let error = 0;
    if (assoc) error = Math.abs(lambda - model.predict(cues, this.box));
    for (const st of this.stimuli) this.alpha[st.id] = st.alpha * (byRate ? 1 : (credits.get(st.id) ?? 1)) * (assoc?.get(st.id) ?? 1);
    const targets = cues.filter((c) => !features.includes(c));
    const first = cues.filter((c) => features.includes(c));
    if (model instanceof OccasionSettingModel && first.length > 0 && targets.length > 0) model.trialSerial(first, targets, lambda);
    else if (lambda === 0 && first.length > 0 && targets.length > 0) this.serialTrial(model, first, targets);
    else model.trial(cues, lambda, this.box, byRate ? spacing * Math.max(0, ...cues.map((c) => credits.get(c) as number), cues.length === 0 ? 1 : 0) : 1);
    if (assoc)
      for (const c of cues) assoc.set(c, Math.max(0.15, ASSOCIABILITY_RATE * Math.min(1, error) + (1 - ASSOCIABILITY_RATE) * (assoc.get(c) ?? 1)));
    for (const st of this.stimuli) this.alpha[st.id] = st.alpha;
    if (lambda > 0) {
      this.trainDay = this.day;
      this.trainBox = this.box;
    }
  }

  /** X → Y without the US, as in PavlovianSession: second-order conditioning and stimulus-stimulus links. */
  private serialTrial(model: AssociativeModel, first: readonly string[], second: readonly string[]): void {
    const v = model.snapshot(this.box);
    const vY = Math.max(0, second.reduce((sum, c) => sum + (v[c] ?? 0), 0));
    model.trial(first, SECOND_ORDER_GAIN * vY, this.box);
    model.trial(second, 0, this.box);
  }

  private link(first: readonly string[], second: readonly string[]): void {
    const strongest = Math.max(...KINDS.map((k) => { const v = this.models[k].snapshot(this.box); return second.reduce((sum, c) => sum + (v[c] ?? 0), 0); }));
    const rate = SS_LINK_RATE * (1 - Math.min(1, Math.max(0, strongest)));
    for (const x of first) {
      const links = this.links.get(x) ?? new Map<string, number>();
      for (const y of second) links.set(y, (links.get(y) ?? 0) + rate * (1 - (links.get(y) ?? 0)));
      this.links.set(x, links);
    }
  }

  private reinforcedTrial(kind: UsKind, lambda: number): void {
    const credits = new Map<string, number>();
    for (const st of this.stimuli) {
      const c = this.credit(st.id);
      if (c >= MIN_CREDIT) credits.set(st.id, c);
    }
    this.learn(kind, lambda * this.usValue[kind], credits, this.episode?.features ?? [], this.spacing(kind));
  }

  /** C/T rule (Gibbon & Balsam, 1981), when the setup asks for it. */
  private spacing(kind: UsKind): number {
    if (!this.setup?.trialSpacing || !this.episode) return 1;
    const t = Math.max(0.5, sec(this.tick - this.episode.onTick));
    const since = this.lastUs[kind] === -Infinity ? this.tick : this.tick - this.lastUs[kind];
    const ratio = Math.max(1, sec(since) / t);
    return ratio / (ratio + TRIAL_SPACING_K);
  }

  /** `seconds` of the stimuli (or of the empty box) without the US. */
  private nonreinforcedTrial(kind: UsKind, cues: readonly string[], seconds: number, features: readonly string[] = []): void {
    const c = 1 - Math.exp(-seconds / ONSET_S);
    this.learn(kind, 0, new Map(cues.map((id) => [id, c])), features);
  }

  private get timed(): boolean {
    return this.setup?.timing !== undefined;
  }

  private us(kind: UsKind, minGapS: number, lambda: number): void {
    const ep = this.episode;
    // A second click while the first consequence lasts is part of the same event.
    const fresh = sec(this.tick - this.lastUs[kind]) >= minGapS;
    const roomBefore = this.drug && !ep ? this.response(kind, []) : 0;
    if (fresh && !(this.timed && ep)) {
      if (this.timed) this.timedTrial(kind, null, lambda);
      else this.reinforcedTrial(kind, lambda);
    }
    if (fresh && !ep && this.setup?.phases.some((ph) => ph.usHabituationRate) && this.learning) {
      const rate = Math.max(...this.setup.phases.map((ph) => ph.usHabituationRate ?? 0));
      this.usValue[kind] = US_VALUE_FLOOR + (this.usValue[kind] - US_VALUE_FLOOR) * (1 - rate);
    }
    this.lastUs[kind] = this.tick;
    this.contextSince = this.tick;
    if (!ep) {
      if (fresh) this.aloneRecord(kind, roomBefore);
      return;
    }
    ep.us.push(kind);
    ep.lambda[kind] = lambda;
    ep.since[kind] = this.tick;
    if (ep.firstUsTick < 0) ep.firstUsTick = this.tick;
    if (ep.offTick >= 0) {
      ep.traceTicks = this.tick - ep.offTick;
      this.closeEpisode();
    }
  }

  /** SOP learns from the timeline of the whole trial. */
  private timedTrial(kind: UsKind, ep: Episode | null, lambda: number): void {
    if (!this.learning) return;
    const start = ep ? ep.onTick : this.tick;
    const usOn = ep && !ep.us.includes(kind) ? undefined : sec((ep ? ep.firstUsTick : this.tick) - start);
    const timeline = {
      itiS: Math.max(0, sec(start - this.lastTrialEnd)),
      ...(ep ? { csOn: 0, csOff: sec(ep.offTick - start) } : {}),
      ...(usOn === undefined ? {} : { usOn, usOff: usOn + this.shockS }),
    };
    (this.models[kind] as SOPModel).trialTimed(ep?.cues ?? [], timeline, this.box, lambda);
  }

  private shock(magnitude: number): void {
    // An injection: no shock on the grid, no reaction to it.
    if (!this.drug) this.shockUntil = this.tick + secondsToTicks(this.shockS);
    this.log('shock');
    this.us('shock', 1, magnitude);
  }

  private food(earned: boolean, magnitude: number): void {
    this.pellets++;
    this.events.push({ tick: this.tick, type: 'food', ...(earned ? { earned } : {}) });
    const eating = this.tick < this.eatUntil || this.foodWaiting > 0;
    this.foodWaiting++;
    this.foodMagnitude = magnitude;
    if (!eating) this.strengthen(this.reinforcedClass(), Math.sqrt(magnitude) * this.usValue.food);
    if (!earned) {
      this.us('food', this.eatS, magnitude);
      return;
    }
    // Earned food teaches the response. It is not a Pavlovian trial of the
    // stimuli, but they were not "without food" either.
    if (this.episode) {
      this.episode.earned++;
      this.episode.since.food = this.tick;
    }
    this.contextSince = this.tick;
  }

  private get eatS(): number {
    return this.config.animal === 'rat' ? this.goal.eatDurationS : GRAIN_S;
  }

  /** Extinction as time goes by: long stimuli, trials that end with nothing, and the empty box. */
  private passTime(): void {
    const ep = this.episode;
    if (this.tick === this.lateStart || (this.setup?.behaviorSystem && ep)) this.predict();
    if (ep && ep.offTick < 0) {
      if (!this.timed) for (const k of KINDS) {
        if (sec(this.tick - ep.since[k]) < this.cueSliceS) continue;
        this.nonreinforcedTrial(k, [...this.active], this.cueSliceS, ep.features);
        ep.since[k] = this.tick;
        this.predict();
      }
    } else if (ep && sec(this.tick - ep.offTick) >= this.traceWindowS) {
      this.closeEpisode();
      this.predict();
    }
    if (!this.timed && this.active.size === 0 && sec(this.tick - this.contextSince) >= this.contextSliceS) {
      if (!this.setup || this.boxAlone) {
        const roomBefore = this.drug ? this.response('shock', []) : 0;
        for (const k of KINDS) this.nonreinforcedTrial(k, [], this.contextSliceS);
        this.aloneRecord(null, roomBefore);
      }
      this.contextSince = this.tick;
      this.predict();
    }
  }

  private closeEpisode(): void {
    const ep = this.episode;
    if (!ep) return;
    this.episode = null;
    const off = ep.offTick;
    for (const k of KINDS) {
      if (this.timed) {
        // Without a US in the trial, one just before it may still be active (backward conditioning).
        this.timedTrial(k, ep, ep.lambda[k] ?? 1);
        continue;
      }
      const left = sec(off - ep.since[k]);
      const untouched = ep.since[k] === ep.onTick;
      const traced = ep.us.includes(k) && ep.traceTicks !== null;
      if (!traced && left > 0 && (untouched || left >= LEFTOVER_S)) this.nonreinforcedTrial(k, ep.cues, left, ep.features);
    }
    const targets = ep.cues.filter((c) => !ep.features.includes(c));
    if (this.learning && ep.features.length > 0 && ep.us.length === 0 && !(this.models.food instanceof OccasionSettingModel)) this.link(ep.features, targets);
    if (ep.us.includes(this.mainUs) && this.learning) {
      const t = sec(ep.firstUsTick - ep.onTick);
      this.expectedS = this.timedTrials === 0 ? t : this.expectedS + 0.3 * (t - this.expectedS);
      this.timedTrials++;
    }
    this.lastTrialEnd = Math.max(off, ep.firstUsTick);

    const measuredTo = ep.firstUsTick >= 0 ? Math.min(ep.firstUsTick, off) : off;
    // In a serial compound the behaviour of interest is the one to the second stimulus.
    const from = ep.features.length > 0 ? (this.onTick.get(targets[0] as string) ?? ep.onTick) : ep.onTick;
    const span = Math.max(1, measuredTo - from);
    const during = this.measure(from, from + span);
    const before = this.measure(Math.max(0, ep.onTick - span), ep.onTick);
    this.trials.push({
      record: this.record(ep, during, before, span, from),
      day: this.day,
      startS: sec(ep.onTick),
      durationS: sec(off - ep.onTick),
      us: ep.us,
      usDelayS: ep.firstUsTick < 0 ? null : sec(ep.firstUsTick - ep.onTick),
      traceS: ep.traceTicks === null ? null : sec(ep.traceTicks),
      earned: ep.earned,
      measuredS: sec(span),
      during,
      before,
      strengths: this.strengths(),
    });
  }

  private recordBase(cues: string[], then: string[], us: boolean, prediction: number): TrialRecord {
    const model = this.models[this.mainUs];
    const excitation = model.excitation();
    const attention = model.attention?.();
    return {
      trial: ++this.trialCount,
      phaseIndex: this.phaseIndex,
      phaseName: this.phaseName,
      trialInPhase: ++this.trialInPhase,
      label: trialLabel({ cues, us, ...(then.length > 0 ? { then } : {}) }),
      cues,
      us,
      prediction,
      strengths: model.snapshot(this.box),
      box: this.box,
      timeS: sec(this.tick),
      ...(then.length > 0 ? { then } : {}),
      ...(excitation ? { excitation } : {}),
      ...(attention ? { attention } : {}),
      ...(this.usValue[this.mainUs] !== 1 ? { usValue: this.usValue[this.mainUs] } : {}),
    };
  }

  /** A US on its own (or, with null, the empty box) is a trial too, but only the experiments of the book chart it. */
  private aloneRecord(kind: UsKind | null, roomBefore = 0): void {
    if (!this.setup || (kind !== null && kind !== this.mainUs)) return;
    const none: ManualMeasures = { freezingPct: 0, responses: 0, entries: 0, nearKeyPct: 0 };
    this.lastTrialEnd = this.tick + (kind === null ? 0 : secondsToTicks(this.shockS));
    const record = this.recordBase([], [], kind !== null, this.drug ? roomBefore : 0);
    if (this.drug) record.pawLickLatencyS = this.pawLickLatency(kind !== null, roomBefore);
    this.trials.push({
      record,
      day: this.day,
      startS: sec(this.tick),
      durationS: 0,
      us: kind === null ? [] : [kind],
      usDelayS: kind === null ? null : 0,
      traceS: null,
      earned: 0,
      measuredS: 0,
      during: none,
      before: none,
      strengths: this.strengths(),
    });
  }

  private record(ep: Episode, during: ManualMeasures, before: ManualMeasures, span: number, from: number): TrialRecord {
    const serial = ep.features.length > 0;
    const first = serial ? ep.features : ep.cues;
    const then = serial ? ep.cues.filter((c) => !ep.features.includes(c)) : [];
    const r = this.recordBase([...first], then, ep.us.includes(this.mainUs), ep.prediction);
    r.csDurationS = sec(span);
    if (this.config.animal === 'pigeon') {
      r.preCsPecks = before.responses;
      r.csPecks = during.responses;
      r.csNearKeyPct = during.nearKeyPct;
      r.preCsNearKeyPct = before.nearKeyPct;
    } else {
      r.csFreezingPct = during.freezingPct;
      if (this.mainUs === 'food') {
        r.preCsEntries = before.entries;
        r.csEntries = during.entries;
      }
      if (this.baseline) {
        r.preCsPresses = before.responses;
        r.csPresses = during.responses;
        r.suppressionRatio = suppressionRatio(before.responses, during.responses);
      }
    }
    if (this.setup?.behaviorSystem) {
      r.preCsCrossings = countIn(this.crossTicks, ep.onTick - span, ep.onTick);
      r.csCrossings = countIn(this.crossTicks, from, from + span);
    }
    if (this.setup?.delayTiming) {
      r.csPartRatios = Array.from({ length: CS_PARTS }, (_, k) =>
        suppressionRatio(before.responses / CS_PARTS, countIn(this.responseTicks, from + Math.round((k * span) / CS_PARTS), from + Math.round(((k + 1) * span) / CS_PARTS))),
      );
    }
    const model = this.models[this.mainUs];
    if (model instanceof OccasionSettingModel) {
      const targets = new Set((this.setup?.phases[0]?.trials ?? []).flatMap((t) => (t.then ? t.then : t.cues.length === 1 ? t.cues : [])));
      const parts = serial ? model.parts(first, then, SERIAL_FEATURE_WEIGHT) : model.partsSimultaneous(ep.cues, targets);
      r.viaTarget = parts.viaTarget;
      r.viaFeature = parts.viaFeature;
    }
    return r;
  }

  private measure(from: number, to: number): ManualMeasures {
    const n = Math.max(1, to - from);
    // Only the recent past is kept; `to` can be a few ticks ahead of now.
    const start = Math.max(from, this.tick - HISTORY_TICKS + 1);
    const at = (cum: Uint32Array, tick: number) => cum[Math.min(tick, this.tick) % HISTORY_TICKS] as number;
    const share = (cum: Uint32Array) => (100 * (at(cum, to) - at(cum, start))) / n;
    return {
      freezingPct: share(this.freezeCum),
      nearKeyPct: share(this.nearCum),
      responses: countIn(this.responseTicks, from, to),
      entries: countIn(this.entryTicks, from, to),
    };
  }

  private strengths(): Record<UsKind, Record<string, number>> {
    return { food: this.models.food.snapshot(this.box), shock: this.models.shock.snapshot(this.box) };
  }

  /** Memory of the training that can be retrieved now, when the setup includes forgetting. */
  private retrieval(): number {
    const r = this.setup?.retention;
    if (!r) return 1;
    const sim = this.box === this.trainBox ? 1 : r.contextSimilarity;
    const base = sim * (r.floor + (1 - r.floor) * Math.exp(-(((this.day - this.trainDay) / r.forgettingDays) ** 2)));
    const since = this.day - this.reminderDay;
    return Math.max(base, since >= 0 ? 1 / (1 + (since / r.reminderDays) ** 4) : 0);
  }

  /** Expectation of a US from these stimuli: direct strength plus what they call up through other stimuli. */
  private response(kind: UsKind, cues: readonly string[]): number {
    const model = this.models[kind];
    const features = this.episode?.features ?? [];
    const second = cues.filter((c) => !features.includes(c));
    let v =
      model instanceof OccasionSettingModel && features.length > 0 && second.length > 0
        ? model.predictSerial(features, second)
        : model.predict(cues, this.box);
    v *= this.retrieval();
    if (this.links.size > 0) {
      const strengths = model.snapshot(this.box);
      for (const x of cues) for (const [y, w] of this.links.get(x) ?? []) v += w * Math.max(0, strengths[y] ?? 0);
    }
    return v * this.usValue[kind];
  }

  /** Hot-plate test after an injection (drug) or saline: the same rule as pavlovianSession.ts. */
  private pawLickLatency(drug: boolean, room: number): number {
    const d = this.drug as DrugDef;
    const mean = d.baseLatencyS * Math.exp(d.analgesia * (drug ? 1 : 0) - d.compensation * Math.max(0, room));
    const z = Math.sqrt(-2 * Math.log(1 - this.drugRng.next())) * Math.cos(2 * Math.PI * this.drugRng.next());
    return Math.max(1, mean * (1 + d.cv * z));
  }

  /** What the stimuli present now make the animal expect. */
  private predict(): void {
    const cues = [...this.active];
    const food = this.models.food.snapshot(this.box);
    const context = food[CONTEXT_CUE] ?? 0;
    this.keyValue = cues.length === 0 ? 0 : this.response('food', cues) - (this.config.animal === 'pigeon' ? context : 0);
    this.foodValue = Math.min(1, Math.max(0, cues.length === 0 ? CONTEXT_ENTRY_WEIGHT * context : this.keyValue - (1 - CONTEXT_ENTRY_WEIGHT) * context));
    let fear = this.drug ? 0 : fearFromStrength(this.response('shock', cues), this.fearGain);
    const d = this.setup?.delayTiming;
    if (d && this.tick < this.lateStart) fear *= (1 - d.learningRate) ** this.timedTrials;
    if (Math.abs(fear - this.fear) > 1e-9) this.rat.cuesChanged(fear);
    this.fear = fear;
  }

  /** Behavior systems: share of the food expectation that goes to the feeder now; the rest is general search. */
  private focal(): number {
    const bs = this.setup?.behaviorSystem;
    if (!bs || !this.episode || this.active.size === 0 || this.timedTrials === 0) return 1;
    return Math.exp(-Math.max(0, this.expectedS - sec(this.tick - this.episode.onTick)) / bs.focalWindowS);
  }

  // --- Behaviour ------------------------------------------------------------

  private ratStep(): void {
    const shock = this.tick <= this.shockUntil;
    this.rat.step(this.tick, { fear: this.fear, shock });
    const state = this.rat.activity(this.tick);
    if (state === 'shock') {
      // The shock interrupts eating; the pellet is lost.
      this.eatUntil = -1;
      this.foodWaiting = 0;
      this.entryUntil = -1;
      this.activity = 'shock';
      return;
    }
    if (this.tick < this.eatUntil) {
      this.activity = 'eat';
      return;
    }
    if (state === 'freeze') {
      this.activity = 'freeze';
      return;
    }
    if (this.startEating() || state === 'eat') {
      this.activity = 'eat';
      return;
    }
    if (this.baseline) {
      // Lever pressing maintained by its own VI schedule, as in the programmed experiments.
      if (this.rat.pressTicks.length > this.responseTicks.length) {
        this.responseTicks.push(this.tick);
        this.log('response');
      }
      this.activity = state;
      return;
    }
    if (this.tick < this.crossUntil) {
      this.activity = 'pace';
      return;
    }
    if (this.tick < this.entryUntil) {
      this.activity = 'feeder';
      return;
    }
    const focal = this.focal();
    const bs = this.setup?.behaviorSystem;
    if (bs && this.crossPacer.advance(perTick(bs.baseCrossingsPerMin + bs.gainCrossingsPerMin * this.foodValue * (1 - focal)))) {
      this.crossTicks.push(this.tick);
      this.crossUntil = this.tick + secondsToTicks(CROSSING_S);
    }
    if (this.entryPacer.advance(perTick(this.goal.baseEntriesPerMin + this.goal.gainEntriesPerMin * this.foodValue * focal))) {
      this.entryTicks.push(this.tick);
      this.log('entry');
      this.entryUntil = this.tick + secondsToTicks(ENTRY_S);
      this.activity = 'feeder';
      return;
    }
    const started = this.ladderStep();
    this.activity = RAT_ACTIVITY[this.current] as RatActivity;
    if (this.activity !== 'press') return;
    if (started) {
      this.responseShownUntil = this.tick + secondsToTicks(PRESS_DISPLAY_S);
      this.respond();
    } else if (this.tick >= this.responseShownUntil) this.activity = 'touch';
  }

  private pigeonStep(): void {
    if (this.tick < this.eatUntil || this.startEating()) {
      this.bird = 'eat';
      this.signNear = false;
      return;
    }
    // Where the key's value draws the bird, reconsidered about every two seconds.
    if (this.tick % secondsToTicks(1) === 0 && this.rng.chance(0.5)) {
      const pull = Math.min(1, this.sign.approachGain * Math.abs(this.keyValue));
      const moved = this.thresholds.passes(pull, this.active.size > 0 ? 'cs' : 'iti');
      this.signNear = moved && this.keyValue > 0;
      this.pushedAway = moved && this.keyValue < 0;
    }
    this.ladderStep();
    const near = this.signNear || (this.current > 0 && !this.pushedAway);
    const lit = this.active.size > 0;
    if (near && lit) {
      const elicited = Math.min(1, Math.max(0, (this.keyValue - this.sign.peckThreshold) / (1 - this.sign.peckThreshold)));
      const drive = Math.max(elicited, this.current === 2 ? 1 : 0);
      if (this.peckPacer.advance(perTick(this.sign.maxPecksPerMin * drive))) {
        this.responseShownUntil = this.tick + secondsToTicks(PECK_SHOWN_S);
        this.respond();
      }
    }
    this.bird = this.tick < this.responseShownUntil ? 'peck' : near ? 'near' : 'away';
  }

  private startEating(): boolean {
    if (this.foodWaiting === 0) return false;
    this.foodWaiting--;
    this.eatUntil = this.tick + secondsToTicks(this.eatS * Math.max(0.3, Math.min(4, this.foodMagnitude)));
    this.boutLeft = 0; // a new bout starts after eating
    return true;
  }

  /** A lever press or a key peck. */
  private respond(): void {
    this.responseTicks.push(this.tick);
    this.log('response');
    const { contingency } = this;
    const paid =
      contingency === 'crf' || (contingency === 'vr5' && --this.responsesNeeded <= 0) || (contingency === 'vi30' && this.tick >= this.armTick);
    if (!paid) return;
    this.setContingency(contingency); // next requirement
    if (this.config.animal === 'pigeon') this.current = 2;
    this.food(true, 1);
  }

  private setContingency(value: Contingency): void {
    this.contingency = value;
    if (value === 'vr5') this.responsesNeeded = this.rng.int(1, 9);
    if (value === 'vi30') this.armTick = this.tick + secondsToTicks(this.rng.fleshlerHoffman(30));
  }

  /** Strengths of the response classes in the present stimulus condition; a new condition starts like the box without stimuli. */
  private weights(): number[] {
    const key = [...this.active].sort().join('+');
    let w = this.ladder.get(key);
    if (!w) {
      w = [...(this.ladder.get('') as number[])];
      this.ladder.set(key, w);
    }
    return w;
  }

  /** Advance the current bout one tick; true when a new bout starts now. */
  private ladderStep(): boolean {
    this.sinceSwitch++;
    if (--this.boutLeft > 0) return false;
    this.startBout();
    return true;
  }

  private startBout(): void {
    const here = this.weights();
    const w0 = LADDER[this.config.animal].naive;
    // Extinction: every class drifts back toward its operant level, mostly in the present condition.
    for (const w of this.ladder.values()) {
      const rate = DEFAULT_SHAPING_PARAMS.extinctionRate * (w === here ? 1 : DEFAULT_OPERANT_PARAMS.stimulusGeneralization);
      for (let i = 0; i < w.length; i++) w[i] = (w[i] as number) + rate * ((w0[i] as number) - (w[i] as number));
    }
    let u = this.rng.next() * here.reduce((a, b) => a + b, 0);
    let k = 0;
    while (k < here.length - 1 && u >= (here[k] as number)) u -= here[k++] as number;
    this.previous = this.current;
    this.current = k;
    this.sinceSwitch = 0;
    this.boutLeft = secondsToTicks(this.rng.exponential(DEFAULT_SHAPING_PARAMS.boutS) + 0.5);
  }

  /** What food reinforces: the current behaviour, or the better one that has just ended. */
  private reinforcedClass(): number {
    if (this.config.animal === 'rat' && (this.activity === 'freeze' || this.activity === 'feeder' || this.activity === 'shock')) return 0;
    if (this.config.animal === 'pigeon') return this.bird === 'peck' ? 2 : this.bird === 'near' ? Math.max(1, this.current) : 0;
    return sec(this.sinceSwitch) < DEFAULT_SHAPING_PARAMS.graceS && this.previous > this.current ? this.previous : this.current;
  }

  private strengthen(k: number, value: number): void {
    const { learningRate, inductionUp, inductionDown } = DEFAULT_SHAPING_PARAMS;
    const here = this.weights();
    for (const w of this.ladder.values()) {
      const gain = value * learningRate * (w === here ? 1 : DEFAULT_OPERANT_PARAMS.stimulusGeneralization);
      w[k] = (w[k] as number) + gain;
      if (k + 1 < w.length) w[k + 1] = (w[k + 1] as number) + gain * inductionUp;
      if (k > 0) w[k - 1] = (w[k - 1] as number) + gain * inductionDown;
    }
  }

  private log(type: ManualEventType, id?: string): void {
    this.events.push({ tick: this.tick, type, ...(id === undefined ? {} : { id }) });
  }
}

/** Ticks in (from, to], scanning back from the end of a sorted list. */
function countIn(ticks: readonly number[], from: number, to: number): number {
  let n = 0;
  for (let i = ticks.length - 1; i >= 0; i--) {
    const t = ticks[i] as number;
    if (t <= from) break;
    if (t <= to) n++;
  }
  return n;
}
