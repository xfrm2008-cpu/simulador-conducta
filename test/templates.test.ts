import { describe, expect, it } from 'vitest';
import { PavlovianSession, TEMPLATES, findTemplate, validateAnyProtocol, type ExperimentTemplate, type PavlovianProtocol } from '../src/engine';

/** Final V of a cue for each group of a template, with a fixed seed. */
function finalV(template: ExperimentTemplate, cue: string, seed = 12345): Record<string, number> {
  const out: Record<string, number> = {};
  for (const g of template.groups) {
    const s = new PavlovianSession(g.protocol as PavlovianProtocol, seed);
    while (!s.done) s.step();
    out[g.name] = s.trialLog.at(-1)!.strengths[cue] ?? 0;
  }
  return out;
}

const get = (id: string) => {
  const t = findTemplate(id);
  if (!t) throw new Error(`missing template ${id}`);
  return t;
};

describe('experiment templates', () => {
  it('are valid and survive a JSON round trip', () => {
    for (const t of TEMPLATES) {
      for (const g of t.groups) {
        validateAnyProtocol(g.protocol);
        expect(JSON.parse(JSON.stringify(g.protocol))).toEqual(g.protocol);
      }
      expect(t.source.chapter).toBeGreaterThan(0);
    }
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
  });

  it('acquisition and extinction: V rises then falls', () => {
    const t = get('adquisicion-extincion');
    const s = new PavlovianSession((t.groups[0]!.protocol as PavlovianProtocol), 1);
    while (!s.done) s.step();
    const log = s.trialLog;
    expect(log[19]!.strengths.T).toBeGreaterThan(0.9);
    expect(log[39]!.strengths.T).toBeLessThan(0.1);
  });

  it('blocking: L learns much less after N pretraining', () => {
    const v = finalV(get('bloqueo-kamin'), 'L');
    expect(v['Bloqueo']!).toBeLessThan(0.1);
    expect(v['Control']!).toBeGreaterThan(0.3);
  });

  it('overshadowing: L is weaker when trained with a salient N', () => {
    const v = finalV(get('ensombrecimiento'), 'L');
    expect(v['Compuesto']!).toBeLessThan(v['Luz sola']! / 2);
  });

  it('conditioned inhibition: N becomes negative', () => {
    expect(finalV(get('inhibicion-condicionada'), 'N')['Grupo único']!).toBeLessThan(-0.3);
  });

  it('overexpectation: L loses strength after reinforced compound trials', () => {
    const v = finalV(get('sobreexpectativa'), 'L');
    expect(v['Sobreexpectativa']!).toBeLessThan(v['Control']! - 0.15);
  });

  it('contingency: positive > 0, zero ≈ 0, negative < 0 across seeds', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const v = finalV(get('contingencia-rescorla'), 'T', seed);
      expect(v['Positiva']!).toBeGreaterThan(0.25);
      expect(Math.abs(v['Cero']!)).toBeLessThan(0.15);
      expect(v['Negativa']!).toBeLessThan(-0.3);
    }
  });
});

describe('book chapters catalog', () => {
  it('covers the 10 chapters of Bouton (2016) in order', async () => {
    const { CHAPTERS } = await import('../src/content/chapters');
    expect(CHAPTERS.map((c) => c.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const c of CHAPTERS) expect(c.experiments.length).toBeGreaterThan(0);
  });

  it('links only to existing templates, and every template appears in the catalog', async () => {
    const { CHAPTERS } = await import('../src/content/chapters');
    const linked = new Set<string>();
    for (const c of CHAPTERS) {
      for (const e of c.experiments) {
        expect(e.status === 'available').toBe((e.templates?.length ?? 0) > 0);
        for (const id of e.templates ?? []) {
          expect(findTemplate(id), id).toBeDefined();
          linked.add(id);
        }
      }
    }
    for (const t of TEMPLATES) expect(linked.has(t.id), t.id).toBe(true);
  });
});
