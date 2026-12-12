import { describe, expect, it } from "vitest";
import { findTemplate } from "../src/engine/templates";
import { PavlovianSession } from "../src/engine/pavlovianSession";
import {
  validateProtocol,
  type PavlovianProtocol,
} from "../src/engine/protocol";

/** Mean test prediction and suppression ratio per cue set ("T", "BX"...). */
function test(
  id: string,
  group: string,
  seed = 1,
): Record<string, { v: number; ratio: number }> {
  const g = findTemplate(id)!.groups.find((x) => x.name === group)!;
  const s = new PavlovianSession(g.protocol as PavlovianProtocol, seed);
  while (!s.done) s.step();
  const out: Record<string, { v: number; ratio: number; n: number }> = {};
  for (const r of s.trialLog.filter((x) => x.phaseName === "Prueba")) {
    const k = r.cues.join("");
    const o = (out[k] ??= { v: 0, ratio: 0, n: 0 });
    o.v += r.prediction;
    o.ratio += r.suppressionRatio ?? 0.5;
    o.n++;
  }
  return Object.fromEntries(
    Object.entries(out).map(([k, o]) => [
      k,
      { v: o.v / o.n, ratio: o.ratio / o.n },
    ]),
  );
}

const avgRatio = (id: string, group: string, cue: string) =>
  [1, 2, 3].reduce((a, seed) => a + test(id, group, seed)[cue]!.ratio, 0) / 3;

describe("long-term retention of fear (Bouton, 2016, fig. 5.1)", () => {
  it("fear is the same after 1 and 60 days and grows with shock intensity", () => {
    const v = (shock: string, days: string) =>
      test("retencion-miedo", `${shock} · prueba a ${days}`).T!.v;
    for (const shock of ["0.5 mA", "1 mA", "2 mA"])
      expect(v(shock, "60 días")).toBeCloseTo(v(shock, "1 día"), 10);
    const r = (shock: string) =>
      avgRatio("retencion-miedo", `${shock} · prueba a 1 día`, "T");
    expect(r("0.5 mA")).toBeGreaterThan(r("1 mA") + 0.05);
    expect(r("1 mA")).toBeGreaterThan(r("2 mA") + 0.1);
  });
});

describe("forgetting of conditioned inhibition (Hendersen, 1978; fig. 5.2)", () => {
  it("the excitor is retained but the inhibitor loses its effect after 35 days", () => {
    const early = test("olvido-inhibicion", "Prueba a 1 día");
    const late = test("olvido-inhibicion", "Prueba a 35 días");
    expect(late.B!.v).toBeCloseTo(early.B!.v, 10);
    expect(early.BX!.v).toBeLessThan(early.B!.v - 0.3);
    expect(late.BX!.v).toBeGreaterThan(early.B!.v - 0.05);
  });
});

describe("reminder cues (Gordon et al., 1979; fig. 5.3)", () => {
  const v = (group: string) => test("clave-recordatoria", group).L!.v;
  it("a reminder 10 min or 24 h before the test reduces forgetting; 72 h before does not", () => {
    const none = v("Sin recordatorio");
    expect(none).toBeLessThan(0.4);
    expect(v("Recordatorio 72 h antes")).toBeCloseTo(none, 2);
    expect(v("Recordatorio 24 h antes")).toBeGreaterThan(none + 0.3);
    expect(v("Recordatorio 10 min antes")).toBeGreaterThan(
      v("Recordatorio 24 h antes"),
    );
    expect(
      avgRatio("clave-recordatoria", "Recordatorio 10 min antes", "L"),
    ).toBeLessThan(
      avgRatio("clave-recordatoria", "Sin recordatorio", "L") - 0.25,
    );
  });

  it("reminder phases need retention and no learning", () => {
    const p = structuredClone(
      findTemplate("clave-recordatoria")!.groups[3]!.protocol,
    ) as PavlovianProtocol;
    const reminder = p.phases.find((ph) => ph.reminder)!;
    reminder.learning = true;
    expect(() => validateProtocol(p)).toThrow(/recordatorio/);
    delete p.retention;
    reminder.learning = false;
    expect(() => validateProtocol(p)).toThrow(/recordatorio/);
  });
});

describe("context-dependent forgetting (Gordon et al., 1981; fig. 5.4)", () => {
  it("testing in another box causes forgetting, and a reminder reduces it", () => {
    const same = test("olvido-contexto", "Prueba en la misma caja (A)").L!.v;
    const other = test("olvido-contexto", "Prueba en otra caja (B)").L!.v;
    const reminded = test("olvido-contexto", "Otra caja (B) con recordatorio")
      .L!.v;
    expect(other).toBeLessThan(same - 0.25);
    expect(reminded).toBeGreaterThan(other + 0.4);
  });

  it("retention only combines with plain Rescorla-Wagner", () => {
    const p = structuredClone(
      findTemplate("olvido-contexto")!.groups[0]!.protocol,
    ) as PavlovianProtocol;
    p.timing = { model: "sop" };
    expect(() => validateProtocol(p)).toThrow(/Rescorla-Wagner/);
  });
});
