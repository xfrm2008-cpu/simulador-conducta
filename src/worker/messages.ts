/** Message protocol between the UI thread and the simulation worker. */
import type { AnyProtocol, DrinkRecord, DrinkSnapshot, GeneralizationSnapshot, KeyComponentRecord, DmtsSnapshot, DmtsTrial, EconomyDay, EconomySnapshot, PitSnapshot, PitTrial, TimingSnapshot, TimingTrial, HabituationSnapshot, HabituationTrial, PeriodicMinute, PeriodicSnapshot, AversiveMinute, AversiveSnapshot, AversiveTrial, ChoiceMinute, ChoiceSnapshot, DelayChoiceSnapshot, DelayChoiceTrial, MinuteRecord, OperantSnapshot, SessionSnapshot, ShapingMinute, ShapingSnapshot, TrialRecord } from '../engine';

export type Speed = 1 | 10 | 100;

export type ToWorker =
  | { type: 'load'; runs: { name: string; protocol: AnyProtocol }[]; seed: number }
  | { type: 'play'; speed: Speed }
  | { type: 'pause' }
  | { type: 'runToEnd' }
  /** Shaping: the student delivers a pellet to the rat of run `run`. */
  | { type: 'reinforce'; run: number };

export interface RunUpdate {
  name: string;
  snapshot: SessionSnapshot | OperantSnapshot | ShapingSnapshot | ChoiceSnapshot | DelayChoiceSnapshot | AversiveSnapshot | PeriodicSnapshot | HabituationSnapshot | TimingSnapshot | PitSnapshot | EconomySnapshot | DrinkSnapshot | GeneralizationSnapshot | DmtsSnapshot;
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
  /** Drinks (water bottle) completed since the previous update. */
  newDrinks: DrinkRecord[];
  /** Pigeon key components (generalization) completed since the previous update. */
  newKeyComponents: KeyComponentRecord[];
  /** Delayed matching-to-sample trials completed since the previous update. */
  newDmtsTrials: DmtsTrial[];
  /** Ticks of lever presses since the previous update (for the cumulative record). */
  newPresses: number[];
  /** Ticks of reinforcers since the previous update (operant sessions). */
  newReinforcers: number[];
}

export type FromWorker =
  | { type: 'update'; runs: RunUpdate[]; playing: boolean }
  | { type: 'error'; message: string };
