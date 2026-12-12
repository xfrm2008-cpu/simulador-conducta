/**
 * Demo page: pick a classic experiment template, run it in the worker and
 * watch the stimuli and the associative strengths change trial by trial.
 * The full Skinner-box view, protocol editor and CSV export come later.
 */
import './ui/styles.css';
import { CONTEXT_CUE, TEMPLATES, type ExperimentTemplate, type SessionSnapshot, type TrialRecord } from './engine';
import { drawStrengthChart, type Series } from './ui/chart';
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
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `Fuerza asociativa por ensayo, ${g.name}`);
    box.append(title, lampsRow, status, canvas, legend);
    groupsBox.append(box);
    return { records: [], canvas, status, lamps, series };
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
  });
  if (!msg.playing) setPlaying(false);
  dirty = true;
};

function render(): void {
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
      }
      drawStrengthChart(v.canvas, v.records, v.series);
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
