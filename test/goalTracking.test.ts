import { describe, expect, it } from "vitest";
import { findTemplate } from "../src/engine/templates";
import {
  PavlovianSession,
  type TrialRecord,
} from "../src/engine/pavlovianSession";
import {
  validateProtocol,
  type PavlovianProtocol,
} from "../src/engine/protocol";
import { trialsTable } from "../src/engine/csv";

function run(name: string, seed = 2): PavlovianSession {
  const g = findTemplate("entrada-comedero")!.groups.find(
    (x) => x.name === name,
  )!;
  const s = new PavlovianSession(g.protocol as PavlovianProtocol, seed);
  while (!s.done) s.step();
  return s;
}

const mean = (rows: readonly TrialRecord[], f: (r: TrialRecord) => number) =>
  rows.reduce((a, r) => a + f(r), 0) / rows.length;

describe("conditioned food-cup entry (Bouton, 2016, fig. 3.8)", () => {
  it("entries during the CS grow above the pre-CS baseline with pairings and fall in extinction", () => {
    const log = run("Tono-comida").trialLog.filter(
      (r) => r.csEntries !== undefined,
    );
    const acq = log.filter((r) => r.phaseName === "Adquisición");
    const first = acq.slice(0, 10);
    const late = acq.slice(-30);
    const ext = log.filter((r) => r.phaseName === "Extinción").slice(-10);
    expect(mean(late, (r) => r.csEntries!)).toBeGreaterThan(
      2 * mean(first, (r) => r.csEntries!),
    );
    expect(mean(late, (r) => r.csEntries!)).toBeGreaterThan(
      2 * mean(late, (r) => r.preCsEntries!),
    );
    expect(mean(ext, (r) => r.csEntries!)).toBeLessThan(
      0.5 * mean(late, (r) => r.csEntries!),
    );
  });

  it("an unpaired tone does not raise entries over the pre-CS period", () => {
    const acq = run("No emparejado")
      .trialLog.filter(
        (r) => r.csEntries !== undefined && r.phaseName === "Adquisición",
      )
      .slice(-50);
    expect(mean(acq, (r) => r.csEntries!)).toBeLessThanOrEqual(
      mean(acq, (r) => r.preCsEntries!),
    );
  });

  it("shows food instead of shock and the rat at the food cup", () => {
    const g = findTemplate("entrada-comedero")!.groups[0]!;
    const s = new PavlovianSession(g.protocol as PavlovianProtocol, 1);
    let shock = false;
    let eat = false;
    let cup = false;
    while (!s.done) {
      s.step();
      const snap = s.snapshot();
      expect(snap.usKind).toBe("food");
      if (snap.usOn) shock = true;
      if (snap.rat.activity === "eat") eat = true;
      if (snap.rat.activity === "feeder") cup = true;
      if (snap.rat.activity === "freeze")
        throw new Error("an appetitive CS should not cause freezing");
    }
    expect(shock).toBe(false);
    expect(eat && cup).toBe(true);
  });

  it("exports the entries, is deterministic, and rejects a lever baseline at the same time", () => {
    const a = run("Tono-comida", 5).trialLog.map((r) => r.csEntries);
    const b = run("Tono-comida", 5).trialLog.map((r) => r.csEntries);
    expect(a).toEqual(b);
    expect(trialsTable(run("Tono-comida").trialLog).columns).toContain(
      "entradas_comedero_EC",
    );
    const p = structuredClone(
      findTemplate("entrada-comedero")!.groups[0]!.protocol,
    ) as PavlovianProtocol;
    p.baseline = {
      pressRatePerMin: 15,
      viMeanS: 60,
      eatDurationS: 3,
      fearGain: 1,
    };
    expect(() => validateProtocol(p)).toThrow(/línea base/);
  });
});
