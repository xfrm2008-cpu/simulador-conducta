/** Message protocol between the UI thread and the simulation worker. */
import type { PavlovianProtocol, SessionSnapshot, TrialRecord } from '../engine';

export type Speed = 1 | 10 | 100;

export type ToWorker =
  | { type: 'load'; runs: { name: string; protocol: PavlovianProtocol }[]; seed: number }
  | { type: 'play'; speed: Speed }
  | { type: 'pause' }
  | { type: 'runToEnd' };

export interface RunUpdate {
  name: string;
  snapshot: SessionSnapshot;
  /** Trials completed since the previous update. */
  newTrials: TrialRecord[];
}

export type FromWorker =
  | { type: 'update'; runs: RunUpdate[]; playing: boolean }
  | { type: 'error'; message: string };
