import { describe, expect, it } from 'vitest';
import { findTemplate, toCsv } from '../src/engine';
import { esc } from '../src/ui/html';
import { FILE_LIMITS, parseLabFile, serializeLabDraft, type LabDraft } from '../src/ui/lab';

const draft = (mutate: (p: Record<string, unknown>) => void = () => {}, name = 'Grupo'): string => {
  const p = JSON.parse(JSON.stringify(findTemplate('bloqueo-kamin')!.groups[0]!.protocol));
  mutate(p);
  return serializeLabDraft({ title: 't', description: 'd', groups: [{ name, protocol: p }] } as LabDraft);
};

describe('security of shared files and exports', () => {
  it('escapes names before they reach innerHTML', () => {
    expect(esc('<img src=x onerror="alert(1)">')).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
    expect(esc("a & b's")).toBe('a &amp; b&#39;s');
  });

  it('neutralises spreadsheet formulas in CSV text cells but keeps numbers', () => {
    const csv = toCsv({ columns: ['grupo', 'v'], rows: [{ grupo: '=HYPERLINK("http://x")', v: -0.5 }, { grupo: '@SUM(A1)', v: 1 }, { grupo: '+1', v: 2 }] });
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")";-0,5`);
    expect(csv).toContain("'@SUM(A1);1");
    expect(csv).toContain("'+1;2");
  });

  it('rejects files with absurd numbers, endless trials or a null protocol', () => {
    expect(() => parseLabFile(draft((p) => ((p.phases as { trials: { count: number }[] }[])[0]!.trials[0]!.count = 1e9)))).toThrow(/fuera de rango|demasiados/);
    expect(() => parseLabFile(draft((p) => ((p.phases as { trials: { count: number }[] }[])[0]!.trials[0]!.count = FILE_LIMITS.trials + 1)))).toThrow(/demasiados ensayos/);
    expect(() => parseLabFile(JSON.stringify({ format: JSON.parse(draft()).format, version: 1, groups: [{ name: 'x', protocol: null }] }))).toThrow(/sin protocolo/);
    expect(() => parseLabFile(' '.repeat(FILE_LIMITS.bytes + 1))).toThrow(/demasiado grande/);
  });

  it('keeps a hostile group name as plain text (escaped when shown)', () => {
    const d = parseLabFile(draft(undefined, '<script>alert(1)</script>'));
    expect(d.groups[0]!.name).toBe('<script>alert(1)</script>');
    expect(esc(d.groups[0]!.name)).not.toContain('<script>');
  });
});
