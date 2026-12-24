/** Everything received so far from one animal; the charts and the CSV are made from it. */
import type { RunUpdate } from '../worker/messages';

type Lists = Omit<RunUpdate, 'name' | 'snapshot'>;

export class RunLog {
  snapshot?: RunUpdate['snapshot'];
  readonly trials: Lists['newTrials'] = [];
  readonly minutes: Lists['newMinutes'] = [];
  readonly shapingMinutes: Lists['newShapingMinutes'] = [];
  readonly choiceMinutes: Lists['newChoiceMinutes'] = [];
  readonly delayChoices: Lists['newDelayChoices'] = [];
  readonly aversiveTrials: Lists['newAversiveTrials'] = [];
  readonly aversiveMinutes: Lists['newAversiveMinutes'] = [];
  readonly periodicMinutes: Lists['newPeriodicMinutes'] = [];
  readonly habituationTrials: Lists['newHabituationTrials'] = [];
  readonly timingTrials: Lists['newTimingTrials'] = [];
  readonly pitTrials: Lists['newPitTrials'] = [];
  readonly economyDays: Lists['newEconomyDays'] = [];
  readonly regulationSessions: Lists['newRegulationSessions'] = [];
  readonly mazeTrials: Lists['newMazeTrials'] = [];
  readonly drinks: Lists['newDrinks'] = [];
  readonly keyComponents: Lists['newKeyComponents'] = [];
  readonly dmtsTrials: Lists['newDmtsTrials'] = [];
  readonly categoryTrials: Lists['newCategoryTrials'] = [];
  readonly presses: number[] = [];
  readonly reinforcers: number[] = [];

  add(run: RunUpdate): void {
    this.snapshot = run.snapshot;
    // One by one: a whole session in one update can be too long for push(...items).
    const append = <T>(list: T[], items: readonly T[]) => {
      for (const x of items) list.push(x);
    };
    append(this.trials, run.newTrials);
    append(this.minutes, run.newMinutes);
    append(this.shapingMinutes, run.newShapingMinutes);
    append(this.choiceMinutes, run.newChoiceMinutes);
    append(this.delayChoices, run.newDelayChoices);
    append(this.aversiveTrials, run.newAversiveTrials);
    append(this.aversiveMinutes, run.newAversiveMinutes);
    append(this.periodicMinutes, run.newPeriodicMinutes);
    append(this.habituationTrials, run.newHabituationTrials);
    append(this.timingTrials, run.newTimingTrials);
    append(this.pitTrials, run.newPitTrials);
    append(this.economyDays, run.newEconomyDays);
    append(this.regulationSessions, run.newRegulationSessions);
    append(this.mazeTrials, run.newMazeTrials);
    append(this.drinks, run.newDrinks);
    append(this.keyComponents, run.newKeyComponents);
    append(this.dmtsTrials, run.newDmtsTrials);
    append(this.categoryTrials, run.newCategoryTrials);
    append(this.presses, run.newPresses);
    append(this.reinforcers, run.newReinforcers);
  }
}
