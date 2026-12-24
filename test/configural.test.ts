import { describe, expect, it } from "vitest";
import { findTemplate } from "../src/engine/templates";
import { PavlovianSession } from "../src/engine/pavlovianSession";
import {
  validateProtocol,
  type PavlovianProtocol,
} from "../src/engine/protocol";
import { ElementModel, PearceModel } from "../src/engine/configuralModel";

const SETUP = {
  alpha: { A: 0.3, B: 0.3, C: 0.3 },
  betaReinforced: 0.5,
  betaNonreinforced: 0.5,
  contextAlpha: null,
};

/** Test responses by trial label (without the trailing −). */
function tests(id: string, group: string, seed = 1): Record<string, number> {
  const g = findTemplate(id)!.groups.find((x) => x.name === group)!;
  const s = new PavlovianSession(g.protocol as PavlovianProtocol, seed);
  while (!s.done) s.step();
  const out: Record<string, number> = {};
  for (const r of s.trialLog.filter((x) => x.phaseName === "Prueba"))
    out[r.label.replace(/[−+]$/, "")] = r.prediction;
  return out;
}

describe("compound models", () => {
  it("Pearce: similarity is the product of the shared proportions", () => {
    const m = new PearceModel(SETUP);
    for (let i = 0; i < 200; i++) m.trial(["A"], 1);
    expect(m.predict(["A"])).toBeCloseTo(1, 3);
    expect(m.predict(["A", "B"])).toBeCloseTo(0.5, 3);
    expect(m.predict(["A", "B", "C"])).toBeCloseTo(1 / 3, 3);
  });

  it("unique cue and replaced elements add their own elements to compounds", () => {
    expect(
      new ElementModel(SETUP, "unique-cue")
        .elements(["B", "A"])
        .map((e) => e.id),
    ).toEqual(["A", "B", "*A+B"]);
    const replaced = new ElementModel(SETUP, "replaced", 0.2).elements([
      "A",
      "B",
    ]);
    // Each node's elements add up to 1, and A keeps 80 % of them when B joins it.
    const total = (id: string) =>
      replaced
        .filter((e) => e.id.startsWith(id))
        .reduce((a, e) => a + e.x, 0);
    expect(total("A")).toBeCloseTo(1, 10);
    expect(total("B")).toBeCloseTo(1, 10);
    const alone = new Set(
      new ElementModel(SETUP, "replaced", 0.2).elements(["A"]).map((e) => e.id),
    );
    const shared = replaced
      .filter((e) => alone.has(e.id))
      .reduce((a, e) => a + e.x, 0);
    expect(shared).toBeCloseTo(0.8, 10);
  });

  it("cannot be combined with the context as a cue or with other models", () => {
    const p = structuredClone(
      findTemplate("patron-negativo")!.groups[2]!.protocol,
    ) as PavlovianProtocol;
    p.context.enabled = true;
    expect(() => validateProtocol(p)).toThrow(/contexto/);
  });
});

describe("patterning and compound generalization (Bouton, 2016, pp. 150-153)", () => {
  it("negative patterning is impossible for elemental RW and solved by the unique cue and by Pearce", () => {
    const rw = tests("patron-negativo", "Rescorla-Wagner");
    expect(rw.AB).toBeGreaterThan(Math.min(rw.A!, rw.B!));
    for (const g of ["RW con clave única", "Pearce (configural)"]) {
      const t = tests("patron-negativo", g);
      expect(t.AB).toBeLessThan(0.3);
      expect(Math.min(t.A!, t.B!)).toBeGreaterThan(0.6);
    }
  });

  it("positive patterning: AB above its elements, fully with configural cues", () => {
    for (const g of [
      "Rescorla-Wagner",
      "RW con clave única",
      "Pearce (configural)",
    ]) {
      const t = tests("patron-positivo", g);
      expect(t.AB).toBeGreaterThan(Math.max(t.A!, t.B!));
    }
    expect(tests("patron-positivo", "Pearce (configural)").A).toBeLessThan(
      0.15,
    );
  });

  it("Pearce treats adding and removing stimuli alike; replaced elements make removing worse (fig. 4.18)", () => {
    const pA = tests(
      "agregar-quitar-estimulos",
      "Pearce (configural): condicionado con A",
    );
    const pABC = tests(
      "agregar-quitar-estimulos",
      "Pearce (configural): condicionado con ABC",
    );
    expect(pA.ABC! / pA.A!).toBeCloseTo(pABC.A! / pABC.ABC!, 1);
    const rA = tests(
      "agregar-quitar-estimulos",
      "Elementos reemplazados (Wagner): condicionado con A",
    );
    const rABC = tests(
      "agregar-quitar-estimulos",
      "Elementos reemplazados (Wagner): condicionado con ABC",
    );
    expect(rA.ABC! / rA.A!).toBeGreaterThan(rABC.A! / rABC.ABC! + 0.25);
  });

  it("a common element slows the discrimination for Pearce but not for RW (Pearce & Redhead, 1993)", () => {
    const diff = (g: string, pos: string, neg: string) => {
      const t = tests("pearce-redhead", g);
      return t[pos]! - t[neg]!;
    };
    expect(
      diff("Pearce (configural): AC+ frente a ABC−", "AC", "ABC"),
    ).toBeLessThan(diff("Pearce (configural): A+ frente a AB−", "A", "AB"));
    expect(
      diff("Rescorla-Wagner: AC+ frente a ABC−", "AC", "ABC"),
    ).toBeGreaterThanOrEqual(
      diff("Rescorla-Wagner: A+ frente a AB−", "A", "AB") - 0.05,
    );
  });
});
