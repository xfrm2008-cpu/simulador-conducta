/**
 * Main page: browse the book chapter by chapter, pick an experiment, run it in the worker and
 * watch the rat in the Skinner box with the charts that fit the procedure
 * (associative strength, suppression ratio, cumulative record, response rate).
 * The free lab (#laboratorio) lets students design their own experiments, and every
 * experiment's data can be downloaded as CSV.
 */
import './ui/styles.css';
import { DEMAND_PRICES, isAversive, isDrink, isGeneralization, isOperant, isPavlovian, mergeGroupTables, TEMPLATES, toCsv, type ExperimentTemplate, type PavlovianProtocol } from './engine';
import { CHAPTERS } from './content/chapters';
import { LAB_ID, MANUAL_ID, renderToc } from './ui/toc';
import { EDITABLE_TEMPLATES, Lab } from './ui/lab';
import { ManualLab } from './ui/manualLab';
import { COLORS, createGroupView, renderPitBars, type GroupView } from './ui/groupViews';
import { startTour, tourSeen } from './ui/tour';
import { BehaviorSystemFigure, BisectionFigure, DelayInhibitionFigure, DmtsFigure, GeneralizationFigure, PigeonFigure, DrinkFigure, PeakFigure, PitFigure, DemandFigure, EscapeTestFigure, HabituationFigure, HerrnsteinFigure,
  MatchingFigure, SuppressionFigure, TestRateFigure, TranspositionFigure, CategorizationFigure, PavlovianTestFigure, OperantRateFigure, PavlovianCurveFigure } from './ui/figures';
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
import { onCanvasResize } from './ui/canvasSize';
import { soundFx } from './ui/sound';
import { chartOverlays, setChartRedraw, type ChartOverlays } from './ui/chart';
const infoBox = $<HTMLElement>('info');
const groupsBox = $<HTMLElement>('groups');
const errorBox = $<HTMLElement>('error');
const labBox = $<HTMLElement>('lab');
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
  // Charts hidden while another tab was open were drawn at zero width.
  dirty = true;
}


const worker = new Worker(new URL('./worker/simulation.worker.ts', import.meta.url), { type: 'module' });
const send = (msg: ToWorker) => worker.postMessage(msg);

let speed: Speed = 1;
let playing = false;
const soundButton = document.getElementById('sound') as HTMLButtonElement;
let views: GroupView[] = [];
let figure: MatchingFigure | HerrnsteinFigure | DemandFigure | SuppressionFigure | EscapeTestFigure | TestRateFigure | HabituationFigure | BehaviorSystemFigure | PeakFigure | BisectionFigure | PitFigure | DrinkFigure | DelayInhibitionFigure | PigeonFigure | GeneralizationFigure | DmtsFigure | TranspositionFigure | CategorizationFigure | PavlovianTestFigure | OperantRateFigure | PavlovianCurveFigure | null = null;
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

// The lab is built the first time it is opened; its last run experiment is kept here.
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
  labBox.hidden = currentId !== LAB_ID;
  if (currentId === LAB_ID && !lab) {
    lab = new Lab(labBox, {
      run(experiment) {
        labExperiment = experiment;
        load();
        infoBox.scrollIntoView({ behavior: 'smooth' });
      },
    });
    try {
      labExperiment = lab.experiment();
    } catch {
      labExperiment = null;
    }
  }
  load();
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
  if (location.hash.slice(1) === LAB_ID) select(LAB_ID);
  else {
    location.hash = LAB_ID; // hashchange selects the lab
    select(LAB_ID);
  }
  lab?.useTemplate(templateId);
  labBox.scrollIntoView({ behavior: 'smooth' });
}

let loadId = 0;
let lastSave = 0;
let pending: { progress: RunProgress; done: boolean } | null = null;
/** The experiment the worker is running now (currentId may already point elsewhere). */
let running: { key: string; template: ExperimentTemplate; seed: number } | null = null;

/** Keep (or drop, once finished) the current experiment's progress in the browser. */
function saveProgress(): void {
  if (!running || !pending) return;
  const { key, template: t, seed } = running;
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
  text.textContent = `Dejaste este experimento a medio hacer: llegaste a ${simTimeLabel(saved.simSeconds)} de sesión con la semilla ${saved.seed} (guardado: ${when}).`;
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'primary';
  go.textContent = '▶ Continuar donde lo dejé';
  go.addEventListener('click', () => {
    seedInput.value = String(saved.seed);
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
  const t = currentTemplate();
  infoBox.innerHTML = '';
  groupsBox.innerHTML = '';
  views = [];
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
  const { chapter, pages, figures } = t.source;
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
      : `Bouton (2016) · capítulo ${chapter} · pp. ${pages}${figures ? ` · fig. ${figures}` : ''}`,
    'source',
  );
  const banner = resume ? null : resumeBanner(t);
  if (banner) infoBox.append(banner);
  p(t.summary);
  p(`Qué debería observar: ${t.expected}`, 'expected');
  if (currentId !== LAB_ID && EDITABLE_TEMPLATES.some((x) => x.id === t.id)) {
    // The lab shows every parameter of the experiment and lets the student change them.
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'small params-link';
    b.textContent = '⚙ Ver parámetros en el laboratorio';
    b.addEventListener('click', () => openInLab(t.id));
    infoBox.append(b);
  }
  if (currentId !== LAB_ID) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'small params-link';
    b.textContent = '✋ Hacerlo a mano';
    b.title = 'Abre este experimento en el laboratorio manual, para llevarlo tú en tiempo real';
    b.addEventListener('click', () => (location.hash = `${MANUAL_ID}/${t.id}`));
    infoBox.append(b);
  }
  const reading = READINGS[t.id];
  if (reading) {
    const d = document.createElement('details');
    d.className = 'questions reading';
    const s = document.createElement('summary');
    s.textContent = 'Cómo leer las gráficas';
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
  const q = QUESTIONS[t.id];
  if (q) {
    const d = document.createElement('details');
    d.className = 'questions';
    const s = document.createElement('summary');
    s.textContent = 'Preguntas para pensar';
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

  const names = t.groups.map((g) => g.name);
  figure =
    t.id === 'ley-de-igualacion'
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
                        : t.figure === 'drink-bars' || t.figure === 'drink-lines'
                          ? new DrinkFigure(
                              groupsBox,
                              names,
                              COLORS,
                              t.figure === 'drink-bars' ? 'bars' : 'lines',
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
                                      : pavlovianTestFigure(t, names);
  views = t.groups.map((g, i) => createGroupView(groupsBox, g, i, { reinforce: () => send({ type: 'reinforce', run: i }) }));
  groupsBox.querySelectorAll<HTMLElement>('.group:not(.figure)').forEach(splitGroupCard);
  showTab(tab);

  const seed = Number.parseInt(seedInput.value, 10) || 0;
  running = { key: currentId, template: t, seed };
  send({ type: 'load', runs: t.groups.map((g) => ({ name: g.name, protocol: g.protocol })), seed, loadId, ...(resume ? { resume } : {}) });
}

/**
 * Multi-group Pavlovian experiments with a test phase and no figure of their
 * own get the test results of every group side by side.
 */
function pavlovianTestFigure(t: ExperimentTemplate, names: string[]): PavlovianTestFigure | OperantRateFigure | PavlovianCurveFigure | null {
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
  const percent: Record<string, string> = { 'validez-relativa': '3.17', 'agregar-quitar-estimulos': '4.18B' };
  return new PavlovianTestFigure(groupsBox, names, COLORS, tests, ratio, percent[t.id] ?? '');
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
  msg.runs.forEach((run, i) => views[i]?.update(run));
  if (!msg.playing) setPlaying(false);
  if (msg.loadId === loadId) {
    pending = { progress: msg.progress, done: msg.done };
    if (msg.done || !msg.playing || Date.now() - lastSave > 4000) saveProgress();
  }
  dirty = true;
};

// A chart that appears (tab opened) or changes size is drawn again.
onCanvasResize(() => {
  dirty = true;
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
  if (dirty && (!playing || now - lastViewRender >= VIEW_RENDER_MS)) {
    dirty = false;
    lastViewRender = now;
    for (const v of views) v.render();
    if (tab === 'comparacion') figure?.render(views.map((v) => v.table()));
    // Right after the text changes and before the frame is painted, so a line that
    // grows lifts the same line in every card at once.
    if (tab === 'caja') holdStatusHeights();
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
$('next-phase').addEventListener('click', () => send({ type: 'nextPhase' }));
$('end').addEventListener('click', () => {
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
  const table = mergeGroupTables(views.map((v, i) => ({ name: t.groups[i]?.name ?? `Grupo ${i + 1}`, table: v.table() })));
  const blob = new Blob([toCsv(table)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${t.id}-semilla-${Number.parseInt(seedInput.value, 10) || 0}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
window.addEventListener('resize', () => (dirty = true));
// Zooming a chart or toggling what it shows redraws the charts.
setChartRedraw(() => (dirty = true));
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
