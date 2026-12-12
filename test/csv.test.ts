import { describe, expect, it } from 'vitest';
import {
  findTemplate,
  mergeGroupTables,
  OperantSession,
  operantMinutesTable,
  PavlovianSession,
  ShapingSession,
  shapingMinutesTable,
  toCsv,
  trialsTable,
  type OperantProtocol,
  type PavlovianProtocol,
  type ShapingProtocol,
} from '../src/engine';

const lines = (csv: string) => csv.replace(/^﻿/, '').trimEnd().split('\r\n');

describe('CSV export', () => {
  it('uses semicolons, decimal commas and quotes when needed', () => {
    const csv = toCsv({ columns: ['a', 'b', 'c', 'd'], rows: [{ a: 0.123456, b: 'x;y', c: true, d: null }] });
    expect(csv.startsWith('﻿')).toBe(true);
    expect(lines(csv)).toEqual(['a;b;c;d', '0,1235;"x;y";sí;']);
  });

  it('writes one row per Pavlovian trial with V of every cue and the suppression ratio', () => {
    const g = findTemplate('supresion-condicionada')!.groups[0]!;
    const s = new PavlovianSession(g.protocol as PavlovianProtocol, 7);
    while (!s.done) s.step();
    const t = trialsTable(s.trialLog);
    expect(t.rows.length).toBe(s.trialLog.length);
    expect(t.columns).toContain('razon_supresion');
    expect(t.columns.some((c) => c.startsWith('V('))).toBe(true);
    expect(lines(toCsv(t)).length).toBe(s.trialLog.length + 1);
  });

  it('writes one row per operant minute, with the component in multiple schedules', () => {
    const g = findTemplate('discriminacion-luz')!.groups[0]!;
    const s = new OperantSession(g.protocol as OperantProtocol, 3);
    while (!s.done) s.step();
    const t = operantMinutesTable(s.minuteLog);
    expect(t.rows.length).toBe(s.minuteLog.length);
    expect(t.columns).toContain('estimulo');
    const total = t.rows.reduce((a, r) => a + (r.respuestas as number), 0);
    expect(total).toBeGreaterThan(0);
  });

  it('writes shaping bouts per class and merges groups with a group column', () => {
    const g = findTemplate('moldeamiento')!.groups.find((x) => (x.protocol as ShapingProtocol).trainer === 'auto')!;
    const s = new ShapingSession(g.protocol as ShapingProtocol, 5);
    while (!s.done) s.step();
    const shaping = shapingMinutesTable(s.minuteLog);
    expect(shaping.columns).toContain('episodios_presiona');
    const merged = mergeGroupTables([
      { name: 'A', table: shaping },
      { name: 'B', table: { columns: ['minuto', 'otra'], rows: [{ minuto: 1, otra: 2 }] } },
    ]);
    expect(merged.columns[0]).toBe('grupo');
    expect(merged.columns).toContain('otra');
    expect(merged.rows.length).toBe(shaping.rows.length + 1);
    expect(merged.rows.at(-1)).toMatchObject({ grupo: 'B', minuto: 1 });
  });
});
