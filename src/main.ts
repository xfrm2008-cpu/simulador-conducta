/**
 * Main page: browse the book chapter by chapter, pick an experiment, run it in the worker and
 * watch the rat in the Skinner box with the charts that fit the procedure
 * (associative strength, suppression ratio, cumulative record, response rate).
 * The protocol editor and CSV export come later.
 */
import './ui/styles.css';
import { TEMPLATES, type ExperimentTemplate } from './engine';
import { CHAPTERS } from './content/chapters';
import { renderToc } from './ui/toc';
import { createGroupView, type GroupView } from './ui/groupViews';
import type { FromWorker, Speed, ToWorker } from './worker/messages';


const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const seedInput = $<HTMLInputElement>('seed');
const playButton = $<HTMLButtonElement>('play');
const infoBox = $<HTMLElement>('info');
const groupsBox = $<HTMLElement>('groups');
const errorBox = $<HTMLElement>('error');


const worker = new Worker(new URL('./worker/simulation.worker.ts', import.meta.url), { type: 'module' });
const send = (msg: ToWorker) => worker.postMessage(msg);

let speed: Speed = 1;
let playing = false;
let views: GroupView[] = [];
let dirty = false;

const DEFAULT_TEMPLATE = 'supresion-condicionada';
let currentId = DEFAULT_TEMPLATE;
const toc = renderToc($('toc'), CHAPTERS, TEMPLATES, (id) => {
  if (location.hash !== `#${id}`) location.hash = id;
  else select(id);
  // On narrow screens the chapter list sits above the experiment: jump to it.
  if (window.matchMedia('(max-width: 860px)').matches) infoBox.scrollIntoView({ behavior: 'smooth' });
});

function currentTemplate(): ExperimentTemplate {
  return TEMPLATES.find((t) => t.id === currentId) ?? (TEMPLATES[0] as ExperimentTemplate);
}

function select(id: string): void {
  currentId = TEMPLATES.some((t) => t.id === id) ? id : DEFAULT_TEMPLATE;
  toc.setActive(currentId);
  load();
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
  const h = document.createElement('h2');
  h.textContent = t.title;
  infoBox.append(h);
  p(`Bouton (2016) · capítulo ${chapter} · pp. ${pages}${figures ? ` · fig. ${figures}` : ''}`, 'source');
  p(t.summary);
  p(`Qué esperar: ${t.expected}`, 'expected');

  groupsBox.innerHTML = '';
  views = t.groups.map((g, i) => createGroupView(groupsBox, g, i, { reinforce: () => send({ type: 'reinforce', run: i }) }));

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
  msg.runs.forEach((run, i) => views[i]?.update(run));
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
    for (const v of views) v.render();
  }
  requestAnimationFrame(render);
}

window.addEventListener('hashchange', () => select(location.hash.slice(1)));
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

select(location.hash.slice(1) || DEFAULT_TEMPLATE);
requestAnimationFrame(render);
