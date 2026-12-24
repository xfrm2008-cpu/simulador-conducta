import { describe, expect, it } from "vitest";
import {
  ChoiceSession,
  findTemplate,
  OperantSession,
  PunishmentLearner,
  Rng,
  validateOperantProtocol,
  type ChoiceProtocol,
  type OperantProtocol,
} from "../src/engine";

const SEEDS = [1, 2, 3];

/** Suppression ratio of each phase relative to the first one. */
function suppression(p: OperantProtocol, seed: number): number[] {
  const s = new OperantSession(p, seed);
  while (!s.done) s.step();
  const presses: number[] = [];
  for (const m of s.minuteLog)
    presses[m.phaseIndex] = (presses[m.phaseIndex] ?? 0) + m.presses;
  const a = presses[0] as number;
  return presses.slice(1).map((b) => b / (a + b));
}

/** Mean suppression ratio over the last `last` phases, averaged over seeds. */
function finalSuppression(p: OperantProtocol, last = 5): number {
  let sum = 0;
  for (const seed of SEEDS) {
    const r = suppression(p, seed).slice(-last);
    sum += r.reduce((a, b) => a + b, 0) / r.length;
  }
  return sum / SEEDS.length;
}

const groupsOf = (id: string) =>
  findTemplate(id)?.groups.map((g) => g.protocol as OperantProtocol) ?? [];

describe("punishment (ch. 2, figs. 2.15B and 2.17B)", () => {
  it("immediate punishment suppresses more than delayed punishment, which suppresses more than none (Church, 1969)", () => {
    const [control, delayed, immediate] = groupsOf("demora-castigo").map((p) =>
      finalSuppression(p),
    );
    expect(control).toBeGreaterThan(0.38);
    expect(delayed).toBeLessThan(control as number);
    expect(immediate).toBeLessThan((delayed as number) - 0.04);
    expect(immediate).toBeLessThan(0.27);
  });

  it("suppression grows with shock intensity (Camp et al., 1967)", () => {
    const r = groupsOf("intensidad-castigo").map((p) => finalSuppression(p));
    for (let i = 1; i < r.length; i++)
      expect(r[i]).toBeLessThan(r[i - 1] as number);
    expect(r[r.length - 1]).toBeLessThan(0.08);
  });

  it("responding recovers once punishment stops", () => {
    const vi = { type: "VI" as const, value: 60 };
    const p: OperantProtocol = {
      ...(groupsOf("demora-castigo")[2] as OperantProtocol),
      phases: [
        { name: "Línea base", schedule: vi, durationS: 900 },
        ...Array.from({ length: 4 }, () => ({
          name: "Castigo",
          schedule: vi,
          durationS: 900,
          punishment: {
            schedule: { type: "VR" as const, value: 10 },
            intensity: 1,
          },
        })),
        ...Array.from({ length: 4 }, () => ({
          name: "Sin castigo",
          schedule: vi,
          durationS: 900,
        })),
      ],
    };
    for (const seed of SEEDS) {
      const r = suppression(p, seed);
      expect(r[3]).toBeLessThan(0.25);
      expect(r[7]).toBeGreaterThan(0.35);
    }
  });

  it("is deterministic with a seed", () => {
    const p = groupsOf("demora-castigo")[2] as OperantProtocol;
    expect(suppression(p, 7)).toEqual(suppression(p, 7));
  });

  it("rejects invalid punishment contingencies", () => {
    const base = groupsOf("demora-castigo")[2] as OperantProtocol;
    const withPunishment = (punishment: object): OperantProtocol => ({
      ...base,
      phases: [
        {
          ...(base.phases[1] as OperantProtocol["phases"][number]),
          punishment: punishment as never,
        },
      ],
    });
    expect(() =>
      validateOperantProtocol(
        withPunishment({ schedule: { type: "EXT" }, intensity: 1 }),
      ),
    ).toThrow(/castigo/);
    expect(() =>
      validateOperantProtocol(
        withPunishment({ schedule: { type: "CRF" }, intensity: 0 }),
      ),
    ).toThrow(/intensidad/);
    expect(() =>
      validateOperantProtocol(
        withPunishment({ schedule: { type: "CRF" }, intensity: 1, delayS: -1 }),
      ),
    ).toThrow(/demora/);
  });
});

describe("punishment learner", () => {
  it("a delayed shock conditions the box as much as an immediate one, but the response less", () => {
    const immediate = new PunishmentLearner(1, new Rng(1));
    const delayed = new PunishmentLearner(1, new Rng(1));
    immediate.setPhase({ schedule: { type: "CRF" }, intensity: 1 }, 0);
    delayed.setPhase({ schedule: { type: "CRF" }, intensity: 1, delayS: 5 }, 0);
    for (const l of [immediate, delayed]) {
      l.respond(1, 0);
      for (let t = 1; t <= 200; t++) l.step(t);
    }
    expect(immediate.shocks).toBe(1);
    expect(delayed.shocks).toBe(1);
    expect(delayed.fear).toBeCloseTo(immediate.fear, 2);
    expect(delayed.ro[0]).toBeLessThan((immediate.ro[0] as number) / 2);
  });
});

describe("S-O and R-O learning in punishment (Bolles et al., 1980; figs. 10.14-10.15)", () => {
  it("both levers drop at first; later only the punished one stays low", () => {
    const p = findTemplate("castigo-dos-palancas")?.groups[0]
      ?.protocol as ChoiceProtocol;
    const blockRate = (
      minutes: { pressesBySide: [number, number] }[],
      side: 0 | 1,
    ) =>
      minutes.reduce((a, m) => a + m.pressesBySide[side], 0) / minutes.length;
    let early = [0, 0];
    let late = [0, 0];
    let base = [0, 0];
    for (const seed of SEEDS) {
      const s = new ChoiceSession(p, seed);
      while (!s.done) s.step();
      const log = s.minuteLog;
      const b = log.filter((m) => m.phaseIndex === 0);
      const first = log.filter((m) => m.phaseIndex === 1).slice(5, 20);
      const last = log.filter((m) => m.phaseIndex === 2).slice(-20);
      base = base.map((v, i) => v + blockRate(b, i as 0 | 1) / SEEDS.length);
      early = early.map(
        (v, i) => v + blockRate(first, i as 0 | 1) / SEEDS.length,
      );
      late = late.map((v, i) => v + blockRate(last, i as 0 | 1) / SEEDS.length);
    }
    const total = (x: number[]) => (x[0] as number) + (x[1] as number);
    // Early: the box is feared, so overall responding drops.
    expect(total(early)).toBeLessThan(0.8 * total(base));
    // Late: the unpunished lever is back near (or above) its share, the punished one stays low.
    expect(late[1]).toBeGreaterThan(early[1] as number);
    expect(late[0]).toBeLessThan(0.3 * (base[0] as number));
    expect(late[1]).toBeGreaterThan(3 * (late[0] as number));
  });
});
