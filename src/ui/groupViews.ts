/**
 * One panel per experimental group: the Skinner box plus the charts that fit
 * the procedure. Pavlovian groups show associative strength (and suppression
 * ratio with a lever-press baseline); operant groups show the cumulative
 * record and presses per minute.
 */
import {
  CONTEXT_CUE,
  isOperant,
  secondsToTicks,
  TICK_MS,
  type ExperimentGroup,
  type MinuteRecord,
  type OperantProtocol,
  type OperantSnapshot,
  type PavlovianProtocol,
  type SessionSnapshot,
  type TrialRecord,
} from '../engine';
import type { RunUpdate } from '../worker/messages';
import { drawCumulativeRecord, drawRateChart, drawStrengthChart, drawSuppressionChart, type Series } from './chart';
import { ACTIVITY_LABEL, SkinnerBoxView } from './skinnerBox';

// Nature palette: leaf green, terracotta, sky blue, plum (see styles.css).
export const COLORS = ['#4f7a3a', '#c0612b', '#3d7fa6', '#8a4f7d'];

const SEGMENT_LABEL: Record<SessionSnapshot['segment'], string> = {
  iti: 'intervalo entre ensayos',
  cs: 'EC presente',
  trace: 'intervalo de huella',
  us: 'EI presente',
  done: 'sesión terminada',
};

export interface GroupView {
  readonly box: SkinnerBoxView;
  update(run: RunUpdate): void;
  /** Redraw text and charts (called only when new data arrived). */
  render(): void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}

function chartCanvas(label: string): HTMLCanvasElement {
  const c = el('canvas');
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', label);
  return c;
}

function boxCanvas(name: string): HTMLCanvasElement {
  const c = chartCanvas(`Caja de Skinner con la rata, ${name}`);
  c.className = 'box';
  return c;
}

export function createGroupView(parent: HTMLElement, group: ExperimentGroup, colorIndex: number): GroupView {
  const article = el('article', 'group');
  article.append(el('h2', undefined, group.name));
  parent.append(article);
  return isOperant(group.protocol)
    ? new OperantView(article, group.name, group.protocol, colorIndex)
    : new PavlovianView(article, group.name, group.protocol);
}

class PavlovianView implements GroupView {
  readonly box: SkinnerBoxView;
  private readonly records: TrialRecord[] = [];
  private snapshot?: SessionSnapshot;
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly canvas: HTMLCanvasElement;
  private readonly suppression?: HTMLCanvasElement;
  private readonly lamps = new Map<string, HTMLElement>();
  private readonly series: Series[] = [];

  constructor(root: HTMLElement, name: string, protocol: PavlovianProtocol) {
    const lampsRow = el('div', 'lamps');
    const cues = protocol.stimuli.map((s) => ({ id: s.id, label: s.label }));
    if (protocol.context.enabled) cues.push({ id: CONTEXT_CUE, label: 'Contexto' });
    cues.forEach((c, i) => {
      const color = COLORS[i % COLORS.length] as string;
      this.series.push({ cue: c.id, label: c.label, color });
      if (c.id === CONTEXT_CUE) return;
      const lamp = el('span', 'lamp', `${c.label} (${c.id})`);
      lamp.style.setProperty('--lamp-color', color);
      lampsRow.append(lamp);
      this.lamps.set(c.id, lamp);
    });
    const usLamp = el('span', 'lamp us', 'EI (choque)');
    lampsRow.append(usLamp);
    this.lamps.set('__US__', usLamp);
    const legend = el('div', 'status');
    legend.innerHTML = this.series
      .map((s) => `<span style="color:${s.color}">━ V(${s.cue === CONTEXT_CUE ? 'Contexto' : s.label})</span>`)
      .join(' &nbsp; ');
    const bc = boxCanvas(name);
    this.canvas = chartCanvas(`Fuerza asociativa por ensayo, ${name}`);
    root.append(lampsRow, this.status, bc, this.counters, el('h3', undefined, 'Fuerza asociativa (V)'), this.canvas, legend);
    if (protocol.baseline) {
      this.suppression = chartCanvas(`Razón de supresión por ensayo, ${name}`);
      root.append(el('h3', undefined, 'Razón de supresión (0.5 = sin supresión, 0 = supresión total)'), this.suppression);
    }
    this.box = new SkinnerBoxView(bc, protocol.stimuli);
  }

  update(run: RunUpdate): void {
    this.records.push(...run.newTrials);
    this.snapshot = run.snapshot as SessionSnapshot;
    this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    if (s) {
      this.status.textContent = `${s.phaseName} · ensayo ${s.trial}/${s.totalTrials} · ${SEGMENT_LABEL[s.segment]} · t = ${s.timeS.toFixed(1)} s`;
      for (const [id, lamp] of this.lamps) lamp.classList.toggle('on', id === '__US__' ? s.usOn : s.activeCues.includes(id));
      let last: TrialRecord | undefined;
      for (let i = this.records.length - 1; i >= 0 && !last; i--) {
        if (this.records[i]!.suppressionRatio !== undefined) last = this.records[i];
      }
      const parts = [`Rata: ${ACTIVITY_LABEL[s.rat.activity]}`, `miedo ${s.rat.fear.toFixed(2)}`];
      if (this.suppression) {
        parts.push(`presiones ${s.rat.presses}`, `bolitas de comida ${s.rat.pellets}`);
        if (last) {
          const ratio = last.suppressionRatio === null ? '—' : (last.suppressionRatio ?? 0).toFixed(2);
          parts.push(`último ensayo: ${last.preCsPresses} antes / ${last.csPresses} durante el EC → razón ${ratio}`);
        }
      }
      this.counters.textContent = parts.join(' · ');
    }
    drawStrengthChart(this.canvas, this.records, this.series);
    if (this.suppression) drawSuppressionChart(this.suppression, this.records, this.series[0]?.color ?? COLORS[0]!);
  }
}

const TICKS_PER_MIN = (60 * 1000) / TICK_MS;
/** Paper shown by default: a few minutes, like the records in fig. 7.8. */
const RECORD_WINDOW_MIN = 5;
// Phase colours for the rate bars: training in the group colour, then earth and sky.
const PHASE_COLORS = ['#4f7a3a', '#c0612b', '#3d7fa6', '#8a4f7d'];

class OperantView implements GroupView {
  readonly box: SkinnerBoxView;
  private readonly presses: number[] = [];
  private readonly reinforcers: number[] = [];
  private readonly minutes: MinuteRecord[] = [];
  private snapshot?: OperantSnapshot;
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly record: HTMLCanvasElement;
  private readonly rate: HTMLCanvasElement;
  private readonly totalTicks: number;
  private readonly phaseStarts: number[] = [];
  private readonly color: string;
  /**
   * Minutes of paper shown; null = the whole session; undefined = automatic
   * (a short moving strip while running, the whole session once it ends).
   */
  private windowChoice: number | null | undefined = undefined;
  private toggleButtons: [HTMLButtonElement, number | null][] = [];

  private get windowMin(): number | null {
    if (this.windowChoice !== undefined) return this.windowChoice;
    return this.snapshot?.done ? null : RECORD_WINDOW_MIN;
  }

  constructor(root: HTMLElement, name: string, protocol: OperantProtocol, colorIndex: number) {
    this.color = COLORS[colorIndex % COLORS.length] as string;
    let t = 0;
    for (const ph of protocol.phases) {
      this.phaseStarts.push(t);
      t += secondsToTicks(ph.durationS);
    }
    this.totalTicks = t;
    const bc = boxCanvas(name);
    this.record = chartCanvas(`Registro acumulativo, ${name}`);
    this.rate = chartCanvas(`Presiones por minuto, ${name}`);
    root.append(
      this.status,
      bc,
      this.counters,
      el('h3', undefined, 'Registro acumulativo (las marcas indican cada bolita de comida)'),
      this.windowToggle(),
      this.record,
      el('h3', undefined, 'Tasa de respuesta'),
      this.rate,
    );
    this.box = new SkinnerBoxView(bc, []);
  }

  private windowToggle(): HTMLElement {
    const row = el('div', 'toggle');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Tramo del registro');
    const options: [string, number | null][] = [
      [`Últimos ${RECORD_WINDOW_MIN} min`, RECORD_WINDOW_MIN],
      ['Sesión completa', null],
    ];
    this.toggleButtons = options.map(([label, value]) => {
      const b = el('button', undefined, label);
      b.type = 'button';
      b.addEventListener('click', () => {
        this.windowChoice = value;
        this.render();
      });
      return [b, value];
    });
    row.append(...this.toggleButtons.map(([b]) => b));
    return row;
  }

  update(run: RunUpdate): void {
    this.presses.push(...run.newPresses);
    this.reinforcers.push(...run.newReinforcers);
    this.minutes.push(...run.newMinutes);
    this.snapshot = run.snapshot as OperantSnapshot;
    this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    if (s) {
      const min = s.timeS / 60;
      this.status.textContent = `${s.phaseName} · programa: ${s.schedule} · t = ${Math.floor(min)} min ${Math.floor(s.timeS % 60)} s${s.done ? ' · sesión terminada' : ''}`;
      const lastMin = this.minutes[this.minutes.length - 1];
      this.counters.textContent = [
        `Rata: ${ACTIVITY_LABEL[s.rat.activity]}`,
        `presiones ${s.rat.presses}`,
        `bolitas de comida ${s.reinforcers}`,
        lastMin ? `último minuto: ${lastMin.presses} presiones` : '',
        `fuerza de la respuesta ${s.strength.toFixed(2)}`,
      ]
        .filter(Boolean)
        .join(' · ');
    }
    for (const [b, value] of this.toggleButtons) b.classList.toggle('active', value === this.windowMin);
    const now = this.snapshot?.tick ?? 0;
    const view =
      this.windowMin === null
        ? { fromTick: 0, toTick: this.totalTicks }
        : (() => {
            const span = this.windowMin * TICKS_PER_MIN;
            const toTick = Math.max(span, now);
            return { fromTick: toTick - span, toTick };
          })();
    // A short strip uses a lower paper height so slopes and pauses stand out.
    const resetAt = this.windowMin === null ? 500 : 200;
    drawCumulativeRecord(this.record, this.presses, this.reinforcers, view, this.phaseStarts, TICKS_PER_MIN, this.color, resetAt);
    drawRateChart(this.rate, this.minutes, this.totalTicks / TICKS_PER_MIN, PHASE_COLORS);
  }
}
