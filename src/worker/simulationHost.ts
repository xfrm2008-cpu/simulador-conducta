/**
 * Owns the running sessions and turns wall-clock time into fixed ticks.
 * Kept free of `self`/`postMessage` so it can be unit-tested under Node.
 */
import { FixedStepRunner, PavlovianSession } from '../engine';
import type { FromWorker, RunUpdate, Speed, ToWorker } from './messages';

interface Run {
  name: string;
  session: PavlovianSession;
  runner: FixedStepRunner;
}

/** Derive a distinct but reproducible seed for each group of an experiment. */
export function groupSeed(seed: number, groupIndex: number): number {
  return (Math.trunc(seed) + Math.imul(groupIndex, 0x9e3779b1)) | 0;
}

export class SimulationHost {
  private runs: Run[] = [];
  private speed: Speed = 1;
  playing = false;

  constructor(private readonly emit: (msg: FromWorker) => void) {}

  handle(msg: ToWorker): void {
    try {
      switch (msg.type) {
        case 'load':
          this.runs = msg.runs.map((r, i) => {
            const session = new PavlovianSession(r.protocol, groupSeed(msg.seed, i));
            return { name: r.name, session, runner: new FixedStepRunner(session) };
          });
          this.playing = false;
          this.flush();
          break;
        case 'play':
          this.speed = msg.speed;
          this.playing = true;
          break;
        case 'pause':
          this.playing = false;
          this.flush();
          break;
        case 'runToEnd':
          for (const r of this.runs) r.runner.runToEnd();
          this.playing = false;
          this.flush();
          break;
      }
    } catch (err) {
      this.playing = false;
      this.emit({ type: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  }

  /** Called periodically by the worker loop with the elapsed wall-clock time. */
  tick(wallDtMs: number): void {
    if (!this.playing) return;
    for (const r of this.runs) r.runner.advance(wallDtMs, this.speed);
    if (this.runs.every((r) => r.session.done)) this.playing = false;
    this.flush();
  }

  private flush(): void {
    const runs: RunUpdate[] = this.runs.map((r) => {
      const newTrials = r.session
        .drainEvents()
        .flatMap((e) => (e.type === 'trial_end' ? [e.record] : []));
      return { name: r.name, snapshot: r.session.snapshot(), newTrials };
    });
    this.emit({ type: 'update', runs, playing: this.playing });
  }
}
