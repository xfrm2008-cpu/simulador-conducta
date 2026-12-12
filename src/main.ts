/**
 * Demo page: pick a classic experiment template, run it in the worker and
 * watch the rat in the Skinner box, the stimuli, the associative strengths
 * and (with a lever-press baseline) the suppression ratio, trial by trial.
 * The protocol editor and CSV export come later.
 */
import './ui/styles.css';
import { CONTEXT_CUE, TEMPLATES, type ExperimentTemplate, type SessionSnapshot, type TrialRecord } from './engine';
import { drawStrengthChart, drawSuppressionChart, type Series } from './ui/chart';
import { ACTIVITY_LABEL, SkinnerBoxView } from './ui/skinnerBox';
import type { FromWorker, Speed, ToWorker } from './worker/messages';

const COLORS = ['#2f6fdb', '#d9480f', '#2b8a3e', '#7048e8'];
const SEGMENT_LABEL: Record<SessionSnapshot['segment'], string> = {
  iti: 'intervalo entre ensayos',
  cs: 'EC presente',
  trace: 'intervalo de huella',
  us: 'EI presente',
  done: 'sesión terminada',
};

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const templateSelect = $<HTMLSelectElement>('template');
const seedInput = $<HTMLInputElement>('seed');
const playButton = $<HTMLButtonElement>('play');
const infoBox = $<HTMLElement>('info');
const groupsBox = $<HTMLElement>('groups');
const errorBox = $<HTMLElement>('error');

interface GroupView {
  records: TrialRecord[];
  snapshot?: SessionSnapshot;
  canvas: HTMLCanvasElement;
  status: HTMLElement;
  counters: HTMLElement;
  box: SkinnerBoxView;
  suppression?: HTMLCanvasElement;
  lamps: Map<string, HTMLElement>;
  series: Series[];
}

const worker = new Worker(new URL('./worker/simulation.worker.ts', import.meta.url), { type: 'module' });
const send = (msg: ToWorker) => worker.postMessage(msg);

let speed: Speed = 1;
let playing = false;
let views: GroupView[] = [];
let dirty = false;

for (const t of TEMPLATES) templateSelect.add(new Option(t.title, t.id));

function currentTemplate(): ExperimentTemplate {
  return TEMPLATES.find((t) => t.id === templateSelect.value) ?? (TEMPLATES[0] as ExperimentTemplate);
}

function load(): void {
  const t = currentTemplate();
  const { chapter, pages, figures } = t.source;
  infoBox.innerHTML = '';
  const p = (text: string, cls?: string) => {
    const el = document.createElement('p');
    el.textContent = text;
    if (cls) el.className = cls;
    infoBox.append(el);
  };
  p(t.summary);
  p(`Predicción del modelo: ${t.expected}`);
  p(`Bouton (2016), cap. ${chapter}, pp. ${pages}${figures ? `, fig. ${figures}` : ''}.`, 'source');

  groupsBox.innerHTML = '';
  views = t.groups.map((g) => {
    const box = document.createElement('article');
    box.className = 'group';
    const title = document.createElement('h2');
    title.textContent = g.name;
    const lampsRow = document.createElement('div');
    lampsRow.className = 'lamps';
    const lamps = new Map<string, HTMLElement>();
    const series: Series[] = [];
    const cues = [...g.protocol.stimuli.map((s) => ({ id: s.id, label: s.label }))];
    if (g.protocol.context.enabled) cues.push({ id: CONTEXT_CUE, label: 'Contexto' });
    cues.forEach((c, i) => {
      const color = COLORS[i % COLORS.length] as string;
      series.push({ cue: c.id, label: c.label, color });
      if (c.id === CONTEXT_CUE) return;
      const lamp = document.createElement('span');
      lamp.className = 'lamp';
      lamp.style.setProperty('--lamp-color', color);
      lamp.textContent = `${c.label} (${c.id})`;
      lampsRow.append(lamp);
      lamps.set(c.id, lamp);
    });
    const usLamp = document.createElement('span');
    usLamp.className = 'lamp us';
    usLamp.textContent = 'EI';
    lampsRow.append(usLamp);
    lamps.set('__US__', usLamp);
    const legend = document.createElement('div');
    legend.className = 'status';
    legend.innerHTML = series
      .map((s) => `<span style="color:${s.color}">━ V(${s.cue === CONTEXT_CUE ? 'Contexto' : s.label})</span>`)
      .join(' &nbsp; ');
    const status = document.createElement('div');
    status.className = 'status';
    const boxCanvas = document.createElement('canvas');
    boxCanvas.className = 'box';
    boxCanvas.setAttribute('role', 'img');
    boxCanvas.setAttribute('aria-label', `Caja de Skinner con la rata, ${g.name}`);
    const counters = document.createElement('div');
    counters.className = 'status';
    const chartTitle = (text: string) => {
      const el = document.createElement('h3');
      el.textContent = text;
      return el;
    };
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `Fuerza asociativa por ensayo, ${g.name}`);
    box.append(title, lampsRow, status, boxCanvas, counters, chartTitle('Fuerza asociativa (V)'), canvas, legend);
    let suppression: HTMLCanvasElement | undefined;
    if (g.protocol.baseline) {
      suppression = document.createElement('canvas');
      suppression.setAttribute('role', 'img');
      suppression.setAttribute('aria-label', `Razón de supresión por ensayo, ${g.name}`);
      box.append(chartTitle('Razón de supresión (0.5 = sin supresión, 0 = supresión total)'), suppression);
    }
    groupsBox.append(box);
    const view = new SkinnerBoxView(boxCanvas, g.protocol.stimuli);
    return { records: [], canvas, status, counters, box: view, suppression, lamps, series };
  });

  setPlaying(false);
  errorBox.hidden = true;
  const seed = Number.parseInt(seedInput.value, 10) || 0;
  send({ type: 'load', runs: t.groups.map((g) => ({ name: g.name, protocol: g.protocol })), seed });
}

function setPlaying(value: boolean): void {
  playing = value;
  playButton.textContent = playing ? '⏸ Pausa' : '▶ Iniciar';
}

worker.onmessage = (event: MessageEvent<FromWorker>) => {
  const msg = event.data;
  if (msg.type === 'error') {
    errorBox.textContent = msg.message;
    errorBox.hidden = false;
    setPlaying(false);
    return;
  }
  msg.runs.forEach((run, i) => {
    const view = views[i];
    if (!view) return;
    view.records.push(...run.newTrials);
    view.snapshot = run.snapshot;
    view.box.update(run.snapshot);
  });
  if (!msg.playing) setPlaying(false);
  dirty = true;
};

let lastFrame = performance.now();

function render(now: number): void {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  for (const v of views) v.box.draw(dt);
  if (dirty) {
    dirty = false;
    for (const v of views) {
      const s = v.snapshot;
      if (s) {
        v.status.textContent =
          `${s.phaseName} · ensayo ${s.trial}/${s.totalTrials} · ${SEGMENT_LABEL[s.segment]} · t = ${s.timeS.toFixed(1)} s`;
        for (const [id, lamp] of v.lamps) {
          lamp.classList.toggle('on', id === '__US__' ? s.usOn : s.activeCues.includes(id));
        }
        let last: TrialRecord | undefined;
        for (let i = v.records.length - 1; i >= 0 && !last; i--) {
          if (v.records[i]!.suppressionRatio !== undefined) last = v.records[i];
        }
        const parts = [`Rata: ${ACTIVITY_LABEL[s.rat.activity]}`, `miedo ${s.rat.fear.toFixed(2)}`];
        if (v.suppression) {
          parts.push(`presiones ${s.rat.presses}`, `bolitas de comida ${s.rat.pellets}`);
          if (last) {
            const ratio = last.suppressionRatio === null ? '—' : (last.suppressionRatio ?? 0).toFixed(2);
            parts.push(`último ensayo: ${last.preCsPresses} antes / ${last.csPresses} durante el EC → razón ${ratio}`);
          }
        }
        v.counters.textContent = parts.join(' · ');
      }
      drawStrengthChart(v.canvas, v.records, v.series);
      if (v.suppression) drawSuppressionChart(v.suppression, v.records, v.series[0]?.color ?? '#2f6fdb');
    }
  }
  requestAnimationFrame(render);
}

templateSelect.addEventListener('change', load);
seedInput.addEventListener('change', load);
$('reset').addEventListener('click', load);
$('end').addEventListener('click', () => send({ type: 'runToEnd' }));
playButton.addEventListener('click', () => {
  if (playing) {
    send({ type: 'pause' });
    setPlaying(false);
  } else {
    send({ type: 'play', speed });
    setPlaying(true);
  }
});
document.querySelectorAll<HTMLButtonElement>('.speed button').forEach((btn) => {
  btn.addEventListener('click', () => {
    speed = Number(btn.dataset.speed) as Speed;
    document.querySelectorAll('.speed button').forEach((b) => b.classList.toggle('active', b === btn));
    if (playing) send({ type: 'play', speed });
  });
});
window.addEventListener('resize', () => (dirty = true));

load();
requestAnimationFrame(render);
