import { describe, expect, it } from "vitest";
import {
  EconomySession,
  findTemplate,
  validateEconomyProtocol,
  type EconomyDay,
  type EconomyProtocol,
} from "../src/engine";

function days(group: number, seed = 1): EconomyDay[] {
  const s = new EconomySession(
    findTemplate("sustitutos-complementos")!.groups[group]!
      .protocol as EconomyProtocol,
    seed,
  );
  const out: EconomyDay[] = [];
  while (!s.done) {
    s.step();
    for (const e of s.drainEvents())
      if (e.type === "economy_day") out.push(e.record);
  }
  return out;
}

describe("two commodities in a closed economy (Bouton, 2016, fig. 7.16)", () => {
  it("A falls as its price rises in every case", () => {
    for (const g of [0, 1, 2]) {
      const d = days(g);
      expect(d.at(-1)!.units[0]).toBeLessThan(d[0]!.units[0] * 0.5);
    }
  });

  it("substitutes: B rises; independents: B stays; complements: B falls", () => {
    const [sub, ind, com] = [days(0), days(1), days(2)];
    expect(sub.at(-1)!.units[1]).toBeGreaterThan(sub[0]!.units[1] * 1.5);
    expect(
      Math.abs(ind.at(-1)!.units[1] - ind[0]!.units[1]),
    ).toBeLessThanOrEqual(ind[0]!.units[1] * 0.2);
    expect(com.at(-1)!.units[1]).toBeLessThan(com[0]!.units[1] * 0.6);
  });

  it("the rat obtains the bundle it aims for when there is time", () => {
    for (const d of days(1)) expect(d.units).toEqual(d.target);
  });

  it("validates prices", () => {
    const p = structuredClone(
      findTemplate("sustitutos-complementos")!.groups[0]!.protocol,
    ) as EconomyProtocol;
    p.phases[0]!.prices = [0, 4];
    expect(() => validateEconomyProtocol(p)).toThrow(/precios/);
  });
});
