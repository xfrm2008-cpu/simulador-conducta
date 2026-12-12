/**
 * Actions and habits (Bouton, 2016, ch. 10, pp. 446-461).
 *
 * An operant response has two sources: a goal-directed action, which depends
 * on the R-O association and on how much the rat values O now, and an S-R
 * habit, which does not consult the value of O. The habit's share grows with
 * training, measured in reinforcers earned:
 *   h = HABIT_MAX · (1 − exp(−n / HABIT_SCALE)).
 * When the outcome's value drops to v (devaluation by pairing with illness),
 * the response keeps the fraction (1 − h) · v + h of its strength. With little
 * training it is suppressed (Colwill & Rescorla, 1985; fig. 10.17); after
 * extensive training it is almost insensitive (Holland, 2004; fig. 10.23).
 *
 * Parameters and sources: docs/parametros.md.
 */

/** Largest share of the response that can become habit. */
export const HABIT_MAX = 0.9;
/** Reinforcers at which the habit share reaches 63 % of its maximum. */
export const HABIT_SCALE = 300;

/** Habit share after `reinforcers` reinforced responses. */
export function habitShare(reinforcers: number): number {
  return HABIT_MAX * (1 - Math.exp(-Math.max(0, reinforcers) / HABIT_SCALE));
}

/** Fraction of its strength a response keeps when its outcome is worth `value` (0..1). */
export function actionValueFactor(value: number, reinforcers: number): number {
  const h = habitShare(reinforcers);
  return (1 - h) * value + h;
}
