import { describe, expect, it } from "vitest";
import { findTemplate } from "../src/engine/templates";
import {
  PavlovianSession,
  US_VALUE_FLOOR,
} from "../src/engine/pavlovianSession";
import {
  trialLabel,
  validateProtocol,
  type PavlovianProtocol,
} from "../src/engine/protocol";

function run(p: PavlovianProtocol, seed = 7): PavlovianSession {
  const s = new PavlovianSession(p, seed);
  while (!s.done) s.step();
  return s;
}

function testResponse(templateId: string, groupName: string): number {
  const g = findTemplate(templateId)!.groups.find((x) => x.name === groupName)!;
  const tests = run(g.protocol as PavlovianProtocol).trialLog.filter(
    (r) => r.phaseName === "Prueba",
  );
  return tests.reduce((a, r) => a + r.prediction, 0) / tests.length;
}

const base = (): PavlovianProtocol => ({
  version: 1,
  name: "serial",
  stimuli: [
    { id: "T", label: "Tono", kind: "tone", alpha: 0.3 },
    { id: "L", label: "Luz", kind: "light", alpha: 0.3 },
  ],
  context: { enabled: false, alpha: 0.1 },
  rw: { betaReinforced: 0.5, betaNonreinforced: 0.5 },
  phases: [
    {
      name: "Serial",
      trials: [{ cues: ["T"], then: ["L"], us: false, count: 2 }],
      order: "sequential",
      csDurationS: 10,
      usDurationS: 0.5,
      itiMeanS: 30,
      itiDistribution: "fixed",
    },
  ],
});

describe("serial compounds", () => {
  it("labels and validates serial trials", () => {
    expect(trialLabel({ cues: ["T"], then: ["L"], us: false })).toBe("T→L");
    const p = base();
    p.phases[0]!.trials[0]!.us = true;
    expect(() => validateProtocol(p)).toThrow(/no llevan EI/);
    const q = base();
    q.phases[0]!.trials[0]!.then = ["X"];
    expect(() => validateProtocol(q)).toThrow(/desconocido/);
  });

  it("shows the first cue, then the second, in the box", () => {
    const s = new PavlovianSession(base(), 1);
    const seen: string[] = [];
    while (!s.done) {
      s.step();
      const snap = s.snapshot();
      const key = snap.activeCues.join("");
      if (key && seen.at(-1) !== key) seen.push(key);
    }
    expect(seen).toEqual(["T", "L", "T", "L"]);
    expect(s.trialLog[0]!.then).toEqual(["L"]);
  });
});

describe("second-order conditioning and sensory preconditioning (Bouton, 2016, fig. 3.4)", () => {
  it("second-order: the tone gains fear without ever meeting the shock", () => {
    const so = testResponse("segundo-orden", "Segundo orden");
    const ctl = testResponse("segundo-orden", "Control no emparejado");
    expect(so).toBeGreaterThan(0.2);
    expect(ctl).toBeLessThan(0.05);
  });

  it("second-order fear survives extinction of the light (S-R)", () => {
    const so = testResponse("segundo-orden", "Segundo orden");
    const ext = testResponse(
      "segundo-orden",
      "Segundo orden + extinción de la luz",
    );
    expect(ext).toBeGreaterThan(0.7 * so);
  });

  it("sensory preconditioning works through the light and dies with its extinction (S-S)", () => {
    const spc = testResponse(
      "precondicionamiento-sensorial",
      "Precondicionamiento",
    );
    const ext = testResponse(
      "precondicionamiento-sensorial",
      "Precondicionamiento + extinción de la luz",
    );
    const ctl = testResponse(
      "precondicionamiento-sensorial",
      "Control no emparejado",
    );
    expect(spc).toBeGreaterThan(0.2);
    expect(ctl).toBeLessThan(0.05);
    expect(ext).toBeLessThan(0.3 * spc);
  });
});

describe("US revaluation (Rescorla, 1973; fig. 3.3)", () => {
  it("habituating the US lowers fear of the light without touching V(L)", () => {
    const t = findTemplate("revaluacion-ei")!;
    const [hab, ctl] = t.groups.map((g) =>
      run(g.protocol as PavlovianProtocol),
    );
    const testOf = (s: PavlovianSession) =>
      s.trialLog.filter((r) => r.phaseName === "Prueba");
    const vHab = hab!.trialLog.at(-1)!.strengths.L!;
    const vCtl = ctl!.trialLog.at(-1)!.strengths.L!;
    expect(vHab).toBeCloseTo(vCtl, 6);
    const respHab = testOf(hab!)[0]!.prediction;
    const respCtl = testOf(ctl!)[0]!.prediction;
    expect(respHab).toBeLessThan(0.5 * respCtl);
    expect(testOf(hab!)[0]!.usValue).toBeGreaterThanOrEqual(US_VALUE_FLOOR);
    const ratio = (s: PavlovianSession) => {
      const rs = testOf(s).map((r) => r.suppressionRatio ?? 0.5);
      return rs.reduce((a, b) => a + b, 0) / rs.length;
    };
    expect(ratio(hab!)).toBeGreaterThan(ratio(ctl!));
  });

  it("is deterministic for a given seed", () => {
    const g = findTemplate("revaluacion-ei")!.groups[0]!;
    const a = run(g.protocol as PavlovianProtocol, 3).trialLog.map(
      (r) => r.suppressionRatio,
    );
    const b = run(g.protocol as PavlovianProtocol, 3).trialLog.map(
      (r) => r.suppressionRatio,
    );
    expect(a).toEqual(b);
  });
});
