/**
 * Pieces of the manual lab page that draw what happens in a live session: the
 * view of the free box (animal, cumulative record, behaviour per trial), the
 * event strip and the trial table. The experiments of the book use the views
 * of groupViews.ts.
 */
import { mergeGroupTables, summarize, TICK_MS, type DataTable, type StimulusDef } from '../engine';
import type { Animal, ManualEvent, ManualMeasures, ManualSnapshot, ManualTrial, UsKind } from '../engine/manualSession';
import { drawCumulativeRecord, drawLines } from './chart';
import { canvasSize } from './canvasSize';
import { COLORS } from './groupViews';
import { el } from './labFields';
import { PIGEON_ACTIVITY_LABEL, PigeonBoxView } from './pigeonBox';
import { ACTIVITY_LABEL, SkinnerBoxView } from './skinnerBox';

const TICKS_PER_MIN = 60_000 / TICK_MS;
export const US_NAME: Record<UsKind, string> = { food: 'comida', shock: 'choque' };

export function clock(seconds: number, tenths = false): string {
  const t = Math.max(0, seconds);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const ss = tenths ? (Math.floor(s * 10) / 10).toFixed(1).padStart(4, '0') : String(Math.floor(s)).padStart(2, '0');
  return `${h > 0 ? `${h}:` : ''}${String(m).padStart(2, '0')}:${ss}`;
}

function canvas(label: string, className = ''): HTMLCanvasElement {
  const c = el('canvas', className);
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', label);
  return c;
}

/** Presses, food and phases of the free box, taken from the event stream. */
export class FreeBoxView {
  readonly box: SkinnerBoxView | PigeonBoxView;
  private readonly status = el('div', 'status');
  private readonly record: HTMLCanvasElement;
  private readonly behaviour: HTMLCanvasElement;
  private readonly legend = el('div', 'status');
  private readonly strength: Record<UsKind, HTMLCanvasElement>;
  private readonly responses: number[] = [];
  private readonly food: number[] = [];
  private readonly marks: number[] = [];
  private trials: ManualTrial[] = [];
  private snapshot?: ManualSnapshot;
  private readonly word: string;

  constructor(
    stage: HTMLElement,
    charts: HTMLElement,
    private readonly animal: Animal,
    private readonly stimuli: readonly StimulusDef[],
  ) {
    const boxCanvas = canvas(animal === 'rat' ? 'Caja de Skinner con la rata' : 'Caja con la paloma', 'box');
    stage.append(boxCanvas, this.status);
    this.word = animal === 'rat' ? 'Presiones' : 'Picotazos';
    if (animal === 'rat') {
      const box = new SkinnerBoxView(boxCanvas, stimuli);
      box.showBoxName = true;
      this.box = box;
    } else this.box = new PigeonBoxView(boxCanvas, stimuli);
    this.record = canvas('Registro acumulativo');
    this.behaviour = canvas('Conducta en cada ensayo');
    this.strength = { food: canvas('Expectativa de comida tras cada ensayo'), shock: canvas('Miedo aprendido tras cada ensayo') };
    charts.append(
      el('h3', undefined, `Registro acumulativo de ${this.word.toLowerCase()} (las marcas son comida)`),
      this.record,
      el('h3', undefined, 'Conducta en cada ensayo'),
      this.behaviour,
      this.legend,
    );
    const model = el('details', 'manual-model');
    model.append(el('summary', undefined, 'Lo que aprendió el animal (modelo)'));
    model.append(el('h3', undefined, 'Fuerza de cada estímulo como señal de comida'), this.strength.food);
    if (animal === 'rat') model.append(el('h3', undefined, 'Fuerza de cada estímulo como señal de choque'), this.strength.shock);
    const names = el('div', 'status');
    stimuli.forEach((s, i) => {
      const span = el('span', undefined, `━ ${s.label}   `);
      span.style.color = COLORS[i % COLORS.length] as string;
      names.append(span);
    });
    model.append(names);
    charts.append(model);
  }

  update(s: ManualSnapshot, events: readonly ManualEvent[], trials: readonly ManualTrial[]): void {
    this.snapshot = s;
    for (const e of events) {
      if (e.type === 'response') this.responses.push(e.tick);
      else if (e.type === 'food') this.food.push(e.tick);
      else if (e.type === 'contingency' || e.type === 'box' || e.type === 'rest') this.marks.push(e.tick);
    }
    for (const t of trials) this.trials.push(t);
    if (this.box instanceof PigeonBoxView) this.box.update({ activeCues: s.activeCues, hopperUp: s.hopperUp, activity: s.pigeon.activity, pecks: s.pigeon.pecks });
    else this.box.update({ activeCues: s.activeCues, usOn: s.shockOn, rat: s.rat, box: s.box });
  }

  /** Runs `fn` with the trials of another animal of the group (see crowd.ts). */
  withTrials(trials: ManualTrial[], fn: () => void): void {
    const own = this.trials;
    this.trials = trials;
    fn();
    this.trials = own;
  }

  render(): void {
    const s = this.snapshot;
    if (!s) return;
    this.status.textContent =
      this.animal === 'rat'
        ? `Rata: ${ACTIVITY_LABEL[s.rat.activity]} · presiones ${s.rat.presses} · bolitas ${s.rat.pellets} · miedo ${s.rat.fear.toFixed(2)} · día ${s.day}`
        : `Paloma: ${PIGEON_ACTIVITY_LABEL[s.pigeon.activity]} · picotazos ${s.pigeon.pecks} · veces que comió ${s.rat.pellets} · día ${s.day}`;
    const toTick = Math.max(20 * TICKS_PER_MIN, s.tick);
    drawCumulativeRecord(this.record, this.responses, this.food, { fromTick: toTick - 20 * TICKS_PER_MIN, toTick }, this.marks, TICKS_PER_MIN, COLORS[0] as string, 200);
    this.renderBehaviour();
    for (const kind of ['food', 'shock'] as const) {
      drawLines(
        this.strength[kind],
        this.stimuli.map((st, i) => ({ label: st.label, color: COLORS[i % COLORS.length] as string, values: this.trials.map((t) => t.strengths[kind][st.id] ?? 0) })),
        'Ensayos',
        1,
        (v) => v.toFixed(2),
      );
    }
  }

  /** During the stimulus against the same time just before: freezing if there was shock, or the approach to food. */
  private renderBehaviour(): void {
    const shocked = this.trials.some((t) => t.us.includes('shock')) || (this.snapshot?.rat.fear ?? 0) > 0.05;
    const rate = (n: number, seconds: number) => (seconds > 0 ? (60 * n) / seconds : null);
    const [name, unit, pick]: [string, string, (t: ManualTrial, m: ManualTrial['during']) => number | null] =
      this.animal === 'pigeon'
        ? ['Picotazos por minuto', '', (t, m) => rate(m.responses, t.measuredS)]
        : shocked
          ? ['Tiempo inmóvil por miedo', ' %', (_t, m) => m.freezingPct]
          : ['Entradas al comedero por minuto', '', (t, m) => rate(m.entries, t.measuredS)];
    drawLines(
      this.behaviour,
      [
        { label: 'Durante', color: COLORS[1] as string, values: this.trials.map((t) => pick(t, t.during)) },
        { label: 'Antes', color: COLORS[2] as string, values: this.trials.map((t) => pick(t, t.before)) },
      ],
      'Ensayos',
      shocked && this.animal === 'rat' ? 100 : 10,
      (v) => `${Math.round(v)}${unit}`,
    );
    const during = el('span', undefined, '━ durante el estímulo');
    const before = el('span', undefined, '━ en el mismo tiempo justo antes');
    during.style.color = COLORS[1] as string;
    before.style.color = COLORS[2] as string;
    this.legend.replaceChildren(`${name}: `, during, '   ', before);
  }
}

const STRIP_S = 120;

/** What happened in the last two minutes, like the paper of a polygraph. */
export class EventStrip {
  readonly canvas = canvas('Lo que pasó en los últimos dos minutos', 'strip');
  private spans: { id: string; from: number; to: number }[] = [];
  private points: { type: 'food' | 'shock' | 'response' | 'entry'; tick: number }[] = [];

  constructor(
    private readonly stimuli: readonly StimulusDef[],
    private readonly animal: Animal,
    /** Drug tolerance: the "shock" is a morphine injection. */
    private readonly drug = false,
  ) {}

  add(events: readonly ManualEvent[], now: number): void {
    for (const e of events) {
      if (e.type === 'cueOn') this.spans.push({ id: e.id ?? '', from: e.tick, to: Infinity });
      else if (e.type === 'freezeOn') this.spans.push({ id: '__freeze__', from: e.tick, to: Infinity });
      else if (e.type === 'cueOff' || e.type === 'freezeOff') {
        const id = e.type === 'freezeOff' ? '__freeze__' : e.id;
        const open = this.spans.find((s) => s.id === id && s.to === Infinity);
        if (open) open.to = e.tick;
      } else if (e.type === 'food' || e.type === 'shock' || e.type === 'response' || e.type === 'entry') this.points.push({ type: e.type, tick: e.tick });
    }
    const from = now - (STRIP_S * 1000) / TICK_MS;
    this.spans = this.spans.filter((s) => s.to >= from);
    this.points = this.points.filter((p) => p.tick >= from);
  }

  draw(now: number): void {
    const ctx = this.canvas.getContext('2d');
    const { w, h } = canvasSize(this.canvas);
    if (!ctx || w === 0 || h === 0) return;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const rows: [string, string, string][] = this.stimuli.map((s, i) => [s.id, s.label, s.color ?? (COLORS[i % COLORS.length] as string)]);
    rows.push(['food', 'Comida', '#1f9e8a']);
    if (this.animal === 'rat') rows.push(['shock', this.drug ? 'Morfina' : 'Choque', '#f07800'], ['__freeze__', 'Inmóvil', '#8a8ca8'], ['entry', 'Comedero', '#5b5d78']);
    rows.push(['response', this.animal === 'rat' ? 'Palanca' : 'Picotazos', '#251777']);
    const left = 84;
    const top = 4;
    const rowH = (h - top - 16) / rows.length;
    const span = (STRIP_S * 1000) / TICK_MS;
    const to = Math.max(now, span);
    const x = (tick: number) => left + ((tick - (to - span)) / span) * (w - left - 6);
    ctx.font = '11px Montserrat, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    rows.forEach(([id, label, color], i) => {
      const y = top + rowH * i;
      ctx.fillStyle = i % 2 === 0 ? '#f7f7fc' : '#ffffff';
      ctx.fillRect(left, y, w - left - 6, rowH);
      ctx.fillStyle = '#5b5d78';
      ctx.textAlign = 'right';
      ctx.fillText(label, left - 6, y + rowH / 2);
      ctx.fillStyle = color;
      for (const s of this.spans) if (s.id === id) ctx.fillRect(Math.max(left, x(s.from)), y + 2, Math.max(1.5, x(Math.min(s.to, now)) - Math.max(left, x(s.from))), rowH - 4);
      for (const p of this.points) if (p.type === id) ctx.fillRect(x(p.tick) - 0.75, y + 2, p.type === 'response' || p.type === 'entry' ? 1.5 : 4, rowH - 4);
    });
    ctx.fillStyle = '#5b5d78';
    ctx.textAlign = 'center';
    for (let s = 0; s <= STRIP_S; s += 30) ctx.fillText(s === STRIP_S ? 'ahora' : `−${STRIP_S - s} s`, Math.min(w - 20, left + (s / STRIP_S) * (w - left - 6)), h - 7);
  }
}

const LISTED_TRIALS = 200;

/** One row per trial, newest first: what was given and what the animal did. */
export class TrialTable {
  readonly root = el('div', 'manual-table');
  private readonly body = el('tbody');
  private readonly empty = el('p', 'hint', 'Cada vez que enciendas un estímulo aparecerá aquí una fila con lo que hiciste y lo que hizo el animal.');
  private readonly all: ManualTrial[] = [];

  constructor(
    private readonly stimuli: readonly StimulusDef[],
    private readonly animal: Animal,
    /** Trials of the other animals of the group, one list each; the table then shows the mean of all. */
    private readonly others: readonly ManualTrial[][] = [],
    private readonly drug = false,
  ) {
    const table = el('table');
    const head = el('tr');
    const measure = animal === 'rat' ? ['Inmóvil', 'Comedero', 'Palanca'] : ['Junto a la tecla', 'Picotazos'];
    for (const t of ['N.º', 'Estímulo', 'Duró', 'Consecuencia', ...measure.map((m) => `${m} (antes → durante)`)]) head.append(el('th', undefined, t));
    const thead = el('thead');
    thead.append(head);
    table.append(thead, this.body);
    this.root.append(this.empty, table);
  }

  private name(id: string): string {
    return this.stimuli.find((s) => s.id === id)?.label ?? id;
  }

  private cues(t: ManualTrial): string {
    const r = t.record;
    if (r.cues.length === 0) return 'ninguno';
    return [r.cues, r.then ?? []].filter((c) => c.length > 0).map((c) => c.map((id) => this.name(id)).join(' + ')).join(' → ');
  }

  private outcome(t: ManualTrial): string {
    if (t.us.length === 0) return 'nada';
    const what = [...new Set(t.us)].map((k) => (this.drug && k === 'shock' ? 'morfina' : US_NAME[k])).join(' y ');
    if (t.record.cues.length === 0) return what;
    return `${what}, ${t.traceS === null ? `a los ${(t.usDelayS ?? 0).toFixed(1)} s` : `${t.traceS.toFixed(1)} s después de apagarse`}`;
  }

  add(trials: readonly ManualTrial[]): void {
    for (const t of trials) {
      const i = this.all.push(t) - 1;
      const same = [t, ...this.others.flatMap((o) => (o[i] ? [o[i] as ManualTrial] : []))];
      const mean = (pick: (m: ManualMeasures) => number, unit = '') => {
        const of = (when: 'before' | 'during') => summarize(same.map((x) => pick(x[when])))?.mean ?? 0;
        const text = (v: number) => `${same.length > 1 && !unit ? v.toFixed(1) : Math.round(v)}${unit}`;
        return `${text(of('before'))} → ${text(of('during'))}`;
      };
      const cells = [String(t.record.trial), this.cues(t), `${t.durationS.toFixed(1)} s`, this.outcome(t)];
      if (this.animal === 'rat') cells.push(mean((m) => m.freezingPct, ' %'), mean((m) => m.entries), mean((m) => m.responses));
      else cells.push(mean((m) => m.nearKeyPct, ' %'), mean((m) => m.responses));
      const row = el('tr');
      for (const c of cells) row.append(el('td', undefined, c));
      this.body.prepend(row);
      if (this.body.childElementCount > LISTED_TRIALS) this.body.lastElementChild?.remove();
    }
    this.empty.hidden = this.all.length > 0;
  }

  data(): DataTable {
    if (this.others.length === 0) return this.tableOf(this.all);
    return mergeGroupTables([this.all, ...this.others].map((trials, k) => ({ name: 'Manual', animal: k + 1, table: this.tableOf(trials) })));
  }

  private tableOf(trials: readonly ManualTrial[]): DataTable {
    const rows = trials.map((t) => ({
      ensayo: t.record.trial,
      fase: t.record.phaseName,
      dia: t.day,
      caja: t.record.box ?? 'A',
      inicio_s: t.startS,
      estimulo: this.cues(t),
      duracion_s: t.durationS,
      consecuencia: t.us.map((k) => (this.drug && k === 'shock' ? 'morfina' : US_NAME[k])).join('+') || 'nada',
      demora_consecuencia_s: t.usDelayS ?? '',
      huella_s: t.traceS ?? '',
      medido_s: t.measuredS,
      inmovil_antes_pct: t.before.freezingPct,
      inmovil_durante_pct: t.during.freezingPct,
      entradas_antes: t.before.entries,
      entradas_durante: t.during.entries,
      respuestas_antes: t.before.responses,
      respuestas_durante: t.during.responses,
      cerca_tecla_antes_pct: t.before.nearKeyPct,
      cerca_tecla_durante_pct: t.during.nearKeyPct,
      comida_ganada: t.earned,
    }));
    return { columns: Object.keys(rows[0] ?? { ensayo: 0 }), rows };
  }
}
