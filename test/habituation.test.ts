import { describe, expect, it } from "vitest";
import { findTemplate, isHabituation } from "../src/engine/templates";
import {
  HabituationSession,
  validateHabituationProtocol,
  type HabituationProtocol,
  type HabituationTrial,
} from "../src/engine/habituationSession";
import { habituationTrialsTable } from "../src/engine/csv";

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function trialsOf(
  p: HabituationProtocol,
  seed: number,
): readonly HabituationTrial[] {
  const s = new HabituationSession(p, seed);
  while (!s.done) s.step();
  return s.trialLog;
}

/** Mean model probability per phase name (first `first` trials of the phase if given), over seeds. */
function phaseMean(
  templateId: string,
  group: string,
  phase: string,
  first?: number,
  last?: number,
): number {
  const p = findTemplate(templateId)!.groups.find(
    (g) => g.name === group,
  )!.protocol;
  if (!isHabituation(p)) throw new Error("not habituation");
  const xs: number[] = [];
  for (const seed of SEEDS) {
    let rows = trialsOf(p, seed).filter((t) => t.phaseName === phase);
    if (first) rows = rows.slice(0, first);
    if (last) rows = rows.slice(-last);
    xs.push(...rows.map((r) => r.probability));
  }
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

describe("habituation session", () => {
  it("validates its protocol", () => {
    const p = findTemplate("habituacion-sobresalto")!.groups[0]!
      .protocol as HabituationProtocol;
    expect(() =>
      validateHabituationProtocol({
        ...p,
        phases: [{ ...p.phases[0]!, stimulus: "X" }],
      }),
    ).toThrow(/desconocido/);
    expect(() =>
      validateHabituationProtocol({
        ...p,
        phases: [{ ...p.phases[0]!, isiS: 0.5 }],
      }),
    ).toThrow(/intervalo/);
  });

  it("is deterministic and exports one CSV row per presentation", () => {
    const p = findTemplate("habituacion-sobresalto")!.groups[0]!
      .protocol as HabituationProtocol;
    const a = trialsOf(p, 3);
    const b = trialsOf(p, 3);
    expect(a.map((t) => t.responded)).toEqual(b.map((t) => t.responded));
    expect(a).toHaveLength(1600);
    expect(habituationTrialsTable(a).rows).toHaveLength(1600);
  });

  it("shows the stimulus in the box and the rat responding to it", () => {
    const p = findTemplate("habituacion-sobresalto")!.groups[0]!
      .protocol as HabituationProtocol;
    const s = new HabituationSession(p, 1);
    let sawStimulus = false;
    let sawStartle = false;
    for (let i = 0; i < 4000 && !s.done; i++) {
      s.step();
      const snap = s.snapshot();
      if (snap.activeCues.includes("N")) sawStimulus = true;
      if (snap.rat.activity === "startle") sawStartle = true;
    }
    expect(sawStimulus).toBe(true);
    expect(sawStartle).toBe(true);
  });
});

describe("habituation phenomena (Bouton, 2016, ch. 2)", () => {
  it("startle declines within a session and recovers partly after a rest (fig. 2.3C)", () => {
    const start = phaseMean(
      "habituacion-sobresalto",
      "Descanso de 1 hora",
      "Sesión 1",
      5,
    );
    const end = phaseMean(
      "habituacion-sobresalto",
      "Descanso de 1 hora",
      "Sesión 1",
      undefined,
      10,
    );
    const s2 = phaseMean(
      "habituacion-sobresalto",
      "Descanso de 1 hora",
      "Sesión 2",
      5,
    );
    expect(end).toBeLessThan(0.6 * start);
    expect(s2).toBeGreaterThan(end);
    expect(s2).toBeLessThan(start);
    const s2day = phaseMean(
      "habituacion-sobresalto",
      "Descanso de 1 día",
      "Sesión 2",
      5,
    );
    expect(s2day).toBeGreaterThan(s2);
  });

  it("orienting declines across days (fig. 2.3B)", () => {
    const d1 = phaseMean(
      "habituacion-orientacion",
      "Luz, 8 presentaciones por día",
      "Día 1",
    );
    const d20 = phaseMean(
      "habituacion-orientacion",
      "Luz, 8 presentaciones por día",
      "Día 20",
    );
    expect(d20).toBeLessThan(0.4 * d1);
  });

  it("habituation is stimulus-specific and a strong novel stimulus dishabituates", () => {
    const same = phaseMean(
      "habituacion-especificidad",
      "Prueba con el mismo ruido",
      "Prueba",
      1,
    );
    const tone = phaseMean(
      "habituacion-especificidad",
      "Prueba con un tono nuevo",
      "Prueba",
      1,
    );
    const dishab = phaseMean(
      "habituacion-especificidad",
      "Destello y luego ruido",
      "Prueba",
      1,
    );
    expect(tone).toBeGreaterThan(1.5 * same);
    expect(dishab).toBeGreaterThan(1.2 * same);
  });

  it("intense stimuli sensitize and habituate less (dual-process theory)", () => {
    const decline = (g: string) =>
      phaseMean("sensibilizacion", g, "Presentaciones", undefined, 20) /
      phaseMean("sensibilizacion", g, "Presentaciones", 1);
    expect(decline("Ruido intenso")).toBeGreaterThan(decline("Ruido moderado"));
    expect(decline("Ruido moderado")).toBeLessThan(0.6);
  });

  it("massed trials habituate more in the short term, spaced trials in the long term (Davis, 1970)", () => {
    const trainM = phaseMean(
      "habituacion-espaciamiento",
      "Masivo (cada 2 s)",
      "Entrenamiento",
      undefined,
      20,
    );
    const trainS = phaseMean(
      "habituacion-espaciamiento",
      "Espaciado (cada 16 s)",
      "Entrenamiento",
      undefined,
      20,
    );
    const testM = phaseMean(
      "habituacion-espaciamiento",
      "Masivo (cada 2 s)",
      "Prueba (5 min después)",
      5,
    );
    const testS = phaseMean(
      "habituacion-espaciamiento",
      "Espaciado (cada 16 s)",
      "Prueba (5 min después)",
      5,
    );
    expect(trainM).toBeLessThan(trainS);
    expect(testM).toBeGreaterThan(testS);
  });
});
