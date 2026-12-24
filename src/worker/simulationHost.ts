/**
 * Owns the running sessions and turns wall-clock time into fixed ticks.
 * Kept free of `self`/`postMessage` so it can be unit-tested under Node.
 */
import {
  AversiveSession,
  ChoiceSession,
  DelayChoiceSession,
  FixedStepRunner,
  isAversive,
  isPeriodic,
  isHabituation,
  isTiming,
  TimingSession,
  isPit,
  PitSession,
  isEconomy,
  EconomySession,
  isDrink,
  DrinkSession,
  isGeneralization,
  GeneralizationSession,
  isDmts,
  isCategory,
  CategorySession,
  DmtsSession,
  HabituationSession,
  PeriodicSession,
  isChoice,
  isDelayChoice,
  isOperant,
  isShaping,
  OperantSession,
  PavlovianSession,
  ShapingSession,
  type AnyProtocol,
} from '../engine';
import type { FromWorker, RunUpdate, Speed, ToWorker } from './messages';

interface Run {
  name: string;
  session: AnySession;
  runner: FixedStepRunner;
  /** How many presses / reinforcers were already sent to the UI. */
  sentPresses: number;
  sentReinforcers: number;
  /** Ticks at which the student gave a pellet (shaping), for saving. */
  pellets: number[];
  /** Events drained while skipping to the next phase, not yet sent to the UI. */
  held: { type: string }[];
  /** Tick at which the current phase began, and its index. */
  phaseTick: number;
  phaseIndex: number;
}

export type AnySession = PavlovianSession | OperantSession | ShapingSession | ChoiceSession | DelayChoiceSession | AversiveSession | PeriodicSession | HabituationSession | TimingSession | PitSession | EconomySession | DrinkSession | GeneralizationSession | DmtsSession | CategorySession;

/** `scheduleSeed`: see the sessions that take it (the manual lab adds phases as it goes). */
export function createSession(protocol: AnyProtocol, seed: number, scheduleSeed?: number): AnySession {
  if (isOperant(protocol)) return new OperantSession(protocol, seed);
  if (isShaping(protocol)) return new ShapingSession(protocol, seed);
  if (isChoice(protocol)) return new ChoiceSession(protocol, seed);
  if (isDelayChoice(protocol)) return new DelayChoiceSession(protocol, seed);
  if (isAversive(protocol)) return new AversiveSession(protocol, seed);
  if (isPeriodic(protocol)) return new PeriodicSession(protocol, seed);
  if (isHabituation(protocol)) return new HabituationSession(protocol, seed);
  if (isTiming(protocol)) return new TimingSession(protocol, seed, scheduleSeed);
  if (isPit(protocol)) return new PitSession(protocol, seed);
  if (isEconomy(protocol)) return new EconomySession(protocol, seed);
  if (isDrink(protocol)) return new DrinkSession(protocol, seed);
  if (isGeneralization(protocol)) return new GeneralizationSession(protocol, seed, scheduleSeed);
  if (isDmts(protocol)) return new DmtsSession(protocol, seed);
  if (isCategory(protocol)) return new CategorySession(protocol, seed, scheduleSeed);
  return new PavlovianSession(protocol, seed);
}

/** Derive a distinct but reproducible seed for each group of an experiment. */
export function groupSeed(seed: number, groupIndex: number): number {
  return (Math.trunc(seed) + Math.imul(groupIndex, 0x9e3779b1)) | 0;
}

/** Re-run a group up to a saved tick, giving the saved pellets at the same ticks. */
function replay(run: Run, steps: number, pellets: readonly number[]): void {
  const queue = [...pellets].sort((a, b) => a - b);
  let next = 0;
  const give = () => {
    while (next < queue.length && queue[next]! <= run.runner.steps) {
      if (run.session instanceof ShapingSession) {
        run.session.deliverPellet();
        run.pellets.push(queue[next]!);
      }
      next++;
    }
  };
  while (run.runner.steps < steps && !run.session.done) {
    give();
    run.runner.stepOnce();
  }
  give();
}

/**
 * Fast-forward a group until its next phase begins (or the session ends). The simulation is not
 * shortened: every tick still runs, so the data are the same as watching the whole phase.
 */
export function skipToNextPhase(run: Run, maxTicks = 50_000_000): void {
  for (let i = 0; i < maxTicks && !run.session.done; i++) {
    run.runner.stepOnce();
    const events: { type: string; phaseIndex?: number }[] = run.session.drainEvents();
    if (events.length === 0) continue;
    run.held.push(...events);
    const started = events.find((e) => e.type === 'phase_start' && (e.phaseIndex ?? 0) > 0);
    if (started) {
      run.phaseIndex = started.phaseIndex ?? 0;
      return;
    }
  }
}

export class SimulationHost {
  private runs: Run[] = [];
  private speed: Speed = 1;
  /** Echoed in updates so the UI can ignore ones from a previous experiment. */
  private loadId = 0;
  playing = false;

  constructor(private readonly emit: (msg: FromWorker) => void) {}

  handle(msg: ToWorker): void {
    try {
      switch (msg.type) {
        case 'load':
          this.loadId = msg.loadId ?? 0;
          this.runs = msg.runs.map((r, i) => {
            const session = createSession(r.protocol, groupSeed(msg.seed, i), msg.growing ? groupSeed(msg.seed, i) ^ 0x1b56c4e9 : undefined);
            return { name: r.name, session, runner: new FixedStepRunner(session), sentPresses: 0, sentReinforcers: 0, pellets: [] as number[], held: [], phaseTick: 0, phaseIndex: 0 };
          });
          if (msg.resume) this.runs.forEach((r, i) => replay(r, msg.resume!.steps[i] ?? 0, msg.resume!.pellets[i] ?? []));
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
        case 'reinforce': {
          const run = this.runs[msg.run];
          if (run?.session instanceof ShapingSession) {
            run.pellets.push(run.runner.steps);
            run.session.deliverPellet();
            // While paused, apply the pellet at once so the student sees it.
            if (!this.playing) {
              run.runner.stepOnce();
              this.flush();
            }
          }
          break;
        }
        case 'runToEnd':
          for (const r of this.runs) r.runner.runToEnd();
          this.playing = false;
          this.flush();
          break;
        case 'skipTo':
          for (const r of this.runs) while (!r.session.done && r.phaseIndex < msg.phase) skipToNextPhase(r);
          this.flush();
          break;
        case 'nextPhase':
          for (const r of this.runs) skipToNextPhase(r);
          if (this.runs.every((r) => r.session.done)) this.playing = false;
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
      const update: RunUpdate = {
        name: r.name,
        snapshot: r.session.snapshot(),
        newTrials: [],
        newMinutes: [],
        newShapingMinutes: [],
        newChoiceMinutes: [],
        newDelayChoices: [],
        newAversiveTrials: [],
        newAversiveMinutes: [],
        newPeriodicMinutes: [],
        newHabituationTrials: [],
        newTimingTrials: [],
        newPitTrials: [],
        newEconomyDays: [],
        newDrinks: [],
        newKeyComponents: [],
        newDmtsTrials: [],
        newCategoryTrials: [],
        newPresses: r.session.pressTicks.slice(r.sentPresses),
        newReinforcers: [],
      };
      r.sentPresses += update.newPresses.length;
      const events = [...(r.held as ReturnType<typeof r.session.drainEvents>), ...r.session.drainEvents()];
      r.held = [];
      for (const e of events) {
        if (e.type === 'phase_start') {
          r.phaseTick = e.tick;
          r.phaseIndex = e.phaseIndex;
        }
        if (e.type === 'trial_end') update.newTrials.push(e.record);
        else if (e.type === 'choice_trial') update.newDelayChoices.push(e.record);
        else if (e.type === 'aversive_trial') update.newAversiveTrials.push(e.record);
        else if (e.type === 'aversive_minute') update.newAversiveMinutes.push(e.record);
        else if (e.type === 'periodic_minute') update.newPeriodicMinutes.push(e.record);
        else if (e.type === 'habituation_trial') update.newHabituationTrials.push(e.record);
        else if (e.type === 'timing_trial') update.newTimingTrials.push(e.record);
        else if (e.type === 'pit_trial') update.newPitTrials.push(e.record);
        else if (e.type === 'economy_day') update.newEconomyDays.push(e.record);
        else if (e.type === 'drink_record') update.newDrinks.push(e.record);
        else if (e.type === 'key_component') update.newKeyComponents.push(e.record);
        else if (e.type === 'dmts_trial') update.newDmtsTrials.push(e.record);
        else if (e.type === 'category_trial') update.newCategoryTrials.push(e.record);
        else if (e.type === 'minute') {
          if ('bouts' in e.record) update.newShapingMinutes.push(e.record);
          else if ('pressesBySide' in e.record) update.newChoiceMinutes.push(e.record);
          else update.newMinutes.push(e.record);
        }
      }
      if (!(r.session instanceof PavlovianSession)) {
        update.newReinforcers = r.session.reinforcerTicks.slice(r.sentReinforcers);
        r.sentReinforcers += update.newReinforcers.length;
      }
      return update;
    });
    this.emit({
      type: 'update',
      runs,
      playing: this.playing,
      progress: { steps: this.runs.map((r) => r.runner.steps), pellets: this.runs.map((r) => [...r.pellets]), phaseTick: this.runs.map((r) => r.phaseTick) },
      done: this.runs.length > 0 && this.runs.every((r) => r.session.done),
      loadId: this.loadId,
    });
  }
}
