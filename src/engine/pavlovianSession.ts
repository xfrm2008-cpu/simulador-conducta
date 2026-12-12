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
import { trialLabel, validateProtocol, type PavlovianProtocol, type PhaseDef } from './protocol';
import { fearFromStrength, NO_BASELINE, RatBehavior, suppressionRatio, type BehaviorSnapshot } from './ratBehavior';
import { AttentionModel, DEFAULT_BOX, RetrievalModel, RWModel, type AssociativeModel } from './associativeModel';
import type { CueId } from './rescorlaWagner';
import { SOPModel, type TrialTimeline } from './sopModel';
import { Rng } from './rng';

/** Mixed into the seed so the behaviour stream is independent of the trial schedule. */
const BEHAVIOR_SEED_SALT = 0x5bd1e995;

export type SegmentKind = 'iti' | 'cs' | 'trace' | 'us';

interface Segment {
  kind: SegmentKind;
  ticks: number;
}

interface ScheduledTrial {
  phaseIndex: number;
  /** 1-based index within the phase. */
  trialInPhase: number;
  cues: string[];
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
  /** Percentage of the CS period the rat spent freezing (trials with a CS only). */
  csFreezingPct?: number;
  /** Lever presses in the period of equal length just before the CS (needs a baseline). */
  preCsPresses?: number;
  /** Lever presses during the CS (needs a baseline). */
  csPresses?: number;
  /** CS / (pre-CS + CS); null when there were no presses in either period. */
  suppressionRatio?: number | null;
}

export type SessionEvent =
  | { type: 'phase_start'; tick: number; phaseIndex: number; name: string }
  | { type: 'segment_start'; tick: number; trial: number; segment: SegmentKind }
  | { type: 'trial_end'; tick: number; record: TrialRecord }
  | { type: 'session_end'; tick: number };

/** Compact view of the current state for the UI. */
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
    this.model = protocol.timing
      ? new SOPModel(setup)
      : protocol.extinction
      ? new RetrievalModel(setup, protocol.extinction)
      : protocol.attention
        ? new AttentionModel(setup, protocol.attention)
        : new RWModel(setup);

    this.hasBaseline = protocol.baseline !== undefined;
    this.rat = new RatBehavior(protocol.baseline ?? NO_BASELINE, new Rng(seed ^ BEHAVIOR_SEED_SALT));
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
    this.rat.step(this.tick, { fear: this.fear, shock: kind === 'us' });
    this.ticksLeft--;
    if (this.ticksLeft > 0) return;

    if (kind === 'cs') this.csFreezeTicks = this.rat.freezingTicks - this.csFreezeStart;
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
        trial && (segment === 'cs' || (segment === 'us' && trial.csOverlapsUs)) ? [...trial.cues] : [],
      usOn: segment === 'us',
      strengths: this.model.snapshot(this.box),
      box: this.box,
      rat: this.rat.snapshot(this.tick),
    };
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
      if (phase.restDaysBefore) this.model.rest(phase.restDaysBefore);
      this.events.push({ type: 'phase_start', tick: this.tick, phaseIndex: next.phaseIndex, name: phase.name });
    }
    this.enterSegment(0);
  }

  private enterSegment(index: number): void {
    const trial = this.schedule[this.trialIdx] as ScheduledTrial;
    const seg = trial.segments[index] as Segment;
    this.segmentIdx = index;
    this.ticksLeft = seg.ticks;
    if (seg.kind === 'cs') {
      this.csStartTick = this.tick;
      this.csTicks = seg.ticks;
      this.csFreezeStart = this.rat.freezingTicks;
    }
    const present = seg.kind === 'cs' || (seg.kind === 'us' && trial.csOverlapsUs) ? trial.cues : [];
    this.fear = fearFromStrength(this.model.predict(present, this.box), (this.protocol.baseline ?? NO_BASELINE).fearGain);
    this.rat.cuesChanged(this.fear);
    this.events.push({ type: 'segment_start', tick: this.tick, trial: this.trialIdx + 1, segment: seg.kind });
  }

  private endTrial(trial: ScheduledTrial): void {
    const phase = this.protocol.phases[trial.phaseIndex] as PhaseDef;
    const box = phase.box ?? DEFAULT_BOX;
    const prediction =
      phase.learning === false
        ? this.model.predict(trial.cues, box)
        : this.model instanceof SOPModel
          ? this.model.trialTimed(trial.cues, timelineOf(trial), box, trial.lambda)
          : this.model.trial(trial.cues, trial.lambda, box);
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
      if (this.hasBaseline) {
        const pre = this.rat.countPresses(this.csStartTick - this.csTicks, this.csStartTick);
        const cs = this.rat.countPresses(this.csStartTick, this.csStartTick + this.csTicks);
        record.preCsPresses = pre;
        record.csPresses = cs;
        record.suppressionRatio = suppressionRatio(pre, cs);
      }
    }
    this.records.push(record);
    this.events.push({ type: 'trial_end', tick: this.tick, record });
  }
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
    const types: { cues: string[]; us: boolean; lambda: number; label: string }[] = [];
    for (const t of phase.trials) {
      for (let i = 0; i < t.count; i++) {
        types.push({ cues: t.cues, us: t.us, lambda: t.us ? (t.usMagnitude ?? 1) : 0, label: trialLabel(t) });
      }
    }
    if (phase.order === 'random') rng.shuffle(types);
    types.forEach((t, i) => {
      const hasCs = t.cues.length > 0;
      const trace = phase.traceIntervalS ?? 0;
      const segments: Segment[] = [{ kind: 'iti', ticks: secondsToTicks(drawIti(phase, rng)) }];
      const backward = phase.backwardGapS !== undefined && t.us && hasCs;
      if (backward) {
        // US first, then a gap, then the CS (fig. 3.9D).
        segments.push({ kind: 'us', ticks: secondsToTicks(phase.usDurationS) });
        if ((phase.backwardGapS as number) > 0) segments.push({ kind: 'trace', ticks: secondsToTicks(phase.backwardGapS as number) });
        segments.push({ kind: 'cs', ticks: secondsToTicks(phase.csDurationS) });
      } else {
        if (hasCs) segments.push({ kind: 'cs', ticks: secondsToTicks(phase.csDurationS) });
        if (t.us) {
          if (hasCs && trace > 0) segments.push({ kind: 'trace', ticks: secondsToTicks(trace) });
          segments.push({ kind: 'us', ticks: secondsToTicks(phase.usDurationS) });
        }
      }
      out.push({
        phaseIndex,
        trialInPhase: i + 1,
        cues: [...t.cues],
        us: t.us,
        lambda: t.lambda,
        label: t.label,
        csOverlapsUs: hasCs && t.us && trace === 0 && !backward,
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
