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
  isRegulation,
  RegulationSession,
  isMaze,
  MazeSession,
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
  subjectProtocol,
  subjectSeed,
  type AnyProtocol,
} from '../engine';
import type { FromWorker, RunUpdate, Speed, SubjectUpdate, ToWorker } from './messages';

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

export type AnySession = PavlovianSession | OperantSession | ShapingSession | ChoiceSession | DelayChoiceSession | AversiveSession | PeriodicSession | HabituationSession | TimingSession | PitSession | EconomySession | DrinkSession | GeneralizationSession | DmtsSession | CategorySession | RegulationSession | MazeSession;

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
  if (isRegulation(protocol)) return new RegulationSession(protocol, seed);
  if (isMaze(protocol)) return new MazeSession(protocol, seed);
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
  for (let i = 0; i < maxTicks && !run.session.done; i++) if (stepAndHold(run)) return;
}

/** One tick, keeping its events for the next update. True if another phase began. */
function stepAndHold(run: Run): boolean {
  run.runner.stepOnce();
  const events: { type: string; tick?: number; phaseIndex?: number }[] = run.session.drainEvents();
  if (events.length === 0) return false;
  run.held.push(...events);
  const started = events.find((e) => e.type === 'phase_start' && (e.phaseIndex ?? 0) > 0);
  if (!started) return false;
  run.phaseIndex = started.phaseIndex ?? 0;
  run.phaseTick = started.tick ?? run.runner.steps;
  return true;
}

/** Wall-clock time between updates of the animals that are not in the box. */
const OTHERS_EVERY_MS = 600;
/** Longest stretch of computing before the host reports how far it is. */
const SLICE_MS = 100;

export class SimulationHost {
  /** Every animal, group by group: index = group × subjects + animal. */
  private runs: Run[] = [];
  private subjects = 1;
  /** Animal in the box of each group. */
  private watched: number[] = [];
  private sinceOthersMs = 0;
  /**
   * Work on whole groups (to the end, next phase, resume), one animal per
   * entry, done in slices by tick() so progress can be shown.
   */
  private jobs: (() => void)[] = [];
  private jobTotal = 0;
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
          this.jobs = [];
          this.playing = false;
          this.subjects = Math.max(1, Math.trunc(msg.subjects ?? 1));
          this.watched = msg.runs.map(() => 0);
          this.runs = msg.runs.flatMap((r, i) =>
            Array.from({ length: this.subjects }, (_, k) => {
              const seed = subjectSeed(groupSeed(msg.seed, i), k);
              const session = createSession(subjectProtocol(r.protocol, k, seed), seed, msg.growing ? groupSeed(msg.seed, i) ^ 0x1b56c4e9 : undefined);
              return { name: r.name, session, runner: new FixedStepRunner(session), sentPresses: 0, sentReinforcers: 0, pellets: [] as number[], held: [], phaseTick: 0, phaseIndex: 0 };
            }),
          );
          if (msg.resume) {
            const { steps, pellets } = msg.resume;
            this.forEveryAnimal((r, i) => replay(r, steps[i] ?? 0, pellets[i] ?? []));
          } else this.flush();
          break;
        case 'play':
          if (this.jobs.length > 0) break;
          this.speed = msg.speed;
          this.playing = true;
          break;
        case 'pause':
          this.playing = false;
          if (this.jobs.length === 0) this.flush();
          break;
        case 'watch':
          if (msg.run < this.watched.length && msg.subject >= 0 && msg.subject < this.subjects) {
            this.watched[msg.run] = msg.subject;
            if (this.jobs.length === 0) this.flush();
          }
          break;
        case 'reinforce': {
          // In a group the student trains animal 0; the automatic trainer has the others.
          const run = this.runs[msg.run * this.subjects];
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
          this.playing = false;
          this.forEveryAnimal((r) => r.runner.runToEnd());
          break;
        case 'skipTo':
          this.forEveryAnimal((r) => {
            while (!r.session.done && r.phaseIndex < msg.phase) skipToNextPhase(r);
            while (!r.session.done && r.phaseIndex === msg.phase && r.runner.steps - r.phaseTick < (msg.ticks ?? 0)) stepAndHold(r);
          });
          break;
        case 'nextPhase':
          this.forEveryAnimal((r) => skipToNextPhase(r));
          break;
      }
    } catch (err) {
      this.playing = false;
      this.emit({ type: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  }

  /** Fast work on every animal: at once with one per group, in slices (see tick) with several. */
  private forEveryAnimal(work: (r: Run, index: number) => void): void {
    if (this.jobs.length > 0) return;
    if (this.subjects === 1) {
      this.runs.forEach(work);
      this.finishJobs();
      return;
    }
    this.jobs = this.runs.map((r, i) => () => work(r, i));
    this.jobTotal = this.jobs.length;
    this.emit({ type: 'busy', share: 0, loadId: this.loadId });
  }

  private finishJobs(): void {
    if (this.runs.every((r) => r.session.done)) this.playing = false;
    this.flush();
  }

  /** Called periodically by the worker loop with the elapsed wall-clock time. */
  tick(wallDtMs: number): void {
    if (this.jobs.length > 0) {
      const start = performance.now();
      while (this.jobs.length > 0 && performance.now() - start < SLICE_MS) this.jobs.shift()!();
      if (this.jobs.length > 0) this.emit({ type: 'busy', share: 1 - this.jobs.length / this.jobTotal, loadId: this.loadId });
      else this.finishJobs();
      return;
    }
    if (!this.playing) return;
    for (const r of this.runs) r.runner.advance(wallDtMs, this.speed);
    if (this.runs.every((r) => r.session.done)) this.playing = false;
    this.sinceOthersMs += wallDtMs;
    this.flush(!this.playing || this.sinceOthersMs >= OTHERS_EVERY_MS);
  }

  /** News of the animal in each box and, if asked, of the rest of each group. */
  private flush(withOthers = true): void {
    const collect = (r: Run): RunUpdate => {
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
        newRegulationSessions: [],
        newMazeTrials: [],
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
        else if (e.type === 'regulation_session') update.newRegulationSessions.push(e.record);
        else if (e.type === 'maze_trial') update.newMazeTrials.push(e.record);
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
    };
    const others: SubjectUpdate[] = [];
    if (withOthers) {
      this.sinceOthersMs = 0;
      this.runs.forEach((r, i) => {
        const run = Math.floor(i / this.subjects);
        const subject = i % this.subjects;
        if (subject !== this.watched[run]) others.push({ run, subject, update: collect(r) });
      });
    }
    this.emit({
      type: 'update',
      runs: this.watched.map((k, g) => collect(this.runs[g * this.subjects + k] as Run)),
      watched: [...this.watched],
      others,
      playing: this.playing,
      progress: { steps: this.runs.map((r) => r.runner.steps), pellets: this.runs.map((r) => [...r.pellets]), phaseTick: this.runs.map((r) => r.phaseTick) },
      done: this.runs.length > 0 && this.runs.every((r) => r.session.done),
      loadId: this.loadId,
    });
  }
}
