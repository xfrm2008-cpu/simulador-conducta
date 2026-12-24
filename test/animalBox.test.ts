/** Groups of subjects: putting another animal in the box (src/ui/skinnerBox.ts, pigeonBox.ts, animalLook.ts). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GROUP_SIZE } from '../src/engine';
import { animalLook } from '../src/ui/animalLook';
import { PigeonBoxView } from '../src/ui/pigeonBox';
import { SkinnerBoxView, type BoxSnapshot } from '../src/ui/skinnerBox';
import { soundFx } from '../src/ui/sound';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= { devicePixelRatio: 1 };
});
vi.mock('../src/ui/canvasSize', () => ({ canvasSize: () => ({ w: 0, h: 0 }) }));

/** Any 2D context will do: with size 0 nothing is painted, only the animation advances. */
const canvas = { getContext: () => ({}) } as unknown as HTMLCanvasElement;
const rat = (presses: number, activity = 'explore', pellets = 0) => ({ activeCues: [], usOn: false, rat: { presses, pellets, activity } }) as unknown as BoxSnapshot;
const anim = (b: SkinnerBoxView) => (b as unknown as { anim: { leverDown: number; x: number } }).anim;

afterEach(() => vi.restoreAllMocks());

describe('changing the animal in the box', () => {
  it('does not move the lever or sound because the other animal has another number of presses', () => {
    const report = vi.spyOn(soundFx, 'report');
    const b = new SkinnerBoxView(canvas, []);
    b.update(rat(0));
    b.draw(0.016);
    b.update(rat(1));
    b.draw(0.016);
    expect(anim(b).leverDown).toBeGreaterThan(0);
    b.showAnimal(4);
    b.update(rat(57, 'explore', 9));
    b.draw(0.016);
    expect(anim(b).leverDown).toBe(0);
    // Its latest data arrive a moment later: still the past.
    b.catchUp();
    b.update(rat(60, 'explore', 10));
    b.draw(0.016);
    expect(anim(b).leverDown).toBe(0);
    expect(report.mock.calls.slice(2).every(([, events]) => events.length === 0)).toBe(true);
    // From here on its presses are seen and heard.
    b.update(rat(61, 'press', 10));
    b.draw(0.016);
    expect(anim(b).leverDown).toBeGreaterThan(0);
    expect(report.mock.calls.at(-1)![1]).toContain('press');
  });

  it('each animal appears in its own place, or where its conduct puts it', () => {
    const b = new SkinnerBoxView(canvas, []);
    const place = (k: number, activity: string) => {
      b.showAnimal(k);
      b.update(rat(3, activity));
      b.draw(0.016);
      return anim(b).x;
    };
    expect(Math.abs(place(1, 'explore') - place(2, 'explore'))).toBeGreaterThan(30);
    expect(place(3, 'press')).toBe(place(4, 'press'));
  });

  it('the pigeon does not peck out loud for what it did before', () => {
    const report = vi.spyOn(soundFx, 'report');
    const b = new PigeonBoxView(canvas, []);
    const s = (pecks: number) => ({ activeCues: [], hopperUp: false, activity: 'near' as const, pecks });
    b.update(s(2));
    b.showAnimal(7);
    b.update(s(40));
    expect(report.mock.calls.at(-1)![1]).toEqual([]);
    b.update(s(41));
    expect(report.mock.calls.at(-1)![1]).toEqual(['peck']);
  });

  it('the animals of a group all look different, and the first is the one of the single-subject mode', () => {
    const looks = Array.from({ length: GROUP_SIZE }, (_, k) => animalLook(k));
    expect(new Set(looks.map((l) => JSON.stringify(l.mark))).size).toBe(GROUP_SIZE);
    expect(looks[0]).toMatchObject({ number: 1, mark: null, scale: 1 });
    for (const l of looks) expect(Math.abs(l.scale - 1)).toBeLessThanOrEqual(0.08);
  });
});
