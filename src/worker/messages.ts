/** Message protocol between the UI thread and the simulation worker. */
import type { AnyProtocol, MinuteRecord, OperantSnapshot, SessionSnapshot, TrialRecord } from '../engine';

export type Speed = 1 | 10 | 100;

export type ToWorker =
  | { type: 'load'; runs: { name: string; protocol: AnyProtocol }[]; seed: number }
  | { type: 'play'; speed: Speed }
  | { type: 'pause' }
  | { type: 'runToEnd' };

export interface RunUpdate {
  name: string;
  snapshot: SessionSnapshot | OperantSnapshot;
  /** Pavlovian trials completed since the previous update. */
  newTrials: TrialRecord[];
  /** Operant minutes completed since the previous update. */
  newMinutes: MinuteRecord[];
  /** Ticks of lever presses since the previous update (for the cumulative record). */
  newPresses: number[];
  /** Ticks of reinforcers since the previous update (operant sessions). */
  newReinforcers: number[];
}

export type FromWorker =
  | { type: 'update'; runs: RunUpdate[]; playing: boolean }
  | { type: 'error'; message: string };
