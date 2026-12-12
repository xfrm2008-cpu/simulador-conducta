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

function testTrials(
  id: string,
  group: string,
  seed = 1,
): Record<string, TrialRecord> {
  const g = findTemplate(id)!.groups.find((x) => x.name === group)!;
  const s = new PavlovianSession(g.protocol as PavlovianProtocol, seed);
  while (!s.done) s.step();
  const out: Record<string, TrialRecord> = {};
  for (const r of s.trialLog.filter((x) => x.phaseName === "Prueba"))
    out[r.label.replace(/[−+]$/, "")] = r;
  return out;
}

describe("occasion setting (Bouton, 2016, pp. 178-186)", () => {
  it("serial compounds with a US need the occasion-setting model", () => {
    const p = structuredClone(
      findTemplate("ocasion-serial-simultaneo")!.groups[0]!.protocol,
    ) as PavlovianProtocol;
    delete p.occasionSetting;
    expect(() => validateProtocol(p)).toThrow(/no llevan EI/);
  });

  it("both procedures solve the feature-positive discrimination (fig. 5.10A)", () => {
    const serial = testTrials(
      "ocasion-serial-simultaneo",
      "Serial (luz → tono)",
    );
    const simult = testTrials(
      "ocasion-serial-simultaneo",
      "Simultáneo (luz + tono)",
    );
    expect(serial["L→T"]!.prediction).toBeGreaterThan(0.7);
    expect(serial.T!.prediction).toBeLessThan(0.2);
    expect(simult.LT!.prediction).toBeGreaterThan(0.7);
    expect(simult.T!.prediction).toBeLessThan(0.2);
  });

  it("serial: the response comes through the target; simultaneous: through the feature (fig. 5.12)", () => {
    const serial = testTrials(
      "ocasion-serial-simultaneo",
      "Serial (luz → tono)",
    )["L→T"]!;
    const simult = testTrials(
      "ocasion-serial-simultaneo",
      "Simultáneo (luz + tono)",
    ).LT!;
    expect(serial.viaTarget!).toBeGreaterThan(5 * serial.viaFeature!);
    expect(simult.viaFeature!).toBeGreaterThan(simult.viaTarget!);
  });

  it("extinguishing a positive occasion setter leaves its effect (Rescorla, 1986)", () => {
    const serial = testTrials("ocasion-extincion-rasgo", "Serial (luz → tono)")[
      "L→T"
    ]!.prediction;
    const simult = testTrials(
      "ocasion-extincion-rasgo",
      "Simultáneo (luz + tono)",
    ).LT!.prediction;
    expect(serial).toBeGreaterThan(0.7);
    expect(simult).toBeLessThan(0.6);
  });

  it("a negative occasion setter keeps working after pairing it with the US; a simple inhibitor does not (Holland, 1984)", () => {
    const serial = testTrials(
      "ocasion-rasgo-negativo",
      "Serial: luz emparejada con comida",
    );
    const simult = testTrials(
      "ocasion-rasgo-negativo",
      "Simultáneo: luz emparejada con comida",
    );
    expect(serial["L→T"]!.prediction).toBeLessThan(0.5 * serial.T!.prediction);
    expect(simult.LT!.prediction).toBeGreaterThan(simult.T!.prediction);
  });

  it("a negative occasion setter does not transfer to a plain excitor; an inhibitor does", () => {
    const serial = testTrials(
      "ocasion-rasgo-negativo",
      "Serial: luz con un ruido nuevo",
    );
    const simult = testTrials(
      "ocasion-rasgo-negativo",
      "Simultáneo: luz con un ruido nuevo",
    );
    expect(serial["L→X"]!.prediction).toBeGreaterThan(
      0.85 * serial.X!.prediction,
    );
    expect(simult.LX!.prediction).toBeLessThan(0.6 * simult.X!.prediction);
  });
});
