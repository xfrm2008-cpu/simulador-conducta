/**
 * One animal per group or a group of GROUP_SIZE. The choice holds for every
 * experiment and for the free lab; each place that offers it shows the same
 * switch, and all the switches move together.
 */
import { GROUP_SIZE } from '../engine';

let current = 1;
const listeners = new Set<(subjects: number) => void>();

export function subjects(): number {
  return current;
}

function sync(): void {
  document.querySelectorAll<HTMLButtonElement>('button[data-subjects]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.subjects) === current)));
}

/** Changes the mode; `quiet` = without telling the listeners (resuming a saved run). */
export function setSubjects(n: number, quiet = false): void {
  const next = n > 1 ? GROUP_SIZE : 1;
  if (next === current) return;
  current = next;
  sync();
  if (!quiet) for (const fn of listeners) fn(current);
}

export function onSubjectsChange(fn: (subjects: number) => void): void {
  listeners.add(fn);
}

export function subjectsSwitch(): HTMLElement {
  const box = document.createElement('span');
  box.className = 'segmented';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Sujetos por grupo');
  for (const [n, text, title] of [
    [1, '🐁 Un solo sujeto', 'Un animal en cada grupo: ves su conducta en detalle'],
    [GROUP_SIZE, `👥 ${GROUP_SIZE} por grupo`, `${GROUP_SIZE} animales distintos en cada grupo: las gráficas muestran la media y el error estándar`],
  ] as const) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.subjects = String(n);
    b.textContent = text;
    b.title = title;
    b.setAttribute('aria-pressed', String(n === current));
    b.addEventListener('click', () => setSubjects(n));
    box.append(b);
  }
  return box;
}

/** "◀ 3 de 30 ▶": which animal of the group is in the box. */
export function animalPicker(total: number, change: (animal: number) => void): HTMLElement {
  let animal = 0;
  const box = document.createElement('div');
  box.className = 'animal-picker';
  const text = document.createElement('span');
  text.setAttribute('aria-live', 'polite');
  const show = () => (text.textContent = `Animal en la caja: ${animal + 1} de ${total}`);
  const step = (label: string, title: string, by: number) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'small';
    b.textContent = label;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.addEventListener('click', () => {
      animal = (animal + by + total) % total;
      show();
      change(animal);
    });
    return b;
  };
  show();
  box.append(step('◀', 'Animal anterior', -1), text, step('▶', 'Animal siguiente', 1));
  return box;
}
