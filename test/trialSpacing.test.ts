import { describe, expect, it } from "vitest";
import { findTemplate } from "../src/engine/templates";
import { PavlovianSession } from "../src/engine/pavlovianSession";
import {
  spacingFactor,
  validateProtocol,
  type PavlovianProtocol,
} from "../src/engine/protocol";

function testValue(
  id: string,
  group: string,
  seed = 1,
): { v: number; ratio: number } {
  const g = findTemplate(id)!.groups.find((x) => x.name === group)!;
  const s = new PavlovianSession(g.protocol as PavlovianProtocol, seed);
  while (!s.done) s.step();
  const tests = s.trialLog.filter((r) => r.phaseName === "Prueba");
  const ratios = tests.map((r) => r.suppressionRatio ?? 0.5);
  return {
    v: tests[0]!.prediction,
    ratio: ratios.reduce((a, b) => a + b, 0) / ratios.length,
  };
}

describe("trial spacing (Bouton, 2016, fig. 3.10)", () => {
  it("the learning-rate factor depends only on C/T", () => {
    const base = { traceIntervalS: 0, usDurationS: 0 };
    expect(
      spacingFactor({ ...base, csDurationS: 10, itiMeanS: 20 }),
    ).toBeCloseTo(
      spacingFactor({ ...base, csDurationS: 60, itiMeanS: 120 }),
      10,
    );
    expect(
      spacingFactor({ ...base, csDurationS: 10, itiMeanS: 120 }),
    ).toBeGreaterThan(
      spacingFactor({ ...base, csDurationS: 10, itiMeanS: 20 }),
    );
  });

  it("spaced trials condition faster; multiplying CS and ITI by the same factor gives no benefit", () => {
    const massed = testValue(
      "espaciamiento-ensayos",
      "Masivo (EC 10 s, cada 30 s)",
    ).v;
    const spaced = testValue(
      "espaciamiento-ensayos",
      "Espaciado (EC 10 s, cada 2 min)",
    ).v;
    const slow = testValue(
      "espaciamiento-ensayos",
      "Masivo lento (EC 60 s, cada 3 min)",
    ).v;
    expect(spaced).toBeGreaterThan(massed + 0.15);
    expect(slow).toBeCloseTo(massed, 1);
  });

  it("is only allowed with plain Rescorla-Wagner", () => {
    const p = structuredClone(
      findTemplate("espaciamiento-ensayos")!.groups[0]!.protocol,
    ) as PavlovianProtocol;
    p.timing = { model: "sop" };
    expect(() => validateProtocol(p)).toThrow(/Rescorla-Wagner simple/);
  });
});

describe("blocking measured with the suppression ratio (Kamin, 1969)", () => {
  it("the light suppresses lever pressing in the control group but not after blocking", () => {
    for (const seed of [1, 2, 3]) {
      const blocked = testValue("bloqueo-supresion", "Bloqueo", seed);
      const control = testValue("bloqueo-supresion", "Control", seed);
      expect(blocked.v).toBeLessThan(0.05);
      expect(control.ratio).toBeLessThan(0.15);
      expect(blocked.ratio).toBeGreaterThan(control.ratio + 0.2);
    }
  });
});
