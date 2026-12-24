/**
 * Runs a live practice session (engine/manualSession.ts) and applies what the
 * student does at once. Free of `self`/`postMessage`, like SimulationHost.
 *
 * With several subjects, the first one is the animal on the screen and the
 * rest receive exactly the same events at the same moments.
 */
import { FixedStepRunner, individualTraits, scaled, subjectProtocol, subjectSeed } from '../engine';
import { MANUAL_STIMULI, ManualSession, type ManualAction, type ManualConfig, type ManualEvent, type ManualSnapshot, type ManualTrial } from '../engine/manualSession';
import type { SessionSnapshot } from '../engine';
import type { Speed } from './messages';
import { groupSeed } from './simulationHost';

export type ToManual =
  | { type: 'load'; config: ManualConfig; seed: number; subjects?: number; loadId: number }
  | { type: 'act'; action: ManualAction }
  | { type: 'play'; speed: Speed }
  | { type: 'pause' }
  /** Run the automatic trials to the end without watching them. */
  | { type: 'finishProgram' };

export interface ManualUpdate {
  type: 'update';
  loadId: number;
  playing: boolean;
  snapshot: ManualSnapshot;
  /** The same state in the format of the programmed Pavlovian sessions. */
  session: SessionSnapshot;
  events: ManualEvent[];
  trials: ManualTrial[];
  /** Trials of the other subjects, one list per subject. */
  others: ManualTrial[][];
}
export type FromManual = ManualUpdate | { type: 'error'; message: string };

/** After the automatic trials, time for the last one to be closed and recorded (s). */
const SETTLE_TICKS = 20 * 120;

/** Animal `k` of the group: the first one is exactly the animal of the single-subject mode (population.ts). */
function animal(config: ManualConfig, seed: number, k: number): ManualSession {
  const own = subjectSeed(seed, k);
  if (k === 0) return new ManualSession(config, own);
  const traits = individualTraits(own);
  const { protocol } = config;
  const alpha = protocol ? { ...config.alpha } : { ...Object.fromEntries(MANUAL_STIMULI[config.animal].map((s) => [s.id, s.alpha])), ...config.alpha };
  for (const id of Object.keys(alpha)) alpha[id] = scaled(alpha[id] as number, traits.learning);
  return new ManualSession({ ...config, alpha, activity: traits.activity, ...(protocol ? { protocol: subjectProtocol(protocol, k, own) } : {}) }, own);
}

export class ManualHost {
  private sessions: ManualSession[] = [];
  private runners: FixedStepRunner[] = [];
  private speed: Speed = 1;
  private loadId = 0;
  playing = false;

  constructor(private readonly emit: (m: FromManual) => void) {}

  handle(m: ToManual): void {
    try {
      switch (m.type) {
        case 'load':
          this.loadId = m.loadId;
          this.sessions = Array.from({ length: Math.max(1, m.subjects ?? 1) }, (_, k) => animal(m.config, groupSeed(m.seed, 0), k));
          this.runners = this.sessions.map((s) => new FixedStepRunner(s));
          this.playing = false;
          break;
        case 'act':
          for (const s of this.sessions) s.act(m.action);
          break;
        case 'play':
          this.speed = m.speed;
          this.playing = true;
          return;
        case 'pause':
          this.playing = false;
          break;
        case 'finishProgram':
          for (const [i, s] of this.sessions.entries()) {
            const run = this.runners[i] as FixedStepRunner;
            while (s.busy && !s.done) run.stepOnce();
            for (let k = 0; k < SETTLE_TICKS && s.inTrial && !s.done; k++) run.stepOnce();
          }
          break;
      }
      this.flush();
    } catch (err) {
      this.playing = false;
      this.emit({ type: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  }

  tick(wallDtMs: number): void {
    if (!this.playing) return;
    for (const r of this.runners) r.advance(wallDtMs, this.speed);
    if (this.sessions[0]?.done) this.playing = false;
    this.flush();
  }

  private flush(): void {
    const [first, ...rest] = this.sessions;
    if (!first) return;
    for (const s of rest) s.drainEvents();
    this.emit({
      type: 'update',
      loadId: this.loadId,
      playing: this.playing,
      snapshot: first.snapshot(),
      session: first.sessionSnapshot(),
      events: first.drainEvents(),
      trials: first.drainTrials(),
      others: rest.map((s) => s.drainTrials()),
    });
  }
}
