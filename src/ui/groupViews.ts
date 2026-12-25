/**
 * One panel per experimental group: the Skinner box plus the charts that fit
 * the procedure. Pavlovian groups show associative strength (and suppression
 * ratio with a lever-press baseline); operant groups show the cumulative
 * record and presses per minute.
 */
import {
  isDrink,
  drinkRecordsTable,
  isGeneralization,
  keyComponentsTable,
  isDmts,
  isCategory,
  dmtsTrialsTable,
  categoryTrialsTable,
  CATEGORY_ICONS,
  CATEGORY_NAMES,
  type CategoryProtocol,
  type CategorySnapshot,
  type CategoryTrial,
  type DmtsProtocol,
  type DmtsSnapshot,
  type DmtsTrial,
  type GeneralizationProtocol,
  type GeneralizationSnapshot,
  type KeyComponentRecord,
  type DrinkProtocol,
  type DrinkRecord,
  type DrinkSnapshot,
  isEconomy,
  isRegulation,
  isMaze,
  mazeTrialsTable,
  type MazeProtocol,
  type MazeSnapshot,
  type MazeTrial,
  regulationSessionsTable,
  REGULATION_ACTIVITIES,
  REGULATION_LABEL,
  REGULATION_UNIT_S,
  type RegulationProtocol,
  type RegulationRecord,
  type RegulationSnapshot,
  economyDaysTable,
  type EconomyDay,
  type EconomyProtocol,
  type EconomySnapshot,
  isPit,
  pitSummary,
  pitTrialsTable,
  type PitProtocol,
  type PitSnapshot,
  type PitTrial,
  isTiming,
  peakCurve,
  bisectionCurve,
  timingTrialsTable,
  TIMING_SIGNAL,
  type TimingProtocol,
  type TimingSnapshot,
  type TimingTrial,
  isHabituation,
  habituationBoxStimuli,
  habituationTrialsTable,
  type HabituationProtocol,
  type HabituationSnapshot,
  type HabituationTrial,
  isPeriodic,
  periodicMinutesTable,
  PERIODIC_ACTIVITIES,
  PERIODIC_LABEL,
  PROFILE_BIN_S,
  type PeriodicMinute,
  type PeriodicProtocol,
  type PeriodicSnapshot,
  aversiveMinutesTable,
  aversiveTrialsTable,
  isAversive,
  procedureLabel,
  WARNING_CUE,
  type AversiveMinute,
  type AversiveProtocol,
  type AversiveSnapshot,
  type AversiveTrial,
  CONTEXT_CUE,
  isOperant,
  isShaping,
  isChoice,
  isDelayChoice,
  choiceMinutesTable,
  delayChoiceTrialsTable,
  type DelayChoiceProtocol,
  type DelayChoiceSnapshot,
  type DelayChoiceTrial,
  type ChoiceMinute,
  type ChoiceProtocol,
  type ChoiceSnapshot,
  SHAPING_CLASSES,
  SHAPING_LABEL,
  type ShapingMinute,
  type ShapingProtocol,
  type ShapingSnapshot,
  secondsToTicks,
  TICK_MS,
  type ExperimentGroup,
  type DataTable,
  trialsTable,
  operantMinutesTable,
  shapingMinutesTable,
  type MinuteRecord,
  type OperantProtocol,
  type OperantSnapshot,
  type PavlovianProtocol,
  type SessionSnapshot,
  type TrialRecord,
} from '../engine';
import type { RunUpdate } from '../worker/messages';
import { drawBars } from './bars';
import { esc } from './html';
import type { BarRow } from './plots';
import { RunLog } from './runLog';
import {
  drawCumulativeRecord,
  drawDistributionChart,
  drawLines,
  drawRateChart,
  drawStrengthChart,
  drawSuppressionChart,
  type Series,
} from './chart';
import { ACTIVITY_LABEL, SkinnerBoxView } from './skinnerBox';
import { MazeBoxView } from './mazeBox';
import { PIGEON_ACTIVITY_LABEL, PigeonBoxView, wavelengthColor } from './pigeonBox';
import { blockPhasesText, habituationBlocks, phaseSuppression, renderCategoryTransfer, renderChoiceBars } from './figures';

// Samay palette: navy, orange, clinical blue, plus teal and plum for more groups (see styles.css).
export const COLORS = ['#251777', '#f07800', '#5b6ee8', '#b23a7a', '#1f9e8a'];

const SEGMENT_LABEL: Record<SessionSnapshot['segment'], string> = {
  iti: 'intervalo entre ensayos',
  cs: 'EC presente',
  trace: 'intervalo de huella',
  us: 'EI presente',
  done: 'sesión terminada',
};

export interface GroupView {
  readonly box: {
    draw(dt: number): void;
    /** Groups of subjects: name the animal in the box, put another one in it, and take its next data as a starting point. */
    label(animal: number): void;
    showAnimal(animal: number): void;
    catchUp(): void;
  };
  /** The data the view shows: those of the animal in the box. */
  readonly log: RunLog;
  /** Show another animal of the group (render() and table() use it from now on). */
  use(log: RunLog): void;
  /** Adds news to the current data and moves the animal in the box. */
  update(run: RunUpdate): void;
  /** Puts the box in the state of the current data. */
  animate(): void;
  /** Redraw text and charts (called only when new data arrived). */
  render(): void;
  /** Results so far, for the CSV export. */
  table(): DataTable;
}

/** The part every view shares: it draws whatever animal's data it is given. */
abstract class AnimalView implements GroupView {
  abstract readonly box: GroupView['box'];
  log = new RunLog();

  use(log: RunLog): void {
    this.log = log;
  }

  update(run: RunUpdate): void {
    this.log.add(run);
    this.animate();
  }

  abstract animate(): void;
  abstract render(): void;
  abstract table(): DataTable;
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

export interface GroupActions {
  /** Shaping: deliver a pellet to this group's rat. */
  reinforce(): void;
}

export function createGroupView(
  parent: HTMLElement,
  group: ExperimentGroup,
  colorIndex: number,
  actions: GroupActions,
): GroupView {
  const article = el('article', 'group');
  article.append(el('h2', undefined, group.name));
  parent.append(article);
  const p = group.protocol;
  if (isOperant(p)) return new OperantView(article, group.name, p, colorIndex);
  if (isShaping(p)) return new ShapingView(article, group.name, p, colorIndex, actions);
  if (isChoice(p)) return new ChoiceView(article, group.name, p);
  if (isDelayChoice(p)) return new DelayChoiceView(article, group.name, p);
  if (isAversive(p)) return new AversiveView(article, group.name, p);
  if (isPeriodic(p)) return new PeriodicView(article, group.name, p);
  if (isHabituation(p)) return new HabituationView(article, group.name, p);
  if (isTiming(p)) return new TimingView(article, group.name, p);
  if (isPit(p)) return new PitView(article, group.name, p);
  if (isEconomy(p)) return new EconomyView(article, group.name, p);
  if (isRegulation(p)) return new RegulationView(article, group.name, p);
  if (isMaze(p)) return new MazeView(article, group.name, p);
  if (isDrink(p)) return new DrinkView(article, group.name, p);
  if (isGeneralization(p)) return new GeneralizationView(article, group.name, p);
  if (isDmts(p)) return new DmtsView(article, group.name, p);
  if (isCategory(p)) return new CategoryView(article, group.name, p);
  return new PavlovianView(article, group.name, p);
}

class PavlovianView extends AnimalView {
  readonly box: SkinnerBoxView | PigeonBoxView;
  private readonly showBoxName: boolean;
  private readonly pecks?: HTMLCanvasElement;
  private readonly near?: HTMLCanvasElement;
  private get records(): TrialRecord[] {
    return this.log.trials;
  }
  private get snapshot(): SessionSnapshot | undefined {
    return this.log.snapshot as SessionSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly canvas: HTMLCanvasElement;
  private readonly suppression?: HTMLCanvasElement;
  private readonly lamps = new Map<string, HTMLElement>();
  private readonly series: Series[] = [];
  /** Phases without learning (tests): their trials are listed with the predicted response ΣV. */
  private readonly testPhases: Set<number>;
  private readonly testBox?: HTMLElement;
  private readonly attention?: HTMLCanvasElement;
  private readonly latency?: HTMLCanvasElement;
  private readonly goal?: HTMLCanvasElement;
  private readonly search?: HTMLCanvasElement;
  private readonly parts?: HTMLCanvasElement;
  private readonly byType?: HTMLCanvasElement;
  private readonly byTypeLegend?: HTMLElement;
  private readonly form?: HTMLElement;

  constructor(root: HTMLElement, name: string, protocol: PavlovianProtocol) {
    super();
    this.testPhases = new Set(protocol.phases.flatMap((ph, i) => (ph.learning === false && !ph.reminder ? [i] : [])));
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
    const usLamp = el('span', 'lamp us', protocol.signTracking ? 'EI (grano)' : protocol.goalTracking ? 'EI (comida)' : protocol.drug ? 'EI (morfina)' : 'EI (choque)');
    lampsRow.append(usLamp);
    this.lamps.set('__US__', usLamp);
    const legend = el('div', 'status');
    legend.innerHTML = this.series
      .map((s) => `<span style="color:${esc(s.color)}">━ V(${s.cue === CONTEXT_CUE ? 'Contexto' : esc(s.label)})</span>`)
      .join(' &nbsp; ');
    if (protocol.extinction) {
      legend.innerHTML += ' &nbsp; <span class="muted">┄ aprendizaje original (la extinción no lo borra)</span>';
    }
    const bc = boxCanvas(name);
    this.canvas = chartCanvas(`Fuerza asociativa por ensayo, ${name}`);
    root.append(lampsRow, this.status, bc, this.counters);
    // With a lever-press baseline the suppression ratio is the observed measure, so it goes first
    // and V follows as what the rat has learned.
    if (protocol.baseline) {
      this.suppression = chartCanvas(`Razón de supresión por ensayo, ${name}`);
      root.append(el('h3', undefined, 'Razón de supresión (0.5 = sin supresión, 0 = supresión total)'), this.suppression);
    }
    if (protocol.drug) {
      this.latency = chartCanvas(`Latencia para lamerse la pata en la placa caliente, ${name}`);
      root.append(el('h3', undefined, 'Latencia para lamerse la pata en la placa caliente, en segundos (más larga = menos dolor)'), this.latency);
    }
    root.append(el('h3', undefined, protocol.baseline || protocol.drug ? 'Fuerza asociativa (V): lo que la rata aprendió' : 'Fuerza asociativa (V)'), this.canvas, legend);
    if (protocol.attention) {
      const modelName = protocol.attention.model === 'pearce-hall' ? 'Pearce-Hall' : 'Mackintosh';
      this.attention = chartCanvas(`Atención a cada estímulo por ensayo, ${name}`);
      const attLegend = el('div', 'status');
      attLegend.innerHTML = this.series
        .filter((s) => s.cue !== CONTEXT_CUE)
        .map((s) => `<span style="color:${esc(s.color)}">━ α(${esc(s.label)})</span>`)
        .join(' &nbsp; ');
      root.append(el('h3', undefined, `Atención (α) según ${modelName}`), this.attention, attLegend);
    }
    if (this.testPhases.size > 0) {
      this.testBox = el('div', 'test-results');
      const title = protocol.context.enabled
        ? 'Prueba (sin aprendizaje): respuesta predicha ΣV, contexto incluido'
        : 'Prueba (sin aprendizaje): respuesta predicha ΣV';
      root.append(el('h3', undefined, title), this.testBox);
    }
    if (protocol.occasionSetting) {
      this.byType = chartCanvas(`Respuesta en cada tipo de ensayo del entrenamiento, ${name}`);
      this.byTypeLegend = el('div', 'status');
      this.form = el('div', 'test-results');
      const formLegend = el('div', 'status');
      formLegend.innerHTML = `<span style="color:${COLORS[2]}">━ por el estímulo objetivo (sacudir la cabeza ante el tono), en %</span> &nbsp; <span style="color:${COLORS[1]}">━ el resto, por la asociación directa del rasgo (erguirse ante la luz)</span>`;
      root.append(
        el('h3', undefined, 'Respuesta en cada tipo de ensayo durante el entrenamiento (fig. 5.10)'),
        this.byType,
        this.byTypeLegend,
        el('h3', undefined, 'De dónde viene la respuesta en la prueba (fig. 5.12)'),
        this.form,
        formLegend,
      );
    }
    if (protocol.goalTracking) {
      this.goal = chartCanvas(`Entradas al comedero durante el EC y antes del EC, ${name}`);
      const goalLegend = el('div', 'status');
      goalLegend.innerHTML = `<span style="color:${COLORS[1]}">━ durante el EC</span> &nbsp; <span style="color:${COLORS[2]}">━ antes del EC (mismo tiempo)</span>`;
      root.append(el('h3', undefined, `Entradas al comedero por ensayo, en bloques de ${GOAL_BLOCK} ensayos con EC (fig. 3.8B)`), this.goal, goalLegend);
    }
    if (protocol.behaviorSystem) {
      this.search = chartCanvas(`Búsqueda focal y general durante el EC, ${name}`);
      const legend = el('div', 'status');
      legend.innerHTML = `<span style="color:${COLORS[1]}">━ búsqueda focal (entradas al comedero)</span> &nbsp; <span style="color:${COLORS[3]}">━ búsqueda general (recorridos de la caja)</span>`;
      root.append(el('h3', undefined, `Por minuto de EC, menos antes del EC, en bloques de ${GOAL_BLOCK} ensayos (fig. 5.19)`), this.search, legend);
    }
    if (protocol.delayTiming) {
      this.parts = chartCanvas(`Razón de supresión en cada quinto del EC, ${name}`);
      const legend = el('div', 'status');
      legend.innerHTML = `<span style="color:${COLORS[2]}">━ primeros ensayos (3 a 6)</span> &nbsp; <span style="color:${COLORS[1]}">━ últimos ${DELAY_LAST_TRIALS} ensayos</span>`;
      root.append(el('h3', undefined, 'Razón de supresión en cada quinto del EC (fig. 8.29A)'), this.parts, legend);
    }
    if (protocol.signTracking) {
      this.pecks = chartCanvas(`Picotazos por segundo a la tecla iluminada, ${name}`);
      this.near = chartCanvas(`Tiempo junto a la tecla, ${name}`);
      const nearLegend = el('div', 'status');
      nearLegend.innerHTML = `<span style="color:${COLORS[1]}">━ con la tecla encendida</span> &nbsp; <span style="color:${COLORS[2]}">━ el mismo tiempo antes (tecla apagada)</span>`;
      root.append(
        el('h3', undefined, `Picotazos por segundo con la tecla encendida, en bloques de ${PIGEON_BLOCK} ensayos (fig. 3.7B)`),
        this.pecks,
        el('h3', undefined, `Porcentaje del tiempo junto a la tecla, en bloques de ${PIGEON_BLOCK} ensayos (seguimiento de señales)`),
        this.near,
        nearLegend,
      );
    }
    this.showBoxName = protocol.phases.some((ph) => ph.box !== undefined);
    if (protocol.signTracking) {
      this.box = new PigeonBoxView(bc, protocol.stimuli);
    } else {
      const box = new SkinnerBoxView(bc, protocol.stimuli);
      box.showBoxName = this.showBoxName;
      this.box = box;
    }
  }

  table(): DataTable {
    return trialsTable(this.records);
  }

  private renderTests(box: HTMLElement): void {
    renderTestBars(box, this.records.filter((r) => this.testPhases.has(r.phaseIndex)));
  }

  animate(): void {
    const s = this.snapshot;
    if (!s) return;
    if (this.box instanceof PigeonBoxView) {
      this.box.update({ activeCues: s.activeCues, hopperUp: s.segment === 'us', activity: s.pigeon?.activity ?? 'away', pecks: s.pigeon?.pecks ?? 0, phase: s.phaseName, done: s.done });
    } else {
      this.box.update(s);
    }
  }

  render(): void {
    const s = this.snapshot;
    if (s) {
      const where = this.showBoxName ? ` · caja ${s.box}` : '';
      this.status.textContent = `${s.phaseName}${where} · ensayo ${s.trial}/${s.totalTrials} · ${SEGMENT_LABEL[s.segment]} · t = ${s.timeS.toFixed(1)} s`;
      for (const [id, lamp] of this.lamps) lamp.classList.toggle('on', id === '__US__' ? s.usOn || (s.pigeon !== undefined && s.segment === 'us') : s.activeCues.includes(id));
      let last: TrialRecord | undefined;
      for (let i = this.records.length - 1; i >= 0 && !last; i--) {
        if (this.records[i]!.suppressionRatio !== undefined) last = this.records[i];
      }
      const parts = s.pigeon ? [`Paloma: ${PIGEON_ACTIVITY_LABEL[s.pigeon.activity]}`, `picotazos ${s.pigeon.pecks}`] : [`Rata: ${ACTIVITY_LABEL[s.rat.activity]}`];
      if (s.pigeon) {
        // No food-cup entries or fear for the pigeon.
      } else if (s.usKind === 'food') parts.push(`entradas al comedero ${s.entries ?? 0}`);
      else if (s.usKind === 'drug') {
        const r = this.records.at(-1);
        if (r?.pawLickLatencyS !== undefined) parts.push(`última latencia en la placa caliente ${r.pawLickLatencyS.toFixed(1)} s (${r.us ? 'con morfina' : 'con salina'})`);
      }
      else parts.push(`miedo ${s.rat.fear.toFixed(2)}`);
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
    if (this.latency) {
      drawLines(
        this.latency,
        [{ label: 'Latencia', color: COLORS[0] as string, values: this.records.map((r) => r.pawLickLatencyS ?? null) }],
        'Ensayos (un día cada uno)',
        32,
        (v) => `${v.toFixed(0)} s`,
        { phases: this.records.map((r) => r.phaseName) },
      );
    }
    if (this.testBox) this.renderTests(this.testBox);
    if (this.attention) {
      drawLines(
        this.attention,
        this.series
          .filter((s) => s.cue !== CONTEXT_CUE)
          .map((s) => ({ label: s.label, color: s.color, values: this.records.map((r) => r.attention?.[s.cue] ?? null) })),
        'Ensayos',
        1,
        (v) => v.toFixed(2),
      );
    }
    if (this.suppression) drawSuppressionChart(this.suppression, this.records, this.series[0]?.color ?? COLORS[0]!, this.series);
    if (this.byType && this.byTypeLegend) {
      const byLabel = new Map<string, number[]>();
      for (const r of this.records) {
        if (this.testPhases.has(r.phaseIndex) || r.cues.length === 0) continue;
        byLabel.set(r.label, [...(byLabel.get(r.label) ?? []), r.prediction]);
      }
      const series = [...byLabel].map(([label, values], i) => ({ label, color: COLORS[(i + 1) % COLORS.length] as string, values }));
      drawLines(this.byType, series, 'Ensayos de cada tipo', 1, (v) => v.toFixed(2));
      this.byTypeLegend.innerHTML = series.map((x) => `<span style="color:${esc(x.color)}">━ ${esc(x.label)}</span>`).join(' &nbsp; ');
    }
    if (this.form) renderResponseForm(this.form, this.records.filter((r) => this.testPhases.has(r.phaseIndex)));
    if (this.pecks && this.near) {
      const blocks = pigeonBlocks(this.records);
      drawLines(this.pecks, [{ label: 'Picotazos por segundo', color: COLORS[0] as string, values: blocks.map((b) => b.pecksPerS) }], `Bloques de ${PIGEON_BLOCK} ensayos`, 1, (v) => v.toFixed(2));
      drawLines(
        this.near,
        [
          { label: 'Tecla encendida', color: COLORS[1] as string, values: blocks.map((b) => b.nearPct) },
          { label: 'Antes', color: COLORS[2] as string, values: blocks.map((b) => b.preNearPct) },
        ],
        `Bloques de ${PIGEON_BLOCK} ensayos`,
        100,
        (v) => `${Math.round(v)} %`,
      );
    }
    if (this.parts) {
      const early = this.records.slice(2, 6);
      const late = this.records.length >= 6 + DELAY_LAST_TRIALS ? this.records.slice(-DELAY_LAST_TRIALS) : [];
      drawLines(
        this.parts,
        [
          { label: 'Primeros ensayos', color: COLORS[2] as string, values: csPartMeans(early) },
          { label: 'Últimos ensayos', color: COLORS[1] as string, values: csPartMeans(late) },
        ],
        'Proporción del EC transcurrida',
        0.5,
        (v) => v.toFixed(2),
        { minPoints: 5, xTicks: ['0.2', '0.4', '0.6', '0.8', '1.0'] },
      );
    }
    if (this.search) {
      const blocks = searchBlocks(this.records);
      drawLines(
        this.search,
        [
          { label: 'Búsqueda focal', color: COLORS[1] as string, values: blocks.map((b) => b.focal) },
          { label: 'Búsqueda general', color: COLORS[3] as string, values: blocks.map((b) => b.general) },
        ],
        `Bloques de ${GOAL_BLOCK} ensayos`,
        4,
        (v) => v.toFixed(1),
      );
    }
    if (this.goal) {
      const blocks = goalBlocks(this.records);
      drawLines(
        this.goal,
        [
          { label: 'Durante el EC', color: COLORS[1] as string, values: blocks.map((b) => b.cs) },
          { label: 'Antes del EC', color: COLORS[2] as string, values: blocks.map((b) => b.pre) },
        ],
        `Bloques de ${GOAL_BLOCK} ensayos`,
        4,
        (v) => v.toFixed(1),
      );
    }
  }
}

/**
 * Occasion setting: for each compound test trial, how much of the response
 * comes through the target (head jerk to the tone) and how much through the
 * feature's direct association (rearing to the light).
 */
function renderResponseForm(box: HTMLElement, tests: readonly TrialRecord[]): void {
  const rows = tests.filter((r) => r.viaFeature !== undefined && (r.cues.length > 1 || (r.then?.length ?? 0) > 0));
  const bars = rows.map((r): BarRow => {
    const t = Math.max(0, r.viaTarget ?? 0);
    const f = Math.max(0, r.viaFeature ?? 0);
    return { label: r.label.replace(/[−+]$/, ''), value: (100 * t) / (t + f || 1), color: COLORS[2] as string };
  });
  drawBars(box, bars, {
    max: () => 100,
    format: (v) => `${Math.round(v)} %`,
    empty: 'La prueba llega al final de la sesión.',
    restColor: COLORS[1] as string,
  });
}

/** Trials per block in the food-cup entry chart. */
const GOAL_BLOCK = 10;

/** Mean food-cup entries per trial during and before the CS, in blocks of trials with a CS. */
export function goalBlocks(records: readonly TrialRecord[]): { cs: number; pre: number }[] {
  const rows = records.filter((r) => r.csEntries !== undefined);
  const out: { cs: number; pre: number }[] = [];
  for (let i = 0; i < rows.length; i += GOAL_BLOCK) {
    const chunk = rows.slice(i, i + GOAL_BLOCK);
    out.push({
      cs: chunk.reduce((a, r) => a + (r.csEntries ?? 0), 0) / chunk.length,
      pre: chunk.reduce((a, r) => a + (r.preCsEntries ?? 0), 0) / chunk.length,
    });
  }
  return out;
}

/** Focal (food-cup entries) and general (crossings) search per minute of CS, minus pre-CS, in blocks of trials. */
/** Trials with the key lit per block in the pigeon charts (fig. 3.7B). */
export const PIGEON_BLOCK = 20;

/** Key pecks per second and % of the time near the key, in blocks of trials with the key lit. */
export function pigeonBlocks(records: readonly TrialRecord[]): { pecksPerS: number; nearPct: number; preNearPct: number }[] {
  const rows = records.filter((r) => r.csPecks !== undefined && r.cues.length > 0);
  const out: { pecksPerS: number; nearPct: number; preNearPct: number }[] = [];
  for (let i = 0; i + PIGEON_BLOCK <= rows.length; i += PIGEON_BLOCK) {
    const b = rows.slice(i, i + PIGEON_BLOCK);
    const mean = (f: (r: TrialRecord) => number) => b.reduce((a, r) => a + f(r), 0) / b.length;
    const csS = mean((r) => r.csDurationS ?? 0);
    out.push({ pecksPerS: csS > 0 ? mean((r) => r.csPecks ?? 0) / csS : 0, nearPct: mean((r) => r.csNearKeyPct ?? 0), preNearPct: mean((r) => r.preCsNearKeyPct ?? 0) });
  }
  return out;
}

/** Trials averaged for the end-of-training curve of inhibition of delay. */
export const DELAY_LAST_TRIALS = 10;

/** Mean suppression ratio in each part of the CS over some trials (null where undefined). */
export function csPartMeans(records: readonly TrialRecord[]): (number | null)[] {
  const n = Math.max(0, ...records.map((r) => r.csPartRatios?.length ?? 0));
  return Array.from({ length: n }, (_, k) => {
    const v = records.map((r) => r.csPartRatios?.[k]).filter((x): x is number => typeof x === 'number');
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  });
}

export function searchBlocks(records: readonly TrialRecord[]): { focal: number; general: number }[] {
  const rows = records.filter((r) => r.csCrossings !== undefined);
  const out: { focal: number; general: number }[] = [];
  for (let i = 0; i < rows.length; i += GOAL_BLOCK) {
    const chunk = rows.slice(i, i + GOAL_BLOCK);
    const minutes = chunk.reduce((a, r) => a + (r.csDurationS ?? 0) / 60, 0) || 1;
    out.push({
      focal: chunk.reduce((a, r) => a + (r.csEntries ?? 0) - (r.preCsEntries ?? 0), 0) / minutes,
      general: chunk.reduce((a, r) => a + (r.csCrossings ?? 0) - (r.preCsCrossings ?? 0), 0) / minutes,
    });
  }
  return out;
}

/** One bar per test trial: ΣV of what was presented (context included), on a 0-1+ scale. */
function renderTestBars(box: HTMLElement, tests: readonly TrialRecord[]): void {
  // One bar per kind of test trial (its mean, in case it was repeated).
  const byLabel = new Map<string, number[]>();
  for (const r of tests) byLabel.set(r.label, [...(byLabel.get(r.label) ?? []), r.prediction]);
  const rows = [...byLabel].map(([label, vs]): BarRow => ({ label: label.replace(/[−+]$/, ''), value: vs.reduce((a, b) => a + b, 0) / vs.length }));
  drawBars(box, rows, {
    max: (rs) => Math.max(1, ...rs.map((r) => r.value ?? 0)),
    format: (v) => v.toFixed(2),
    empty: 'La prueba llega al final de la sesión.',
    narrow: true,
  });
}

const TICKS_PER_MIN = (60 * 1000) / TICK_MS;
/** Paper shown by default: a few minutes, like the records in fig. 7.8. */
const RECORD_WINDOW_MIN = 5;
// Phase colours for the rate bars: training in the group colour, then earth and sky.
const PHASE_COLORS = ['#251777', '#f07800', '#5b6ee8', '#b23a7a'];
/** Chain links: earth (no signal), sky (second), sun (terminal), then the rest. */
const LINK_COLORS = ['#5b5d78', '#5b6ee8', '#c4921f', '#b23a7a', '#251777'];
const CHAIN_BLOCK_MIN = 5;

/** A phase this long has no planned end (manual lab, LIVE_PHASE_S). */
const OPEN_END_TICKS = secondsToTicks(86400);

/** Shorter pieces of a minute than this say little about the rate: they are added to the minute before (s). */
const SHORT_PIECE_S = 20;

/** Presses per minute and place in the session (min) of each minute, also those that a change of phase cut short. */
function ratePieces(minutes: readonly MinuteRecord[]): (MinuteRecord & { start: number; length: number })[] {
  const out: (MinuteRecord & { start: number; length: number })[] = [];
  let start = 0;
  for (const m of minutes) {
    const length = (m.seconds ?? 60) / 60;
    const prev = out.at(-1);
    if (prev && length * 60 < SHORT_PIECE_S && prev.phaseIndex === m.phaseIndex && prev.component === m.component) {
      prev.presses = (prev.presses * prev.length + m.presses) / (prev.length + length);
      prev.length += length;
    } else out.push({ ...m, presses: m.presses / length, start, length });
    start += length;
  }
  return out;
}

class OperantView extends AnimalView {
  readonly box: SkinnerBoxView;
  private get presses(): number[] {
    return this.log.presses;
  }
  private get reinforcers(): number[] {
    return this.log.reinforcers;
  }
  private get minutes(): MinuteRecord[] {
    return this.log.minutes;
  }
  private get snapshot(): OperantSnapshot | undefined {
    return this.log.snapshot as OperantSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly record: HTMLCanvasElement;
  /** Some phase has shocks: their counters are shown from the start, so the line never grows. */
  private readonly hasPunishment: boolean;
  private readonly rate: HTMLCanvasElement;
  private readonly protocolTicks: number;
  /** The phase in course of the manual lab has no fixed end: the paper is as long as the session so far. */
  private get totalTicks(): number {
    return this.protocolTicks < OPEN_END_TICKS ? this.protocolTicks : Math.max(10 * TICKS_PER_MIN, this.snapshot?.tick ?? 0);
  }
  private readonly phaseStarts: number[] = [];
  private readonly phaseNames: string[] = [];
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
    super();
    this.hasPunishment = protocol.phases.some((ph) => !!ph.punishment);
    this.color = COLORS[colorIndex % COLORS.length] as string;
    let t = 0;
    for (const ph of protocol.phases) {
      this.phaseStarts.push(t);
      this.phaseNames.push(ph.name);
      t += secondsToTicks(ph.durationS);
    }
    this.protocolTicks = t;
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
    this.multiple = protocol.phases.some((ph) => ph.schedule.type === 'MULT');
    const chain = protocol.phases.find((ph) => ph.schedule.type === 'CHAIN');
    if (this.multiple || chain) {
      this.lamps = el('div', 'lamps');
      for (const st of protocol.stimuli ?? []) {
        const lamp = el('span', 'lamp', st.label);
        lamp.style.setProperty('--lamp-color', '#e8b33a');
        lamp.dataset.cue = st.id;
        this.lamps.append(lamp);
      }
      this.status.before(this.lamps);
    }
    if (chain) {
      const labels = new Map((protocol.stimuli ?? []).map((st) => [st.id, st.label.toLowerCase()]));
      this.linkLabels = (chain.schedule.components ?? []).map(
        (c, i) => `Eslabón ${i + 1} (${c.stimulus === null ? 'sin señal' : labels.get(c.stimulus) ?? c.stimulus})`,
      );
      this.chain = chartCanvas(`Presiones por minuto en cada eslabón, ${name}`);
      this.chainLegend = el('div', 'status');
      root.append(el('h3', undefined, 'Presiones por minuto en cada eslabón (bloques de 5 min)'), this.chain, this.chainLegend);
    }
    if (protocol.phases.some((ph) => ph.punishment)) {
      this.suppression = chartCanvas(`Razón de supresión en cada fase, ${name}`);
      this.suppressionTicks = protocol.phases.slice(1).map((_, i) => String(i + 2));
      root.append(el('h3', undefined, 'Razón de supresión de cada fase respecto de la fase 1 (0.5 = sin supresión)'), this.suppression);
    }
    if (this.multiple) {
      this.discrimination = chartCanvas(`Presiones con y sin el estímulo discriminativo, ${name}`);
      this.legend = el('div', 'status');
      root.append(el('h3', undefined, 'Presiones por minuto con la luz encendida y apagada (fig. 7.5)'), this.discrimination, this.legend);
    }
    this.box = new SkinnerBoxView(bc, protocol.stimuli ?? []);
  }

  private readonly multiple: boolean;
  private lamps?: HTMLElement;
  private chain?: HTMLCanvasElement;
  private chainLegend?: HTMLElement;
  private linkLabels: string[] = [];
  private discrimination?: HTMLCanvasElement;
  private legend?: HTMLElement;
  private suppression?: HTMLCanvasElement;
  private suppressionTicks: string[] = [];

  private windowToggle(): HTMLElement {
    const row = el('div', 'toggle');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Tramo del registro');
    const options: [string, number | null][] = [
      [`Últimos ${RECORD_WINDOW_MIN} min`, RECORD_WINDOW_MIN],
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

  table(): DataTable {
    return operantMinutesTable(this.minutes);
  }

  animate(): void {
    if (this.snapshot) this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    if (s) {
      const min = s.timeS / 60;
      this.status.textContent = `${s.phaseName} · programa: ${s.schedule} · t = ${Math.floor(min)} min ${Math.floor(s.timeS % 60)} s${s.done ? ' · sesión terminada' : ''}`;
      const lastMin = this.minutes[this.minutes.length - 1];
      this.counters.textContent = [
        `Rata: ${ACTIVITY_LABEL[s.rat.activity]}`,
        `presiones ${s.rat.presses}`,
        `bolitas de comida ${s.reinforcers}`,
        lastMin ? `último minuto: ${lastMin.presses} presiones` : 'último minuto: —',
        `fuerza de la respuesta ${s.strength.toFixed(2)}`,
        s.punishment || this.hasPunishment
          ? `choques ${s.shocks ?? 0} · miedo a la caja (E-C) ${(s.punishment?.fear ?? 0).toFixed(2)} · presión-choque (R-C) ${(s.punishment?.ro ?? 0).toFixed(2)}`
          : '',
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
    drawCumulativeRecord(this.record, this.presses, this.reinforcers, view, this.phaseStarts, TICKS_PER_MIN, this.color, resetAt, this.phaseNames);
    if (this.multiple) {
      // Colour each minute by stimulus: light = sun yellow, no stimulus = earth.
      const coloured = ratePieces(this.minutes).map((m) => ({
        ...m,
        phaseIndex: m.component === undefined ? 0 : m.stimulus ? 1 : 2,
      }));
      drawRateChart(this.rate, coloured, this.totalTicks / TICKS_PER_MIN, [PHASE_COLORS[0]!, '#e8b33a', '#5b5d78']);
    } else {
      drawRateChart(this.rate, ratePieces(this.minutes), this.totalTicks / TICKS_PER_MIN, PHASE_COLORS);
    }
    if (this.suppression) {
      const values = phaseSuppression(operantMinutesTable(this.minutes));
      drawLines(this.suppression, [{ label: 'Razón de supresión', color: this.color, values }], 'Fase', 0.6, (v) => v.toFixed(2), {
        minPoints: this.suppressionTicks.length,
        xTicks: this.suppressionTicks,
      });
    }
    if (this.lamps && s) {
      for (const lamp of this.lamps.children) {
        (lamp as HTMLElement).classList.toggle('on', s.activeCues.includes((lamp as HTMLElement).dataset.cue ?? ''));
      }
    }
    if (this.chain && this.chainLegend) {
      const chainMinutes = this.minutes.filter((m) => m.linkPresses !== undefined);
      const blocks = Math.ceil(chainMinutes.length / CHAIN_BLOCK_MIN);
      const series = this.linkLabels.map((label, link) => {
        const values: (number | null)[] = [];
        for (let b = 0; b < blocks; b++) {
          let presses = 0;
          let seconds = 0;
          for (const m of chainMinutes.slice(b * CHAIN_BLOCK_MIN, (b + 1) * CHAIN_BLOCK_MIN)) {
            presses += m.linkPresses?.[link] ?? 0;
            seconds += m.linkSeconds?.[link] ?? 0;
          }
          values.push(seconds >= 5 ? (60 * presses) / seconds : null);
        }
        return { label, color: LINK_COLORS[link % LINK_COLORS.length] as string, values };
      });
      const legend = this.chainLegend;
      drawLines(this.chain, series, 'Bloques de 5 minutos', 20, undefined, {
        onDraw: (drawn) => {
          legend.innerHTML = drawn
            .map((sr) => {
              const last = sr.values.filter((v): v is number => v !== null).at(-1);
              return `<span style="color:${esc(sr.color)}">━ ${esc(sr.label)}${last === undefined ? '' : `: ${last.toFixed(0)}`}</span>`;
            })
            .join(' &nbsp; ');
        },
      });
    }
    if (this.discrimination && this.legend) {
      // Pair each "light on" minute with the following "light off" minute.
      const on: number[] = [];
      const off: number[] = [];
      for (const m of ratePieces(this.minutes)) {
        if (m.component === undefined) continue;
        (m.stimulus ? on : off).push(m.presses);
      }
      const legend = this.legend;
      drawLines(
        this.discrimination,
        [
          { label: 'Luz encendida', color: '#e8b33a', values: on },
          { label: 'Luz apagada', color: '#5b5d78', values: off },
        ],
        'Períodos de discriminación (1 min cada uno)',
        20,
        undefined,
        {
          onDraw: ([lit, dark]) => {
            const pairs = Math.min(lit?.values.length ?? 0, dark?.values.length ?? 0);
            const index = Array.from({ length: pairs }, (_, i) => share(lit?.values[i] ?? 0, dark?.values[i] ?? 0));
            const last = index.slice(-3).filter((v): v is number => v !== null);
            const di = last.length ? last.reduce((a, b) => a + b, 0) / last.length : null;
            legend.innerHTML =
              '<span style="color:#c4921f">━ luz encendida</span> &nbsp; <span style="color:#5b5d78">━ luz apagada</span>' +
              (di === null ? '' : ` &nbsp; · índice de discriminación (últimos 3 pares): <strong>${di.toFixed(2)}</strong> (0.5 = sin discriminación, 1 = perfecta)`);
          },
        },
      );
    }
  }
}

/**
 * Shaping panel: the "Dar bolita" button (manual trainer), the behaviour the
 * rat is doing now, the distribution of behaviour over the approximations
 * (fig. 2.7), presses per minute and the cumulative record.
 */
class ShapingView extends AnimalView {
  readonly box: SkinnerBoxView;
  private get presses(): number[] {
    return this.log.presses;
  }
  private get reinforcers(): number[] {
    return this.log.reinforcers;
  }
  private get minutes(): ShapingMinute[] {
    return this.log.shapingMinutes;
  }
  private get snapshot(): ShapingSnapshot | undefined {
    return this.log.snapshot as ShapingSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status now');
  private readonly dist: HTMLCanvasElement;
  private readonly record: HTMLCanvasElement;
  private readonly rate: HTMLCanvasElement;
  private readonly color: string;
  private readonly totalTicks: number;
  private readonly initial: number[];
  private readonly button?: HTMLButtonElement;

  constructor(root: HTMLElement, name: string, protocol: ShapingProtocol, colorIndex: number, actions: GroupActions) {
    super();
    this.color = COLORS[colorIndex % COLORS.length] as string;
    this.totalTicks = secondsToTicks(protocol.durationS);
    const w0 = protocol.params.initialWeights;
    const tot = w0.reduce((a, b) => a + b, 0);
    this.initial = w0.map((w) => w / tot);
    const bc = boxCanvas(name);
    this.dist = chartCanvas(`Distribución de las conductas de la rata, ${name}`);
    this.record = chartCanvas(`Registro acumulativo, ${name}`);
    this.rate = chartCanvas(`Presiones por minuto, ${name}`);
    root.append(this.status, bc, this.counters);
    if (protocol.trainer === 'manual') {
      const row = el('div', 'reinforce-row');
      this.button = el('button', 'primary reinforce', '🌾 Dar bolita');
      this.button.type = 'button';
      this.button.title = 'Atajo: barra espaciadora';
      this.button.addEventListener('click', () => actions.reinforce());
      row.append(
        this.button,
        el('span', 'hint', 'Refuerce enseguida cada conducta un poco más cercana a presionar la palanca. Atajo: barra espaciadora.'),
      );
      root.append(row);
      window.addEventListener('keydown', (e) => {
        if (e.code !== 'Space' || !this.button?.isConnected) return;
        const target = e.target as HTMLElement | null;
        if (target && ['INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'SUMMARY'].includes(target.tagName)) return;
        e.preventDefault();
        actions.reinforce();
      });
    }
    root.append(
      el('h3', undefined, 'Qué hace la rata (barras: ahora · contorno: al empezar)'),
      this.dist,
      el('h3', undefined, 'Presiones por minuto'),
      this.rate,
      el('h3', undefined, 'Registro acumulativo'),
      this.record,
    );
    this.box = new SkinnerBoxView(bc, []);
  }

  table(): DataTable {
    return shapingMinutesTable(this.minutes);
  }

  animate(): void {
    if (this.snapshot) this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    if (s) {
      const crit = s.criterion === null ? '' : ` · el ayudante exige: ${SHAPING_LABEL[SHAPING_CLASSES[s.criterion]!]}`;
      this.status.textContent = `t = ${Math.floor(s.timeS / 60)} min ${Math.floor(s.timeS % 60)} s${s.done ? ' · sesión terminada' : ''}${crit}`;
      const doing = s.rat.activity === 'eat' ? 'comiendo la bolita' : SHAPING_LABEL[s.behavior];
      this.counters.innerHTML = '';
      this.counters.append(
        el('strong', undefined, `Ahora: ${doing}`),
        document.createTextNode(
          ` · bolitas ${s.reinforcers} · presiones ${s.rat.presses}${s.autoCrf ? ' · la palanca ya entrega comida sola (RFC)' : ''}`,
        ),
      );
      if (this.button) this.button.disabled = s.done;
    }
    drawDistributionChart(
      this.dist,
      s?.distribution ?? this.initial,
      this.initial,
      SHAPING_CLASSES.map((c) => SHAPING_SHORT[c]),
      this.color,
      s?.criterion ?? null,
    );
    drawRateChart(this.rate, this.minutes.map((m) => ({ presses: m.presses, phaseIndex: 0 })), this.totalTicks / TICKS_PER_MIN, [this.color]);
    drawCumulativeRecord(this.record, this.presses, this.reinforcers, { fromTick: 0, toTick: this.totalTicks }, [], TICKS_PER_MIN, this.color, 200);
  }
}

const SHAPING_SHORT: Record<(typeof SHAPING_CLASSES)[number], string> = {
  far: 'lejos',
  near: 'cerca',
  sniff: 'olfatea',
  rear: 'se yergue',
  touch: 'toca palanca',
  press: 'presiona',
};


/** Share (0..1) of a pair, or null when both are 0. */
const share = (a: number, b: number) => (a + b === 0 ? null : a / (a + b));
const pct = (x: number | null) => (x === null ? '—' : `${Math.round(100 * x)} %`);
/** Window (minutes) of the running proportions in the choice chart. */
const CHOICE_WINDOW_MIN = 10;

/** Two levers on concurrent schedules: where the rat presses versus where the food came from. */
class ChoiceView extends AnimalView {
  readonly box: SkinnerBoxView;
  private get minutes(): ChoiceMinute[] {
    return this.log.choiceMinutes;
  }
  private get snapshot(): ChoiceSnapshot | undefined {
    return this.log.snapshot as ChoiceSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly bars = el('div', 'test-results');
  private readonly chart: HTMLCanvasElement;

  /** Punishment: presses per minute on each lever in 5-min blocks (fig. 10.14). */
  private punishChart?: HTMLCanvasElement;
  private punishLegend?: HTMLElement;
  private punishedSide: 0 | 1 = 0;
  private markLabel = 'castigada';
  private otherLabel = 'sin castigo';

  constructor(root: HTMLElement, name: string, protocol: ChoiceProtocol) {
    super();
    const bc = boxCanvas(name);
    this.chart = chartCanvas(`Proporción de presiones y de reforzadores en la palanca izquierda, ${name}`);
    const legend = el('div', 'status');
    legend.innerHTML = `<span style="color:${COLORS[0]}">━ presiones en la izquierda</span> &nbsp; <span style="color:${COLORS[1]}">━ reforzadores en la izquierda</span> &nbsp; <span class="muted">(últimos ${CHOICE_WINDOW_MIN} min)</span>`;
    root.append(
      this.status,
      bc,
      this.counters,
      el('h3', undefined, 'Igualación: proporción en la palanca izquierda (toda la sesión)'),
      this.bars,
      el('h3', undefined, 'Proporción en la palanca izquierda, minuto a minuto'),
      this.chart,
      legend,
    );
    const punished = protocol.phases.find((ph) => ph.punishment);
    const devalued = protocol.phases.find((ph) => ph.outcomeValues?.some((v) => v < 1));
    if (punished?.punishment || devalued?.outcomeValues) {
      if (punished?.punishment) this.punishedSide = punished.punishment.side;
      else if (devalued?.outcomeValues) {
        this.punishedSide = devalued.outcomeValues[0] < devalued.outcomeValues[1] ? 0 : 1;
        this.markLabel = devalued.signals ? 'R2' : 'resultado devaluado';
        this.otherLabel = devalued.signals ? 'R1' : 'resultado valorado';
      }
      this.punishChart = chartCanvas(`Presiones por minuto en cada palanca, en bloques de 5 minutos, ${name}`);
      this.punishLegend = el('div', 'status');
      const fig = punished ? 'fig. 10.14' : 'fig. 10.17';
      root.append(el('h3', undefined, `Presiones por minuto en cada palanca (bloques de 5 min, ${fig})`), this.punishChart, this.punishLegend);
    }
    this.box = new SkinnerBoxView(bc, protocol.stimuli ?? []);
    this.box.twoLevers = true;
  }

  table(): DataTable {
    return choiceMinutesTable(this.minutes);
  }

  animate(): void {
    if (this.snapshot) this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    const total = (key: 'pressesBySide' | 'reinforcersBySide', side: 0 | 1) => this.minutes.reduce((a, m) => a + m[key][side], 0);
    const b = [total('pressesBySide', 0), total('pressesBySide', 1)] as const;
    const r = [total('reinforcersBySide', 0), total('reinforcersBySide', 1)] as const;
    if (s) {
      const cue = s.activeCues[0] === 'L' ? ' · luz encendida' : s.activeCues[0] === 'N' ? ' · suena el ruido' : '';
      this.status.textContent = `${s.phaseName} · izquierda: ${s.schedules[0]} · derecha: ${s.schedules[1]}${cue} · t = ${(s.timeS / 60).toFixed(1)} min`;
      this.counters.textContent =
        `Rata: ${s.rat.activity === 'press' ? 'presionando' : `${ACTIVITY_LABEL[s.rat.activity]}, junto a`} la palanca ${s.side === 0 ? 'izquierda' : 'derecha'} · presiones izq./der.: ${b[0]} / ${b[1]} · reforzadores izq./der.: ${r[0]} / ${r[1]}` +
        (s.punishment
          ? ` · choques ${s.shocks ?? 0} · miedo a la caja (E-C) ${s.punishment.fear.toFixed(2)} · presión-choque (R-C) izq./der. ${s.punishment.ro[0].toFixed(2)} / ${s.punishment.ro[1].toFixed(2)}`
          : '');
    }
    drawBars(
      this.bars,
      [
        { label: 'Presiones', value: share(b[0], b[1]), color: COLORS[0] as string },
        { label: 'Reforzadores', value: share(r[0], r[1]) },
      ],
      { max: () => 1, format: pct },
    );
    const running = (key: 'pressesBySide' | 'reinforcersBySide') =>
      this.minutes.map((_, i) => {
        const w = this.minutes.slice(Math.max(0, i + 1 - CHOICE_WINDOW_MIN), i + 1);
        return share(
          w.reduce((a, m) => a + m[key][0], 0),
          w.reduce((a, m) => a + m[key][1], 0),
        );
      });
    drawLines(
      this.chart,
      [
        { label: 'Presiones', color: COLORS[0] as string, values: running('pressesBySide') },
        { label: 'Reforzadores', color: COLORS[1] as string, values: running('reinforcersBySide') },
      ],
      'Minutos',
      1,
      (v) => `${Math.round(v * 100)} %`,
    );
    if (this.punishChart && this.punishLegend) {
      const blocks = Math.ceil(this.minutes.length / CHAIN_BLOCK_MIN);
      const perSide = (side: 0 | 1) =>
        Array.from({ length: blocks }, (_, k) => {
          const w = this.minutes.slice(k * CHAIN_BLOCK_MIN, (k + 1) * CHAIN_BLOCK_MIN);
          return w.reduce((a, m) => a + m.pressesBySide[side], 0) / w.length;
        });
      const sideName = (side: 0 | 1) => (side === 0 ? 'izquierda' : 'derecha');
      const p = this.punishedSide;
      const q = (1 - p) as 0 | 1;
      const series = [
        { label: `Palanca ${sideName(p)} (${this.markLabel})`, color: COLORS[1] as string, values: perSide(p) },
        { label: `Palanca ${sideName(q)} (${this.otherLabel})`, color: COLORS[0] as string, values: perSide(q) },
      ];
      drawLines(this.punishChart, series, 'Bloques de 5 minutos', 10);
      this.punishLegend.innerHTML = series.map((sr) => `<span style="color:${esc(sr.color)}">━ ${esc(sr.label)}</span>`).join(' &nbsp; ');
    }
  }
}

const STATE_LABEL: Record<DelayChoiceSnapshot['state'], string> = {
  iti: 'intervalo entre ensayos (palancas retiradas)',
  choose: 'palancas disponibles: eligiendo',
  delay: 'esperando la comida',
  eat: 'comiendo',
};

const optionLabel = (o: { magnitude: number; delayS: number }) =>
  `${o.magnitude} ${o.magnitude === 1 ? 'bolita' : 'bolitas'} a los ${o.delayS} s`;

/**
 * Self-control panel (fig. 7.13-7.14): the two-lever box in discrete trials,
 * the share of free choices of the large, later reward in each block and the
 * value the rat has learned for each lever.
 */
class DelayChoiceView extends AnimalView {
  readonly box: SkinnerBoxView;
  private get trials(): DelayChoiceTrial[] {
    return this.log.delayChoices;
  }
  private get snapshot(): DelayChoiceSnapshot | undefined {
    return this.log.snapshot as DelayChoiceSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly bars = el('div', 'test-results');
  private readonly chart: HTMLCanvasElement;

  constructor(
    root: HTMLElement,
    name: string,
    private readonly protocol: DelayChoiceProtocol,
  ) {
    super();
    const bc = boxCanvas(name);
    this.chart = chartCanvas(`Valor aprendido de cada palanca, ${name}`);
    const legend = el('div', 'status');
    legend.innerHTML = `<span style="color:${COLORS[1]}">━ palanca izquierda (pequeña, antes)</span> &nbsp; <span style="color:${COLORS[0]}">━ palanca derecha (grande, después)</span>`;
    root.append(
      this.status,
      bc,
      this.counters,
      el('h3', undefined, 'Elecciones de la recompensa grande en cada bloque (ensayos libres, fig. 7.14)'),
      this.bars,
      el('h3', undefined, 'Valor de cada palanca para la rata: bolitas descontadas por la demora (fig. 7.12)'),
      this.chart,
      legend,
    );
    this.box = new SkinnerBoxView(bc, []);
    this.box.twoLevers = true;
  }

  table(): DataTable {
    return delayChoiceTrialsTable(this.trials);
  }

  animate(): void {
    if (this.snapshot) this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    if (s) {
      this.status.textContent = `${s.phaseName} · izquierda: ${optionLabel(s.options[0])} · derecha: ${optionLabel(s.options[1])} · t = ${(s.timeS / 60).toFixed(1)} min${s.done ? ' · sesión terminada' : ''}`;
      const free = this.trials.filter((t) => !t.forced);
      this.counters.textContent = `Rata: ${STATE_LABEL[s.state]}${s.state === 'delay' || s.state === 'eat' ? ` (eligió la ${s.side === 0 ? 'izquierda' : 'derecha'})` : ''} · ensayos ${this.trials.length} (${free.length} libres) · bolitas ${s.rat.pellets}`;
    }
    const rows = this.protocol.phases.map((ph, i): BarRow => {
      const free = this.trials.filter((t) => t.phaseIndex === i && !t.forced);
      return {
        label: `${ph.options[1].delayS} s antes`,
        value: free.length ? free.filter((t) => t.choice === 1).length / free.length : null,
        color: COLORS[0] as string,
        title: ph.name,
      };
    });
    drawBars(this.bars, rows, { max: () => 1, format: pct });
    drawLines(
      this.chart,
      [
        { label: 'Izquierda', color: COLORS[1] as string, values: this.trials.map((t) => t.values[0]) },
        { label: 'Derecha', color: COLORS[0] as string, values: this.trials.map((t) => t.values[1]) },
      ],
      'Ensayos',
      1,
      (v) => v.toFixed(1),
    );
  }
}


/** Trials per block in the avoidance charts. */
const AVOID_BLOCK = 10;
/** Minutes per block in the Sidman chart. */
const SIDMAN_BLOCK_MIN = 5;

/**
 * Avoidance, escape and helplessness panel (ch. 10): the box with the
 * warning tone and the grid, the share of trials avoided and escaped per
 * block, the learned fear of the warning signal and control over shock, and,
 * for Sidman avoidance, presses and shocks per minute.
 */
class AversiveView extends AnimalView {
  readonly box: SkinnerBoxView;
  private get trials(): AversiveTrial[] {
    return this.log.aversiveTrials;
  }
  private get minutes(): AversiveMinute[] {
    return this.log.aversiveMinutes;
  }
  private get snapshot(): AversiveSnapshot | undefined {
    return this.log.snapshot as AversiveSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly hasTrials: boolean;
  private readonly hasSidman: boolean;
  private outcomes?: HTMLCanvasElement;
  private learning?: HTMLCanvasElement;
  private sidman?: HTMLCanvasElement;
  private freezing?: HTMLCanvasElement;
  private probes?: HTMLElement;
  private readonly hasProbes: boolean;
  private readonly response: 'lever' | 'shuttle' | 'wheel' | 'none';
  private readonly protocol: AversiveProtocol;

  constructor(root: HTMLElement, name: string, protocol: AversiveProtocol) {
    super();
    this.protocol = protocol;
    const bc = boxCanvas(name);
    root.append(this.status, bc, this.counters);
    this.hasTrials = protocol.phases.some((ph) => ph.procedure === 'signaled' || ph.procedure === 'escape' || ph.procedure === 'inescapable');
    this.hasSidman = protocol.phases.some((ph) => ph.procedure === 'sidman' || ph.procedure === 'transfer');
    this.hasProbes = protocol.phases.some((ph) => ph.procedure === 'transfer');
    const freezingOnly = protocol.phases.every((ph) => ph.procedure === 'freeze-avoid' || ph.procedure === 'freeze-punish');
    this.response = freezingOnly ? 'none' : (protocol.params.response ?? 'lever');
    if (this.hasTrials) {
      this.outcomes = chartCanvas(`Proporción de ensayos con evitación y con escape, ${name}`);
      this.learning = chartCanvas(`Miedo al aviso, control percibido y fuerza de la respuesta, ${name}`);
      const l1 = el('div', 'status');
      l1.innerHTML = `<span style="color:${COLORS[0]}">━ evita (presiona durante el aviso)</span> &nbsp; <span style="color:${COLORS[1]}">━ escapa (presiona durante el choque)</span>`;
      const l2 = el('div', 'status');
      l2.innerHTML = `<span style="color:${COLORS[1]}">━ miedo al aviso (factor 1)</span> &nbsp; <span style="color:${COLORS[2]}">━ control percibido sobre el choque</span> &nbsp; <span style="color:${COLORS[0]}">━ fuerza de la respuesta</span>`;
      root.append(
        el('h3', undefined, `Ensayos con evitación y con escape (bloques de ${AVOID_BLOCK} ensayos)`),
        this.outcomes,
        l1,
        el('h3', undefined, 'Lo que aprende la rata (al final de cada bloque)'),
        this.learning,
        l2,
      );
    }
    if (this.hasSidman) {
      this.sidman = chartCanvas(`Presiones y choques por minuto, ${name}`);
      const l = el('div', 'status');
      l.innerHTML = `<span style="color:${COLORS[0]}">━ presiones por minuto</span> &nbsp; <span style="color:${COLORS[1]}">━ choques por minuto</span>`;
      root.append(el('h3', undefined, `Presiones y choques por minuto (bloques de ${SIDMAN_BLOCK_MIN} min)`), this.sidman, l);
    }
    if (this.hasProbes) {
      this.probes = el('div', 'test-results');
      root.append(el('h3', undefined, 'Prueba: respuestas por minuto en los 30 s antes de cada estímulo y durante él'), this.probes);
    }
    if (protocol.phases.some((ph) => ph.procedure === 'freeze-avoid' || ph.procedure === 'freeze-punish')) {
      this.freezing = chartCanvas(`Porcentaje del tiempo congelada y choques, por bloques de 5 minutos, ${name}`);
      const l = el('div', 'status');
      l.innerHTML = `<span style="color:${COLORS[0]}">━ % del tiempo congelada</span> &nbsp; <span style="color:${COLORS[1]}">━ choques (por bloque)</span>`;
      root.append(el('h3', undefined, 'Congelamiento y choques (bloques de 5 min)'), this.freezing, l);
    }
    const stimuli: ConstructorParameters<typeof SkinnerBoxView>[1][number][] = [{ id: WARNING_CUE, label: 'Tono', kind: 'tone', alpha: 0.3 }];
    if (this.hasProbes || protocol.phases.some((ph) => ph.pavlovianTrials?.some((t) => t.cues.includes('L')))) stimuli.push({ id: 'L', label: 'Luz', kind: 'light', alpha: 0.3 });
    this.box = new SkinnerBoxView(bc, stimuli);
    this.box.avoidanceResponse = this.response;
  }

  table(): DataTable {
    return this.hasTrials || this.hasProbes ? aversiveTrialsTable(this.trials) : aversiveMinutesTable(this.minutes);
  }

  animate(): void {
    if (this.snapshot) this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    if (s) {
      const ph = this.protocol.phases[s.phaseIndex];
      const state = { iti: 'entre ensayos', warning: 'suena el aviso', shock: '¡choque!', free: '' }[s.state];
      this.status.textContent = `${s.phaseName} · ${ph ? procedureLabel(ph) : ''}${state ? ` · ${state}` : ''} · t = ${(s.timeS / 60).toFixed(1)} min${s.done ? ' · sesión terminada' : ''}`;
      const doing = s.rat.activity === 'press' && this.response !== 'lever' ? (this.response === 'wheel' ? 'girando la rueda' : 'cruzando la valla') : ACTIVITY_LABEL[s.rat.activity];
      this.counters.textContent = [
        `Rata: ${doing}`,
        this.response === 'none' ? '' : `${this.response === 'lever' ? 'presiones' : 'respuestas'} ${s.rat.presses}`,
        `choques ${s.shocks}`,
        `miedo al aviso ${s.fearCs.toFixed(2)}`,
        `miedo a la caja ${s.fearContext.toFixed(2)}`,
        `control percibido ${s.control.toFixed(2)}`,
        `fuerza de la respuesta ${s.strength.toFixed(2)}`,
      ]
        .filter((x) => x)
        .join(' · ');
    }
    if (this.outcomes && this.learning) {
      const blocks: AversiveTrial[][] = [];
      for (let i = 0; i < this.trials.length; i += AVOID_BLOCK) blocks.push(this.trials.slice(i, i + AVOID_BLOCK));
      const share = (o: AversiveTrial['outcome']) => blocks.map((b) => b.filter((t) => t.outcome === o).length / b.length);
      const pctFmt = (v: number) => `${Math.round(v * 100)} %`;
      drawLines(
        this.outcomes,
        [
          this.protocol.phases.some((ph) => ph.avoidable === false)
            ? { label: 'Responde durante el aviso', color: COLORS[0] as string, values: share('avoid').map((v, i) => v + (share('warned')[i] ?? 0)) }
            : { label: 'Evita', color: COLORS[0] as string, values: share('avoid') },
          { label: 'Escapa', color: COLORS[1] as string, values: share('escape') },
        ],
        `Bloques de ${AVOID_BLOCK} ensayos`,
        1,
        pctFmt,
      );
      const last = (f: (t: AversiveTrial) => number) => blocks.map((b) => f(b[b.length - 1] as AversiveTrial));
      drawLines(
        this.learning,
        [
          { label: 'Miedo al aviso', color: COLORS[1] as string, values: last((t) => t.fearCs) },
          { label: 'Control', color: COLORS[2] as string, values: last((t) => t.control) },
          { label: 'Fuerza', color: COLORS[0] as string, values: last((t) => t.strength) },
        ],
        `Bloques de ${AVOID_BLOCK} ensayos`,
        1,
        (v) => v.toFixed(2),
      );
    }
    if (this.probes) {
      const probes = this.trials.filter((t) => t.outcome === 'probe');
      const meanOf = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
      const of = (cue: string) => probes.filter((t) => (t.cues ?? []).join('+') === cue);
      const rows: BarRow[] = [
        { label: 'Antes de los estímulos (línea base)', value: meanOf(probes.map((t) => t.ratePre ?? 0)), color: COLORS[2] as string },
        { label: 'Durante el tono (EC+)', value: meanOf(of('T').map((t) => t.rateCs ?? 0)), color: COLORS[1] as string },
        { label: 'Durante la luz (EC−)', value: meanOf(of('L').map((t) => t.rateCs ?? 0)), color: COLORS[0] as string },
      ];
      drawBars(this.probes, rows, { max: (r) => Math.max(10, ...r.map((x) => x.value ?? 0)) * 1.1, format: (v) => v.toFixed(1), empty: 'La prueba llega al final.' });
    }
    if (this.freezing) {
      const n = Math.ceil(this.minutes.length / 5);
      const block = (k: number) => this.minutes.slice(k * 5, (k + 1) * 5);
      drawLines(
        this.freezing,
        [
          { label: '% congelada', color: COLORS[0] as string, values: Array.from({ length: n }, (_, k) => (100 * block(k).reduce((a, m) => a + m.freezeS, 0)) / (60 * block(k).length)) },
          { label: 'Choques', color: COLORS[1] as string, values: Array.from({ length: n }, (_, k) => block(k).reduce((a, m) => a + m.shocks, 0)) },
        ],
        'Bloques de 5 minutos',
        100,
        (v) => v.toFixed(0),
      );
    }
    if (this.sidman) {
      const n = Math.ceil(this.minutes.length / SIDMAN_BLOCK_MIN);
      const per = (key: 'presses' | 'shocks') =>
        Array.from({ length: n }, (_, k) => {
          const w = this.minutes.slice(k * SIDMAN_BLOCK_MIN, (k + 1) * SIDMAN_BLOCK_MIN);
          return w.reduce((a, m) => a + m[key], 0) / w.length;
        });
      drawLines(
        this.sidman,
        [
          { label: 'Presiones', color: COLORS[0] as string, values: per('presses') },
          { label: 'Choques', color: COLORS[1] as string, values: per('shocks') },
        ],
        `Bloques de ${SIDMAN_BLOCK_MIN} minutos`,
        12,
      );
    }
  }
}

const PERIODIC_COLORS = ['#5b6ee8', '#b23a7a', '#f07800', '#a39a8a'];

/**
 * Periodic free food panel (fig. 10.13B): the box with feeder, water bottle
 * and wheel, and the share of time in each activity according to the time
 * since the last pellet, in the current session.
 */
class PeriodicView extends AnimalView {
  readonly box: SkinnerBoxView;
  private get minutes(): PeriodicMinute[] {
    return this.log.periodicMinutes;
  }
  private get snapshot(): PeriodicSnapshot | undefined {
    return this.log.snapshot as PeriodicSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly profile: HTMLCanvasElement;
  private readonly bins: number;

  constructor(root: HTMLElement, name: string, protocol: PeriodicProtocol) {
    super();
    const bc = boxCanvas(name);
    this.profile = chartCanvas(`Proporción de tiempo en cada actividad según el tiempo desde la comida, ${name}`);
    const legend = el('div', 'status');
    legend.innerHTML = PERIODIC_ACTIVITIES.map((a, i) => `<span style="color:${PERIODIC_COLORS[i]}">━ ${PERIODIC_LABEL[a]}</span>`).join(' &nbsp; ');
    const maxInterval = Math.max(...protocol.phases.map((ph) => ph.intervalS));
    this.bins = Math.min(30, Math.ceil((1.3 * maxInterval) / PROFILE_BIN_S));
    root.append(
      this.status,
      bc,
      this.counters,
      el('h3', undefined, 'Qué hace la rata según el tiempo desde la última bolita (sesión actual, fig. 10.13B)'),
      this.profile,
      legend,
    );
    this.box = new SkinnerBoxView(bc, []);
    this.box.periodicBox = true;
  }

  table(): DataTable {
    return periodicMinutesTable(this.minutes);
  }

  animate(): void {
    if (this.snapshot) this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    if (!s) return;
    this.status.textContent = `${s.phaseName} · programa: ${s.schedule} (comida gratis) · t = ${(s.timeS / 60).toFixed(1)} min${s.done ? ' · sesión terminada' : ''}`;
    this.counters.textContent = `Rata: ${ACTIVITY_LABEL[s.rat.activity]} · bolitas ${s.pellets} · ${s.secondsSinceFood.toFixed(0)} s desde la última bolita`;
    drawLines(
      this.profile,
      PERIODIC_ACTIVITIES.map((a, i) => ({ label: PERIODIC_LABEL[a], color: PERIODIC_COLORS[i] as string, values: (s.profile[i] ?? []).slice(0, this.bins) })),
      'Segundos desde la última bolita',
      1,
      (v) => `${Math.round(v * 100)} %`,
      { minPoints: this.bins, xTicks: Array.from({ length: this.bins }, (_, b) => (b % 5 === 0 ? String(b * PROFILE_BIN_S) : '')) },
    );
  }
}

/**
 * Habituation panel (fig. 2.3): the box with the stimulus and the rat's
 * startle or orienting response, the responses per block, and the three
 * processes of the dual-process model.
 */
class HabituationView extends AnimalView {
  readonly box: SkinnerBoxView;
  private get trials(): HabituationTrial[] {
    return this.log.habituationTrials;
  }
  private get snapshot(): HabituationSnapshot | undefined {
    return this.log.snapshot as HabituationSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly curve: HTMLCanvasElement;
  private readonly phases = el('div', 'status');
  private readonly processes: HTMLCanvasElement;
  private readonly responseLabel: string;
  /** Sessions or phases are marked on the charts when there are a few long ones. */
  private readonly markPhases: boolean;
  /**
   * Phases of a single presentation of another stimulus (e.g. the flash before
   * the test): their own habituation (0, a new stimulus) is not drawn, so the
   * lines keep following the habituated stimulus; sensitization is.
   */
  private readonly interludes: Set<number>;

  constructor(root: HTMLElement, name: string, protocol: HabituationProtocol) {
    super();
    this.interludes = new Set(protocol.phases.flatMap((ph, i) => (ph.count === 1 && ph.continues === undefined && ph.stimulus !== protocol.phases[0]?.stimulus ? [i] : [])));
    this.markPhases = protocol.phases.length > 1 && protocol.phases.length <= 12 && protocol.phases.some((ph) => ph.count > protocol.blockSize);
    const bc = boxCanvas(name);
    this.responseLabel = protocol.stimuli.every((s) => s.response === 'orient') ? 'orientación' : 'sobresalto';
    this.curve = chartCanvas(`Respuestas por bloque, ${name}`);
    this.processes = chartCanvas(`Habituación a corto y largo plazo y sensibilización, ${name}`);
    const legend = el('div', 'status');
    legend.innerHTML = `<span style="color:${COLORS[0]}">━ Respuestas observadas</span> &nbsp; <span style="color:${COLORS[1]}">━ Probabilidad según el modelo</span>`;
    const legend2 = el('div', 'status');
    legend2.innerHTML = `<span style="color:${COLORS[2]}">━ Habituación a corto plazo</span> &nbsp; <span style="color:${COLORS[3]}">━ Habituación a largo plazo</span> &nbsp; <span style="color:${COLORS[4]}">━ Sensibilización</span>`;
    root.append(
      this.status,
      bc,
      this.counters,
      el('h3', undefined, `Porcentaje de ensayos con ${this.responseLabel}, por bloque de ${protocol.blockSize} (fig. 2.3)`),
      this.curve,
      legend,
      this.phases,
      el('h3', undefined, 'Los dos procesos (Groves y Thompson): estado al presentar el estímulo'),
      this.processes,
      legend2,
      el(
        'p',
        'chart-note',
        'Cómo leerla: cada línea va de 0 a 1. La habituación a corto plazo sube con presentaciones seguidas y se borra en un descanso; la de largo plazo sube despacio y dura días; la sensibilización sube con estímulos intensos y se apaga en minutos. La rata responde más cuanto más bajas están las dos habituaciones y más alta la sensibilización.',
      ),
    );
    this.box = new SkinnerBoxView(bc, habituationBoxStimuli(protocol));
  }

  table(): DataTable {
    return habituationTrialsTable(this.trials);
  }

  animate(): void {
    if (this.snapshot) this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    if (!s) return;
    const hours = s.timeS / 3600;
    const clock = hours >= 24 ? `día ${Math.floor(hours / 24) + 1}` : hours >= 1 ? `${hours.toFixed(1)} h` : `${(s.timeS / 60).toFixed(1)} min`;
    this.status.textContent = `${s.phaseName} · presentación ${s.trial}/${s.totalTrials} · ${clock}${s.done ? ' · sesión terminada' : ''}`;
    const responses = this.trials.filter((t) => t.responded).length;
    this.counters.textContent = `Rata: ${ACTIVITY_LABEL[s.rat.activity]} · respuestas ${responses} de ${this.trials.length} · probabilidad ahora ${Math.round(s.probability * 100)} %`;
    const blocks = habituationBlocks(this.table());
    const pct = (v: number) => `${Math.round(v * 100)} %`;
    drawLines(
      this.curve,
      [
        { label: 'Respuestas observadas', color: COLORS[0] as string, values: blocks.map((b) => b.responded) },
        { label: 'Probabilidad según el modelo', color: COLORS[1] as string, values: blocks.map((b) => b.probability) },
      ],
      'Bloques',
      1,
      pct,
      this.markPhases ? { phases: blocks.map((b) => b.phase) } : {},
    );
    this.phases.textContent = blockPhasesText(blocks);
    drawLines(
      this.processes,
      [
        { label: 'Habituación a corto plazo', color: COLORS[2] as string, values: this.trials.map((t) => (this.interludes.has(t.phaseIndex) ? null : t.shortTerm)) },
        { label: 'Habituación a largo plazo', color: COLORS[3] as string, values: this.trials.map((t) => (this.interludes.has(t.phaseIndex) ? null : t.longTerm)) },
        { label: 'Sensibilización', color: COLORS[4] as string, values: this.trials.map((t) => t.arousal) },
      ],
      'Presentaciones',
      1,
      (v) => v.toFixed(2),
      this.markPhases ? { phases: this.trials.map((t) => t.phaseName) } : {},
    );
  }
}

/**
 * Interval timing panel (ch. 8): the box with the light and the lever(s), and
 * the response rate along the empty trials (peak procedure, fig. 8.28) or the
 * share of "long" choices for each duration (bisection).
 */
class TimingView extends AnimalView {
  readonly box: SkinnerBoxView;
  private get trials(): TimingTrial[] {
    return this.log.timingTrials;
  }
  private get snapshot(): TimingSnapshot | undefined {
    return this.log.snapshot as TimingSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly chart: HTMLCanvasElement;
  private readonly note = el('div', 'status');
  private readonly bisection: boolean;

  constructor(root: HTMLElement, name: string, protocol: TimingProtocol) {
    super();
    const bc = boxCanvas(name);
    this.bisection = protocol.phases.some((ph) => ph.task === 'bisection');
    this.chart = chartCanvas(this.bisection ? `Proporción de elecciones de larga según la duración, ${name}` : `Tasa de presiones en los ensayos vacíos, ${name}`);
    root.append(
      this.status,
      bc,
      this.counters,
      el('h3', undefined, this.bisection ? 'Elecciones de "larga" (palanca derecha) según la duración de la luz, en la última fase' : 'Presiones por minuto en los ensayos vacíos, desde que se enciende la luz (fig. 8.28)'),
      this.chart,
      this.note,
    );
    this.box = new SkinnerBoxView(bc, [{ id: TIMING_SIGNAL, label: 'Luz (señal)', kind: 'light', alpha: 0 }]);
    this.box.twoLevers = this.bisection;
  }

  table(): DataTable {
    return timingTrialsTable(this.trials);
  }

  animate(): void {
    if (this.snapshot) this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    if (!s) return;
    const what = s.segment === 'signal' ? `luz encendida ${s.secondsIntoSignal.toFixed(0)} s${s.probe ? (s.task === 'peak' ? ' · ensayo vacío' : ' · prueba') : ''}` : s.segment === 'choice' ? 'elige palanca' : 'intervalo entre ensayos';
    this.status.textContent = `${s.phaseName} · ensayo ${s.trial}/${s.totalTrials} · ${what}${s.done ? ' · sesión terminada' : ''}`;
    this.counters.textContent = `Rata: ${ACTIVITY_LABEL[s.rat.activity]} · presiones ${s.rat.presses} · bolitas ${s.pellets}`;
    if (this.bisection) {
      const curve = bisectionCurve(this.trials);
      drawLines(this.chart, [{ label: 'Larga', color: COLORS[1] as string, values: curve.map((c) => c.long) }], 'Duración de la luz (s)', 1, (v) => `${Math.round(v * 100)} %`, {
        minPoints: curve.length,
        xTicks: curve.map((c) => String(c.durationS)),
      });
      this.note.textContent = curve.length ? `Ensayos por duración: ${curve.map((c) => `${c.durationS} s: ${c.n}`).join(' · ')}` : 'Las elecciones aparecen después de los primeros ensayos.';
    } else {
      const curve = peakCurve(this.trials);
      if (!curve) {
        this.note.textContent = 'La curva aparece con los ensayos vacíos de la segunda mitad de la sesión.';
        return;
      }
      drawLines(this.chart, [{ label: 'Presiones por minuto', color: COLORS[1] as string, values: curve.rates }], 'Segundos desde que se enciende la luz', 30, (v) => v.toFixed(0), {
        minPoints: curve.rates.length,
        xTicks: curve.rates.map((_, b) => (b % 5 === 0 ? String(Math.round(b * curve.binS)) : '')),
      });
      this.note.textContent = `Promedio de ${curve.probes} ensayos vacíos. La comida solía llegar a los ${curve.intervalS} s.`;
    }
  }
}

/** Bars of the PIT summary: baseline and responding during each kind of cue (fig. 9.16). */
export const PIT_BARS = [
  ['baseline', 'Línea base'],
  ['same', 'Mismo resultado'],
  ['different', 'Otro resultado'],
  ['general', 'General (otro alimento)'],
] as const;

export function renderPitBars(box: HTMLElement, summary: ReturnType<typeof pitSummary>, max = 0): void {
  const rows = summary ? PIT_BARS.map(([key, label], i): BarRow => ({ label, value: summary[key], color: (i === 0 ? '#a39a8a' : COLORS[i]) as string })) : [];
  drawBars(box, rows, {
    max: (rs) => Math.max(max, 1, ...rs.map((r) => r.value ?? 0)),
    format: (v) => v.toFixed(1),
    empty: 'La prueba llega al final de la sesión.',
  });
}

/**
 * Pavlovian-instrumental transfer panel (fig. 9.16): the box with the three
 * cues and the two levers, what each cue predicts, and the presses per
 * minute on each lever during each kind of cue in the test.
 */
class PitView extends AnimalView {
  readonly box: SkinnerBoxView;
  private get trials(): PitTrial[] {
    return this.log.pitTrials;
  }
  private get snapshot(): PitSnapshot | undefined {
    return this.log.snapshot as PitSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly bars = el('div', 'test-results');

  constructor(
    root: HTMLElement,
    name: string,
    private readonly protocol: PitProtocol,
  ) {
    super();
    const bc = boxCanvas(name);
    root.append(
      this.status,
      bc,
      this.counters,
      el('h3', undefined, 'Presiones por minuto en cada palanca durante la prueba (fig. 9.16)'),
      this.bars,
    );
    this.box = new SkinnerBoxView(bc, protocol.stimuli);
    this.box.twoLevers = true;
  }

  table(): DataTable {
    return pitTrialsTable(this.trials);
  }

  animate(): void {
    if (this.snapshot) this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    if (!s) return;
    const label = (id: string) => this.protocol.stimuli.find((x) => x.id === id)?.label ?? id;
    const cue = s.activeCues[0];
    this.status.textContent = `${s.phaseName}${cue ? ` · ${label(cue)} encendido` : ''}${s.done ? ' · sesión terminada' : ''}`;
    const vs = this.protocol.cues.map((c) => `${label(c.stimulus)} → ${this.protocol.outcomes[c.outcome]}: V = ${(s.strengths[c.stimulus] ?? 0).toFixed(2)}`).join(' · ');
    this.counters.textContent = `Rata: ${ACTIVITY_LABEL[s.rat.activity]} · presiones ${s.rat.presses} · resultados ${s.pellets} · ${vs} · fuerza de las palancas ${s.leverStrength.map((x) => x.toFixed(2)).join(' / ')}`;
    renderPitBars(this.bars, pitSummary(this.trials));
  }
}

/**
 * Two-commodity economy panel (fig. 7.16): the box with two levers, and the
 * daily consumption of A and B as the price of A rises.
 */
class EconomyView extends AnimalView {
  readonly box: SkinnerBoxView;
  private get days(): EconomyDay[] {
    return this.log.economyDays;
  }
  private get snapshot(): EconomySnapshot | undefined {
    return this.log.snapshot as EconomySnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly chart: HTMLCanvasElement;

  constructor(
    root: HTMLElement,
    name: string,
    private readonly protocol: EconomyProtocol,
  ) {
    super();
    const bc = boxCanvas(name);
    this.chart = chartCanvas(`Consumo diario de A y de B según el precio de A, ${name}`);
    const legend = el('div', 'status');
    legend.innerHTML = `<span style="color:${COLORS[1]}">━ A: ${esc(protocol.commodities[0])} (palanca izq., precio que sube)</span> &nbsp; <span style="color:${COLORS[2]}">━ B: ${esc(protocol.commodities[1])} (palanca der., RF fijo)</span>`;
    root.append(this.status, bc, this.counters, el('h3', undefined, 'Unidades consumidas cada día según el precio de A (fig. 7.16)'), this.chart, legend);
    this.box = new SkinnerBoxView(bc, []);
    this.box.twoLevers = true;
  }

  table(): DataTable {
    return economyDaysTable(this.days);
  }

  animate(): void {
    if (this.snapshot) this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    if (!s) return;
    const [a, b] = this.protocol.commodities;
    this.status.textContent = `${s.phaseName} · día ${s.phaseIndex + 1}/${this.protocol.phases.length} · t = ${(s.timeS / 60).toFixed(1)} min${s.done ? ' · sesión terminada' : ''}`;
    this.counters.textContent = `Rata: ${ACTIVITY_LABEL[s.rat.activity]} · hoy: ${a} ${s.units[0]} de ${s.target[0]} buscadas, ${b} ${s.units[1]} de ${s.target[1]}`;
    const n = this.protocol.phases.length;
    drawLines(
      this.chart,
      [
        { label: 'A', color: COLORS[1] as string, values: this.days.map((d) => d.units[0]) },
        { label: 'B', color: COLORS[2] as string, values: this.days.map((d) => d.units[1]) },
      ],
      'Precio de A (presiones por unidad)',
      20,
      undefined,
      { minPoints: n, xTicks: this.protocol.phases.map((ph) => `RF ${ph.prices[0]}`) },
    );
  }
}

const REGULATION_COLORS = ['#5b6ee8', '#f07800', '#3d7fa6', '#a07a52'];

/** Units of a regulation activity: presses and pellets, or seconds. */
export function regulationUnits(i: number, seconds: number): string {
  const a = REGULATION_ACTIVITIES[i];
  if (a === 'press') return `${Math.round(seconds / REGULATION_UNIT_S.press)} presiones`;
  if (a === 'eat') return `${Math.round(seconds / REGULATION_UNIT_S.eat)} bolitas`;
  return `${Math.round(seconds)} s`;
}

/**
 * Behavioral regulation panel (figs. 7.18-7.20): the box with lever, feeder,
 * bottle and wheel; the time in each activity in this session against the
 * minimum distance target; and every session done.
 */
class RegulationView extends AnimalView {
  readonly box: SkinnerBoxView;
  private get sessions(): RegulationRecord[] {
    return this.log.regulationSessions;
  }
  private get snapshot(): RegulationSnapshot | undefined {
    return this.log.snapshot as RegulationSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly now = el('div', 'test-results');
  private readonly done = el('div', 'test-results');
  /** Activities used anywhere in the experiment (the others are left out of the charts). */
  private readonly used: number[];

  constructor(
    root: HTMLElement,
    name: string,
    private readonly protocol: RegulationProtocol,
  ) {
    super();
    const bc = boxCanvas(name);
    const k = protocol.params;
    this.used = REGULATION_ACTIVITIES.flatMap((a, i) =>
      (k.baseline[i] ?? 0) > 0 || protocol.phases.some((ph) => ph.contingency && (ph.contingency.instrumental === a || ph.contingency.contingent === a)) ? [i] : [],
    );
    root.append(
      this.status,
      bc,
      this.counters,
      el('h3', undefined, 'Esta sesión: tiempo en cada actividad (la marca clara es el objetivo del modelo de distancia mínima)'),
      this.now,
      el('h3', undefined, 'Sesiones terminadas: lo que hizo la rata en cada una'),
      this.done,
    );
    this.box = new SkinnerBoxView(bc, []);
    this.box.regulationBox = true;
  }

  table(): DataTable {
    return regulationSessionsTable(this.sessions);
  }

  animate(): void {
    const s = this.snapshot;
    if (!s) return;
    this.box.bottleLocked = !s.available[2];
    this.box.wheelLocked = !s.available[3];
    this.box.wheelMotor = s.motor;
    this.box.update(s);
  }

  render(): void {
    const s = this.snapshot;
    if (!s) return;
    const ph = this.protocol.phases[s.phaseIndex];
    const c = ph?.contingency;
    this.status.textContent = `${s.phaseName} · sesión ${s.phaseIndex + 1}/${this.protocol.phases.length} · t = ${(s.timeS / 60).toFixed(1)} min${s.done ? ' · experimento terminado' : ''}`;
    const credit = c && c.mode === 'access' && s.credit > 0 ? ` · acceso ganado: ${Math.round(s.credit)} s` : '';
    this.counters.textContent = `Rata: ${ACTIVITY_LABEL[s.rat.activity]}${s.motor ? ' (la obliga el motor)' : ''}${credit}`;
    const max = Math.max(1, ...this.used.map((i) => Math.max(s.seconds[i] ?? 0, s.target[i] ?? 0)));
    drawBars(
      this.now,
      this.used.flatMap((i) => [
        { label: REGULATION_LABEL[REGULATION_ACTIVITIES[i]!], value: s.seconds[i] ?? 0, color: REGULATION_COLORS[i] as string, title: regulationUnits(i, s.seconds[i] ?? 0) },
        { label: '  objetivo', value: s.target[i] ?? 0, color: REGULATION_COLORS[i] as string, opacity: 0.35, title: regulationUnits(i, s.target[i] ?? 0) },
      ]),
      { max: () => max * 1.1, format: (v) => `${Math.round(v)} s` },
    );
    const all = Math.max(1, ...this.sessions.flatMap((r) => this.used.map((i) => r.seconds[i] ?? 0)));
    drawBars(
      this.done,
      this.sessions.flatMap((r) =>
        this.used.map((i) => ({ label: `${r.session}. ${REGULATION_LABEL[REGULATION_ACTIVITIES[i]!]}`, value: r.seconds[i] ?? 0, color: REGULATION_COLORS[i] as string, title: `${r.phaseName}: ${regulationUnits(i, r.seconds[i] ?? 0)}` })),
      ),
      { max: () => all * 1.1, format: (v) => `${Math.round(v)} s`, empty: 'Todavía no termina ninguna sesión.' },
    );
  }
}

/** Clock of a drinking experiment: days and hours since the start. */
function clockText(seconds: number): string {
  const day = Math.floor(seconds / 86400) + 1;
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `día ${day}, ${h} h ${String(m).padStart(2, '0')} min`;
}

/** Name of what was in the water in a drink. */
export function waterLabel(protocol: DrinkProtocol, cues: readonly string[]): string {
  return cues.length ? cues.map((c) => protocol.cues.find((x) => x.id === c)?.label ?? c).join(' + ') : 'agua sola';
}

/**
 * Water-bottle panel (taste aversion, preparedness): the box with the bottle,
 * what the water carries, and the licks per minute of every drink.
 */
const DMTS_COLOR = { red: '#d1495b', green: '#4f9a4a' } as const;
const DMTS_STAGE: Record<DmtsSnapshot['stage'], string> = {
  iti: 'intervalo entre ensayos',
  sample: 'muestra encendida',
  delay: 'demora (teclas apagadas)',
  choice: 'elección',
  reward: 'acierto: grano',
  timeout: 'error: sin grano',
  done: 'sesión terminada',
};

/** % correct at each delay, in order. */
export function dmtsAccuracy(records: readonly DmtsTrial[]): { delayS: number; pct: number }[] {
  const delays = [...new Set(records.map((r) => r.delayS))].sort((a, b) => a - b);
  return delays.map((d) => {
    const xs = records.filter((r) => r.delayS === d);
    return { delayS: d, pct: (100 * xs.filter((r) => r.correct).length) / xs.length };
  });
}

/** Delayed matching-to-sample (figs. 8.16 and 8.21). */
class DmtsView extends AnimalView {
  readonly box: PigeonBoxView;
  private get records(): DmtsTrial[] {
    return this.log.dmtsTrials;
  }
  private get snapshot(): DmtsSnapshot | undefined {
    return this.log.snapshot as DmtsSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly chart: HTMLCanvasElement;
  private readonly legend = el('div', 'status');

  constructor(root: HTMLElement, name: string, _protocol: DmtsProtocol) {
    super();
    const bc = boxCanvas(name);
    this.chart = chartCanvas(`Porcentaje de aciertos según la demora, ${name}`);
    root.append(this.status, bc, this.counters, el('h3', undefined, 'Porcentaje de aciertos según la demora (50 % = azar)'), this.chart, this.legend);
    this.box = new PigeonBoxView(bc, []);
  }

  animate(): void {
    const s = this.snapshot;
    if (!s) return;
    const other = s.topComparison === 'red' ? 'green' : 'red';
    const comparisons = s.stage === 'choice';
    this.box.update({
      activeCues: [],
      phase: s.phaseName,
      done: s.done,
      hopperUp: s.stage === 'reward',
      activity: s.stage === 'reward' ? 'eat' : s.pecking ? 'peck' : s.stage === 'iti' || s.stage === 'timeout' || s.stage === 'done' ? 'away' : 'near',
      pecks: s.pecks,
      keyLooks: [
        comparisons ? { color: DMTS_COLOR[s.topComparison] } : null,
        s.stage === 'sample' && s.sample ? { color: DMTS_COLOR[s.sample] } : null,
        comparisons ? { color: DMTS_COLOR[other] } : null,
      ],
    });
  }

  render(): void {
    const s = this.snapshot;
    if (s) {
      const sample = s.sample === 'red' ? 'roja' : 'verde';
      this.status.textContent = `${s.phaseName} · ensayo ${s.trial}/${s.totalTrials} · ${DMTS_STAGE[s.stage]}${s.stage === 'sample' || s.stage === 'delay' ? ` · muestra ${sample}` : ''}`;
      const n = this.records.length;
      this.counters.textContent = `Paloma: ${s.stage === 'reward' ? PIGEON_ACTIVITY_LABEL.eat : s.pecking ? PIGEON_ACTIVITY_LABEL.peck : 'atenta a las teclas'} · aciertos ${s.correctSoFar}/${n}${n ? ` (${Math.round((100 * s.correctSoFar) / n)} %)` : ''}`;
    }
    const acc = dmtsAccuracy(this.records);
    const same = dmtsAccuracy(this.records.filter((r) => r.sameAsPrevious === true));
    const diff = dmtsAccuracy(this.records.filter((r) => r.sameAsPrevious === false));
    if (acc.length === 0) return;
    const series = [
      { label: 'Todos los ensayos', color: COLORS[0] as string, values: acc.map((p) => p.pct) },
      { label: 'Muestra anterior igual', color: COLORS[2] as string, values: same.map((p) => p.pct) },
      { label: 'Muestra anterior distinta', color: COLORS[1] as string, values: diff.map((p) => p.pct) },
    ];
    drawLines(this.chart, series, 'Demora (s)', 100, (v) => `${Math.round(v)} %`, { minPoints: acc.length, xTicks: acc.map((p) => String(p.delayS)) });
    this.legend.innerHTML = series.map((x) => `<span style="color:${esc(x.color)}">━ ${esc(x.label)}</span>`).join(' &nbsp; ');
  }

  table(): DataTable {
    return dmtsTrialsTable(this.records);
  }
}

/** Sessions per point of the categorization acquisition curve (fig. 8.4A). */
const CATEGORY_BLOCK = 5;
const CATEGORY_STAGE: Record<CategorySnapshot['stage'], string> = {
  iti: 'intervalo entre ensayos',
  picture: 'imagen en la pantalla',
  reward: 'acertó: grano',
  timeout: 'eligió otra tecla',
  done: 'sesión terminada',
};
const CATEGORY_KEY_COLORS = ['#e9c46a', '#8ecae6', '#f4a3c4', '#b7e4a1'];

/** % correct per block of training sessions. */
export function categoryBlocks(records: readonly CategoryTrial[], block = CATEGORY_BLOCK): number[] {
  const by: { n: number; ok: number }[] = [];
  for (const r of records) {
    if (r.test) continue;
    const b = Math.floor((r.session - 1) / block);
    const cur = (by[b] ??= { n: 0, ok: 0 });
    cur.n++;
    if (r.correct) cur.ok++;
  }
  return by.filter(Boolean).map((x) => (100 * x.ok) / x.n);
}

/** Transfer test: % correct with old (training) and new pictures. */
export function categoryTransfer(records: readonly CategoryTrial[]): { old: number | null; fresh: number | null } {
  const pct = (xs: readonly CategoryTrial[]) => (xs.length ? (100 * xs.filter((r) => r.correct).length) / xs.length : null);
  const test = records.filter((r) => r.test);
  return { old: pct(test.filter((r) => !r.isNew)), fresh: pct(test.filter((r) => r.isNew)) };
}

/** Pigeons sorting pictures into four categories (figs. 8.3-8.5). */
class CategoryView extends AnimalView {
  readonly box: PigeonBoxView;
  private get records(): CategoryTrial[] {
    return this.log.categoryTrials;
  }
  private get snapshot(): CategorySnapshot | undefined {
    return this.log.snapshot as CategorySnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly chart: HTMLCanvasElement;
  private readonly transfer = el('div', 'test-results');

  constructor(root: HTMLElement, name: string, private readonly protocol: CategoryProtocol) {
    super();
    const bc = boxCanvas(name);
    this.chart = chartCanvas(`Porcentaje de aciertos en el entrenamiento, ${name}`);
    root.append(
      this.status,
      bc,
      this.counters,
      el('h3', undefined, `Aciertos en el entrenamiento, bloques de ${CATEGORY_BLOCK} sesiones (25 % = azar; fig. 8.4A)`),
      this.chart,
      el('h3', undefined, 'Prueba de transferencia: aciertos con imágenes viejas y nuevas (fig. 8.5)'),
      this.transfer,
    );
    this.box = new PigeonBoxView(bc, []);
  }

  animate(): void {
    const s = this.snapshot;
    if (!s) return;
    const picture = s.category === null ? null : (CATEGORY_ICONS[s.category] ?? null);
    this.box.update({
      activeCues: [],
      phase: s.phaseName,
      done: s.done,
      hopperUp: s.stage === 'reward',
      activity: s.stage === 'reward' ? 'eat' : s.pecking ? 'peck' : s.stage === 'iti' || s.stage === 'done' ? 'away' : 'near',
      pecks: s.pecks,
      picture,
      keyLooks: CATEGORY_KEY_COLORS.map((color, i) => (s.stage === 'picture' || s.chosen === i ? { color } : null)),
    });
  }

  render(): void {
    const s = this.snapshot;
    if (s) {
      const what = s.category === null ? '' : ` · ${CATEGORY_NAMES[s.category]}${s.isNew ? ' (imagen nueva)' : ''}`;
      this.status.textContent = `${s.phaseName} · sesión ${s.session} · ensayo ${s.trial}/${s.totalTrials} · ${CATEGORY_STAGE[s.stage]}${what}`;
      const n = this.records.length;
      this.counters.textContent = `Paloma: ${s.stage === 'reward' ? PIGEON_ACTIVITY_LABEL.eat : s.pecking ? PIGEON_ACTIVITY_LABEL.peck : 'atenta a la pantalla'} · ${this.protocol.picturesPerCategory} ${this.protocol.picturesPerCategory === 1 ? 'imagen' : 'imágenes'} por categoría · aciertos ${s.correctSoFar}/${n}${n ? ` (${Math.round((100 * s.correctSoFar) / n)} %)` : ''} · teclas: ${CATEGORY_NAMES.map((c, i) => `${CATEGORY_ICONS[i]} ${c}`).join(', ')}`;
    }
    const blocks = categoryBlocks(this.records);
    if (blocks.length > 0) drawLines(this.chart, [{ label: 'Aciertos', color: COLORS[0] as string, values: blocks }], `Bloques de ${CATEGORY_BLOCK} sesiones`, 100, (v) => `${Math.round(v)} %`, { minPoints: Math.max(2, blocks.length) });
    renderCategoryTransfer(this.transfer, categoryTransfer(this.records), COLORS[0] as string);
  }

  table(): DataTable {
    return categoryTrialsTable(this.records);
  }
}

/** Components of each kind per point in the training chart of generalization experiments. */
const KEY_BLOCK = 10;

/** Total pecks to each test stimulus, in order of value. */
export function generalizationGradient(records: readonly KeyComponentRecord[]): { value: number; label: string; pecks: number }[] {
  const by = new Map<number, { label: string; pecks: number }>();
  for (const r of records) {
    if (!r.test || r.value === null || r.versus !== undefined) continue;
    const cur = by.get(r.value) ?? { label: r.label, pecks: 0 };
    cur.pecks += r.pecks;
    by.set(r.value, cur);
  }
  return [...by].sort((a, b) => a[0] - b[0]).map(([value, v]) => ({ value, ...v }));
}

/** Choice tests (transposition): % of choices of the first key of each pair, by its value. */
export function choicePairs(records: readonly KeyComponentRecord[]): { label: string; pct: number; n: number }[] {
  const by = new Map<string, { chosen: number; n: number; value: number }>();
  for (const r of records) {
    if (r.versus === undefined) continue;
    const key = `${r.label} frente a ${r.versusLabel ?? r.versus}`;
    const cur = by.get(key) ?? { chosen: 0, n: 0, value: r.value ?? 0 };
    cur.n++;
    if (r.chosen === r.stimulus) cur.chosen++;
    by.set(key, cur);
  }
  return [...by].sort((a, b) => a[1].value - b[1].value).map(([label, v]) => ({ label, pct: (100 * v.chosen) / v.n, n: v.n }));
}

/** Pigeons pecking keys that vary along a dimension (figs. 8.8-8.12). */
class GeneralizationView extends AnimalView {
  readonly box: PigeonBoxView;
  private get records(): KeyComponentRecord[] {
    return this.log.keyComponents;
  }
  private get snapshot(): GeneralizationSnapshot | undefined {
    return this.log.snapshot as GeneralizationSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly training: HTMLCanvasElement;
  private readonly gradient: HTMLCanvasElement;
  private readonly trainLegend = el('div', 'status');
  private readonly choice = el('div', 'test-results');

  constructor(
    root: HTMLElement,
    name: string,
    private readonly protocol: GeneralizationProtocol,
  ) {
    super();
    const bc = boxCanvas(name);
    this.training = chartCanvas(`Picotazos por minuto en el entrenamiento, ${name}`);
    this.gradient = chartCanvas(`Gradiente de generalización, ${name}`);
    const d = protocol.dimension;
    root.append(
      this.status,
      bc,
      this.counters,
      el('h3', undefined, `Entrenamiento: picotazos por minuto en cada estímulo, bloques de ${KEY_BLOCK} componentes`),
      this.training,
      this.trainLegend,
      el('h3', undefined, `Prueba en extinción: picotazos totales según ${d.label.toLowerCase()} (${d.unit})`),
      this.gradient,
    );
    if (protocol.phases.some((ph) => ph.components.some((c) => c.versus !== undefined))) {
      root.append(el('h3', undefined, 'Prueba de elección con dos teclas: % de veces que eligió la primera'), this.choice);
    }
    this.box = new PigeonBoxView(bc, []);
  }

  private look(id: string | null): { color: string; barDeg?: number; tone?: boolean } | null {
    const st = id === null ? undefined : this.protocol.stimuli.find((x) => x.id === id);
    if (!st) return null;
    const d = this.protocol.dimension;
    if (d.unit === 'nivel' && st.value !== null) {
      // Brightness: from a dark grey key to a bright white one.
      const f = Math.max(0, Math.min(1, (st.value - d.min) / (d.max - d.min)));
      const c = Math.round(40 + 215 * f);
      return { color: `rgb(${c}, ${c}, ${Math.round(c * 0.97)})` };
    }
    if (d.unit === 'nm' && st.value !== null) return { color: wavelengthColor(st.value) };
    if (d.scale === 'circular180') return st.value === null ? { color: '#fbfaf5' } : { color: '#fbfaf5', barDeg: st.value };
    return { color: '#fbfaf5', tone: st.value !== null };
  }

  animate(): void {
    const s = this.snapshot;
    if (!s) return;
    this.box.update({
      activeCues: [],
      phase: s.phaseName,
      done: s.done,
      hopperUp: s.hopperUp,
      activity: s.hopperUp ? 'eat' : s.pecking ? 'peck' : s.stimulus ? 'near' : 'away',
      pecks: s.pecks,
      ...(s.versus ? { keyLooks: [this.look(s.stimulus), this.look(s.versus)] } : { keyLook: this.look(s.stimulus) }),
    });
  }

  render(): void {
    const s = this.snapshot;
    if (s) {
      const st = this.protocol.stimuli.find((x) => x.id === s.stimulus);
      const vs = s.versus ? this.protocol.stimuli.find((x) => x.id === s.versus) : undefined;
      const ch = s.chosen ? this.protocol.stimuli.find((x) => x.id === s.chosen) : undefined;
      const keys = st ? (vs ? `teclas: ${st.label} y ${vs.label}${ch ? ` · elige ${ch.label}` : ''}` : `tecla: ${st.label}`) : 'tecla apagada';
      this.status.textContent = `${s.phaseName} · componente ${s.component}/${s.totalComponents} · ${keys}${s.done ? ' · sesión terminada' : ''}`;
      this.counters.textContent = `Paloma: ${s.hopperUp ? PIGEON_ACTIVITY_LABEL.eat : s.pecking ? PIGEON_ACTIVITY_LABEL.peck : st ? 'frente a la tecla' : 'esperando'} · picotazos ${s.pecks} · reforzadores ${s.reinforcers}`;
    }
    const train = this.records.filter((r) => !r.test);
    const labels = [...new Set(train.map((r) => `${r.label}${r.reinforced ? ' (S+)' : ' (S−)'}`))];
    const series = labels.map((label, i) => {
      const rows = train.filter((r) => `${r.label}${r.reinforced ? ' (S+)' : ' (S−)'}` === label);
      const values: number[] = [];
      for (let k = 0; k + KEY_BLOCK <= rows.length; k += KEY_BLOCK) {
        const b = rows.slice(k, k + KEY_BLOCK);
        values.push(b.reduce((a, r) => a + (60 * r.pecks) / r.durationS, 0) / b.length);
      }
      return { label, color: COLORS[(i + 1) % COLORS.length] as string, values };
    });
    drawLines(this.training, series, `Bloques de ${KEY_BLOCK} componentes`, 60, (v) => String(Math.round(v)));
    this.trainLegend.innerHTML = series.map((x) => `<span style="color:${esc(x.color)}">━ ${esc(x.label)}</span>`).join(' &nbsp; ');
    if (this.choice.isConnected) renderChoiceBars(this.choice, choicePairs(this.records), COLORS[0] as string);
    const g = generalizationGradient(this.records);
    if (g.length > 0) {
      drawLines(this.gradient, [{ label: 'Picotazos', color: COLORS[0] as string, values: g.map((p) => p.pecks) }], `${this.protocol.dimension.label} (${this.protocol.dimension.unit})`, 50, (v) => String(Math.round(v)), {
        minPoints: g.length,
        xTicks: g.map((p) => String(p.value)),
      });
    }
  }

  table(): DataTable {
    return keyComponentsTable(this.records, this.protocol.dimension.unit === '°' ? 'grados' : this.protocol.dimension.unit);
  }
}

class DrinkView extends AnimalView {
  readonly box: SkinnerBoxView;
  private get records(): DrinkRecord[] {
    return this.log.drinks;
  }
  private get snapshot(): DrinkSnapshot | undefined {
    return this.log.snapshot as DrinkSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly chart: HTMLCanvasElement;
  private readonly bars = el('div', 'test-results');

  constructor(
    root: HTMLElement,
    name: string,
    private readonly protocol: DrinkProtocol,
  ) {
    super();
    const bc = boxCanvas(name);
    this.chart = chartCanvas(`Lametones por minuto en cada bebida, ${name}`);
    root.append(
      this.status,
      bc,
      this.counters,
      el('h3', undefined, 'Lametones por minuto en cada bebida (menos lametones = más aversión)'),
      this.chart,
      el('h3', undefined, 'Última fase: lametones por minuto según lo que tenía el agua'),
      this.bars,
    );
    const lights = protocol.cues.filter((c) => c.kind === 'audiovisual').map((c) => ({ id: c.id, label: c.label, kind: 'light' as const, alpha: c.alpha }));
    this.box = new SkinnerBoxView(bc, lights);
    this.box.drinkBox = true;
    this.box.tasteCues = new Set(protocol.cues.filter((c) => c.kind === 'taste' || c.kind === 'odor').map((c) => c.id));
  }

  table(): DataTable {
    return drinkRecordsTable(this.records, (id) => this.protocol.cues.find((c) => c.id === id)?.label ?? id);
  }

  animate(): void {
    if (this.snapshot) this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    if (!s) return;
    const what =
      s.segment === 'drink'
        ? `bebiendo ${waterLabel(this.protocol, s.activeCues.length ? s.activeCues : [])}`
        : s.segment === 'sick'
          ? 'malestar (cloruro de litio)'
          : s.segment === 'shock'
            ? 'choque en las patas'
            : s.segment === 'wait'
              ? `${s.waitLabel} (tiempo comprimido)`
              : '';
    this.status.textContent = `${s.phaseName} · ${clockText(s.clockS)} · ${what}${s.done ? ' · sesión terminada' : ''}`;
    const vs = this.protocol.cues.map((c) => `V(${c.label}) = ${(s.strengths[c.id] ?? 0).toFixed(2)}`).join(' · ');
    this.counters.textContent = `Rata: ${ACTIVITY_LABEL[s.rat.activity]} · lametones ${s.licks} · ${vs}`;
    drawLines(this.chart, [{ label: 'Lametones por minuto', color: COLORS[2] as string, values: this.records.map((r) => r.licksPerMin) }], 'Bebidas', 100, (v) => v.toFixed(0), {
      minPoints: this.records.length,
      xTicks: this.records.map((r) => (r.outcome ? '✱' : String(r.trial))),
    });
    renderDrinkBars(this.bars, this.protocol, this.records, 0);
  }
}

/** Mean licks per minute in the last phase, one bar per kind of water. */
export function renderDrinkBars(box: HTMLElement, protocol: DrinkProtocol, records: readonly DrinkRecord[], max: number, color?: string): void {
  const lastPhase = protocol.phases.length - 1;
  const reached = records.at(-1)?.phaseIndex === lastPhase;
  const by = new Map<string, { sum: number; n: number }>();
  for (const r of reached ? records.filter((x) => x.phaseIndex === lastPhase) : []) {
    const k = waterLabel(protocol, r.cues);
    const cur = by.get(k) ?? { sum: 0, n: 0 };
    cur.sum += r.licksPerMin;
    cur.n++;
    by.set(k, cur);
  }
  const rows = [...by].map(([label, v], i): BarRow => ({ label, value: v.sum / v.n, color: (color ?? COLORS[(i + 1) % COLORS.length]) as string }));
  drawBars(box, rows, { max: () => Math.max(max, protocol.params.baseLicksPerMin), format: (v) => v.toFixed(0), empty: 'La prueba llega al final.' });
}

/** Trials of a block in the plus maze. */
export const PLUS_BLOCK = 8;

/** Percentage of correct trials in blocks of PLUS_BLOCK. */
export function plusBlocks(trials: readonly MazeTrial[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < trials.length; i += PLUS_BLOCK) {
    const b = trials.slice(i, i + PLUS_BLOCK);
    out.push((100 * b.filter((t) => t.correct).length) / b.length);
  }
  return out;
}

/**
 * Maze panel (figs. 7.3-7.4): the maze seen from above with the rat running,
 * and the errors in each trial or the correct choices in each block.
 */
class MazeView extends AnimalView {
  readonly box: MazeBoxView;
  private get trials(): MazeTrial[] {
    return this.log.mazeTrials;
  }
  private get snapshot(): MazeSnapshot | undefined {
    return this.log.snapshot as MazeSnapshot | undefined;
  }
  private readonly status = el('div', 'status');
  private readonly counters = el('div', 'status');
  private readonly chart: HTMLCanvasElement;

  constructor(
    root: HTMLElement,
    name: string,
    private readonly protocol: MazeProtocol,
  ) {
    super();
    const bc = chartCanvas(`Laberinto visto desde arriba con la rata, ${name}`);
    bc.className = 'box';
    const plus = protocol.apparatus === 'plus';
    const radial = protocol.apparatus === 'radial';
    const pool = protocol.apparatus === 'pool';
    const runway = protocol.apparatus === 'runway';
    this.chart = chartCanvas(runway ? `Velocidad en el segundo corredor en cada ensayo, ${name}` : pool ? `Segundos hasta la plataforma en cada ensayo, ${name}` : plus ? `Porcentaje de elecciones correctas por bloque de ${PLUS_BLOCK} ensayos, ${name}` : `Errores en cada ensayo, ${name}`);
    root.append(
      this.status,
      bc,
      this.counters,
      el('h3', undefined, runway ? 'Velocidad en el segundo corredor (pies/s) en cada ensayo, tras comida en la meta 1 y tras la meta 1 vacía' : pool ? 'Segundos hasta la plataforma en cada ensayo (en la prueba sin plataforma, el nado completo)' : plus ? `Elecciones correctas (% por bloque de ${PLUS_BLOCK} ensayos)` : radial ? 'Errores (volver a un brazo ya vaciado) en cada ensayo' : 'Errores (callejones sin salida) en cada ensayo'),
      this.chart,
    );
    this.box = new MazeBoxView(bc, protocol.params.units, protocol.apparatus, protocol.params.arms);
  }

  table(): DataTable {
    return mazeTrialsTable(this.trials);
  }

  animate(): void {
    if (this.snapshot) this.box.update(this.snapshot);
  }

  render(): void {
    const s = this.snapshot;
    const plus = this.protocol.apparatus === 'plus';
    if (s) {
      const where = s.away ? (s.apparatus === 'pool' ? 'fuera de la piscina' : s.apparatus === 'runway' ? 'fuera del corredor' : 'fuera del laberinto') : s.apparatus === 'runway' ? 'corriendo' : s.apparatus === 'pool' ? 'nadando' : s.apparatus === 'radial' ? 'recogiendo la comida' : s.foodAt ? 'comida en la meta' : 'sin comida en la meta';
      this.status.textContent = `${s.phaseName} · ensayo ${s.trial} · ${where} · t = ${(s.timeS / 60).toFixed(1)} min${s.done ? ' · sesión terminada' : ''}`;
      const last = this.trials.at(-1);
      const radial = this.protocol.apparatus === 'radial';
      this.counters.textContent = this.protocol.apparatus === 'runway'
        ? [
            last ? `ensayo anterior: A1 ${last.speed1} pies/s, A2 ${last.speed2} pies/s (${last.food1 ? 'comió en la meta 1' : 'meta 1 vacía'})` : '',
            `espera comida en la meta 1 ${(s.e1 ?? 0).toFixed(2)}, en la meta 2 ${(s.e2 ?? 0).toFixed(2)}`,
          ]
            .filter((x) => x)
            .join(' · ')
        : this.protocol.apparatus === 'pool'
        ? [
            s.away ? '' : `${s.platformAt ? 'plataforma escondida' : 'sin plataforma (prueba)'}${s.beaconOn ? ', con faro' : ''}${s.roomOn ? ', sala a la vista' : ', cortina cerrada'}`,
            last ? `ensayo anterior: ${last.platform === 'none' ? `${last.quadrantS} s en el cuadrante de entrenamiento` : last.found ? `llegó en ${last.latencyS} s` : 'no llegó: se la guió'}` : '',
            `aprendido: sala ${(s.vRoom ?? 0).toFixed(2)}, faro ${(s.vBeacon ?? 0).toFixed(2)}`,
          ]
            .filter((x) => x)
            .join(' · ')
        : radial
        ? [
            `brazos vaciados ${(s.emptied ?? []).filter(Boolean).length} de ${s.arms}`,
            last ? `ensayo anterior: ${last.errors} errores en ${last.arms?.length} elecciones` : '',
            `recuerda ${s.code === 'pro' ? 'los lugares que le faltan (código prospectivo)' : 'los lugares visitados (código retrospectivo)'}`,
          ]
            .filter((x) => x)
            .join(' · ')
        : plus
        ? [
            s.start && !s.away ? `sale de ${s.start}` : '',
            last ? `último ensayo: ${last.correct ? 'correcto' : 'incorrecto'} (${last.goal})` : '',
            `lugares G1/G2 ${s.placeValues?.map((v) => v.toFixed(2)).join(' / ')}`,
            `giros izquierda/derecha ${s.turnValues?.map((v) => v.toFixed(2)).join(' / ')}`,
          ]
            .filter((x) => x)
            .join(' · ')
        : [
            `errores en este ensayo ${s.errors}`,
            last ? `ensayo anterior ${last.errors}` : '',
            `mapa aprendido ${Math.round((100 * (s.knowledge ?? []).reduce((a, b) => a + b, 0)) / Math.max(1, (s.knowledge ?? []).length))} %`,
            `espera comida en la meta ${(s.expectancy ?? 0).toFixed(2)}`,
          ]
            .filter((x) => x)
            .join(' · ');
    }
    const color = COLORS[0] as string;
    if (this.protocol.apparatus === 'runway')
      drawLines(
        this.chart,
        [
          { label: 'Tras comida en la meta 1', color: '#2e3192', values: this.trials.map((t) => (t.food1 ? (t.speed2 ?? 0) : null)) },
          { label: 'Tras la meta 1 vacía', color: '#e8590c', values: this.trials.map((t) => (t.food1 ? null : (t.speed2 ?? 0))) },
        ],
        'Ensayos',
        3,
        (v) => v.toFixed(1),
        { minPoints: 104 },
      );
    else if (this.protocol.apparatus === 'pool') drawLines(this.chart, [{ label: 'Segundos', color, values: this.trials.map((t) => t.latencyS ?? 0) }], 'Ensayos', 60, undefined, { minPoints: 16 });
    else if (plus) drawLines(this.chart, [{ label: 'Correctas', color, values: plusBlocks(this.trials) }], `Bloques de ${PLUS_BLOCK} ensayos`, 100, (v) => `${Math.round(v)} %`, { minPoints: 6 });
    else drawLines(this.chart, [{ label: 'Errores', color, values: this.trials.map((t) => t.errors ?? 0) }], 'Ensayos', this.protocol.apparatus === 'radial' ? 4 : 10, undefined, { minPoints: this.protocol.apparatus === 'radial' ? 8 : 17 });
  }
}
