/** Message protocol between the UI thread and the simulation worker. */
import type { AnyProtocol, MazeSnapshot, MazeTrial, RegulationRecord, RegulationSnapshot, DrinkRecord, DrinkSnapshot, GeneralizationSnapshot, KeyComponentRecord, DmtsSnapshot, DmtsTrial, CategorySnapshot, CategoryTrial, EconomyDay, EconomySnapshot, PitSnapshot, PitTrial, TimingSnapshot, TimingTrial, HabituationSnapshot, HabituationTrial, PeriodicMinute, PeriodicSnapshot, AversiveMinute, AversiveSnapshot, AversiveTrial, ChoiceMinute, ChoiceSnapshot, DelayChoiceSnapshot, DelayChoiceTrial, MinuteRecord, OperantSnapshot, SessionSnapshot, ShapingMinute, ShapingSnapshot, TrialRecord } from '../engine';

export type Speed = 1 | 10 | 100;

export type ToWorker =
  /** `subjects`: animals per group (1 if absent). */
  | { type: 'load'; runs: { name: string; protocol: AnyProtocol }[]; seed: number; subjects?: number; resume?: RunProgress; loadId?: number; /** Phases will be added later (manual lab). */ growing?: boolean }
  | { type: 'play'; speed: Speed }
  | { type: 'pause' }
  | { type: 'runToEnd' }
  /** Fast-forward every group to the start of its next phase. */
  | { type: 'nextPhase' }
  /** Manual lab: fast-forward to the start of phase `phase` (or to the end) and on for `ticks` more, without leaving it. */
  | { type: 'skipTo'; phase: number; ticks?: number }
  /** Groups of subjects: show animal `subject` of group `run` in the box. */
  | { type: 'watch'; run: number; subject: number }
  /** Shaping: the student delivers a pellet to the rat of run `run`. */
  | { type: 'reinforce'; run: number };

/**
 * Where a saved experiment was left: ticks run by each animal (group by group:
 * index = group × subjects + animal) and, for
 * shaping, the tick at which each pellet was given. Replaying them with the
 * same seed rebuilds exactly the same experiment (the engine is deterministic).
 */
export interface RunProgress {
  steps: number[];
  pellets: number[][];
  /** Tick at which the current phase of each group began. */
  phaseTick?: number[];
}

export interface RunUpdate {
  name: string;
  snapshot: SessionSnapshot | OperantSnapshot | ShapingSnapshot | ChoiceSnapshot | DelayChoiceSnapshot | AversiveSnapshot | PeriodicSnapshot | HabituationSnapshot | TimingSnapshot | PitSnapshot | EconomySnapshot | DrinkSnapshot | GeneralizationSnapshot | DmtsSnapshot | CategorySnapshot | RegulationSnapshot | MazeSnapshot;
  /** Pavlovian trials completed since the previous update. */
  newTrials: TrialRecord[];
  /** Operant minutes completed since the previous update. */
  newMinutes: MinuteRecord[];
  /** Shaping minutes completed since the previous update. */
  newShapingMinutes: ShapingMinute[];
  /** Choice (two levers) minutes completed since the previous update. */
  newChoiceMinutes: ChoiceMinute[];
  /** Self-control (delay choice) trials completed since the previous update. */
  newDelayChoices: DelayChoiceTrial[];
  /** Avoidance/escape trials and minutes completed since the previous update. */
  newAversiveTrials: AversiveTrial[];
  newAversiveMinutes: AversiveMinute[];
  /** Periodic-food minutes completed since the previous update. */
  newPeriodicMinutes: PeriodicMinute[];
  /** Habituation presentations completed since the previous update. */
  newHabituationTrials: HabituationTrial[];
  /** Interval-timing trials completed since the previous update. */
  newTimingTrials: TimingTrial[];
  /** PIT test presentations completed since the previous update. */
  newPitTrials: PitTrial[];
  /** Two-commodity economy days completed since the previous update. */
  newEconomyDays: EconomyDay[];
  /** Behavioral regulation sessions completed since the previous update. */
  newRegulationSessions: RegulationRecord[];
  /** Maze trials completed since the previous update. */
  newMazeTrials: MazeTrial[];
  /** Drinks (water bottle) completed since the previous update. */
  newDrinks: DrinkRecord[];
  /** Pigeon key components (generalization) completed since the previous update. */
  newKeyComponents: KeyComponentRecord[];
  /** Delayed matching-to-sample trials completed since the previous update. */
  newDmtsTrials: DmtsTrial[];
  /** Categorization trials completed since the previous update. */
  newCategoryTrials: CategoryTrial[];
  /** Ticks of lever presses since the previous update (for the cumulative record). */
  newPresses: number[];
  /** Ticks of reinforcers since the previous update (operant sessions). */
  newReinforcers: number[];
}

/** News from one animal of a group that is not the one in the box. */
export interface SubjectUpdate {
  run: number;
  subject: number;
  update: RunUpdate;
}

export type FromWorker =
  /**
   * `runs`: the animal in the box of each group. `others`: the rest of each
   * group, sent less often (and always when the simulation stops).
   */
  | { type: 'update'; runs: RunUpdate[]; watched: number[]; others: SubjectUpdate[]; playing: boolean; progress: RunProgress; done: boolean; loadId: number }
  /** A whole group is being computed at once: share done (0..1). */
  | { type: 'busy'; share: number; loadId: number }
  | { type: 'error'; message: string };
