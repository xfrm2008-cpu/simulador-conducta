/**
 * Unfinished experiments kept in the browser (localStorage), so a student
 * can close the page and continue later. Only the seed, the ticks reached
 * and the pellets given are stored: the worker replays the run, which the
 * deterministic engine rebuilds exactly. One entry per experiment.
 */
import type { ExperimentTemplate } from "../engine";
import type { RunProgress } from "../worker/messages";

export const PROGRESS_STORAGE_KEY = "simulador-conducta/en-curso";
/** Oldest entries are dropped beyond this, to keep storage small. */
export const MAX_SAVED = 12;

export interface SavedRun {
  /** Template id, or the lab's id for a free-lab experiment. */
  key: string;
  title: string;
  seed: number;
  /** Animals per group; absent in runs saved with one animal per group. */
  subjects?: number;
  progress: RunProgress;
  /** Simulated seconds reached by the furthest group, to show the student. */
  simSeconds: number;
  savedAt: number;
  /** Free lab only: the experiment as it was run. */
  lab?: ExperimentTemplate;
}

type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

function readAll(store: KeyValueStore): SavedRun[] {
  try {
    const parsed: unknown = JSON.parse(
      store.getItem(PROGRESS_STORAGE_KEY) ?? "[]",
    );
    return Array.isArray(parsed)
      ? (parsed as SavedRun[]).filter((s) => s && typeof s.key === "string")
      : [];
  } catch {
    return [];
  }
}

function writeAll(store: KeyValueStore, runs: SavedRun[]): void {
  try {
    store.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(runs));
  } catch {
    // Storage full or blocked (private mode): saving is a convenience only.
  }
}

export function findSaved(store: KeyValueStore, key: string): SavedRun | null {
  return readAll(store).find((s) => s.key === key) ?? null;
}

export function saveRun(store: KeyValueStore, run: SavedRun): void {
  const others = readAll(store).filter((s) => s.key !== run.key);
  writeAll(store, [run, ...others].slice(0, MAX_SAVED));
}

export function forgetRun(store: KeyValueStore, key: string): void {
  const all = readAll(store);
  const rest = all.filter((s) => s.key !== key);
  if (rest.length !== all.length) writeAll(store, rest);
}

/** Free-lab saves only apply if the lab still holds the same experiment. */
export function sameExperiment(
  a: ExperimentTemplate,
  b: ExperimentTemplate,
): boolean {
  return JSON.stringify(a.groups) === JSON.stringify(b.groups);
}

/** "12 min 30 s" style label for the simulated time reached. */
export function simTimeLabel(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return `${m} min ${s % 60} s`;
  return `${s} s`;
}
