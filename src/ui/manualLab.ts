/**
 * Manual lab: the student works the box by hand and in real time, with a
 * stopwatch, either with an arrangement of their own or following an
 * experiment of the book phase by phase.
 *
 * Two engines behind one page:
 * - Free box and Pavlovian experiments: ManualSession in its own worker.
 * - Every other procedure: ProcedureRun, a protocol that grows with each
 *   action, replayed by the usual simulation worker.
 */
import { CHAPTERS } from '../content/chapters';
import { READINGS } from '../content/readings';
import { isPavlovian, isShaping, mergeGroupTables, scheduleLabel, TEMPLATES, toCsv, type AnyProtocol, type DataTable, type ExperimentTemplate, type PavlovianProtocol, type ScheduleDef, type StimulusDef } from '../engine';
import { MANUAL_STIMULI, type Animal, type Contingency, type Experience, type ManualAction, type ManualSnapshot, type ManualTrial, type UsKind } from '../engine/manualSession';
import { goals, phaseActions, programTrial, remainingProgram, usKindOf } from '../manual/pavlovianPlan';
import { procedureFor, PROCEDURES, type Control } from '../manual/procedures';
import { ProcedureRun, type Reload } from '../manual/procedureRun';
import { SESSION_HELP, type HelpEntry } from '../manual/sessionHelp';
import type { FromManual, ManualUpdate, ToManual } from '../worker/manualHost';
import type { FromWorker, RunUpdate, Speed, ToWorker } from '../worker/messages';
import { averagePlots, drawPlot } from './crowd';
import { createGroupView, type GroupView } from './groupViews';
import { button, el } from './labFields';
import { clock, EventStrip, FreeBoxView, TrialTable, US_NAME } from './manualView';
import { PigeonBoxView } from './pigeonBox';
import { record, type Plot } from './plots';
import { RunLog } from './runLog';
import { SkinnerBoxView } from './skinnerBox';
import { soundFx } from './sound';
import { onSubjectsChange, subjects, subjectsSwitch } from './subjectsMode';
import { splitGroupCard } from './viewTabs';

type AnyControl = Control<unknown, AnyProtocol>;
type Box = SkinnerBoxView | PigeonBoxView;

const FREE_BENCHES = [
  { id: 'rata', animal: 'rat' as Animal, title: 'Rata: caja libre', blurb: 'Tono, luz, ruido, comida, choque y palanca, todo a mano. Moldea la presión, condiciona miedo o apetito, extingue, cambia de caja.' },
  { id: 'paloma', animal: 'pigeon' as Animal, title: 'Paloma: caja libre', blurb: 'Dos teclas de color y grano. Consigue que pique la tecla solo por anunciar comida, o enséñale a distinguir los colores.' },
];

const CONTINGENCY_LABEL: Record<Contingency, string> = { none: 'nada', crf: 'comida siempre (RFC)', vr5: '1 de cada 5 (RV 5)', vi30: 'cada 30 s (IV 30 s)' };

const SHAPING_STEPS = [
  'Deja que explore un minuto y mira el estado bajo la caja.',
  'Dale comida cada vez que esté cerca de la palanca, unas 5 veces.',
  'Pide un poco más: comida solo si la olfatea, luego si se yergue frente a ella y luego si la toca.',
  'Cuando presione por su cuenta, elige «comida siempre (RFC)» en la palanca y deja que ella misma se la gane.',
  'Si se estanca, vuelve un paso atrás. Para el grupo de control, no le des nada.',
];

/** Time between two averages of the group, and between two moments in which the group catches up with the animal in the box (ms). */
const CROWD_EVERY_MS = 700;

/** A stopwatch button for a stimulus of the live session. */
interface CueButton {
  root: HTMLButtonElement;
  time: HTMLElement;
}

export class ManualLab {
  private readonly manual = new Worker(new URL('../worker/manual.worker.ts', import.meta.url), { type: 'module' });
  private readonly simulation = new Worker(new URL('../worker/simulation.worker.ts', import.meta.url), { type: 'module' });
  private loadId = 0;

  // What is on the bench.
  private benchId = 'rata';
  private template: ExperimentTemplate | null = null;
  private groupIndex = 0;
  private experience: Experience = 'trained';
  private alpha: Record<string, number> = {};
  private seed = 1;

  // Live session.
  private animal: Animal = 'rat';
  private protocol: PavlovianProtocol | null = null;
  private stimuli: readonly StimulusDef[] = [];
  private snapshot: ManualSnapshot | null = null;
  private free: FreeBoxView | null = null;
  private strip: EventStrip | null = null;
  private trials: TrialTable | null = null;
  private phase = 0;
  /** Trials recorded in each phase of the experiment, by label. */
  private readonly given = new Map<number, Map<string, number>>();
  private cueButtons = new Map<string, CueButton>();
  private autoOffS = 0;
  private foodSize = 1;
  private shockSize = 1;
  private restDays = 1;
  private repeatTrials = 1;
  private repeatTimes = 5;
  private contingency: Contingency = 'none';

  // Procedures.
  private run: ProcedureRun | null = null;
  private count = 1;
  private runs: RunUpdate | null = null;

  // Several subjects: the animal in the box is the first; the others get the same acts.
  private subjects = 1;
  /** Data of the others for the views of groupViews.ts, and their trials for the free box and the table. */
  private logs: RunLog[] = [];
  private otherTrials: ManualTrial[][] = [];
  /** Procedures: worker that carries the others, and what it has sent for a protocol not finished yet. */
  private crowd: Worker | null = null;
  private crowdNews: RunLog[] = [];
  /** Answers the crowd worker still owes. */
  private crowdDebt = 0;
  private lastFollow = 0;
  private averages: Plot[] | null = null;
  private averagesDrawn = false;
  private crowdStale = false;
  private lastCrowd = 0;
  private crowdCostMs = 0;

  // Shared.
  private view: GroupView | null = null;
  private pendingView: { id: number; protocol: AnyProtocol } | null = null;
  private speed: Speed = 1;
  private playing = false;
  private dirty = true;
  private lastRender = 0;
  private active = false;

  private readonly stage = el('div', 'manual-stage-view');
  private readonly charts = el('div', 'manual-charts groups');
  private readonly panel = el('div', 'manual-panel');
  private readonly plan = el('div', 'manual-plan');
  private readonly time = el('span', 'manual-time', '00:00.0');
  private readonly timer = el('span', 'manual-timer');
  private readonly error = el('p', 'error');
  private readonly playButton: HTMLButtonElement;
  private readonly soundButton: HTMLButtonElement;
  private readonly speedButtons: HTMLButtonElement[];
  private readonly records = el('section', 'manual-records card');
  private readonly crowdNote = el('p', 'chart-note manual-crowd');
  private readonly blurb = el('div', 'manual-blurb');
  private readonly benchSelect = el('select');
  private readonly experimentSelect = el('select');
  private readonly groupField = el('label', 'field');
  private readonly groupSelect = el('select');
  private readonly help = el('details', 'manual-help card');

  constructor(root: HTMLElement) {
    root.classList.add('lab');
    const header = el('div', 'manual-header card');
    header.append(
      el('h2', undefined, 'Laboratorio manual'),
      el('p', 'lab-intro', 'Tú llevas el experimento: enciendes y apagas los estímulos, das la comida o el choque y decides cuándo, mientras el reloj corre. El animal aprende de lo que de verdad pasó en la caja.'),
    );
    const field = (label: string, control: HTMLElement, hint: string) => {
      const f = el('label', 'field');
      f.title = hint;
      f.append(el('span', undefined, label), control);
      return f;
    };
    this.fillSelects();
    this.groupField.append(el('span', undefined, 'Grupo'), this.groupSelect);
    this.groupField.title = 'Cada grupo del experimento se hace por separado, con su propio animal.';
    const choose = el('div', 'lab-row');
    choose.append(
      field('Montaje', this.benchSelect, 'La caja y los aparatos sobre los que trabajas. Elígelo para crear tu propio arreglo.'),
      field('Reproducir un experimento del libro', this.experimentSelect, 'Prepara el montaje, el animal y los pasos de ese experimento para que lo hagas a mano.'),
      this.groupField,
    );
    const several = el('div', 'field-group');
    several.append(el('span', 'field-name', 'Sujetos'), subjectsSwitch());
    choose.append(several);
    header.append(choose, this.blurb);

    this.error.setAttribute('role', 'alert');
    this.error.hidden = true;

    const left = el('section', 'manual-stage card');
    const clockBox = el('div', 'manual-clock');
    clockBox.setAttribute('aria-label', 'Cronómetro');
    clockBox.append(this.time, this.timer);
    this.playButton = button('▶ Iniciar', () => (this.playing ? this.pause() : this.play()), 'primary');
    this.playButton.title = 'Pone en marcha o detiene el reloj. También con la tecla P.';
    const speeds = el('span', 'speed');
    speeds.setAttribute('role', 'group');
    speeds.setAttribute('aria-label', 'Velocidad');
    speeds.title = SESSION_HELP.speed.hint;
    this.speedButtons = ([1, 10, 100] as Speed[]).map((s) => {
      const b = button(`x${s}`, () => this.setSpeed(s));
      b.dataset.speed = String(s);
      return b;
    });
    speeds.append(...this.speedButtons);
    this.soundButton = button('', () => {
      soundFx.setEnabled(!soundFx.isEnabled);
      soundFx.unlock();
      this.showTransport();
    });
    const seed = el('input');
    seed.type = 'number';
    seed.value = '1';
    seed.addEventListener('change', () => {
      this.seed = Number.parseInt(seed.value, 10) || 0;
      this.load();
    });
    const transport = el('div', 'buttons');
    transport.append(this.playButton, speeds, this.soundButton, button('↺ Empezar de nuevo', () => this.load()), button('⬇ Datos (CSV)', () => this.download()), field('Semilla', seed, SESSION_HELP.seed.hint));
    left.append(clockBox, this.stage, transport);

    const right = el('section', 'manual-controls card');
    right.append(this.panel);
    const column = el('div', 'manual-column');
    column.append(left, this.plan);
    const grid = el('div', 'manual-grid');
    grid.append(column, right);
    root.append(header, this.error, grid, this.crowdNote, this.records, this.charts, this.help);
    this.plan.classList.add('card');

    this.benchSelect.addEventListener('change', () => this.openBench(this.benchSelect.value));
    this.experimentSelect.addEventListener('change', () => (this.experimentSelect.value ? this.openExperiment(this.experimentSelect.value) : this.openBench(this.benchSelect.value)));
    this.groupSelect.addEventListener('change', () => this.openExperiment(this.template?.id ?? '', Number(this.groupSelect.value)));
    this.manual.onmessage = (e: MessageEvent<FromManual>) => this.fromManual(e.data);
    this.simulation.onmessage = (e: MessageEvent<FromWorker>) => this.fromSimulation(e.data);
    document.addEventListener('keydown', (e) => this.key(e));
    onSubjectsChange(() => this.active && this.load());
    this.openBench('rata');
  }

  // --- Page life ---------------------------------------------------------------

  show(): void {
    this.active = true;
    if (this.subjects !== subjects()) this.load();
    this.dirty = true;
    this.showTransport();
  }

  hide(): void {
    if (!this.active) return;
    this.pause();
    this.active = false;
  }

  /** Every animation frame while the section is open. */
  frame(now: number, dt: number): void {
    if (this.playing && this.run?.idle) {
      this.run.wait(dt * this.speed);
      this.dirty = true;
    }
    this.view?.box.draw(dt);
    this.free?.box.draw(dt);
    if ((!this.dirty && !this.crowdStale) || (this.playing && now - this.lastRender < 100)) return;
    this.lastRender = now;
    if (this.crowdStale && now - this.lastCrowd >= Math.max(CROWD_EVERY_MS, 8 * this.crowdCostMs)) this.average(now);
    else if (!this.dirty) return;
    this.dirty = false;
    this.showClock();
    if (this.averages) {
      // Texts and cumulative record are those of the animal in the box; the rest, of the group.
      const own = record(() => (this.view ?? this.free)?.render());
      for (const p of own) if (p.kind === 'single') drawPlot(p);
      if (!this.averagesDrawn) for (const p of this.averages) if (p.kind !== 'single') drawPlot(p);
      this.averagesDrawn = true;
    } else {
      this.view?.render();
      this.free?.render();
    }
    this.strip?.draw(this.snapshot?.tick ?? 0);
  }

  /** Zoom, size or what the charts show has changed. */
  redraw(): void {
    this.dirty = true;
    this.averagesDrawn = false;
  }

  // --- Several subjects ------------------------------------------------------------

  /** The charts of every animal, averaged (see crowd.ts). */
  private average(now: number): void {
    this.crowdStale = false;
    this.averagesDrawn = false;
    const { view, free } = this;
    const start = performance.now();
    if (view && this.logs.length > 0 && this.logs.every((l) => l.snapshot)) {
      const own = view.log;
      const rest = this.logs.map((log) => {
        view.use(log);
        return record(() => view.render());
      });
      view.use(own);
      this.averages = averagePlots([record(() => view.render()), ...rest], 0);
    } else if (free) {
      const rest = this.otherTrials.map((trials) => {
        let plots: Plot[] = [];
        free.withTrials(trials, () => (plots = record(() => free.render())));
        return plots;
      });
      this.averages = averagePlots([record(() => free.render()), ...rest], 0);
    }
    this.crowdCostMs = performance.now() - start;
    this.lastCrowd = now;
  }

  /** Procedures: the other animals get the longer protocol and go where the one in the box is. */
  private crowdLoad(protocol: AnyProtocol, skipToPhase?: number): void {
    if (this.subjects === 1) return;
    if (!this.crowd) {
      this.crowd = new Worker(new URL('../worker/simulation.worker.ts', import.meta.url), { type: 'module' });
      this.crowd.onmessage = (e: MessageEvent<FromWorker>) => this.fromCrowd(e.data);
    }
    this.crowdNews = Array.from({ length: this.subjects - 1 }, () => new RunLog());
    this.crowd.postMessage({ type: 'load', runs: [{ name: '', protocol }], seed: this.seed, subjects: this.subjects, growing: true, loadId: this.loadId } satisfies ToWorker);
    this.crowdDebt = 1;
    this.follow(skipToPhase);
  }

  private follow(skipToPhase?: number): void {
    const run = this.run;
    if (!run || !this.crowd) return;
    this.lastFollow = performance.now();
    this.crowdDebt++;
    this.crowd.postMessage((!run.live ? { type: 'runToEnd' } : skipToPhase !== undefined ? { type: 'skipTo', phase: skipToPhase } : { type: 'skipTo', ...run.position }) satisfies ToWorker);
  }

  private fromCrowd(m: FromWorker): void {
    if (m.type === 'error') return this.fail(m.message);
    if (m.loadId !== this.loadId) return;
    if (m.type === 'busy') return this.showCrowdNote(m.share);
    for (const o of m.others) this.crowdNews[o.subject - 1]?.add(o.update);
    this.crowdDebt--;
    if (this.crowdDebt > 0) return;
    this.showCrowdNote();
    this.crowdReady();
  }

  /** News of the group are shown when the animal in the box has finished its trial too. */
  private crowdReady(): void {
    if (this.crowdDebt > 0 || !this.run || !(this.run.live || this.run.idle) || this.pendingView) return;
    this.logs = this.crowdNews;
    this.crowdStale = true;
  }

  private showCrowdNote(share?: number): void {
    this.crowdNote.hidden = this.subjects === 1;
    const n = this.subjects;
    const shaping = !this.run && this.animal === 'rat' && !this.protocol && this.experience === 'naive';
    this.crowdNote.textContent =
      share !== undefined
        ? `Calculando los ${n} animales… ${Math.round(100 * share)} %`
        : `Trabajas con ${n} animales distintos a la vez: todo lo que haces les llega a todos en el mismo instante. En la caja y en el registro acumulativo ves al animal 1; las gráficas muestran la media del grupo, con una banda o una raya de ± 1 error estándar.${shaping ? ' Para moldear conviene un solo sujeto: la comida cae para todos a la vez, y cada uno está haciendo algo distinto.' : ''}`;
  }

  // --- Choosing what to do --------------------------------------------------------

  private fillSelects(): void {
    const group = (label: string, options: [string, string][]) => {
      const g = el('optgroup');
      g.label = label;
      for (const [value, text] of options) g.append(new Option(text, value));
      return g;
    };
    const benches = PROCEDURES.map((b): [string, string, Animal] => {
      const p = TEMPLATES.find((t) => t.id === b.template)?.groups[0]?.protocol;
      const pigeon = p && 'kind' in p && ['generalization', 'dmts', 'category'].includes(p.kind);
      return [b.id, b.title, pigeon ? 'pigeon' : 'rat'];
    });
    this.benchSelect.append(
      group('Caja libre', FREE_BENCHES.map((b) => [b.id, b.title])),
      group('Con la rata', benches.filter((b) => b[2] === 'rat').map(([id, t]) => [id, t])),
      group('Con la paloma', benches.filter((b) => b[2] === 'pigeon').map(([id, t]) => [id, t])),
    );
    this.experimentSelect.append(new Option('Ninguno: mi propio arreglo', ''));
    for (const ch of CHAPTERS) {
      const list = TEMPLATES.filter((t) => t.source.chapter === ch.number);
      if (list.length > 0) this.experimentSelect.append(group(`Capítulo ${ch.number}. ${ch.title}`, list.map((t) => [t.id, t.title])));
    }
  }

  openBench(id: string): void {
    this.template = null;
    this.benchId = id;
    this.experience = 'trained';
    this.alpha = {};
    this.load();
  }

  openExperiment(id: string, group = 0): void {
    const t = TEMPLATES.find((x) => x.id === id);
    if (!t) return;
    this.template = t;
    this.groupIndex = Math.min(group, t.groups.length - 1);
    const p = (t.groups[this.groupIndex] as ExperimentTemplate['groups'][number]).protocol;
    this.benchId = isPavlovian(p) ? (p.signTracking ? 'paloma' : 'rata') : isShaping(p) ? 'rata' : (procedureFor(p)?.id ?? 'rata');
    this.experience = 'naive';
    this.alpha = {};
    this.load();
  }

  /** A new animal on the bench chosen. */
  private load(): void {
    this.loadId++;
    this.subjects = subjects();
    this.logs = Array.from({ length: this.subjects - 1 }, () => new RunLog());
    this.otherTrials = Array.from({ length: this.subjects - 1 }, () => []);
    this.crowdNews = [];
    this.crowdDebt = 0;
    this.averages = null;
    this.crowdStale = false;
    this.setPlaying(false);
    this.setSpeed(1);
    soundFx.reset();
    this.error.hidden = true;
    this.snapshot = null;
    this.runs = null;
    this.view = null;
    this.free = null;
    this.strip = null;
    this.trials = null;
    this.run = null;
    this.protocol = null;
    this.pendingView = null;
    this.phase = 0;
    this.given.clear();
    this.contingency = 'none';
    this.count = 1;
    this.stage.replaceChildren();
    this.charts.replaceChildren();
    // Its buttons belong to the session that ends, even if the new steps read the same.
    this.plan.replaceChildren();
    this.records.replaceChildren();
    this.records.hidden = PROCEDURES.some((b) => b.id === this.benchId);
    this.send({ type: 'pause' });
    this.sendSim({ type: 'pause' });

    const t = this.template;
    this.benchSelect.value = this.benchId;
    this.experimentSelect.value = t?.id ?? '';
    this.groupField.hidden = !t || t.groups.length < 2;
    this.groupSelect.replaceChildren(...(t?.groups ?? []).map((g, i) => new Option(g.name, String(i))));
    this.groupSelect.value = String(this.groupIndex);
    const freeBench = FREE_BENCHES.find((b) => b.id === this.benchId);
    const procedure = PROCEDURES.find((b) => b.id === this.benchId);
    if (t) {
      const d = el('details');
      d.append(el('summary', undefined, 'De qué trata y qué debería observar'), el('p', undefined, t.summary), el('p', undefined, `Qué debería observar: ${t.expected}`));
      const reading = READINGS[t.id];
      if (reading) d.append(el('p', undefined, `Qué muestran las gráficas: ${reading.read}`));
      this.blurb.replaceChildren(d);
    } else this.blurb.replaceChildren(el('p', undefined, freeBench?.blurb ?? procedure?.blurb ?? ''));

    const protocol = t?.groups[this.groupIndex]?.protocol;
    if (procedure) {
      const source = protocol ?? TEMPLATES.find((x) => x.id === procedure.template)?.groups[procedure.group ?? 0]?.protocol;
      if (!source) return;
      this.run = new ProcedureRun(procedure, structuredClone(source), !!protocol);
      const now = this.run.current();
      if (now) this.reload({ protocol: now, steps: 0 });
      else this.placeholder();
    } else {
      this.protocol = protocol && isPavlovian(protocol) ? protocol : null;
      this.animal = freeBench?.animal ?? 'rat';
      this.stimuli = this.protocol?.stimuli ?? MANUAL_STIMULI[this.animal];
      this.loadSession();
    }
    this.showCrowdNote();
    this.renderPanel();
    this.renderPlan();
    this.renderHelp();
    this.dirty = true;
  }

  private loadSession(): void {
    const p = this.protocol;
    this.stage.replaceChildren();
    if (p) {
      this.view = this.mountView(p);
    } else {
      const card = el('article', 'group');
      this.charts.replaceChildren(card);
      this.free = new FreeBoxView(this.stage, card, this.animal, this.stimuli);
      if (this.subjects > 1) this.free.box.label(0);
      if (this.experience === 'trained') this.contingency = 'vi30';
    }
    this.strip = new EventStrip(this.stimuli, this.animal, !!this.protocol?.drug);
    this.trials = new TrialTable(this.stimuli, this.animal, this.otherTrials, !!this.protocol?.drug);
    this.records.append(el('h3', undefined, 'Los últimos dos minutos'), this.strip.canvas, el('h3', undefined, this.subjects > 1 ? `Registro de ensayos (conducta: media de los ${this.subjects})` : 'Registro de ensayos'), this.trials.root);
    this.send({ type: 'load', loadId: this.loadId, seed: this.seed, subjects: this.subjects, config: { animal: this.animal, experience: p ? 'naive' : this.experience, ...(p ? { protocol: p } : {}), alpha: this.alpha } });
    if (p) for (const a of phaseActions(p, 0)) if (a.type === 'rest') this.send({ type: 'act', action: a });
  }

  private download(): void {
    const table: DataTable | undefined = this.trials?.data() ?? this.viewTable();
    if (!table) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([toCsv(table)], { type: 'text/csv;charset=utf-8' }));
    a.download = `laboratorio-manual-${this.template?.id ?? this.benchId}-semilla-${this.seed}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  private viewTable(): DataTable | undefined {
    const { view } = this;
    if (!view || this.subjects === 1) return view?.table();
    const own = view.log;
    const tables = [own, ...this.logs].map((log, k) => {
      view.use(log);
      return { name: this.template?.groups[this.groupIndex]?.name ?? 'Manual', animal: k + 1, table: view.table() };
    });
    view.use(own);
    return mergeGroupTables(tables);
  }

  /** The animal waits for its first trial. */
  private placeholder(): void {
    const run = this.run as ProcedureRun;
    const first = run.procedure.trials(run.protocol)[0];
    const phases = first?.build(run.draft, 1, 0, run.protocol) ?? [];
    this.view = this.mountView({ ...run.protocol, phases } as AnyProtocol);
    // Only to show the box at rest; nothing of this session is kept.
    this.pendingView = null;
    this.sendSim({ type: 'load', runs: [{ name: 'espera', protocol: { ...run.protocol, phases } as AnyProtocol }], seed: this.seed, growing: true, loadId: -this.loadId });
  }

  /** Build the view of the programmed experiments, with the box on the stage and the charts below. */
  private mountView(protocol: AnyProtocol): GroupView {
    const holder = el('div', 'groups');
    const view = createGroupView(holder, { name: '', protocol }, 0, { reinforce: () => undefined });
    const card = holder.firstElementChild as HTMLElement;
    card.querySelector('h2')?.remove();
    splitGroupCard(card);
    const charts = card.querySelector<HTMLElement>('.charts');
    const old = (this.view as { box?: Box } | null)?.box;
    const box = view.box as unknown as Box;
    if (old instanceof SkinnerBoxView && box instanceof SkinnerBoxView) box.continueFrom(old);
    else if (old instanceof PigeonBoxView && box instanceof PigeonBoxView) box.continueFrom(old);
    if (this.subjects > 1) box.label(0);
    if (charts) {
      const places = () => Array.from(this.charts.querySelectorAll<HTMLElement>('canvas, .test-results'));
      const before = places();
      const chartCard = el('article', 'group');
      chartCard.append(charts);
      this.charts.replaceChildren(chartCard);
      // The new view has the same charts: the averages of the group stay on them until the next ones are ready.
      const after = places();
      this.averages = this.averages && before.length === after.length ? this.averages.flatMap((p) => (before.includes(p.target) ? [{ ...p, target: after[before.indexOf(p.target)] as HTMLElement }] : [])) : null;
      this.averagesDrawn = false;
    }
    this.stage.replaceChildren(...Array.from(card.children));
    return view;
  }

  // --- Workers -------------------------------------------------------------------

  private send(m: ToManual): void {
    this.manual.postMessage(m);
  }

  private sendSim(m: ToWorker): void {
    this.simulation.postMessage(m);
  }

  private fail(message: string): void {
    this.error.textContent = message;
    this.error.hidden = false;
    this.setPlaying(false);
  }

  private fromManual(m: FromManual): void {
    if (m.type === 'error') return this.fail(m.message);
    if (m.loadId !== this.loadId || this.run) return;
    const before = this.snapshot;
    this.snapshot = m.snapshot;
    if (this.playing && !m.playing && m.snapshot.done) this.setPlaying(false);
    this.free?.update(m.snapshot, m.events, m.trials);
    this.view?.update(this.asRunUpdate(m, m.trials));
    if (m.others.some((o) => o.length > 0) || m.trials.length > 0) this.crowdStale = this.subjects > 1;
    m.others.forEach((trials, k) => {
      for (const t of trials) this.otherTrials[k]?.push(t);
      if (this.view) this.logs[k]?.add(this.asRunUpdate(m, trials));
    });
    this.strip?.add(m.events, m.snapshot.tick);
    this.trials?.add(m.trials);
    for (const t of m.trials) {
      const labels = this.given.get(t.record.phaseIndex) ?? new Map<string, number>();
      labels.set(t.record.label, (labels.get(t.record.label) ?? 0) + 1);
      this.given.set(t.record.phaseIndex, labels);
    }
    this.contingency = m.snapshot.contingency;
    this.showCues();
    if (m.trials.length > 0 || before?.repeating !== m.snapshot.repeating) this.renderPlan();
    if (!before || before.box !== m.snapshot.box || before.learning !== m.snapshot.learning || before.contingency !== m.snapshot.contingency || before.repeating > 0 !== m.snapshot.repeating > 0) this.renderPanel();
    this.dirty = true;
  }

  /** The live session in the format the views of the programmed experiments read. */
  private asRunUpdate(m: ManualUpdate, trials: readonly ManualTrial[]): RunUpdate {
    const presses = m.events.filter((e) => e.type === 'response').map((e) => e.tick);
    const planned = this.protocol?.phases.reduce((n, ph) => n + ph.trials.reduce((k, t) => k + t.count, 0), 0) ?? 0;
    return {
      name: '',
      snapshot: { ...m.session, totalTrials: Math.max(planned, m.session.trial) },
      newTrials: trials.map((t) => t.record),
      newMinutes: [],
      newShapingMinutes: [],
      newChoiceMinutes: [],
      newDelayChoices: [],
      newAversiveTrials: [],
      newAversiveMinutes: [],
      newPeriodicMinutes: [],
      newHabituationTrials: [],
      newTimingTrials: [],
      newPitTrials: [],
      newEconomyDays: [],
      newRegulationSessions: [],
      newMazeTrials: [],
      newDrinks: [],
      newKeyComponents: [],
      newDmtsTrials: [],
      newCategoryTrials: [],
      newPresses: presses,
      newReinforcers: [],
    };
  }

  private reload(r: Reload | null): void {
    if (!r) return;
    this.loadId++;
    this.pendingView = { id: this.loadId, protocol: r.protocol };
    this.sendSim({ type: 'load', runs: [{ name: '', protocol: r.protocol }], seed: this.seed, growing: true, loadId: this.loadId, resume: { steps: [r.steps], pellets: [[]] } });
    if (r.skipToPhase !== undefined) this.sendSim({ type: 'skipTo', phase: r.skipToPhase });
    if (this.playing) this.sendSim({ type: 'play', speed: this.speed });
    this.crowdLoad(r.protocol, r.skipToPhase);
  }

  private fromSimulation(m: FromWorker): void {
    if (m.type === 'error') return this.fail(m.message);
    if (m.type === 'busy') return;
    const run = this.run;
    const update = m.runs[0];
    if (!run || !update) return;
    if (m.loadId === -this.loadId) {
      this.view?.update(update);
      this.dirty = true;
      return;
    }
    if (m.loadId !== this.loadId) return;
    // The first message of a longer protocol brings the whole history: a new view takes it.
    if (this.pendingView?.id === m.loadId) {
      this.view = this.mountView(this.pendingView.protocol);
      this.pendingView = null;
      this.lastRender = 0;
    }
    const s = update.snapshot as { phaseIndex: number; done: boolean };
    const was = [run.idle, run.inTrial];
    run.progress(m.progress, s.phaseIndex, s.done);
    // Between trials the session is not over: it waits for the student.
    this.view?.update({ ...update, snapshot: { ...update.snapshot, done: false } } as RunUpdate);
    this.runs = update;
    if (this.subjects > 1) {
      if (run.live && this.crowdDebt === 0 && (this.playing ? performance.now() - this.lastFollow > CROWD_EVERY_MS : !m.playing && this.crowdBehind())) this.follow();
      if (was[0] !== run.idle) this.crowdReady();
    }
    if (was[0] !== run.idle || was[1] !== run.inTrial) this.renderPanel();
    if (was[0] !== run.idle || performance.now() - this.lastPlan > 500) this.renderPlan();
    this.dirty = true;
  }
  private lastPlan = 0;

  /** After a pause the group still has to reach the animal in the box. */
  private followed = '';
  private crowdBehind(): boolean {
    const at = `${this.loadId}:${JSON.stringify(this.run?.position)}`;
    if (at === this.followed) return false;
    this.followed = at;
    return true;
  }

  // --- Clock ------------------------------------------------------------------------

  private setPlaying(value: boolean): void {
    this.playing = value;
    this.showTransport();
  }

  private showTransport(): void {
    this.playButton.textContent = this.playing ? '⏸ Pausa' : '▶ Iniciar';
    this.soundButton.textContent = soundFx.isEnabled ? '🔊 Sonido' : '🔇 Sonido';
    this.soundButton.setAttribute('aria-pressed', String(soundFx.isEnabled));
    for (const b of this.speedButtons) b.classList.toggle('active', Number(b.dataset.speed) === this.speed);
    if (this.active) soundFx.setGate(this.playing);
  }

  private play(): void {
    soundFx.unlock();
    this.setPlaying(true);
    if (this.run) {
      if (this.run.started) this.sendSim({ type: 'play', speed: this.speed });
    } else this.send({ type: 'play', speed: this.speed });
  }

  private pause(): void {
    this.setPlaying(false);
    if (this.run) this.sendSim({ type: 'pause' });
    else this.send({ type: 'pause' });
  }

  private setSpeed(s: Speed): void {
    if (this.speed === s) return this.showTransport();
    this.speed = s;
    if (this.playing) this.play();
    else this.showTransport();
  }

  private showClock(): void {
    const s = this.snapshot;
    if (this.run) {
      const time = ((this.runs?.snapshot as { timeS?: number } | undefined)?.timeS ?? 0) + this.run.totalIdleS;
      this.time.textContent = clock(time, true);
      this.timer.textContent = this.run.idle ? (this.run.started ? `Sin ensayo desde hace ${clock(this.run.idleS)}` : 'Da el primer ensayo cuando quieras') : this.run.inTrial || !this.run.live ? 'Ensayo en curso' : `Sin cambios desde hace ${clock(this.run.phaseS)}`;
      return;
    }
    if (!s) return;
    this.time.textContent = clock(s.timeS, true);
    const on = Math.max(0, ...Object.values(s.cueOnS));
    this.timer.textContent =
      s.activeCues.length > 0
        ? `Estímulo encendido: ${clock(on, true)}`
        : s.traceLeftS !== null && s.traceLeftS > 0
          ? `Apagado hace ${clock(s.quietS ?? 0, true)} · la consecuencia aún cuenta ${Math.ceil(s.traceLeftS)} s`
          : `Sin estímulos desde hace ${clock(s.quietS ?? 0)}`;
  }

  // --- Live session: actions ----------------------------------------------------------

  /** Something done by hand: in real time, and it starts the clock. */
  private act(action: ManualAction, realTime = false): void {
    this.send({ type: 'act', action });
    if (realTime && this.speed !== 1) this.setSpeed(1);
    if (!this.playing && (realTime || action.type === 'program' || action.type === 'repeat')) this.play();
  }

  private toggleCue(id: string): void {
    const on = !this.snapshot?.activeCues.includes(id);
    this.act({ type: 'cue', id, on, ...(on && this.autoOffS > 0 ? { forS: this.autoOffS } : {}) }, true);
  }

  private giveUs(kind: UsKind): void {
    this.act({ type: kind, magnitude: kind === 'food' ? this.foodSize : this.shockSize }, true);
  }

  private key(e: KeyboardEvent): void {
    if (!this.active || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, select, textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'p') return this.playing ? this.pause() : this.play();
    if (this.run) return;
    const st = this.stimuli[Number(k) - 1];
    if (st) this.toggleCue(st.id);
    else if (k === 'c' && this.hasUs('food')) this.giveUs('food');
    else if (k === 'x' && this.hasUs('shock')) this.giveUs('shock');
  }

  /** The experiments of the book use one consequence; the free box, all of them. */
  private hasUs(kind: UsKind): boolean {
    return this.protocol ? usKindOf(this.protocol) === kind : kind === 'food' || this.animal === 'rat';
  }

  private showCues(): void {
    const s = this.snapshot;
    for (const [id, b] of this.cueButtons) {
      const on = s?.activeCues.includes(id) ?? false;
      b.root.classList.toggle('on', on);
      b.root.setAttribute('aria-pressed', String(on));
      b.time.textContent = on ? clock(s?.cueOnS[id] ?? 0, true) : 'encender';
    }
  }

  // --- Panel --------------------------------------------------------------------------

  private renderPanel(): void {
    // Do not pull a field from under the student's hands.
    if (this.panel.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'number') return;
    this.cueButtons.clear();
    this.panel.replaceChildren(...(this.run ? this.procedurePanel(this.run) : this.sessionPanel()));
    this.showCues();
  }

  private title(text: string, help?: HelpEntry): HTMLElement {
    const h = el('h4', undefined, text);
    if (help) h.title = help.hint;
    return h;
  }

  private numberField(label: string, value: number, set: (v: number) => void, o: { min: number; max: number; step: number; unit?: string; hint?: string }): HTMLElement {
    const f = el('label', 'field');
    if (o.hint) f.title = o.hint;
    f.append(el('span', undefined, o.unit ? `${label} (${o.unit})` : label));
    const input = el('input');
    input.type = 'number';
    input.min = String(o.min);
    input.max = String(o.max);
    input.step = String(o.step);
    input.value = String(Math.round(value * 1000) / 1000);
    input.addEventListener('change', () => {
      const v = Number.parseFloat(input.value);
      const ok = Number.isFinite(v) ? Math.min(o.max, Math.max(o.min, v)) : value;
      input.value = String(ok);
      input.blur();
      set(ok);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur();
    });
    f.append(input);
    return f;
  }

  private selectField(label: string, options: [string, string][], value: string, set: (v: string) => void, hint?: string): HTMLElement {
    const f = el('label', 'field');
    if (hint) f.title = hint;
    const s = el('select');
    for (const [v, text] of options) s.add(new Option(text, v));
    s.value = value;
    s.addEventListener('change', () => set(s.value));
    f.append(el('span', undefined, label), s);
    return f;
  }

  private checkField(label: string, value: boolean, set: (v: boolean) => void, hint?: string): HTMLElement {
    const f = el('label', 'check');
    if (hint) f.title = hint;
    const c = el('input');
    c.type = 'checkbox';
    c.checked = value;
    c.addEventListener('change', () => set(c.checked));
    f.append(c, document.createTextNode(` ${label}`));
    return f;
  }

  private row(...items: (HTMLElement | null)[]): HTMLElement {
    const r = el('div', 'lab-row');
    r.append(...items.filter((x) => x !== null));
    return r;
  }

  private sessionPanel(): HTMLElement[] {
    const out: HTMLElement[] = [];
    const H = SESSION_HELP;
    out.push(this.title('Estímulos', H.cue));
    const cues = el('div', 'manual-cues');
    this.stimuli.forEach((st, i) => {
      const b = button('', () => this.toggleCue(st.id), 'manual-cue');
      b.title = `Enciende o apaga (tecla ${i + 1})`;
      if (st.color) b.style.setProperty('--cue', st.color);
      const time = el('small', undefined, 'encender');
      b.append(el('strong', undefined, st.label), time);
      this.cueButtons.set(st.id, { root: b, time });
      cues.append(b);
    });
    out.push(cues);
    out.push(this.row(this.numberField('Apagar solo a los', this.autoOffS, (v) => (this.autoOffS = v), { min: 0, max: 600, step: 1, unit: 's, 0 = a mano', hint: H.autoOff.hint })));

    out.push(this.title('Consecuencias', H.timing));
    const us = el('div', 'manual-us');
    if (this.hasUs('food')) {
      const b = button(this.animal === 'rat' ? '🟤 Dar comida' : '🌾 Dar grano', () => this.giveUs('food'), 'manual-food');
      b.title = `${H.food.hint} (tecla C)`;
      us.append(b, this.numberField('Cantidad', this.foodSize, (v) => (this.foodSize = v), { min: 0.1, max: 4, step: 0.5, hint: H.foodSize.hint }));
    }
    if (this.hasUs('shock')) {
      const drug = !!this.protocol?.drug;
      const b = button(drug ? '💉 Inyectar morfina' : '⚡ Dar choque', () => this.giveUs('shock'), 'manual-shock');
      b.title = drug ? 'Inyecta la morfina; después la rata pasa a la placa caliente y se mide cuánto tarda en lamerse una pata (tecla X)' : `${H.shock.hint} (tecla X)`;
      us.append(b);
      if (!drug) us.append(this.numberField('Intensidad', this.shockSize, (v) => (this.shockSize = v), { min: 0.05, max: 4, step: 0.1, hint: H.shockSize.hint }));
    }
    out.push(us);

    if (!this.protocol) {
      const what = this.animal === 'rat' ? 'La palanca da' : 'Picar la tecla da';
      out.push(
        this.title(this.animal === 'rat' ? 'Palanca' : 'Tecla', H.contingency),
        this.row(this.selectField(what, Object.entries(CONTINGENCY_LABEL), this.contingency, (v) => this.act({ type: 'contingency', value: v as Contingency }), H.contingency.hint)),
      );
    }

    const s = this.snapshot;
    out.push(this.title('Repetir', H.repeat));
    if (s && s.repeating > 0) {
      out.push(this.row(el('span', 'lab-label', 'Ensayos automáticos en marcha'), button('Detener', () => this.act({ type: 'stopRepeat' }), 'small'), button('⏭ Terminarlos ya', () => this.send({ type: 'finishProgram' }), 'small')));
    } else {
      out.push(
        this.row(
          this.numberField('Los últimos', this.repeatTrials, (v) => (this.repeatTrials = v), { min: 1, max: 20, step: 1, unit: 'ensayos', hint: H.repeat.hint }),
          this.numberField('Veces', this.repeatTimes, (v) => (this.repeatTimes = v), { min: 1, max: 200, step: 1, hint: H.repeat.hint }),
          button('Repetir', () => this.act({ type: 'repeat', trials: this.repeatTrials, times: this.repeatTimes }), 'small'),
        ),
      );
    }

    const more = el('div', 'manual-more');
    more.append(this.title('Contexto y tiempo', H.box));
    const boxes = this.selectField('Caja', ['A', 'B', 'C'].map((b) => [b, b]), s?.box ?? 'A', (box) => this.act({ type: 'box', box }), H.box.hint);
    more.append(
      this.row(
        this.animal === 'rat' ? boxes : null,
        this.numberField('Descanso', this.restDays, (v) => (this.restDays = v), { min: 0.1, max: 90, step: 1, unit: 'días', hint: H.rest.hint }),
        button('🏠 A la jaula hogar', () => this.act({ type: 'rest', days: this.restDays }), 'small'),
      ),
      this.row(
        this.checkField(H.learning.label, s?.learning ?? true, (on) => this.act({ type: 'learning', on }), H.learning.hint),
        this.hasUs('food') ? this.numberField(H.foodValue.label, s?.foodValue ?? 1, (value) => this.act({ type: 'foodValue', value }), { min: 0, max: 1, step: 0.1, hint: H.foodValue.hint }) : null,
      ),
    );
    out.push(more);

    if (!this.protocol) {
      const d = el('details', 'manual-animal');
      d.append(el('summary', undefined, 'El animal y sus estímulos'));
      d.append(
        this.row(
          this.selectField(
            'Experiencia',
            [
              ['trained', this.animal === 'rat' ? 'ya presiona la palanca' : 'ya pica la tecla roja'],
              ['naive', 'nuevo en la caja'],
            ],
            this.experience,
            (v) => {
              this.experience = v as Experience;
              this.load();
            },
            H.experience.hint,
          ),
        ),
        this.row(
          ...this.stimuli.map((st) =>
            this.numberField(`α ${st.label}`, this.alpha[st.id] ?? st.alpha, (v) => {
              this.alpha = { ...this.alpha, [st.id]: v };
              this.load();
            }, { min: 0.05, max: 1, step: 0.05, hint: H.alpha.hint }),
          ),
        ),
        el('p', 'hint', 'Cambiar algo aquí trae un animal nuevo y pone el reloj en cero.'),
      );
      out.push(d);
    }
    return out;
  }

  private procedurePanel(run: ProcedureRun): HTMLElement[] {
    const out: HTMLElement[] = [];
    const p = run.protocol;
    const change = (fn: (d: unknown) => void) => {
      this.reload(run.change(fn));
      this.renderPanel();
      this.renderPlan();
    };
    const extra = run.procedure.id === 'palanca';
    const visible = run.procedure.trials(p).filter((t) => t.show?.(run.draft, p) ?? true);
    if (visible.length > 0) {
      out.push(this.title(extra ? 'Comida gratis' : 'Dar un ensayo ahora'));
      const buttons = el('div', 'manual-trials');
      for (const t of visible) {
        const b = button(t.label, () => {
          this.reload(run.give(t.id, this.count));
          if (this.speed !== 1 && this.count === 1) this.setSpeed(1);
          if (!this.playing) this.play();
          this.renderPanel();
          this.renderPlan();
        });
        b.title = t.hint;
        buttons.append(b);
      }
      out.push(buttons);
      const wait = run.idle || run.live ? '' : ' Si pulsas otro, queda en espera.';
      if (!extra) out.push(this.row(this.numberField('¿Cuántos seguidos?', this.count, (v) => (this.count = v), { min: 1, max: 500, step: 1, hint: 'Con 1 los das de uno en uno y tú marcas el ritmo. Con más, se presentan seguidos.' })));
      if (!extra) out.push(el('p', 'hint', run.inTrial || (!run.idle && !run.live) ? `Ensayo en curso.${wait}` : 'Pasa el puntero sobre cada control para leer qué cambia en la conducta.'));
    }
    const controls = (run.procedure.controls as unknown as AnyControl[]).filter((c) => c.show?.(run.draft, p) ?? true);
    if (controls.length > 0) {
      const box = el('div', 'lab-row manual-fields');
      for (const c of controls) box.append(this.controlField(c, run, change));
      const block = [this.title(visible.length > 0 && !extra ? 'Cómo será el ensayo' : 'Controles'), box];
      if (extra) out.unshift(...block);
      else out.push(...block);
    }
    return out;
  }

  private controlField(c: AnyControl, run: ProcedureRun, change: (fn: (d: unknown) => void) => void): HTMLElement {
    const d = run.draft as unknown;
    const p = run.protocol;
    switch (c.type) {
      case 'number':
        return this.numberField(c.label, c.get(d), (v) => change((x) => c.set(x, v, p)), { ...c });
      case 'select':
        return this.selectField(c.label, c.options(p), c.get(d), (v) => change((x) => c.set(x, v, p)), c.hint);
      case 'check':
        return this.checkField(c.label, c.get(d), (v) => change((x) => c.set(x, v, p)), c.hint);
      case 'lamp': {
        const wrap = el('div', 'manual-cues manual-wide');
        for (const [id, label] of c.options(p)) {
          const on = c.get(d) === id;
          const b = button('', () => {
            if (this.speed !== 1) this.setSpeed(1);
            change((x) => c.set(x, on ? null : id));
            if (!this.playing) this.play();
          }, `manual-cue${on ? ' on' : ''}`);
          b.title = c.hint;
          b.setAttribute('aria-pressed', String(on));
          b.append(el('strong', undefined, label), el('small', undefined, on ? 'apagar' : 'encender'));
          wrap.append(b);
        }
        return wrap;
      }
      case 'schedule': {
        const wrap = el('div', 'manual-schedule');
        const s = c.get(d);
        const names: [string, string][] = [
          ['EXT', 'Extinción (nada)'],
          ['CRF', 'RFC: cada presión'],
          ['FR', 'RF: razón fija'],
          ['VR', 'RV: razón variable'],
          ['FI', 'IF: intervalo fijo'],
          ['VI', 'IV: intervalo variable'],
        ];
        const valued = (type: string) => type !== 'EXT' && type !== 'CRF';
        const isTime = s.type === 'FI' || s.type === 'VI';
        const set = (type: string, value?: number) => {
          const next: ScheduleDef = { type: type as ScheduleDef['type'], ...(valued(type) ? { value: value ?? s.value ?? (type.endsWith('I') ? 30 : 5) } : {}) };
          if (next.value !== undefined && next.type.endsWith('R')) next.value = Math.max(1, Math.round(next.value));
          change((x) => c.set(x, next, p));
        };
        wrap.append(this.selectField(c.label, names, s.type, (v) => set(v), c.hint));
        if (valued(s.type)) wrap.append(this.numberField(isTime ? 'Segundos' : 'Presiones', s.value ?? 1, (v) => set(s.type, v), { min: 1, max: 600, step: 1, hint: `Ahora: ${scheduleLabel(s)}. ${c.hint}` }));
        return wrap;
      }
    }
  }

  // --- Steps of the experiment of the book ---------------------------------------------

  private renderPlan(): void {
    this.lastPlan = performance.now();
    const t = this.template;
    this.plan.hidden = !t;
    if (!t) return;
    // Keep the scroll and the buttons still while the student is on them.
    const { chapter, pages, figures } = t.source;
    const head = el('div', 'manual-plan-head');
    head.append(el('h3', undefined, `Pasos: ${t.title}`), el('span', 'hint', `Bouton (2016), capítulo ${chapter}, pp. ${pages}${figures ? `, fig. ${figures}` : ''}`));
    const list = el('ol', 'manual-steps');
    if (this.run) this.procedureSteps(this.run, list);
    else if (this.protocol) this.pavlovianSteps(this.protocol, list);
    else for (const text of SHAPING_STEPS) list.append(el('li', undefined, text));
    if (this.plan.innerHTML !== `${head.outerHTML}${list.outerHTML}`) this.plan.replaceChildren(head, list);
  }

  private stepItem(name: string, current: boolean, complete: boolean): HTMLElement {
    const li = el('li', `${current ? 'current' : ''}${complete ? ' complete' : ''}`.trim());
    li.append(el('strong', undefined, `${name}${complete ? ' ✓' : ''}`));
    return li;
  }

  private procedureSteps(run: ProcedureRun, list: HTMLElement): void {
    run.planSteps().forEach((s, i) => {
      const current = i === run.step;
      const li = this.stepItem(s.name, current, s.complete);
      li.append(el('p', undefined, s.how));
      const amount = s.isTime ? `${clock(s.done)} de ${clock(s.total)}` : `${Math.round(s.done)} de ${Math.round(s.total)} ensayos`;
      const row = el('div', 'lab-row');
      if (current) {
        row.append(el('span', 'manual-progress', amount));
        if (!s.complete)
          row.append(
            button('⏩ Completar la fase por mí', () => {
              this.reload(run.complete());
              this.renderPanel();
              this.renderPlan();
            }, 'small'),
          );
      } else
        row.append(
          button('Preparar esta fase', () => {
            this.reload(run.goTo(i));
            this.renderPanel();
            this.renderPlan();
          }, 'small'),
        );
      li.append(row);
      list.append(li);
    });
  }

  private pavlovianSteps(p: PavlovianProtocol, list: HTMLElement): void {
    p.phases.forEach((ph, i) => {
      const current = i === this.phase;
      const labels = this.given.get(i) ?? new Map<string, number>();
      const todo = goals(p, i, labels);
      const complete = todo.every((g) => g.done >= g.trial.count);
      const li = this.stepItem(ph.name, current, complete);
      const notes = [
        ph.restDaysBefore ? `antes, ${ph.restDaysBefore} días en la jaula hogar` : '',
        ph.box && ph.box !== 'A' ? `en la caja ${ph.box}` : '',
        `unos ${ph.itiMeanS} s entre ensayos`,
        ph.learning === false ? 'es una prueba: no aprende' : '',
      ].filter(Boolean);
      li.append(el('p', undefined, `${notes.join(' · ')}.`));
      for (const g of todo) {
        const row = el('div', 'lab-row manual-goal');
        row.append(el('span', 'manual-progress', `${g.done}/${g.trial.count}`), el('span', undefined, g.how));
        if (current) {
          const b = button('Dar uno', () => this.act({ type: 'program', trials: [programTrial(p, ph, g.trial, 1)] }, true), 'small');
          b.title = 'El simulador lleva los tiempos de este ensayo por ti, con las duraciones del experimento.';
          row.append(b);
        }
        li.append(row);
      }
      const row = el('div', 'lab-row');
      if (!current) {
        const b = button('Pasar a esta fase', () => {
          this.phase = i;
          for (const action of phaseActions(p, i)) this.act(action);
          this.presetMagnitude(p, i);
          this.renderPanel();
          this.renderPlan();
        }, 'small');
        row.append(b);
      } else if (!complete && (this.snapshot?.repeating ?? 0) === 0) {
        row.append(
          button('⏩ Completar la fase por mí', () => {
            this.send({ type: 'act', action: { type: 'program', trials: remainingProgram(p, i, labels) } });
            this.send({ type: 'finishProgram' });
          }, 'small'),
        );
      }
      if (row.childElementCount > 0) li.append(row);
      list.append(li);
    });
  }

  /** The intensity of the phase's own consequence, ready on the panel. */
  private presetMagnitude(p: PavlovianProtocol, index: number): void {
    const size = p.phases[index]?.trials.find((t) => t.us)?.usMagnitude ?? 1;
    if (usKindOf(p) === 'food') this.foodSize = size;
    else this.shockSize = size;
  }

  // --- What each control does ---------------------------------------------------------

  private renderHelp(): void {
    this.help.replaceChildren(el('summary', undefined, 'Qué hace cada control y qué esperar al cambiarlo'));
    const dl = el('dl');
    const add = (label: string, hint: string) => dl.append(el('dt', undefined, label), el('dd', undefined, hint));
    if (this.run) {
      const p = this.run.protocol;
      const seen = new Set<string>();
      for (const c of this.run.procedure.controls as unknown as AnyControl[]) {
        if (seen.has(c.hint)) continue;
        seen.add(c.hint);
        add(c.label, c.hint);
      }
      for (const t of this.run.procedure.trials(p).slice(0, 4)) add(t.label, t.hint);
      add(SESSION_HELP.speed.label, 'x1 es tiempo real. x10 y x100 aceleran todo, también el tiempo entre ensayos.');
    } else {
      const skip = new Set<string>(this.protocol ? ['contingency', 'experience', 'alpha'] : []);
      if (!this.hasUs('food')) for (const k of ['food', 'foodSize', 'foodValue']) skip.add(k);
      if (!this.hasUs('shock')) for (const k of ['shock', 'shockSize']) skip.add(k);
      for (const [k, h] of Object.entries(SESSION_HELP)) if (!skip.has(k)) add(h.label, h.hint);
      add('Atajos del teclado', `Teclas 1 a ${this.stimuli.length}: estímulos. ${this.hasUs('food') ? `C: ${US_NAME.food}. ` : ''}${this.hasUs('shock') ? `X: ${US_NAME.shock}. ` : ''}P: iniciar o pausar.`);
    }
    this.help.append(dl);
  }
}

