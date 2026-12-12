import { describe, expect, it } from "vitest";
import { findTemplate } from "../src/engine/templates";
import { PavlovianSession } from "../src/engine/pavlovianSession";
import { trialsTable } from "../src/engine/csv";
import {
  validateProtocol,
  type PavlovianProtocol,
} from "../src/engine/protocol";

function run(group: string, seed = 1) {
  const g = findTemplate("sistemas-conducta-duracion")!.groups.find(
    (x) => x.name === group,
  )!;
  const s = new PavlovianSession(g.protocol as PavlovianProtocol, seed);
  while (!s.done) s.step();
  return s;
}

/** Focal and general search per minute of CS (CS minus pre-CS), over the last 10 trials. */
function rates(group: string, seed = 1) {
  const rows = run(group, seed)
    .trialLog.filter((r) => r.csCrossings !== undefined)
    .slice(-10);
  const minutes = rows.reduce((a, r) => a + r.csDurationS! / 60, 0);
  return {
    focal:
      rows.reduce((a, r) => a + r.csEntries! - r.preCsEntries!, 0) / minutes,
    general:
      rows.reduce((a, r) => a + r.csCrossings! - r.preCsCrossings!, 0) /
      minutes,
  };
}

describe("behavior systems (Bouton, 2016, fig. 5.19)", () => {
  it("a short food CS evokes focal search and a long one general search", () => {
    for (const seed of [1, 2, 3]) {
      const short = rates("EC corto (10 s)", seed);
      const long = rates("EC largo (2 min)", seed);
      const unpaired = rates("EC largo, no emparejado", seed);
      expect(short.focal).toBeGreaterThan(long.focal * 3);
      expect(long.general).toBeGreaterThan(short.general + 3);
      expect(Math.abs(unpaired.focal)).toBeLessThan(2);
      expect(Math.abs(unpaired.general)).toBeLessThan(1);
    }
  });

  it("the associative strength is the same for short and long CSs: only the form of the response changes", () => {
    const v = (g: string) => run(g).trialLog.at(-1)!.prediction;
    expect(v("EC largo (2 min)")).toBeCloseTo(v("EC corto (10 s)"), 10);
  });

  it("exports crossings and CS duration to CSV", () => {
    const s = run("EC largo (2 min)");
    const table = trialsTable(s.trialLog);
    expect(table.columns).toContain("recorridos_EC");
    expect(table.columns).toContain("duracion_EC_s");
  });

  it("needs goal tracking, and leaves protocols without it unchanged", () => {
    const p = structuredClone(
      findTemplate("sistemas-conducta-duracion")!.groups[0]!.protocol,
    ) as PavlovianProtocol;
    const plain = structuredClone(p);
    delete plain.behaviorSystem;
    const a = new PavlovianSession(plain, 7);
    while (!a.done) a.step();
    expect(a.trialLog[0]!.csCrossings).toBeUndefined();
    delete p.goalTracking;
    expect(() => validateProtocol(p)).toThrow(/entrada al comedero/);
  });
});
