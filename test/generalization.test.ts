import { describe, expect, it } from "vitest";
import {
  findTemplate,
  GeneralizationSession,
  unitActivations,
  validateGeneralizationProtocol,
  WAVELENGTH,
  type GeneralizationProtocol,
  type KeyComponentRecord,
} from "../src/engine";

function gradient(id: string, group: number, seed = 1): Map<number, number> {
  const s = new GeneralizationSession(
    findTemplate(id)!.groups[group]!.protocol as GeneralizationProtocol,
    seed,
  );
  const out = new Map<number, number>();
  while (!s.done) {
    s.step();
    for (const e of s.drainEvents()) {
      const r: KeyComponentRecord | undefined =
        e.type === "key_component" ? e.record : undefined;
      if (r?.test && r.value !== null)
        out.set(r.value, (out.get(r.value) ?? 0) + r.pecks);
    }
  }
  return out;
}

const share = (g: Map<number, number>, v: number) =>
  g.get(v)! / [...g.values()].reduce((a, b) => a + b, 0);
const peak = (g: Map<number, number>) =>
  [...g].reduce((a, b) => (b[1] > a[1] ? b : a))[0];

describe("pigeons: stimulus generalization (Bouton, 2016, ch. 8)", () => {
  it("unit activations add up to 1 and peak at the value", () => {
    const a = unitActivations(WAVELENGTH, 580);
    expect(a.reduce((x, y) => x + y, 0)).toBeCloseTo(1, 6);
    expect(a.indexOf(Math.max(...a))).toBe(48);
  });

  it("Guttman and Kalish: the gradient peaks near 580 nm and falls on both sides (fig. 8.8)", () => {
    const g = gradient("generalizacion-color", 0);
    expect([570, 580, 590]).toContain(peak(g));
    expect(g.get(580)!).toBeGreaterThan(1.8 * g.get(540)!);
    expect(g.get(580)!).toBeGreaterThan(1.8 * g.get(630)!);
  });

  it("Jenkins and Harrison: flat without discrimination, sharpest with 950 Hz as S− (fig. 8.9)", () => {
    // Mean share of pecks at 1000 Hz over three pigeons per group (one
    // pigeon's six test presentations per tone are noisy).
    const at1000 = (group: number) =>
      [1, 2, 3].reduce((a, seed) => a + share(gradient("gradiente-entrenamiento", group, seed), 1000), 0) / 3;
    const [control, silence, near] = [0, 1, 2].map(at1000) as [number, number, number];
    expect(control).toBeLessThan(0.2);
    expect(silence).toBeGreaterThan(0.25);
    expect(near).toBeGreaterThan(silence + 0.05);
  });

  it("Honig: excitatory and inhibitory gradients around the vertical line (fig. 8.10)", () => {
    const exc = gradient("gradientes-excitatorio-inhibitorio", 0);
    const inh = gradient("gradientes-excitatorio-inhibitorio", 1);
    expect(peak(exc)).toBe(90);
    // The gradients are shallow: every line has something in common with 90°.
    expect(exc.get(0)! / exc.get(90)!).toBeGreaterThan(0.35);
    expect(exc.get(0)! / exc.get(90)!).toBeLessThan(0.7);
    expect(inh.get(90)!).toBeLessThan(0.2 * inh.get(0)!);
  });

  it("Hanson: the peak shifts away from S−, most with S− = 555 nm (fig. 8.12)", () => {
    const [control, far, near] = [0, 1, 2].map((i) =>
      gradient("desplazamiento-maximo", i),
    );
    expect([540, 550, 560]).toContain(peak(control!));
    expect(peak(near!)).toBeLessThan(550);
    expect(near!.get(540)!).toBeGreaterThan(near!.get(550)!);
    // The farther S− moves the peak as well, but less.
    expect(peak(far!)).toBe(540);
    expect(far!.get(550)!).toBeGreaterThan(0.75 * far!.get(540)!);
    expect(near!.get(560)!).toBeLessThan(0.1 * control!.get(560)!);
    expect(far!.get(600)!).toBeLessThan(0.3 * control!.get(600)!);
  });

  it("is deterministic and validates the protocol", () => {
    expect([...gradient("generalizacion-color", 0, 3)]).toEqual([
      ...gradient("generalizacion-color", 0, 3),
    ]);
    const p = findTemplate("generalizacion-color")!.groups[0]!
      .protocol as GeneralizationProtocol;
    expect(() =>
      validateGeneralizationProtocol({
        ...p,
        stimuli: [{ id: "x", label: "x", value: 900, elements: [] }],
      }),
    ).toThrow();
    expect(() =>
      validateGeneralizationProtocol({ ...p, phases: [] }),
    ).toThrow();
  });
});
