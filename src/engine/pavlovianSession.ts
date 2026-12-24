/**
 * Time-based Pavlovian session.
 *
 * Runs a protocol tick by tick (see fixedStep.ts) so that the UI can show the
 * CS and US switching on and off in real time, while learning itself is
 * computed by the trial-level Rescorla-Wagner model at the end of each trial.
 *
 * Determinism: the whole trial schedule (order and ITIs) is drawn from the
 * seeded RNG when the session is created, so the same protocol + seed always
 * yields the same sequence of events and the same associative strengths.
 */
import { secondsToTicks, TICK_MS, type Steppable } from './fixedStep';
import { spacingFactor, trialLabel, validateProtocol, type BehaviorSystemDef, type DelayTimingDef, type DrugDef, type SignTrackingDef, type GoalTrackingDef, type PavlovianProtocol, type PhaseDef, type TrialTypeDef } from './protocol';
import { normalCdf } from './dmtsSession';
import { fearFromStrength, NO_BASELINE, RatBehavior, suppressionRatio, type BehaviorSnapshot } from './ratBehavior';
import { AttentionModel, DEFAULT_BOX, RetrievalModel, RWModel, type AssociativeModel } from './associativeModel';
import type { CueId } from './rescorlaWagner';
import { SOPModel, type TrialTimeline } from './sopModel';
import { DEFAULT_REPLACEMENT, ElementModel, PearceModel } from './configuralModel';
import { OccasionSettingModel, SERIAL_FEATURE_WEIGHT } from './occasionSetting';
import { Rng } from './rng';
import { Pacer, Thresholds } from './steady';

/** Mixed into the seed so the behaviour stream is independent of the trial schedule. */
const BEHAVIOR_SEED_SALT = 0x5bd1e995;
/** Separate stream for food-cup entries, so protocols without them are unchanged. */
const GOAL_SEED_SALT = 0x2545f491;
/** How long one food-cup entry is shown (s). */
const ENTRY_S = 1;
/** Separate stream for box crossings (behavior systems). */
const CROSS_SEED_SALT = 0x68e31da4;
/** Separate stream for inhibition of delay, so other protocols are unchanged. */
const DELAY_SEED_SALT = 0x3c6ef372;
/** Separate stream for the pigeon (sign tracking). */
const PIGEON_SEED_SALT = 0x1b873593;
/** Salt for the hot-plate noise of drug tolerance. */
const DRUG_SEED_SALT = 0x7f4a7c15;
/** The pigeon decides where to stand once a second. */
const PIGEON_MOVE_S = 1;
/** Chance per decision that the pigeon reconsiders where to stand. */
const PIGEON_MOVE_PROB = 0.5;
/** How long a single peck is shown (s). */
const PECK_SHOWN_S = 0.2;
/** Parts of the CS in which the suppression ratio is reported (fig. 8.29A). */
export const CS_PARTS = 5;
/** How long one crossing of the box takes (s). */
export const CROSSING_S = 2;

/**
 * Serial compounds X → Y (Bouton, 2016, pp. 82-84). Values are illustrative;
 * see docs/parametros.md ("Estructuras asociativas").
 *
 * - Second-order conditioning: X is reinforced by the value Y already has
 *   (λ = SECOND_ORDER_GAIN · V(Y)), a direct X → response link that later
 *   extinction of Y does not touch (Rizley & Rescorla, 1972).
 * - Sensory preconditioning: X and Y form a stimulus-stimulus link that grows
 *   by SS_LINK_RATE · (1 − link) on each pairing. The link forms mostly when Y
 *   has no value yet (the rate is scaled by 1 − V(Y)), so a preconditioned X
 *   responds through Y and follows whatever happens to Y later.
 * - Y itself is presented without the US, so it extinguishes as usual.
 */
export const SECOND_ORDER_GAIN = 1;
export const SS_LINK_RATE = 0.1;
/** US habituation lowers the US value toward this floor (Rescorla, 1973: reduced, not abolished). */
export const US_VALUE_FLOOR = 0.47;

export type SegmentKind = 'iti' | 'cs' | 'trace' | 'us';

interface Segment {
  kind: SegmentKind;
  ticks: number;
  /** Second element of a serial compound: the cues on in this CS segment. */
  cues?: string[];
}

interface ScheduledTrial {
  phaseIndex: number;
  /** 1-based index within the phase. */
  trialInPhase: number;
  cues: string[];
  /** Serial compound: cues that follow `cues` (empty for ordinary trials). */
  then: string[];
  us: boolean;
  lambda: number;
  label: string;
  /** Delay conditioning: the CS stays on during the US (CS and US co-terminate). */
  csOverlapsUs: boolean;
  segments: Segment[];
}

/** One row of the trial log; also the row format for CSV export later. */
export interface TrialRecord {
  /** 1-based index over the whole session. */
  trial: number;
  phaseIndex: number;
  phaseName: string;
  trialInPhase: number;
  label: string;
  cues: string[];
  us: boolean;
  /** ΣV of the cues present (including context if enabled) before the update. */
  prediction: number;
  /** V of every cue after the trial (net strength in the trial's box). */
  strengths: Record<CueId, number>;
  /** Box (context) where the trial took place. */
  box: string;
  /** Retrieval model only: the original excitatory learning, untouched by extinction. */
  excitation?: Record<CueId, number>;
  /** Attention models only: α of every stimulus after the trial. */
  attention?: Record<CueId, number>;
  /** Simulated time (s) at which the trial ended. */
  timeS: number;
  /** Serial compound: the cues that followed `cues`. */
  then?: string[];
  /** US value after the trial, when it is no longer 1 (US habituation). */
  usValue?: number;
  /** Percentage of the CS period the rat spent freezing (trials with a CS only). */
  csFreezingPct?: number;
  /** Lever presses in the period of equal length just before the CS (needs a baseline). */
  preCsPresses?: number;
  /** Lever presses during the CS (needs a baseline). */
  csPresses?: number;
  /** CS / (pre-CS + CS); null when there were no presses in either period. */
  suppressionRatio?: number | null;
  /** Pigeons: key pecks and % of the time near the key, during the CS and in the same time before it. */
  preCsPecks?: number;
  csPecks?: number;
  preCsNearKeyPct?: number;
  csNearKeyPct?: number;
  /** Drug tolerance: paw-lick latency (s) on the hot plate after the injection. */
  pawLickLatencyS?: number;
  /** Inhibition of delay: suppression ratio in each fifth of the CS. */
  csPartRatios?: (number | null)[];
  /** Occasion setting: the part of the response that comes through the target(s), e.g. head jerk. */
  viaTarget?: number;
  /** Occasion setting: the part that comes through the features' direct association, e.g. rearing. */
  viaFeature?: number;
  /** Goal tracking: food-cup entries in the period of equal length just before the CS. */
  preCsEntries?: number;
  /** Goal tracking: food-cup entries during the CS. */
  csEntries?: number;
  /** Behavior systems: CS duration (s), to turn counts into rates. */
  csDurationS?: number;
  /** Behavior systems: box crossings before and during the CS. */
  preCsCrossings?: number;
  csCrossings?: number;
}

export type SessionEvent =
  | { type: 'phase_start'; tick: number; phaseIndex: number; name: string }
  | { type: 'segment_start'; tick: number; trial: number; segment: SegmentKind }
  | { type: 'trial_end'; tick: number; record: TrialRecord }
  | { type: 'session_end'; tick: number };

/** Compact view of the current state for the UI. */
export type PigeonActivity = 'peck' | 'near' | 'away' | 'eat';

export interface SessionSnapshot {
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  /** 1-based trial number over the session (0 before the first trial starts). */
  trial: number;
  totalTrials: number;
  segment: SegmentKind | 'done';
  /** Cues physically on right now (the CS segment, plus the US in delay conditioning). */
  activeCues: string[];
  usOn: boolean;
  strengths: Record<CueId, number>;
  /** Box (context) of the current phase. */
  box: string;
  /** Current value of the US (1 unless it was habituated). */
  usValue: number;
  /** What the US is: a shock on the grid or a food pellet (goal tracking). */
  usKind: 'shock' | 'food' | 'drug';
  /** Goal tracking: cumulative food-cup entries. */
  entries?: number;
  /** Pigeons: what the bird is doing and its cumulative key pecks. */
  pigeon?: { activity: PigeonActivity; pecks: number };
  /** What the rat is doing, plus cumulative presses and pellets. */
  rat: BehaviorSnapshot;
}

export class PavlovianSession implements Steppable {
  readonly protocol: PavlovianProtocol;
  readonly seed: number;
  private readonly model: AssociativeModel;
  private readonly schedule: ScheduledTrial[];
  private readonly records: TrialRecord[] = [];
  private events: SessionEvent[] = [];

  private tick = 0;
  private trialIdx = 0;
  private segmentIdx = 0;
  private ticksLeft = 0;
  private finished = false;

  private readonly rat: RatBehavior;
  private readonly hasBaseline: boolean;
  /** Fear produced by the cues present in the current segment. */
  private fear = 0;
  private csStartTick = -1;
  private csTicks = 0;
  private csFreezeStart = 0;
  private csFreezeTicks = 0;
  /** Start of the second element of a serial compound. */
  private targetStartTick = -1;
  /** Stimulus-stimulus links from serial compounds: ss[X][Y]. */
  private readonly ss = new Map<CueId, Map<CueId, number>>();
  private usValue = 1;
  /** Retention: days of home-cage rest so far, last training and reminder (days), and the training box. */
  private restDays = 0;
  private trainDay = 0;
  private reminderDay = Number.NEGATIVE_INFINITY;
  private trainBox = DEFAULT_BOX;
  /** Occasion setting: stimuli that act as targets (presented alone or second in a serial compound). */
  private readonly targets = new Set<string>();
  /** Goal tracking: entry stream, entry ticks and the current entry rate. */
  private readonly goalRng: Rng | null;
  /** Pace of entries, crossings and pecks, and the pigeon's choice of place (see steady.ts). */
  private readonly entryPacer: Pacer | null;
  private readonly crossPacer: Pacer | null;
  private readonly peckPacer: Pacer | null;
  private readonly nearThresholds: Thresholds | null;
  private readonly entryTicks: number[] = [];
  private entryRatePerTick = 0;
  private entryUntil = -1;
  private eatUntil = -1;
  /** Behavior systems: crossing stream, crossing ticks, predicted food of the segment and the trace length. */
  private readonly crossRng: Rng | null;
  private readonly crossTicks: number[] = [];
  private crossUntil = -1;
  private segmentValue = 0;
  private traceTicks = 0;
  /** Inhibition of delay: start stream, reinforced trials so far, fear after the start and the start tick. */
  private readonly delayRng: Rng | null;
  private reinforcedTrials = 0;
  private lateFear = 0;
  private lateStartTick = Number.POSITIVE_INFINITY;
  /** Pigeon: stream, pecks, where it stands, and seconds near the key (cumulative, one entry per second). */
  private readonly pigeonRng: Rng | null;
  private readonly drugRng: Rng | null;
  private readonly peckTicks: number[] = [];
  private nearKey = false;
  private readonly nearCum: number[] = [0];
  private keyValue = 0;
  private peckUntil = -1;

  constructor(protocol: PavlovianProtocol, seed: number) {
    validateProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    const alpha: Record<CueId, number> = {};
    for (const s of protocol.stimuli) alpha[s.id] = s.alpha;
    const setup = {
      alpha,
      betaReinforced: protocol.rw.betaReinforced,
      betaNonreinforced: protocol.rw.betaNonreinforced,
      contextAlpha: protocol.context.enabled ? protocol.context.alpha : null,
    };
    this.model = protocol.occasionSetting
      ? new OccasionSettingModel(setup)
      : protocol.compound
      ? protocol.compound.model === 'pearce'
        ? new PearceModel(setup)
        : new ElementModel(setup, protocol.compound.model, protocol.compound.replacement ?? DEFAULT_REPLACEMENT)
      : protocol.timing
      ? new SOPModel(setup)
      : protocol.extinction
      ? new RetrievalModel(setup, protocol.extinction)
      : protocol.attention
        ? new AttentionModel(setup, protocol.attention)
        : new RWModel(setup);

    this.hasBaseline = protocol.baseline !== undefined;
    this.rat = new RatBehavior(protocol.baseline ?? NO_BASELINE, new Rng(seed ^ BEHAVIOR_SEED_SALT));
    // Roles come from the training phase (the first one).
    for (const ph of protocol.phases.slice(0, 1))
      for (const t of ph.trials) {
        if (t.then) for (const c of t.then) this.targets.add(c);
        else if (t.cues.length === 1) this.targets.add(t.cues[0] as string);
      }
    this.goalRng = protocol.goalTracking ? new Rng(seed ^ GOAL_SEED_SALT) : null;
    this.crossRng = protocol.behaviorSystem ? new Rng(seed ^ CROSS_SEED_SALT) : null;
    this.delayRng = protocol.delayTiming ? new Rng(seed ^ DELAY_SEED_SALT) : null;
    this.pigeonRng = protocol.signTracking ? new Rng(seed ^ PIGEON_SEED_SALT) : null;
    this.drugRng = protocol.drug ? new Rng(seed ^ DRUG_SEED_SALT) : null;
    this.entryPacer = this.goalRng && new Pacer(this.goalRng);
    this.crossPacer = this.crossRng && new Pacer(this.crossRng);
    this.peckPacer = this.pigeonRng && new Pacer(this.pigeonRng);
    this.nearThresholds = this.pigeonRng && new Thresholds(this.pigeonRng);
    this.schedule = buildSchedule(protocol, new Rng(seed));
    if (this.schedule.length === 0) {
      this.finished = true;
    } else {
      this.enterTrial(0);
    }
  }

  get done(): boolean {
    return this.finished;
  }

  get totalTrials(): number {
    return this.schedule.length;
  }

  get trialLog(): readonly TrialRecord[] {
    return this.records;
  }

  /** Returns and clears the events produced since the last call. */
  drainEvents(): SessionEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    const trial = this.schedule[this.trialIdx] as ScheduledTrial;
    const kind = trial.segments[this.segmentIdx]?.kind;
    if (this.tick === this.lateStartTick) {
      this.fear = this.lateFear;
      this.rat.cuesChanged(this.fear);
    }
    this.rat.step(this.tick, { fear: this.fear, shock: kind === 'us' && !this.goalRng && !this.protocol.drug });
    if (this.crossRng) this.behaviorSystemStep(kind);
    if (this.pigeonRng) this.pigeonStep(kind);
    if (this.entryPacer && this.tick >= this.eatUntil && this.entryPacer.advance(this.entryRatePerTick)) {
      this.entryTicks.push(this.tick);
      this.entryUntil = this.tick + secondsToTicks(ENTRY_S);
    }
    this.ticksLeft--;
    if (this.ticksLeft > 0) return;

    if (kind === 'cs' && !trial.segments[this.segmentIdx]?.cues) this.csFreezeTicks = this.rat.freezingTicks - this.csFreezeStart;
    if (this.segmentIdx + 1 < trial.segments.length) {
      this.enterSegment(this.segmentIdx + 1);
      return;
    }
    this.endTrial(trial);
    if (this.trialIdx + 1 < this.schedule.length) {
      this.enterTrial(this.trialIdx + 1);
    } else {
      this.finished = true;
      this.events.push({ type: 'session_end', tick: this.tick });
    }
  }

  snapshot(): SessionSnapshot {
    const trial = this.schedule[this.trialIdx];
    const segment = this.finished ? 'done' : (trial?.segments[this.segmentIdx]?.kind ?? 'done');
    const phaseIndex = trial?.phaseIndex ?? 0;
    return {
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex,
      phaseName: this.protocol.phases[phaseIndex]?.name ?? '',
      trial: segment === 'iti' ? this.trialIdx : this.trialIdx + 1,
      totalTrials: this.schedule.length,
      segment,
      activeCues:
        trial && (segment === 'cs' || (segment === 'us' && trial.csOverlapsUs))
          ? [...(trial.segments[this.segmentIdx]?.cues ?? trial.cues)]
          : [],
      usOn: segment === 'us' && !this.goalRng && !this.pigeonRng && !this.protocol.drug,
      strengths: this.model.snapshot(this.box),
      box: this.box,
      usValue: this.usValue,
      usKind: this.goalRng || this.pigeonRng ? 'food' : this.protocol.drug ? 'drug' : 'shock',
      ...(this.goalRng ? { entries: this.entryTicks.length } : {}),
      ...(this.pigeonRng ? { pigeon: { activity: this.pigeonActivity(segment), pecks: this.peckTicks.length } } : {}),
      rat: this.ratSnapshot(),
    };
  }

  private ratSnapshot(): BehaviorSnapshot {
    const rat = this.rat.snapshot(this.tick);
    if (!this.goalRng) return rat;
    if (this.tick < this.eatUntil) return { ...rat, activity: 'eat' };
    if (this.tick < this.entryUntil) return { ...rat, activity: 'feeder' };
    if (this.tick < this.crossUntil) return { ...rat, activity: 'pace' };
    return rat;
  }

  /**
   * Behavior systems: during the CS, the predicted food is split between
   * focal search (food-cup entries), weighted by exp(−time to US / τ), and
   * general search (box crossings), weighted by the rest.
   */
  private behaviorSystemStep(kind: string | undefined): void {
    const bs = this.protocol.behaviorSystem as BehaviorSystemDef;
    const goal = this.protocol.goalTracking as GoalTrackingDef;
    const perTick = (perMin: number) => (perMin / 60) * (TICK_MS / 1000);
    let general = 0;
    if (kind === 'cs') {
      const toUsS = ((this.ticksLeft + this.traceTicks) * TICK_MS) / 1000;
      const focal = Math.exp(-toUsS / bs.focalWindowS);
      const v = Math.max(0, this.segmentValue);
      this.entryRatePerTick = perTick(goal.baseEntriesPerMin + goal.gainEntriesPerMin * v * focal);
      general = v * (1 - focal);
    }
    const busy = this.tick < this.eatUntil || this.tick < this.entryUntil || this.tick < this.crossUntil;
    if (!busy && this.crossPacer?.advance(perTick(bs.baseCrossingsPerMin + bs.gainCrossingsPerMin * general))) {
      this.crossTicks.push(this.tick);
      this.crossUntil = this.tick + secondsToTicks(CROSSING_S);
    }
  }

  /** Pigeon: where it stands (once a second) and whether it pecks the lit key. */
  private pigeonStep(kind: string | undefined): void {
    const t = this.protocol.signTracking as SignTrackingDef;
    const rng = this.pigeonRng as Rng;
    const v = kind === 'cs' ? this.keyValue : 0;
    const perSecond = secondsToTicks(PIGEON_MOVE_S);
    if (this.tick % perSecond === 0) {
      if (kind === 'us') this.nearKey = false;
      else if (rng.chance(PIGEON_MOVE_PROB)) this.nearKey = this.nearThresholds?.passes(Math.min(1, Math.max(0, t.nearBase + t.approachGain * v)), kind === 'cs' ? 'cs' : 'iti') ?? false;
      this.nearCum.push((this.nearCum.at(-1) as number) + (this.nearKey ? 1 : 0));
    }
    if (kind === 'cs' && this.nearKey && v > t.peckThreshold) {
      const drive = (v - t.peckThreshold) / (1 - t.peckThreshold);
      if (this.peckPacer?.advance(((t.maxPecksPerMin * Math.min(1, drive)) / 60) * (TICK_MS / 1000))) {
        this.peckTicks.push(this.tick);
        this.peckUntil = this.tick + secondsToTicks(PECK_SHOWN_S);
      }
    }
  }

  private pigeonActivity(segment: string): PigeonActivity {
    if (segment === 'us') return 'eat';
    if (this.tick < this.peckUntil) return 'peck';
    return this.nearKey ? 'near' : 'away';
  }

  /** Seconds near the key between two ticks (whole seconds). */
  private nearSeconds(fromTick: number, toTick: number): number {
    const perSecond = secondsToTicks(PIGEON_MOVE_S);
    const at = (tick: number) => this.nearCum[Math.min(this.nearCum.length - 1, Math.max(0, Math.floor(tick / perSecond)))] as number;
    return at(toTick) - at(fromTick);
  }

  /** Box of the phase the session is in. */
  private get box(): string {
    const trial = this.schedule[this.trialIdx];
    return this.protocol.phases[trial?.phaseIndex ?? 0]?.box ?? DEFAULT_BOX;
  }

  /** Tick of every lever press so far (read-only view). */
  get pressTicks(): readonly number[] {
    return this.rat.pressTicks;
  }

  private enterTrial(index: number): void {
    const prev = this.schedule[index - 1];
    const next = this.schedule[index] as ScheduledTrial;
    this.trialIdx = index;
    if (!prev || prev.phaseIndex !== next.phaseIndex) {
      const phase = this.protocol.phases[next.phaseIndex] as PhaseDef;
      if (phase.restDaysBefore) {
        this.model.rest(phase.restDaysBefore);
        this.restDays += phase.restDaysBefore;
      }
      this.events.push({ type: 'phase_start', tick: this.tick, phaseIndex: next.phaseIndex, name: phase.name });
    }
    this.enterSegment(0);
  }

  private enterSegment(index: number): void {
    const trial = this.schedule[this.trialIdx] as ScheduledTrial;
    const seg = trial.segments[index] as Segment;
    this.segmentIdx = index;
    this.ticksLeft = seg.ticks;
    if (seg.kind === 'cs' && seg.cues) this.targetStartTick = this.tick;
    if (seg.kind === 'cs' && !seg.cues) {
      this.csStartTick = this.tick;
      this.csTicks = seg.ticks;
      this.csFreezeStart = this.rat.freezingTicks;
    }
    const present = seg.kind === 'cs' || (seg.kind === 'us' && trial.csOverlapsUs) ? (seg.cues ?? trial.cues) : [];
    // Target of a serial compound under occasion setting: the feature modulates it.
    const value =
      seg.cues && this.model instanceof OccasionSettingModel
        ? this.model.predictSerial(trial.cues, seg.cues)
        : this.response(present, this.box) * (this.model instanceof SOPModel && seg.kind === 'cs' && !seg.cues ? this.model.availability(present, this.itiOf(trial)) : 1);
    const goal = this.protocol.goalTracking;
    if (goal) {
      // Appetitive: the cues raise food-cup entries instead of fear.
      this.fear = 0;
      this.segmentValue = value;
      this.traceTicks = secondsToTicks(this.protocol.phases[trial.phaseIndex]?.traceIntervalS ?? 0);
      const perMin = goal.baseEntriesPerMin + goal.gainEntriesPerMin * Math.max(0, value);
      this.entryRatePerTick = (perMin / 60) * (TICK_MS / 1000);
      if (seg.kind === 'us') this.eatUntil = this.tick + secondsToTicks(goal.eatDurationS);
    } else {
      const cr = this.protocol.crThreshold;
      this.fear = cr
        ? normalCdf((value - cr.at) / cr.sd)
        : fearFromStrength(value, (this.protocol.baseline ?? NO_BASELINE).fearGain);
    }
    this.lateStartTick = Number.POSITIVE_INFINITY;
    // Drug tolerance: the room does not frighten the rat; its response is measured on the hot plate.
    if (this.protocol.drug) this.fear = 0;
    if (this.pigeonRng) {
      this.fear = 0;
      const strengths = this.model.snapshot(this.box);
      this.keyValue = seg.kind === 'cs' ? present.reduce((sum, c) => sum + (strengths[c] ?? 0), 0) : 0;
    }
    if (this.delayRng && seg.kind === 'cs' && !seg.cues) this.delayStart(seg.ticks);
    this.rat.cuesChanged(this.fear);
    this.events.push({ type: 'segment_start', tick: this.tick, trial: this.trialIdx + 1, segment: seg.kind });
  }

  /** Inhibition of delay: fear stays low until a timed start within the CS. */
  private delayStart(csTicks: number): void {
    const d = this.protocol.delayTiming as DelayTimingDef;
    const rng = this.delayRng as Rng;
    // Normal deviate (Box-Muller) for the scalar noise of the start.
    const z = Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
    const fraction = Math.min(1, Math.max(0, d.startFraction * (1 + d.cv * z)));
    const weight = 1 - (1 - d.learningRate) ** this.reinforcedTrials;
    this.lateFear = this.fear;
    this.fear *= 1 - weight;
    this.lateStartTick = this.tick + Math.round(fraction * csTicks);
  }

  private endTrial(trial: ScheduledTrial): void {
    const phase = this.protocol.phases[trial.phaseIndex] as PhaseDef;
    const box = phase.box ?? DEFAULT_BOX;
    const lambda = trial.lambda * this.usValue;
    if (this.protocol.retention) {
      if (phase.reminder) this.reminderDay = this.day;
      else if (phase.learning !== false) {
        this.trainDay = this.day;
        this.trainBox = box;
      }
    }
    const os = this.model instanceof OccasionSettingModel ? this.model : null;
    const parts = os
      ? trial.then.length > 0
        ? os.parts(trial.cues, trial.then, SERIAL_FEATURE_WEIGHT)
        : os.partsSimultaneous(trial.cues, this.targets)
      : null;
    const raw = os
      ? phase.learning === false
        ? (parts as { total: number }).total
        : trial.then.length > 0
          ? os.trialSerial(trial.cues, trial.then, lambda)
          : os.trial(trial.cues, lambda)
      : phase.learning === false
        ? this.model.predict(trial.cues, box)
        : trial.then.length > 0
          ? this.serialTrial(trial.cues, trial.then, box)
          : this.model instanceof SOPModel
            ? this.model.trialTimed(trial.cues, timelineOf(trial), box, lambda)
            : this.model.trial(trial.cues, lambda, box, this.protocol.trialSpacing ? spacingFactor(phase) : 1);
    const prediction = this.mediate(raw, trial.cues, box);
    if (phase.learning !== false && trial.us && trial.cues.length === 0 && phase.usHabituationRate) {
      this.usValue = US_VALUE_FLOOR + (this.usValue - US_VALUE_FLOOR) * (1 - phase.usHabituationRate);
    }
    const record: TrialRecord = {
      trial: this.records.length + 1,
      phaseIndex: trial.phaseIndex,
      phaseName: phase.name,
      trialInPhase: trial.trialInPhase,
      label: trial.label,
      cues: [...trial.cues],
      us: trial.us,
      prediction,
      strengths: this.model.snapshot(box),
      box,
      timeS: (this.tick * TICK_MS) / 1000,
    };
    const excitation = this.model.excitation();
    if (excitation) record.excitation = excitation;
    const attention = this.model.attention?.();
    if (attention) record.attention = attention;
    if (trial.cues.length > 0) {
      record.csFreezingPct = (100 * this.csFreezeTicks) / this.csTicks;
      if (this.goalRng) {
        record.preCsEntries = countIn(this.entryTicks, this.csStartTick - this.csTicks, this.csStartTick);
        // In a serial compound, the responses of interest are those to the target.
        const start = trial.then.length > 0 ? this.targetStartTick : this.csStartTick;
        record.csEntries = countIn(this.entryTicks, start, start + this.csTicks);
      }
      if (this.pigeonRng) {
        const cs = this.csTicks;
        record.preCsPecks = countIn(this.peckTicks, this.csStartTick - cs, this.csStartTick);
        record.csPecks = countIn(this.peckTicks, this.csStartTick, this.csStartTick + cs);
        const s = (cs * TICK_MS) / 1000;
        record.csDurationS = s;
        record.csNearKeyPct = (100 * this.nearSeconds(this.csStartTick, this.csStartTick + cs)) / s;
        record.preCsNearKeyPct = (100 * this.nearSeconds(this.csStartTick - cs, this.csStartTick)) / s;
      }
      if (this.crossRng) {
        record.csDurationS = (this.csTicks * TICK_MS) / 1000;
        record.preCsCrossings = countIn(this.crossTicks, this.csStartTick - this.csTicks, this.csStartTick);
        record.csCrossings = countIn(this.crossTicks, this.csStartTick, this.csStartTick + this.csTicks);
      }
      if (this.hasBaseline) {
        const pre = this.rat.countPresses(this.csStartTick - this.csTicks, this.csStartTick);
        const cs = this.rat.countPresses(this.csStartTick, this.csStartTick + this.csTicks);
        record.preCsPresses = pre;
        record.csPresses = cs;
        record.suppressionRatio = suppressionRatio(pre, cs);
        if (this.delayRng) {
          record.csPartRatios = Array.from({ length: CS_PARTS }, (_, k) => {
            const from = this.csStartTick + Math.round((k * this.csTicks) / CS_PARTS);
            const to = this.csStartTick + Math.round(((k + 1) * this.csTicks) / CS_PARTS);
            return suppressionRatio(pre / CS_PARTS, this.rat.countPresses(from, to));
          });
        }
      }
    }
    if (trial.then.length > 0) record.then = [...trial.then];
    if (parts && trial.cues.length > 0) {
      record.viaTarget = parts.viaTarget;
      record.viaFeature = parts.viaFeature;
    }
    if (this.usValue !== 1) record.usValue = this.usValue;
    if (this.drugRng) record.pawLickLatencyS = this.pawLickLatency(trial.us, raw);
    if (this.delayRng && trial.us && trial.cues.length > 0 && phase.learning !== false) this.reinforcedTrials++;
    this.records.push(record);
    this.events.push({ type: 'trial_end', tick: this.tick, record });
    // Last trial of a phase followed by anisomycin: the memories retrieved in it are not stored again.
    const next = this.schedule[this.trialIdx + 1];
    if (phase.reconsolidationBlock && (!next || next.phaseIndex !== trial.phaseIndex)) {
      const retrieved = new Set(this.schedule.filter((x) => x.phaseIndex === trial.phaseIndex).flatMap((x) => [...x.cues, ...x.then]));
      this.model.scale?.([...retrieved], 1 - phase.reconsolidationBlock);
    }
  }

  /**
   * Hot-plate test of a drug-tolerance trial (Siegel, 1975): the drug
   * lengthens the paw-lick latency and the compensatory response that the
   * room evokes (its V before the trial) shortens it, on a log scale.
   */
  private pawLickLatency(drug: boolean, roomStrength: number): number {
    const d = this.protocol.drug as DrugDef;
    const mean = d.baseLatencyS * Math.exp(d.analgesia * (drug ? 1 : 0) - d.compensation * Math.max(0, roomStrength));
    const rng = this.drugRng as Rng;
    const z = Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
    const noisy = mean * (1 + d.cv * z);
    return Math.max(1, noisy);
  }

  /** Learning on a serial X → Y trial; returns the prediction for X before learning. */
  private serialTrial(first: string[], second: string[], box: string): number {
    const before = this.model.predict(first, box);
    const strengths = this.model.snapshot(box);
    const vY = Math.max(0, second.reduce((sum, c) => sum + (strengths[c] ?? 0), 0));
    // Second-order: X is reinforced by Y's current value (no US).
    this.model.trial(first, SECOND_ORDER_GAIN * vY, box);
    // Y is presented without the US.
    this.model.trial(second, 0, box);
    // Stimulus-stimulus link, mostly when Y means nothing yet.
    const rate = SS_LINK_RATE * (1 - Math.min(1, vY));
    for (const x of first) {
      const links = this.ss.get(x) ?? new Map<CueId, number>();
      for (const y of second) {
        const w = links.get(y) ?? 0;
        links.set(y, w + rate * (1 - w));
      }
      this.ss.set(x, links);
    }
    return before;
  }

  /** Seconds of the interval before this trial. */
  private itiOf(trial: ScheduledTrial): number {
    const first = trial.segments[0];
    return first?.kind === 'iti' ? (first.ticks * TICK_MS) / 1000 : 0;
  }

  /** Response to these cues: own strength plus what they call up through S-S links, scaled by the US value. */
  private response(cues: readonly string[], box: string): number {
    return this.mediate(this.model.predict(cues, box), cues, box);
  }

  /** Days since the start of the session, rest included. */
  private get day(): number {
    return this.restDays + (this.tick * TICK_MS) / 1000 / 86400;
  }

  /**
   * How well the memory is retrieved now in this box (1 without `retention`).
   * The curve is flat at first: one day later in the same box the memory is
   * almost intact (fig. 5.4), and at four days most of it is lost (fig. 5.3).
   */
  retrieval(box: string): number {
    const r = this.protocol.retention;
    if (!r) return 1;
    const sim = box === this.trainBox ? 1 : r.contextSimilarity;
    const base = sim * (r.floor + (1 - r.floor) * Math.exp(-(((this.day - this.trainDay) / r.forgettingDays) ** 2)));
    const sinceReminder = this.day - this.reminderDay;
    const reminded = sinceReminder >= 0 ? 1 / (1 + (sinceReminder / r.reminderDays) ** 4) : 0;
    return Math.max(base, reminded);
  }

  private mediate(raw: number, cues: readonly string[], box: string): number {
    if (this.protocol.retention) raw *= this.retrieval(box);
    if (this.ss.size === 0 && this.usValue === 1) return raw;
    let total = raw;
    if (this.ss.size > 0) {
      const strengths = this.model.snapshot(box);
      for (const x of cues) {
        for (const [y, w] of this.ss.get(x) ?? []) total += w * Math.max(0, strengths[y] ?? 0);
      }
    }
    return total * this.usValue;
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

function drawIti(phase: PhaseDef, rng: Rng): number {
  switch (phase.itiDistribution) {
    case 'fixed':
      return phase.itiMeanS;
    case 'uniform':
      // ±50 % around the mean, a common "variable ITI" arrangement.
      return rng.uniform(0.5 * phase.itiMeanS, 1.5 * phase.itiMeanS);
    case 'exponential':
      return rng.exponential(phase.itiMeanS);
  }
}

function buildSchedule(protocol: PavlovianProtocol, rng: Rng): ScheduledTrial[] {
  const out: ScheduledTrial[] = [];
  protocol.phases.forEach((phase, phaseIndex) => {
    const types: { cues: string[]; then: string[]; us: boolean; lambda: number; label: string; prime?: TrialTypeDef['prime'] }[] = [];
    for (const t of phase.trials) {
      for (let i = 0; i < t.count; i++) {
        types.push({ cues: t.cues, then: t.then ?? [], us: t.us, lambda: t.us ? (t.usMagnitude ?? 1) : 0, label: trialLabel(t), ...(t.prime ? { prime: t.prime } : {}) });
      }
    }
    if (phase.order === 'random') rng.shuffle(types);
    let inPhase = 0;
    types.forEach((t) => {
      const hasCs = t.cues.length > 0;
      const trace = phase.traceIntervalS ?? 0;
      let iti = drawIti(phase, rng);
      if (t.prime) {
        // The priming presentation comes after the ITI; the trial follows it after the gap.
        out.push({
          phaseIndex,
          trialInPhase: ++inPhase,
          cues: [...t.prime.cues],
          then: [],
          us: false,
          lambda: 0,
          label: `${t.prime.cues.join('')} (preparación)`,
          csOverlapsUs: false,
          segments: [
            { kind: 'iti', ticks: secondsToTicks(iti) },
            { kind: 'cs', ticks: secondsToTicks(phase.csDurationS) },
          ],
        });
        iti = t.prime.gapS;
      }
      const segments: Segment[] = [{ kind: 'iti', ticks: secondsToTicks(iti) }];
      const backward = phase.backwardGapS !== undefined && t.us && hasCs;
      if (backward) {
        // US first, then a gap, then the CS (fig. 3.9D).
        segments.push({ kind: 'us', ticks: secondsToTicks(phase.usDurationS) });
        if ((phase.backwardGapS as number) > 0) segments.push({ kind: 'trace', ticks: secondsToTicks(phase.backwardGapS as number) });
        segments.push({ kind: 'cs', ticks: secondsToTicks(phase.csDurationS) });
      } else {
        if (hasCs) segments.push({ kind: 'cs', ticks: secondsToTicks(phase.csDurationS) });
        if (t.then.length > 0) segments.push({ kind: 'cs', ticks: secondsToTicks(phase.csDurationS), cues: [...t.then] });
        if (t.us) {
          if (hasCs && trace > 0) segments.push({ kind: 'trace', ticks: secondsToTicks(trace) });
          segments.push({ kind: 'us', ticks: secondsToTicks(phase.usDurationS) });
        }
      }
      out.push({
        phaseIndex,
        trialInPhase: ++inPhase,
        cues: [...t.cues],
        then: [...t.then],
        us: t.us,
        lambda: t.lambda,
        label: t.label,
        csOverlapsUs: hasCs && t.us && trace === 0 && !backward && t.then.length === 0,
        segments,
      });
    });
  });
  return out;
}

/** Times of CS and US within a trial, for real-time models (seconds from the end of the ITI). */
function timelineOf(trial: ScheduledTrial): TrialTimeline {
  const out: TrialTimeline = { itiS: 0 };
  let t = 0;
  for (const seg of trial.segments) {
    const d = (seg.ticks * TICK_MS) / 1000;
    if (seg.kind === 'iti') out.itiS = d;
    else {
      if (seg.kind === 'cs') {
        out.csOn = t;
        out.csOff = t + d;
      } else if (seg.kind === 'us') {
        out.usOn = t;
        out.usOff = t + d;
        // Delay conditioning: the CS stays on during the US.
        if (trial.csOverlapsUs) out.csOff = t + d;
      }
      t += d;
    }
  }
  return out;
}
