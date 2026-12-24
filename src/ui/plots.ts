/**
 * What a chart shows, as data. Every drawing function (chart.ts, bars.ts)
 * offers its arguments to the recorder first: while a recording is on, the
 * plot is kept instead of drawn. Groups of subjects use this to run the same
 * view once per animal and draw the average (see crowd.ts), so no chart needs
 * a second version for groups.
 */
import type { TrialRecord } from '../engine';

export interface CueSeries {
  cue: string;
  label: string;
  color: string;
}

export interface LineSeries {
  label: string;
  color: string;
  values: (number | null)[];
  /** Groups: standard error of each mean, drawn as a band. */
  sem?: (number | null)[];
  /** Groups: the line of each animal, drawn thin when asked for. */
  animals?: (number | null)[][];
}

export interface LineOptions {
  minPoints?: number;
  xTicks?: string[];
  /**
   * Phase (or session) of each point: draws a dashed line where it changes
   * and names each phase above the plot. Pass it only for designs with a
   * few phases of several points: with one point per phase (e.g. one per
   * day) the x axis already says it.
   */
  phases?: readonly string[];
  /** Write the name of each series inside the plot. */
  names?: boolean;
  /** Called with the series finally drawn (the means, in a group), e.g. to write a legend with numbers. */
  onDraw?: (series: readonly LineSeries[]) => void;
}

export interface RateMinute {
  presses: number;
  phaseIndex: number;
  phaseName?: string;
  sem?: number;
  /** Place and length (min), only when a change of phase cut some minute short. */
  start?: number;
  length?: number;
}

export interface ScatterPoint {
  x: number;
  y: number;
  color: string;
  label: string;
  /** Groups: the point of each animal. */
  animals?: { x: number; y: number }[];
}

export interface ScatterOptions {
  /** Fixed axis maxima (e.g. 100 for percentages); otherwise they follow the data. */
  xMax?: number;
  yMax?: number;
  /** Called with the points finally drawn (the means, in a group). */
  onDraw?: (points: readonly ScatterPoint[]) => void;
}

export interface BarRow {
  label: string;
  /** null = no data yet. */
  value: number | null;
  color?: string;
  opacity?: number;
  title?: string;
  /** Groups: standard error and the value of each animal. */
  sem?: number;
  animals?: number[];
}

export interface BarOptions {
  /** Value of a full bar, from the rows drawn. */
  max: (rows: readonly BarRow[]) => number;
  format: (v: number) => string;
  /** Text when there are no rows. */
  empty?: string;
  /** Colour of what is left of the track (two-part bars). */
  restColor?: string;
  /** Short labels: a narrow label column. */
  narrow?: boolean;
}

/** Standard error by trial and cue, for the charts drawn from trial records. */
export type TrialSpread = (Record<string, number> | undefined)[];

export type Plot =
  | { kind: 'lines'; target: HTMLElement; series: LineSeries[]; xLabel: string; yMaxMin: number; yFormat: (v: number) => string; opts: LineOptions }
  | { kind: 'strength'; target: HTMLElement; records: readonly TrialRecord[]; series: CueSeries[]; spread?: TrialSpread; animals?: readonly (readonly TrialRecord[])[] }
  | { kind: 'suppression'; target: HTMLElement; records: readonly TrialRecord[]; color: string; series: readonly CueSeries[]; spread?: (number | undefined)[]; animals?: readonly (readonly TrialRecord[])[] }
  | { kind: 'rate'; target: HTMLElement; minutes: readonly RateMinute[]; totalMinutes: number; colors: readonly string[] }
  | { kind: 'distribution'; target: HTMLElement; current: readonly number[]; initial: readonly number[]; labels: readonly string[]; color: string; criterion: number | null }
  | { kind: 'scatter'; target: HTMLElement; points: ScatterPoint[]; curve: ((points: readonly ScatterPoint[]) => ((x: number) => number) | null) | null; xLabel: string; yLabel: string; opts: ScatterOptions }
  | { kind: 'bars'; target: HTMLElement; rows: BarRow[]; opts: BarOptions }
  /** Cumulative records are one animal's by definition, so they are never averaged: `draw` repeats the call. */
  | { kind: 'single'; target: HTMLElement; draw: () => void };

let tape: Plot[] | null = null;

/** Keeps the plot and returns true while a recording is on. */
export function recorded(plot: Plot): boolean {
  if (!tape) return false;
  tape.push(plot);
  return true;
}

/** Runs `draw` and returns the plots it would have drawn. */
export function record(draw: () => void): Plot[] {
  const outer = tape;
  const mine: Plot[] = [];
  tape = mine;
  try {
    draw();
  } finally {
    tape = outer;
  }
  return mine;
}
