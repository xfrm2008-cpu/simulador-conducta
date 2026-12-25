/**
 * Main page: browse the book chapter by chapter, pick an experiment, run it in the worker and
 * watch the rat in the Skinner box with the charts that fit the procedure
 * (associative strength, suppression ratio, cumulative record, response rate).
 * The free lab (#laboratorio) lets students design their own experiments, and every
 * experiment's data can be downloaded as CSV.
 */
import './ui/styles.css';
import { DEMAND_PRICES, isAversive, isDrink, isRegulation, isGeneralization, isOperant, isPavlovian, isShaping, mergeGroupTables, TEMPLATES, toCsv, type ExperimentTemplate, type PavlovianProtocol } from './engine';
import { CHAPTERS } from './content/chapters';
import { LAB_ID, MANUAL_ID, renderToc } from './ui/toc';
import { EDITABLE_TEMPLATES, Lab } from './ui/lab';
import { ManualLab } from './ui/manualLab';
import { COLORS, createGroupView, renderPitBars, type GroupView } from './ui/groupViews';
import { startTour, tourSeen } from './ui/tour';
import { BehaviorSystemFigure, BisectionFigure, DelayInhibitionFigure, DmtsFigure, GeneralizationFigure, PigeonFigure, DrinkFigure, RadialDistinctFigure, RadialCuesFigure, RadialCodingFigure, PoolMorrisFigure, PoolBlockingFigure, RunwayFrustrationFigure, MazeErrorsFigure, PlusMazeFigure, SignalOutcomeFigure, AvoidanceFactorialFigure, AvoidanceTransferFigure, FreezingAvoidanceFigure, RegulationChangeFigure, RegulationSchedulesFigure, PeakFigure, PitFigure, DemandFigure, EscapeTestFigure, HabituationFigure, HerrnsteinFigure,
  MatchingFigure, SuppressionFigure, TestRateFigure, TranspositionFigure, CategorizationFigure, PavlovianTestFigure, OperantRateFigure, PavlovianCurveFigure, ToleranceFigure, PrimingFigure } from './ui/figures';
import type { FromWorker, RunProgress, Speed, ToWorker } from './worker/messages';
import { findSaved, forgetRun, sameExperiment, saveRun, simTimeLabel } from './ui/progressStore';
import { TICK_MS } from './engine/fixedStep';


const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const seedInput = $<HTMLInputElement>('seed');
const playButton = $<HTMLButtonElement>('play');
import { QUESTIONS } from './content/questions';
import { READINGS } from './content/readings';
import { holdStatusHeights } from './ui/holdHeights';
import { availableTab, splitGroupCard, tabAfterEnd, type ViewTab } from './ui/viewTabs';
import { averagePlots, drawPlot } from './ui/crowd';
import { record, type Plot } from './ui/plots';
import { RunLog } from './ui/runLog';
import { animalPicker, onSubjectsChange, setSubjects, subjects, subjectsSwitch } from './ui/subjectsMode';
import { onCanvasResize } from './ui/canvasSize';
import { soundFx } from './ui/sound';
import { chartOverlays, setChartRedraw, type ChartOverlays } from './ui/chart';
const infoBox = $<HTMLElement>('info');
const groupsBox = $<HTMLElement>('groups');
const errorBox = $<HTMLElement>('error');
const labBox = $<HTMLElement>('lab');
const labParams = $<HTMLElement>('lab-params');
const tabsBar = $<HTMLElement>('view-tabs');
const tabButtons = Array.from(tabsBar.querySelectorAll<HTMLButtonElement>('button[data-tab]'));
let tab: ViewTab = 'caja';

function showTab(next: ViewTab): void {
  tab = availableTab(next, figure !== null);
  groupsBox.dataset.tab = tab;
  for (const b of tabButtons) {
    b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    if (b.dataset.tab === 'comparacion') b.hidden = figure === null;
  }
  const tools = document.getElementById('chart-tools');
  if (tools) tools.hidden = tab === 'caja' || (document.getElementById('view-tabs')?.hidden ?? true);
  plots = null;
  // Charts hidden while another tab was open were drawn at zero width.
  dirty = true;
}


const worker = new Worker(new URL('./worker/simulation.worker.ts', import.meta.url), { type: 'module' });
const send = (msg: ToWorker) => worker.postMessage(msg);

let speed: Speed = 1;
let playing = false;
const soundButton = document.getElementById('sound') as HTMLButtonElement;
let views: GroupView[] = [];
/** Data of every animal: logs[group][animal]. The view of a group shows one of them, watched[group]. */
let logs: RunLog[][] = [];
let watched: number[] = [];
/** The animal was just put in the box and its latest data have not come yet (the others send theirs less often). */
let catchingUp: boolean[] = [];
$('subjects').append(subjectsSwitch());
onSubjectsChange(() => load());
let figure: MatchingFigure | HerrnsteinFigure | DemandFigure | SuppressionFigure | EscapeTestFigure | TestRateFigure | HabituationFigure | BehaviorSystemFigure | PeakFigure | BisectionFigure | PitFigure | DrinkFigure | DelayInhibitionFigure | PigeonFigure | GeneralizationFigure | DmtsFigure | TranspositionFigure | CategorizationFigure | PavlovianTestFigure | OperantRateFigure | PavlovianCurveFigure | ToleranceFigure | PrimingFigure | RegulationChangeFigure | RegulationSchedulesFigure | RadialDistinctFigure | RadialCuesFigure | RadialCodingFigure | PoolMorrisFigure | PoolBlockingFigure | RunwayFrustrationFigure | MazeErrorsFigure | PlusMazeFigure | SignalOutcomeFigure | AvoidanceTransferFigure | AvoidanceFactorialFigure | FreezingAvoidanceFigure | null = null;
let dirty = false;

const DEFAULT_TEMPLATE = 'supresion-condicionada';
/** Start page: the bare address, or #inicio (the logo's link). */
const HOME_ID = 'inicio';
const mainBox = $<HTMLElement>('main');
const homeBox = $<HTMLElement>('home');
let atHome = false;
let currentId = DEFAULT_TEMPLATE;
const toc = renderToc($('toc'), CHAPTERS, TEMPLATES, (id) => {
  if (location.hash !== `#${id}`) location.hash = id;
  else select(id);
  // On narrow screens the chapter list sits above the experiment: jump to it.
  if (window.matchMedia('(max-width: 860px)').matches) infoBox.scrollIntoView({ behavior: 'smooth' });
});

// The lab is built the first time it is opened; the experiment it has in the simulation is kept here.
let lab: Lab | null = null;
let labExperiment: ExperimentTemplate | null = null;

// The manual lab has its own box, clock and workers; built the first time it is opened.
const manualBox = $<HTMLElement>('manual');
let manualLab: ManualLab | null = null;
let atManual = false;

function showManual(templateId: string): void {
  saveProgress();
  send({ type: 'pause' });
  setPlaying(false);
  atHome = false;
  atManual = true;
  homeBox.hidden = true;
  mainBox.classList.remove('at-home');
  mainBox.classList.add('at-manual');
  manualBox.hidden = false;
  toc.setActive(MANUAL_ID);
  manualLab ??= new ManualLab(manualBox);
  manualLab.show();
  if (templateId) manualLab.openExperiment(templateId);
  window.scrollTo({ top: 0 });
}

function leaveManual(): void {
  if (!atManual) return;
  atManual = false;
  manualLab?.hide();
  manualBox.hidden = true;
  mainBox.classList.remove('at-manual');
}

function currentTemplate(): ExperimentTemplate | null {
  if (currentId === LAB_ID) return labExperiment;
  return TEMPLATES.find((t) => t.id === currentId) ?? (TEMPLATES[0] as ExperimentTemplate);
}

function select(id: string): void {
  if (id === MANUAL_ID || id.startsWith(`${MANUAL_ID}/`)) {
    showManual(id.slice(MANUAL_ID.length + 1));
    return;
  }
  leaveManual();
  if (id === '' || id === HOME_ID) {
    showHome();
    return;
  }
  if (atHome) {
    atHome = false;
    mainBox.classList.remove('at-home');
    homeBox.hidden = true;
    // First visit: the guided tour starts with the first experiment opened.
    if (!tourSeen()) setTimeout(startTour, 700);
  }
  currentId = id === LAB_ID || TEMPLATES.some((t) => t.id === id) ? id : DEFAULT_TEMPLATE;
  toc.setActive(currentId);
  labBox.hidden = labParams.hidden = currentId !== LAB_ID;
  if (currentId === LAB_ID) theLab();
  load();
}

function theLab(): Lab {
  return (lab ??= new Lab(labBox, labParams, {
    opened: () => {
      if (currentId === LAB_ID) load();
    },
    edited: labEdited,
    run() {
      load();
      document.querySelector('.controls')?.scrollIntoView({ behavior: 'smooth' });
      startWhenReady = true;
    },
  }));
}

/** The experiment shown has been set going (or resumed): its data are worth keeping. */
let started = false;
let labTimer = 0;
/** Start as soon as the worker answers with the experiment loaded (its first answer says it is paused). */
let startWhenReady = false;

/**
 * The form changed: the simulation follows it at once, unless it has already
 * been set going; then the student decides when to drop those results.
 */
function labEdited(): void {
  clearTimeout(labTimer);
  labTimer = window.setTimeout(() => {
    if (currentId !== LAB_ID || atHome || atManual || !lab) return;
    if (!started) load();
    else if (labProblem() === null)
      lab.setNotice('Cambiaste los parámetros. La simulación de abajo sigue con los anteriores.', { label: 'Actualizar la simulación', run: () => load() });
  }, 350);
}

/** Tells the student why the design on the form cannot run; null = it can. */
function labProblem(): string | null {
  try {
    lab?.experiment();
    return null;
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    lab?.setNotice(`Este diseño todavía no se puede simular. ${why}`);
    return why;
  }
}

/** The start page: a cover in place of the experiment, with every chapter closed. */
function showHome(): void {
  saveProgress();
  send({ type: 'pause' });
  setPlaying(false);
  atHome = true;
  mainBox.classList.add('at-home');
  homeBox.hidden = false;
  toc.collapseAll();
  window.scrollTo({ top: 0 });
}

/** Opens a book experiment or the lab from the start page (through the address, like the index). */
function go(id: string): void {
  if (location.hash === `#${id}`) select(id);
  else location.hash = id;
}

/** Opens the free lab with a book experiment loaded, to see and change its parameters. */
function openInLab(templateId: string): void {
  theLab().useTemplate(templateId);
  lab?.setCollapsed(false);
  go(LAB_ID); // hashchange selects the lab
  // The hash event arrives first; then the form is in the page and can be scrolled to.
  setTimeout(() => labParams.scrollIntoView({ behavior: 'smooth' }), 50);
}

let loadId = 0;
let lastSave = 0;
let pending: { progress: RunProgress; done: boolean } | null = null;
/** The experiment the worker is running now (currentId may already point elsewhere). */
let running: { key: string; template: ExperimentTemplate; seed: number; subjects: number } | null = null;

/** Keep (or drop, once finished) the current experiment's progress in the browser. */
function saveProgress(): void {
  if (!running || !pending) return;
  const { key, template: t, seed, subjects: n } = running;
  const { progress, done } = pending;
  pending = null;
  if (done) {
    forgetRun(localStorage, key);
    return;
  }
  const maxSteps = Math.max(0, ...progress.steps);
  if (maxSteps === 0) return;
  lastSave = Date.now();
  saveRun(localStorage, {
    key,
    title: t.title,
    seed,
    ...(n > 1 ? { subjects: n } : {}),
    progress,
    simSeconds: (maxSteps * TICK_MS) / 1000,
    savedAt: lastSave,
    ...(key === LAB_ID ? { lab: t } : {}),
  });
}

/** Offer to continue an unfinished run of this experiment. */
function resumeBanner(t: ExperimentTemplate): HTMLElement | null {
  const saved = findSaved(localStorage, currentId);
  if (!saved || (saved.lab && !sameExperiment(saved.lab, t))) return null;
  const box = document.createElement('div');
  box.className = 'resume-banner';
  const when = new Date(saved.savedAt).toLocaleString('es', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const text = document.createElement('p');
  text.textContent = `Dejaste este experimento a medio hacer: llegaste a ${simTimeLabel(saved.simSeconds)} de sesión con la semilla ${saved.seed}${(saved.subjects ?? 1) > 1 ? ` y ${saved.subjects} sujetos por grupo` : ''} (guardado: ${when}).`;
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'primary';
  go.textContent = '▶ Continuar donde lo dejé';
  go.addEventListener('click', () => {
    seedInput.value = String(saved.seed);
    setSubjects(saved.subjects ?? 1, true);
    load(saved.progress);
  });
  const fresh = document.createElement('button');
  fresh.type = 'button';
  fresh.textContent = 'Empezar de nuevo';
  fresh.addEventListener('click', () => {
    forgetRun(localStorage, currentId);
    box.remove();
  });
  box.append(text, go, fresh);
  return box;
}

function load(resume?: RunProgress): void {
  saveProgress();
  pending = null;
  running = null;
  loadId++;
  clearTimeout(labTimer);
  started = resume !== undefined;
  startWhenReady = false;
  if (currentId === LAB_ID && lab && labProblem() === null) {
    labExperiment = lab.experiment();
    lab.setNotice(null);
  }
  const t = currentTemplate();
  // The book experiment behind the one shown, and whether the student changed it.
  const inLab = currentId === LAB_ID;
  const book = inLab ? (lab?.base ?? null) : t;
  const changed = inLab && t?.id === LAB_ID;
  const openTexts = infoBox.dataset.book === book?.id ? Array.from(infoBox.querySelectorAll('details'), (d) => d.open) : [];
  infoBox.dataset.book = book?.id ?? '';
  infoBox.innerHTML = '';
  groupsBox.innerHTML = '';
  views = [];
  plots = null;
  setBusy(null);
  soundFx.reset();
  figure = null;
  setPlaying(false);
  errorBox.hidden = true;
  infoBox.hidden = !t;
  tabsBar.hidden = !t;
  if (!t) {
    send({ type: 'pause' });
    return;
  }
  // Only experiments with several phases can skip to the next one.
  $('next-phase').hidden = !t.groups.some((g) => ((g.protocol as { phases?: unknown[] }).phases?.length ?? 0) > 1);
  const { chapter, pages, figures } = (book ?? t).source;
  const p = (text: string, cls?: string) => {
    const el = document.createElement('p');
    el.textContent = text;
    if (cls) el.className = cls;
    infoBox.append(el);
  };
  const h = document.createElement('h2');
  h.textContent = t.title;
  infoBox.append(h);
  p(
    chapter === 0
      ? 'Experimento personalizado · laboratorio libre'
      : `${changed ? `Versión propia de «${book?.title}» · ` : ''}Bouton (2016) · capítulo ${chapter} · pp. ${pages}${figures ? ` · fig. ${figures}` : ''}`,
    'source',
  );
  const banner = resume ? null : resumeBanner(t);
  if (banner) infoBox.append(banner);
  p(t.summary);
  const ofBook = changed && book ? ' en el experimento del libro' : '';
  if (ofBook) p('Cambiaste los parámetros, así que tu versión puede dar otro resultado. Los textos que siguen describen el experimento del libro: úsalos para comparar.', 'book-note');
  p(`Qué debería observar${ofBook}: ${(book ?? t).expected}`, 'expected');
  if (inLab && book) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'small params-link';
    b.textContent = `← Volver a la ficha del capítulo ${chapter}`;
    b.addEventListener('click', () => go(book.id));
    infoBox.append(b);
  }
  if (!inLab && EDITABLE_TEMPLATES.some((x) => x.id === t.id)) {
    // The lab shows every parameter of the experiment and lets the student change them.
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'small params-link';
    b.textContent = '⚙ Ver parámetros en el laboratorio';
    b.addEventListener('click', () => openInLab(t.id));
    infoBox.append(b);
  }
  if (!inLab) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'small params-link';
    b.textContent = '✋ Hacerlo a mano';
    b.title = 'Abre este experimento en el laboratorio manual, para llevarlo tú en tiempo real';
    b.addEventListener('click', () => (location.hash = `${MANUAL_ID}/${t.id}`));
    infoBox.append(b);
  }
  const reading = READINGS[book?.id ?? t.id];
  if (reading) {
    const d = document.createElement('details');
    d.className = 'questions reading';
    const s = document.createElement('summary');
    s.textContent = `Cómo leer las gráficas${ofBook}`;
    d.append(s);
    for (const [label, text] of [
      ['Qué muestran', reading.read],
      ['Compáralas con el libro', reading.book],
    ] as const) {
      const el = document.createElement('p');
      const b = document.createElement('strong');
      b.textContent = `${label}: `;
      el.append(b, text);
      d.append(el);
    }
    infoBox.append(d);
  }
  const q = QUESTIONS[book?.id ?? t.id];
  if (q) {
    const d = document.createElement('details');
    d.className = 'questions';
    const s = document.createElement('summary');
    s.textContent = `Preguntas para pensar${ofBook ? ' sobre el experimento del libro' : ''}`;
    d.append(s);
    for (const [label, text] of [
      ['Antes de iniciar', q.predict],
      ['Después de ver los resultados', q.reflect],
      ['Para probar', q.tryIt],
    ] as const) {
      const el = document.createElement('p');
      const b = document.createElement('strong');
      b.textContent = `${label}: `;
      el.append(b, text);
      d.append(el);
    }
    infoBox.append(d);
  }

  infoBox.querySelectorAll('details').forEach((d, i) => (d.open = openTexts[i] ?? false));

  const names = t.groups.map((g) => g.name);
  // A changed design with the groups of the book's keeps the book's comparison figure.
  const figureId = book && book.groups.length === t.groups.length ? book.id : t.id;
  figure =
    t.figure === 'priming'
      ? new PrimingFigure(groupsBox, names, COLORS)
      : t.figure === 'tolerance'
      ? new ToleranceFigure(groupsBox, names, COLORS, (t.groups[0]?.protocol as PavlovianProtocol).phases.filter((ph) => ph.learning === false).map((ph) => ph.name))
      : figureId === 'ley-de-igualacion'
      ? new MatchingFigure(groupsBox, names, COLORS)
      : t.figure === 'herrnstein'
      ? new HerrnsteinFigure(groupsBox, names, COLORS)
      : t.figure === 'demand'
        ? new DemandFigure(groupsBox, names, COLORS, DEMAND_PRICES)
        : t.figure === 'suppression' && t.groups[0] && isOperant(t.groups[0].protocol)
          ? new SuppressionFigure(groupsBox, names, COLORS, t.groups[0].protocol.phases.slice(1).map((_, i) => String(i + 1)))
          : t.figure === 'escape-test' && t.groups[0] && isAversive(t.groups[0].protocol)
            ? new EscapeTestFigure(groupsBox, names, COLORS, t.groups[0].protocol.phases.at(-1)?.name ?? '')
            : t.figure === 'test-rate'
              ? new TestRateFigure(
                  groupsBox,
                  names,
                  COLORS,
                  t.groups.map((g) => (isOperant(g.protocol) ? (g.protocol.phases.at(-1)?.name ?? '') : '')),
                  t.source.figures,
                )
              : t.figure === 'habituation'
                ? new HabituationFigure(groupsBox, names, COLORS, t.source.figures ?? '', ((t.groups[0]?.protocol as { blockSize?: number }).blockSize ?? 0) >= 20)
                : t.figure === 'behavior-system'
                  ? new BehaviorSystemFigure(groupsBox, names, COLORS)
                  : t.figure === 'peak'
                    ? new PeakFigure(groupsBox, names, COLORS)
                    : t.figure === 'bisection'
                      ? new BisectionFigure(groupsBox, names, COLORS)
                      : t.figure === 'pit'
                        ? new PitFigure(groupsBox, names, renderPitBars)
                        : t.figure === 'runway-frustration'
                          ? new RunwayFrustrationFigure(groupsBox, names, COLORS)
                        : t.figure === 'pool-morris'
                          ? new PoolMorrisFigure(groupsBox, names, COLORS)
                          : t.figure === 'pool-blocking'
                            ? new PoolBlockingFigure(groupsBox, names, COLORS)
                        : t.figure === 'radial-distinct'
                          ? new RadialDistinctFigure(groupsBox, names, COLORS, t.groups.map((g) => (g.protocol as { params: { arms?: number } }).params.arms ?? 8))
                          : t.figure === 'radial-cues'
                            ? new RadialCuesFigure(groupsBox, names, COLORS)
                            : t.figure === 'radial-coding'
                              ? new RadialCodingFigure(groupsBox, t.groups.map((g) => (g.protocol as { phases: { pauseAfter?: number }[] }).phases[0]?.pauseAfter))
                        : t.figure === 'maze-errors'
                          ? new MazeErrorsFigure(groupsBox, names, COLORS)
                          : t.figure === 'plus-maze'
                            ? new PlusMazeFigure(groupsBox, names, COLORS)
                        : t.figure === 'signal-outcome'
                          ? new SignalOutcomeFigure(groupsBox, names, COLORS, t.groups.map((g) => (g.protocol as { phases: { name: string }[] }).phases.at(-1)?.name ?? ''))
                        : t.figure === 'avoidance-transfer'
                          ? new AvoidanceTransferFigure(groupsBox, names, COLORS)
                          : t.figure === 'avoidance-factorial'
                            ? new AvoidanceFactorialFigure(groupsBox, names, COLORS)
                            : t.figure === 'freezing-avoidance'
                              ? new FreezingAvoidanceFigure(groupsBox, names, COLORS)
                        : t.figure === 'regulation-change'
                          ? new RegulationChangeFigure(
                              groupsBox,
                              names,
                              COLORS,
                              t.groups.map((g) => {
                                const phases = isRegulation(g.protocol) ? g.protocol.phases : [];
                                const c = phases.find((ph) => ph.contingency);
                                return { activity: c?.contingency?.instrumental ?? 'press', baseline: phases.find((ph) => !ph.contingency)?.name ?? '', contingency: c?.name ?? '' };
                              }),
                              t.source.figures ?? '',
                            )
                          : t.figure === 'regulation-schedules'
                            ? new RegulationSchedulesFigure(groupsBox, names, COLORS, t.groups.map((g) => (isRegulation(g.protocol) ? (g.protocol.phases.find((ph) => ph.contingency)?.name ?? '') : '')))
                        : t.figure === 'drink-bars' || t.figure === 'drink-lines' || t.figure === 'drink-test-lines'
                          ? new DrinkFigure(
                              groupsBox,
                              names,
                              COLORS,
                              t.figure === 'drink-bars' ? 'bars' : t.figure === 'drink-test-lines' ? 'test-lines' : 'lines',
                              t.groups.map((g) => (isDrink(g.protocol) ? (g.protocol.phases.at(-1)?.name ?? '') : '')),
                              t.source.figures ?? '',
                            )
                          : t.figure === 'delay-inhibition'
                            ? new DelayInhibitionFigure(groupsBox, names, COLORS, 16)
                            : (t.figure === 'autoshaping' || t.figure === 'sign-tracking') && t.groups[0] && isPavlovian(t.groups[0].protocol)
                              ? new PigeonFigure(groupsBox, names, COLORS, t.figure, t.groups[0].protocol.phases[0]?.csDurationS ?? 8)
                              : (t.figure === 'generalization' || t.figure === 'generalization-pct') && t.groups[0] && isGeneralization(t.groups[0].protocol)
                                ? new GeneralizationFigure(
                                    groupsBox,
                                    names,
                                    COLORS,
                                    t.figure === 'generalization-pct',
                                    `${t.groups[0].protocol.dimension.label} (${t.groups[0].protocol.dimension.unit})`,
                                    t.source.figures ?? '',
                                  )
                                : t.figure === 'dmts-retention' || t.figure === 'dmts-interference'
                                  ? new DmtsFigure(groupsBox, names, COLORS, t.figure)
                                  : t.figure === 'transposition'
                                    ? new TranspositionFigure(groupsBox, names, COLORS)
                                    : t.figure === 'categorization'
                                      ? new CategorizationFigure(groupsBox, names, COLORS)
                                      : pavlovianTestFigure(t, names, figureId);
  views = t.groups.map((g, i) => createGroupView(groupsBox, g, i, { reinforce: () => send({ type: 'reinforce', run: i }) }));
  const n = subjects();
  logs = views.map((v) => [v.log, ...Array.from({ length: n - 1 }, () => new RunLog())]);
  watched = views.map(() => 0);
  catchingUp = views.map(() => false);
  if (n > 1) for (const v of views) v.box.label(0);
  groupsBox.classList.toggle('crowd', n > 1);
  document.querySelector<HTMLElement>('#chart-tools [data-overlay="animals"]')!.hidden = n === 1;
  groupsBox.querySelectorAll<HTMLElement>('.group:not(.figure)').forEach((card, g) => {
    splitGroupCard(card);
    if (n > 1) card.querySelector('h2')?.after(animalPicker(n, (k) => watch(g, k)), crowdNote(n, 'del grupo'));
    const p = t.groups[g]?.protocol;
    if (n > 1 && p && isShaping(p) && p.trainer === 'manual') {
      const hint = card.querySelector('.reinforce-row .hint');
      if (hint) hint.textContent += ` Tú entrenas al animal 1; a los otros ${n - 1} los entrena el ayudante automático.`;
    }
  });
  if (n > 1) groupsBox.querySelector('.figure h2')?.after(crowdNote(n, 'de cada grupo'));
  showTab(tab);

  const seed = Number.parseInt(seedInput.value, 10) || 0;
  running = { key: currentId, template: t, seed, subjects: n };
  if (resume && n > 1) setBusy(0);
  send({ type: 'load', runs: t.groups.map((g) => ({ name: g.name, protocol: g.protocol })), seed, subjects: n, loadId, ...(resume ? { resume } : {}) });
}

/** What the marks of a group's charts mean. */
function crowdNote(n: number, whose: string): HTMLElement {
  const p = document.createElement('p');
  p.className = 'chart-note crowd-note';
  p.textContent = `Media de ${n} animales ${whose}. La banda, o la raya sobre cada barra, es ± 1 error estándar; los puntos claros son los animales. El registro acumulativo es siempre el del animal elegido.`;
  if (whose !== 'del grupo') p.textContent = p.textContent.replace(/ El registro acumulativo.*$/, '');
  return p;
}

/** Puts another animal of a group in the box. */
function watch(group: number, animal: number): void {
  watched[group] = animal;
  views[group]?.use(logs[group]![animal]!);
  views[group]?.box.showAnimal(animal);
  views[group]?.animate();
  catchingUp[group] = true;
  send({ type: 'watch', run: group, subject: animal });
  plots = null;
  dirty = true;
}

/** Averages now on the charts of the open tab; null = to be computed again from the data. */
let plots: Plot[] | null = null;

/**
 * Charts of a group of subjects: the view (or the comparison figure) runs once
 * per animal with its plots recorded, and their averages are drawn.
 */
function averages(): Plot[] {
  const shown = () => views.forEach((v, g) => v.use(logs[g]![watched[g]!]!));
  const animals = logs[0]?.length ?? 0;
  if (tab === 'comparacion') {
    const perAnimal = Array.from({ length: animals }, (_, k) => {
      const tables = views.map((v, g) => {
        v.use(logs[g]![k]!);
        return v.table();
      });
      return record(() => figure?.render(tables));
    });
    shown();
    return averagePlots(perAnimal, 0);
  }
  return views.flatMap((v, g) => {
    const plotsOf = (k: number) => {
      v.use(logs[g]![k]!);
      return record(() => v.render());
    };
    const perAnimal = logs[g]!.map((_, k) => (k === watched[g] ? [] : plotsOf(k)));
    // The animal in the box goes last, so the texts of the card are its own.
    perAnimal[watched[g]!] = plotsOf(watched[g]!);
    return averagePlots(perAnimal, watched[g]!);
  });
}

/** Progress while the worker computes whole groups; null = finished. */
function setBusy(share: number | null): void {
  const box = $('busy');
  box.hidden = share === null;
  for (const id of ['play', 'end', 'next-phase']) $<HTMLButtonElement>(id).disabled = share !== null;
  if (share === null) return;
  box.querySelector('progress')!.value = share;
  box.querySelector('span')!.textContent = `Calculando los ${subjects()} animales de cada grupo… ${Math.round(100 * share)} %`;
}

/**
 * Multi-group Pavlovian experiments with a test phase and no figure of their
 * own get the test results of every group side by side.
 */
function pavlovianTestFigure(t: ExperimentTemplate, names: string[], id: string): PavlovianTestFigure | OperantRateFigure | PavlovianCurveFigure | null {
  if (t.groups.length < 2) return null;
  const protocols = t.groups.map((g) => g.protocol);
  if (protocols.every(isOperant)) return new OperantRateFigure(groupsBox, names, COLORS);
  if (!protocols.every(isPavlovian)) return null;
  const pav = protocols as PavlovianProtocol[];
  const tests = pav.map((p) => [...new Set(p.phases.filter((ph) => ph.learning === false && !ph.reminder).map((ph) => ph.name))]);
  const ratio = pav.every((p) => !!p.baseline);
  if (tests.every((x) => x.length === 0)) {
    // No test phase: compare the groups' curves in their last phase.
    const cues = pav.map((p) => p.phases.at(-1)?.trials.find((tr) => tr.cues.length > 0)?.cues[0] ?? '');
    // Whole session when every group runs the same phases with its cue in all of them
    // (e.g. acquisition then extinction); otherwise only the last phase.
    const sameNames = pav.every((p) => p.phases.map((ph) => ph.name).join('|') === pav[0]?.phases.map((ph) => ph.name).join('|'));
    const cueEverywhere = pav.every((p, i) => p.phases.every((ph) => ph.trials.some((tr) => tr.cues.includes(cues[i] ?? ''))));
    const last = pav.map((p) => (sameNames && cueEverywhere ? p.phases.map((ph) => ph.name) : [p.phases.at(-1)?.name ?? '']));
    const cueNames = pav.map((p, i) => p.stimuli.find((c) => c.id === cues[i])?.label ?? cues[i] ?? '');
    return new PavlovianCurveFigure(groupsBox, names, COLORS, last, cues, cueNames, ratio);
  }
  if (tests.some((x) => x.length === 0)) return null;
  // Figures that plot the percentage of conditioned responses rather than a suppression ratio.
  const percent: Record<string, string> = { 'validez-relativa': '3.17', 'agregar-quitar-estimulos': '4.18B', reconsolidacion: '5.8' };
  return new PavlovianTestFigure(groupsBox, names, COLORS, tests, ratio, percent[id] ?? '');
}

function setPlaying(value: boolean): void {
  playing = value;
  playButton.textContent = playing ? '⏸ Pausa' : '▶ Iniciar';
  updateSoundGate();
}

/** Box sounds play while the session runs, at any speed. */
function updateSoundGate(): void {
  soundFx.setGate(playing);
  soundButton.textContent = soundFx.isEnabled ? '🔊 Sonido' : '🔇 Sonido';
  soundButton.setAttribute('aria-pressed', String(soundFx.isEnabled));
}
updateSoundGate();
soundButton.addEventListener('click', () => {
  soundFx.setEnabled(!soundFx.isEnabled);
  soundFx.unlock();
  updateSoundGate();
});

worker.onmessage = (event: MessageEvent<FromWorker>) => {
  const msg = event.data;
  if (msg.type === 'error') {
    errorBox.textContent = msg.message;
    errorBox.hidden = false;
    setPlaying(false);
    return;
  }
  // Late news from the experiment that was open before.
  if (msg.loadId !== loadId) return;
  if (msg.type === 'busy') {
    setBusy(msg.share);
    return;
  }
  setBusy(null);
  msg.runs.forEach((run, g) => {
    const animal = msg.watched[g] ?? 0;
    logs[g]?.[animal]?.add(run);
    if (animal !== watched[g]) return;
    // What it did while nobody was looking is not animated as if it happened now.
    if (catchingUp[g]) views[g]?.box.catchUp();
    catchingUp[g] = false;
    views[g]?.animate();
  });
  for (const o of msg.others) logs[o.run]?.[o.subject]?.add(o.update);
  plots = null;
  if (!msg.playing) setPlaying(false);
  pending = { progress: msg.progress, done: msg.done };
  if (msg.done || !msg.playing || Date.now() - lastSave > 4000) saveProgress();
  dirty = true;
  if (startWhenReady) {
    startWhenReady = false;
    playButton.click();
  }
};

// A chart that appears (tab opened) or changes size is drawn again.
onCanvasResize(() => {
  dirty = true;
  manualLab?.redraw();
});

let lastFrame = performance.now();

/**
 * Text and charts are redrawn at most 10 times per second while the
 * simulation runs (every frame when paused): the data arrives ~30 times per
 * second, and redrawing it all each time costs slow computers their frame
 * rate. The boxes keep animating every frame; if frames still come slowly
 * (below ~45 per second) with several boxes, they are drawn every other frame.
 */
const VIEW_RENDER_MS = 100;
let lastViewRender = 0;
/** Averaging a group costs more than drawing one animal, so its charts wait at least this, and 8 times what they took. */
const CROWD_RENDER_MS = 600;
let crowdCostMs = 0;
let frameMs = 16;
let odd = false;
let boxDt = 0;

function render(now: number): void {
  const elapsed = now - lastFrame;
  const dt = Math.min(0.1, elapsed / 1000);
  lastFrame = now;
  if (atManual) {
    manualLab?.frame(now, dt);
    requestAnimationFrame(render);
    return;
  }
  frameMs = 0.9 * frameMs + 0.1 * Math.min(elapsed, 200);
  odd = !odd;
  boxDt += dt;
  if (tab === 'caja' && !(views.length > 2 && frameMs > 22 && odd)) {
    for (const v of views) v.box.draw(Math.min(0.1, boxDt));
    boxDt = 0;
  }
  const crowdCharts = subjects() > 1 && tab !== 'caja' && views.length > 0;
  const wait = crowdCharts ? Math.max(CROWD_RENDER_MS, 8 * crowdCostMs) : VIEW_RENDER_MS;
  if (dirty && (!playing || now - lastViewRender >= wait)) {
    dirty = false;
    lastViewRender = now;
    if (crowdCharts) {
      const start = performance.now();
      plots ??= averages();
      plots.forEach(drawPlot);
      crowdCostMs = performance.now() - start;
    } else {
      for (const v of views) v.render();
      if (tab === 'comparacion') figure?.render(views.map((v) => v.table()));
    }
    // Right after the text changes and before the frame is painted, so a line that
    // grows lifts the same line in every card at once.
    // In the charts tab only while it runs: each change of height repaints the background
    // of the whole page, which costs slow computers about 0.3 s.
    if (tab === 'caja' || playing) holdStatusHeights();
  }
  requestAnimationFrame(render);
}

window.addEventListener('hashchange', () => select(location.hash.slice(1)));
seedInput.addEventListener('change', () => load());
$('reset').addEventListener('click', () => load());
// Save when the student leaves or hides the page (closing the tab, switching apps).
addEventListener('pagehide', saveProgress);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveProgress();
});
$('next-phase').addEventListener('click', () => {
  started = true;
  if (subjects() > 1) setBusy(0);
  send({ type: 'nextPhase' });
});
$('end').addEventListener('click', () => {
  started = true;
  if (subjects() > 1) setBusy(0);
  send({ type: 'runToEnd' });
  showTab(tabAfterEnd(figure !== null));
});
for (const b of tabButtons) b.addEventListener('click', () => showTab(b.dataset.tab as ViewTab));
playButton.addEventListener('click', () => {
  if (playing) {
    send({ type: 'pause' });
    setPlaying(false);
  } else {
    soundFx.unlock();
    started = true;
    send({ type: 'play', speed });
    setPlaying(true);
  }
});
document.querySelectorAll<HTMLButtonElement>('.speed button').forEach((btn) => {
  btn.addEventListener('click', () => {
    speed = Number(btn.dataset.speed) as Speed;
    document.querySelectorAll('.speed button').forEach((b) => b.classList.toggle('active', b === btn));
    if (playing) send({ type: 'play', speed });
    updateSoundGate();
  });
});
$('csv').addEventListener('click', () => {
  const t = currentTemplate();
  if (!t || views.length === 0) return;
  const several = subjects() > 1;
  const table = mergeGroupTables(
    views.flatMap((v, g) => {
      const name = t.groups[g]?.name ?? `Grupo ${g + 1}`;
      const rows = logs[g]!.map((log, k) => {
        v.use(log);
        return { name, ...(several ? { animal: k + 1 } : {}), table: v.table() };
      });
      v.use(logs[g]![watched[g]!]!);
      return rows;
    }),
  );
  const blob = new Blob([toCsv(table)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${t.id}-semilla-${Number.parseInt(seedInput.value, 10) || 0}${several ? `-${subjects()}-por-grupo` : ''}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
window.addEventListener('resize', () => (dirty = true));
// Zooming a chart or toggling what it shows redraws the charts.
setChartRedraw(() => {
  dirty = true;
  manualLab?.redraw();
});
document.querySelectorAll<HTMLButtonElement>('#chart-tools [data-overlay]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.overlay as keyof ChartOverlays;
    chartOverlays[key] = !chartOverlays[key];
    btn.setAttribute('aria-pressed', String(chartOverlays[key]));
    dirty = true;
  });
});

select(location.hash.slice(1));
/** The tour points at the experiment panels: from the start page, open one first. */
function tourFromAnywhere(): void {
  if (!atHome) {
    startTour();
    return;
  }
  go(DEFAULT_TEMPLATE);
  if (tourSeen()) setTimeout(startTour, 700);
}
$('tour-open').addEventListener('click', tourFromAnywhere);
// First visit straight to an experiment: wait until its panels are on the page.
if (!atHome && !tourSeen()) setTimeout(startTour, 700);
requestAnimationFrame(render);
