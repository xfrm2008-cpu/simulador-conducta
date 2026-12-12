import { describe, expect, it } from "vitest";
import {
  findTemplate,
  FixedStepRunner,
  GeneralizationSession,
  type GeneralizationProtocol,
  type KeyComponentRecord,
} from "../src/engine";
import { keyComponentsTable } from "../src/engine/csv";
import { choiceFromTable } from "../src/ui/figures";
import { choicePairs, generalizationGradient } from "../src/ui/groupViews";

function run(groupIndex: number, seed: number): KeyComponentRecord[] {
  const p = findTemplate("transposicion")!.groups[groupIndex]!
    .protocol as GeneralizationProtocol;
  const s = new GeneralizationSession(p, seed);
  new FixedStepRunner(s).runToEnd();
  return s
    .drainEvents()
    .flatMap((e) => (e.type === "key_component" ? [e.record] : []));
}

/** % choices of the first key, pooled over seeds, keyed by pair label. */
function pooled(groupIndex: number): Record<string, number> {
  const all = [1, 2, 3, 4].flatMap((seed) => run(groupIndex, seed));
  return Object.fromEntries(choicePairs(all).map((p) => [p.label, p.pct]));
}

describe("transposition (Spence, fig. 8.13)", () => {
  const disc = pooled(0);
  const control = pooled(1);

  it("after discrimination the pigeon prefers the brighter S′ over the trained S+", () => {
    expect(disc["Brillo 6 frente a Brillo 4"]).toBeGreaterThan(95);
    expect(disc["Brillo 8 frente a Brillo 6"]).toBeGreaterThan(70);
    expect(control["Brillo 8 frente a Brillo 6"]).toBeLessThan(45);
  });

  it("transposition fails far from training: 8 beats 10", () => {
    expect(disc["Brillo 10 frente a Brillo 8"]).toBeLessThan(30);
  });

  it("choice trials stay out of the generalization gradient and are summarized by the CSV table", () => {
    const recs = run(0, 1);
    expect(generalizationGradient(recs).map((g) => g.value)).toEqual([
      2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ]);
    const table = keyComponentsTable(recs, "nivel");
    expect(table.columns).toContain("eligio");
    expect(choiceFromTable(table)).toEqual(
      choicePairs(recs).map(({ label, pct }) => ({ label, pct })),
    );
  });

  it("rejects choice tests with learning", () => {
    const p = structuredClone(
      findTemplate("transposicion")!.groups[0]!.protocol,
    ) as GeneralizationProtocol;
    p.phases[2]!.learning = true;
    expect(() => new GeneralizationSession(p, 1)).toThrow(/extinción/);
  });
});
