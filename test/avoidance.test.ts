import { describe, expect, it } from "vitest";
import {
  AversiveSession,
  aversiveTrialsTable,
  findTemplate,
  validateAversiveProtocol,
  type AversiveMinute,
  type AversiveProtocol,
  type AversiveTrial,
} from "../src/engine";

const SEEDS = [1, 2, 3, 4];

function run(
  p: AversiveProtocol,
  seed: number,
): { trials: readonly AversiveTrial[]; minutes: AversiveMinute[] } {
  const s = new AversiveSession(p, seed);
  const minutes: AversiveMinute[] = [];
  while (!s.done) {
    s.step();
    for (const e of s.drainEvents())
      if (e.type === "aversive_minute") minutes.push(e.record);
  }
  return { trials: s.trialLog, minutes };
}

const groups = (id: string) =>
  findTemplate(id)?.groups.map((g) => g.protocol as AversiveProtocol) ?? [];
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe("signaled avoidance and two-factor theory (figs. 10.1-10.3)", () => {
  it("turning the warning signal off reinforces avoidance more than a delayed offset (Mowrer & Lamoureaux, 1942)", () => {
    const [terminate, delayed] = groups("evitacion-senalada").map((p) =>
      mean(
        SEEDS.map(
          (seed) =>
            run(p, seed)
              .trials.slice(-30)
              .filter((t) => t.outcome === "avoid").length / 30,
        ),
      ),
    );
    expect(terminate).toBeGreaterThan(0.4);
    expect(terminate).toBeGreaterThan((delayed as number) + 0.2);
  });

  it("early trials are escapes: the signal becomes a fear CS first (factor 1)", () => {
    const p = groups("evitacion-senalada")[0] as AversiveProtocol;
    for (const seed of SEEDS) {
      const t = run(p, seed).trials;
      expect(
        t.slice(0, 10).filter((x) => x.outcome === "escape").length,
      ).toBeGreaterThanOrEqual(4);
      expect(t[9]?.fearCs).toBeGreaterThan(0.5);
    }
  });
});

describe("Sidman avoidance (fig. 10.4)", () => {
  it("a long R-S interval is learned and shocks fall; an R-S shorter than S-S is not learned", () => {
    const [long, short] = groups("evitacion-sidman");
    const shocksPerMin = (p: AversiveProtocol, from: number, to: number) =>
      mean(
        SEEDS.map((seed) =>
          mean(
            run(p, seed)
              .minutes.slice(from, to)
              .map((m) => m.shocks),
          ),
        ),
      );
    const longFirst = shocksPerMin(long as AversiveProtocol, 0, 5);
    const longLast = shocksPerMin(long as AversiveProtocol, 90, 120);
    const shortLast = shocksPerMin(short as AversiveProtocol, 90, 120);
    expect(longLast).toBeLessThan(0.5 * longFirst);
    expect(shortLast).toBeGreaterThan(10);
  });
});

describe("learned helplessness (fig. 10.11)", () => {
  it("inescapable shock impairs later escape; escapable shock does not and immunizes", () => {
    const share = (p: AversiveProtocol) =>
      mean(
        Array.from({ length: 20 }, (_, i) => i + 1).map((seed) => {
          const test = run(p, seed).trials.filter((t) =>
            t.phaseName.startsWith("Fase 2"),
          );
          return test.filter((t) => t.outcome !== "fail").length / test.length;
        }),
      );
    const [escapable, inescapable, none, immunized] = groups(
      "desamparo-aprendido",
    ).map(share);
    expect(escapable).toBeGreaterThan(0.6);
    expect(escapable).toBeLessThan(0.9);
    expect(none).toBeGreaterThan(0.6);
    expect(none).toBeLessThan(0.9);
    expect(immunized).toBeGreaterThan(0.6);
    expect(immunized).toBeLessThan(0.9);
    expect(inescapable).toBeLessThan(0.4);
  });

  it("control is learned from whether the response ends the shock", () => {
    const [escapable, inescapable] = groups("desamparo-aprendido");
    const phase1 = (p: AversiveProtocol) =>
      run(p, 1).trials.filter((t) => t.phaseName.startsWith("Fase 1"));
    expect(
      phase1(escapable as AversiveProtocol).at(-1)?.control,
    ).toBeGreaterThan(0.9);
    expect(
      phase1(inescapable as AversiveProtocol).at(-1)?.control,
    ).toBeLessThan(0.1);
    expect(
      phase1(inescapable as AversiveProtocol).every(
        (t) => t.outcome === "inescapable",
      ),
    ).toBe(true);
  });
});

describe("aversive protocol", () => {
  it("is deterministic with a seed and exports a trial table", () => {
    const p = groups("desamparo-aprendido")[0] as AversiveProtocol;
    expect(run(p, 5).trials).toEqual(run(p, 5).trials);
    const table = aversiveTrialsTable(run(p, 5).trials);
    expect(table.columns).toContain("resultado");
    expect(table.rows[0]?.["resultado"]).toMatch(/escapa|no responde/);
  });

  it("rejects invalid phases", () => {
    const base = groups("evitacion-sidman")[0] as AversiveProtocol;
    const bad = (ph: object) => ({ ...base, phases: [ph] }) as AversiveProtocol;
    expect(() =>
      validateAversiveProtocol(bad({ name: "x", procedure: "sidman" })),
    ).toThrow(/duración/);
    expect(() =>
      validateAversiveProtocol(
        bad({ name: "x", procedure: "escape", trials: 0 }),
      ),
    ).toThrow(/ensayos/);
    expect(() =>
      validateAversiveProtocol(
        bad({ name: "x", procedure: "sidman", durationS: 60, rsS: -1 }),
      ),
    ).toThrow(/respuesta-choque/);
    expect(() =>
      validateAversiveProtocol(
        bad({ name: "x", procedure: "volar", durationS: 60 }),
      ),
    ).toThrow(/procedimiento/);
  });
});
