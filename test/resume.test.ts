import { describe, expect, it } from "vitest";
import { findTemplate } from "../src/engine";
import {
  forgetRun,
  findSaved,
  MAX_SAVED,
  saveRun,
  simTimeLabel,
  type SavedRun,
} from "../src/ui/progressStore";
import type { FromWorker, RunProgress } from "../src/worker/messages";
import { SimulationHost } from "../src/worker/simulationHost";

function runsOf(id: string) {
  return findTemplate(id)!.groups.map((g) => ({
    name: g.name,
    protocol: g.protocol,
  }));
}

/** Everything the UI received, per group, as one comparable value. */
function history(msgs: FromWorker[], groups: number) {
  return Array.from({ length: groups }, (_, i) => {
    const ups = msgs.flatMap((m) => (m.type === "update" ? [m.runs[i]!] : []));
    return {
      trials: ups.flatMap((u) => u.newTrials),
      minutes: ups.flatMap((u) => u.newMinutes),
      shaping: ups.flatMap((u) => u.newShapingMinutes),
      presses: ups.flatMap((u) => u.newPresses),
      reinforcers: ups.flatMap((u) => u.newReinforcers),
    };
  });
}

function lastProgress(msgs: FromWorker[]): RunProgress {
  const last = msgs.filter((m) => m.type === "update").at(-1)!;
  return (last as Extract<FromWorker, { type: "update" }>).progress;
}

describe("saving and resuming an unfinished experiment", () => {
  it("a resumed run continues exactly like one that was never interrupted", () => {
    const runs = runsOf("bloqueo-kamin");
    const straight: FromWorker[] = [];
    const a = new SimulationHost((m) => straight.push(m));
    a.handle({ type: "load", runs, seed: 7 });
    a.handle({ type: "runToEnd" });

    const before: FromWorker[] = [];
    const b = new SimulationHost((m) => before.push(m));
    b.handle({ type: "load", runs, seed: 7 });
    b.handle({ type: "play", speed: 100 });
    for (let i = 0; i < 40; i++) b.tick(250);
    const saved = lastProgress(before);
    expect(saved.steps[0]).toBeGreaterThan(0);

    const after: FromWorker[] = [];
    const c = new SimulationHost((m) => after.push(m));
    c.handle({ type: "load", runs, seed: 7, resume: saved });
    expect(lastProgress(after).steps).toEqual(saved.steps);
    c.handle({ type: "runToEnd" });
    expect(history(after, runs.length)).toEqual(history(straight, runs.length));
  });

  it("replays the pellets the student gave during shaping", () => {
    const runs = runsOf("moldeamiento");
    const first: FromWorker[] = [];
    const a = new SimulationHost((m) => first.push(m));
    a.handle({ type: "load", runs, seed: 3 });
    a.handle({ type: "play", speed: 10 });
    for (let i = 0; i < 30; i++) {
      a.tick(200);
      if (i % 7 === 3) a.handle({ type: "reinforce", run: 0 });
    }
    a.handle({ type: "pause" });
    a.handle({ type: "reinforce", run: 0 });
    const saved = lastProgress(first);
    expect(saved.pellets[0]!.length).toBe(5);

    const resumed: FromWorker[] = [];
    const b = new SimulationHost((m) => resumed.push(m));
    b.handle({ type: "load", runs, seed: 3, resume: saved });
    const snap = (msgs: FromWorker[]) => {
      const last = msgs.filter((m) => m.type === "update").at(-1) as Extract<FromWorker, { type: "update" }>;
      return last.runs.map((r) => r.snapshot);
    };
    expect(snap(resumed)).toEqual(snap(first));
    expect(history(resumed, runs.length)).toEqual(history(first, runs.length));
    expect(lastProgress(resumed)).toEqual(saved);
  });

  it("stores one entry per experiment and keeps the most recent ones", () => {
    const data = new Map<string, string>();
    const store = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    };
    const entry = (key: string, t: number): SavedRun => ({
      key,
      title: key,
      seed: 1,
      progress: { steps: [t], pellets: [[]] },
      simSeconds: t,
      savedAt: t,
    });
    saveRun(store, entry("a", 1));
    saveRun(store, entry("a", 2));
    expect(findSaved(store, "a")!.savedAt).toBe(2);
    for (let i = 0; i < MAX_SAVED + 3; i++) saveRun(store, entry(`x${i}`, i));
    expect(findSaved(store, "a")).toBeNull();
    expect(findSaved(store, `x${MAX_SAVED + 2}`)).not.toBeNull();
    forgetRun(store, `x${MAX_SAVED + 2}`);
    expect(findSaved(store, `x${MAX_SAVED + 2}`)).toBeNull();
    data.set("simulador-conducta/en-curso", "{roto");
    expect(findSaved(store, "a")).toBeNull();
  });

  it("labels the simulated time in a friendly way", () => {
    expect(simTimeLabel(42)).toBe("42 s");
    expect(simTimeLabel(750)).toBe("12 min 30 s");
    expect(simTimeLabel(7300)).toBe("2 h 1 min");
  });
});
