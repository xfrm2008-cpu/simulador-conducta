import { describe, expect, it } from 'vitest';
import { findTemplate, isOperant, type PavlovianProtocol } from '../src/engine';
import { BLANK_DESIGNS, blankDesign, draftToExperiment, EDITABLE_TEMPLATES, parseLabFile, serializeLabDraft, type LabDraft } from '../src/ui/lab';

function draftOf(id: string): LabDraft {
  const t = findTemplate(id)!;
  return {
    title: 'Mi versión',
    description: 'prueba',
    groups: t.groups.map((g) => ({ name: g.name, protocol: JSON.parse(JSON.stringify(g.protocol)) as LabDraft['groups'][number]['protocol'] })),
  };
}

describe('laboratorio libre', () => {
  it('offers every book template except shaping', () => {
    expect(EDITABLE_TEMPLATES.length).toBeGreaterThan(5);
    expect(EDITABLE_TEMPLATES.some((t) => t.id === 'moldeamiento')).toBe(false);
    expect(EDITABLE_TEMPLATES.some((t) => t.id === 'bloqueo-kamin')).toBe(true);
  });

  it('saves and opens a file without losing anything', () => {
    for (const id of ['bloqueo-kamin', 'discriminacion-luz', 'supresion-condicionada']) {
      const d = draftOf(id);
      expect(parseLabFile(serializeLabDraft(d))).toEqual(d);
    }
  });

  it('rejects files that are not experiments, with a Spanish message', () => {
    expect(() => parseLabFile('no es json')).toThrow('JSON válido');
    expect(() => parseLabFile('{"a":1}')).toThrow('no es un experimento');
    const shaping = findTemplate('moldeamiento')!;
    const file = JSON.stringify({ format: 'simulador-conducta/experimento', version: 1, title: 'x', groups: [{ name: 'g', protocol: shaping.groups[0]!.protocol }] });
    expect(() => parseLabFile(file)).toThrow('moldeamiento');
  });

  it('turns a draft into a runnable experiment named after the groups', () => {
    const d = draftOf('programas-reforzamiento');
    d.groups[0]!.name = 'Mi grupo';
    const exp = draftToExperiment(d);
    expect(exp.id).toBe('laboratorio');
    expect(exp.source.chapter).toBe(0);
    expect(exp.title).toBe('Mi versión');
    expect(exp.groups[0]!.name).toBe('Mi grupo');
    expect(exp.groups[0]!.protocol.name).toBe('Mi grupo');
    expect(isOperant(exp.groups[0]!.protocol)).toBe(true);
    // The draft itself is not shared with the experiment (later edits do not leak in).
    expect(exp.groups[0]!.protocol).not.toBe(d.groups[0]!.protocol);
  });

  it('names the group and the problem when a draft is invalid', () => {
    const d = draftOf('bloqueo-kamin');
    const p = d.groups[1]!.protocol as PavlovianProtocol;
    p.phases[0]!.trials[0]!.cues = ['Z'];
    expect(() => draftToExperiment(d)).toThrow(/Grupo 2 .*Z/);
  });

  it('also edits two levers, self-control, avoidance, the water bottle and pigeons', () => {
    for (const id of ['ley-de-igualacion', 'autocontrol', 'evitacion-senalada', 'desamparo-aprendido', 'garcia-koelling', 'automoldeamiento', 'seguimiento-senales', 'igualacion-demorada']) {
      expect(EDITABLE_TEMPLATES.some((t) => t.id === id), id).toBe(true);
    }
  });

  it('also edits the habituation and sensitization experiments of chapter 2', () => {
    for (const id of ['habituacion-sobresalto', 'habituacion-orientacion', 'habituacion-especificidad', 'sensibilizacion', 'habituacion-espaciamiento']) {
      expect(EDITABLE_TEMPLATES.some((t) => t.id === id), id).toBe(true);
    }
  });

  it('every editable template survives a save and open, and runs', () => {
    for (const t of EDITABLE_TEMPLATES) {
      const d = parseLabFile(serializeLabDraft(draftOf(t.id)));
      expect(() => draftToExperiment(d), t.id).not.toThrow();
    }
  });

  it('every blank design is a valid experiment', () => {
    BLANK_DESIGNS.forEach((b, i) => {
      const exp = draftToExperiment(blankDesign(i));
      expect(exp.title, b.label).toBe(b.title);
      expect(exp.groups).toHaveLength(1);
    });
  });
});
