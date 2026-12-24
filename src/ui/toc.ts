/**
 * Sidebar with the book's chapters and their experiments, in reading order.
 * Available experiments open their template; the rest are listed with their
 * pages so students can follow the whole book and see what is coming.
 */
import type { ExperimentTemplate } from '../engine';
import type { BookChapter, ExperimentStatus } from '../content/chapters';

/** Id of the free lab entry (also its URL hash). */
export const LAB_ID = 'laboratorio';
/** Id of the manual lab. `laboratorio-manual/<template>` opens it with that experiment. */
export const MANUAL_ID = 'laboratorio-manual';

const STATUS_LABEL: Record<Exclude<ExperimentStatus, 'available'>, string> = {
  planned: 'próximamente',
  pigeon: 'con palomas, más adelante',
  reading: 'para leer en el libro',
};

export interface TocHandle {
  setActive(templateId: string): void;
  /** Close every chapter and clear the highlighted experiment (start page). */
  collapseAll(): void;
}

export function renderToc(
  root: HTMLElement,
  chapters: readonly BookChapter[],
  templates: readonly ExperimentTemplate[],
  onSelect: (templateId: string) => void,
): TocHandle {
  const titles = new Map(templates.map((t) => [t.id, t.title]));
  const buttons = new Map<string, HTMLButtonElement[]>();
  const chapterOf = new Map(templates.map((t) => [t.id, t.source.chapter]));
  const chapterDetails = new Map<number, HTMLDetailsElement>();

  root.innerHTML = '';
  const heading = document.createElement('h2');
  heading.textContent = 'Recorrido por el libro';
  root.append(heading);

  // The free lab sits above the chapters: students reach it from anywhere.
  const lab = document.createElement('button');
  lab.type = 'button';
  lab.className = 'toc-lab';
  lab.innerHTML = '<span aria-hidden="true">🧪</span> <span><strong>Laboratorio libre</strong><small>Diseña tu propio experimento</small></span>';
  lab.addEventListener('click', () => onSelect(LAB_ID));
  root.append(lab);
  buttons.set(LAB_ID, [lab]);
  const manual = document.createElement('button');
  manual.type = 'button';
  manual.className = 'toc-lab toc-manual';
  manual.innerHTML = '<span aria-hidden="true">✋</span> <span><strong>Laboratorio manual</strong><small>Lleva el experimento con tus manos</small></span>';
  manual.addEventListener('click', () => onSelect(MANUAL_ID));
  root.append(manual);
  buttons.set(MANUAL_ID, [manual]);

  for (const ch of chapters) {
    const details = document.createElement('details');
    details.className = 'chapter';
    const summary = document.createElement('summary');
    const ready = ch.experiments.filter((e) => e.status === 'available').length;
    summary.innerHTML = `<span class="num">${ch.number}</span><span class="ch-title"></span><span class="count" title="Experimentos disponibles"></span>`;
    (summary.querySelector('.ch-title') as HTMLElement).textContent = ch.title;
    (summary.querySelector('.count') as HTMLElement).textContent = `${ready}/${ch.experiments.length}`;
    const blurb = document.createElement('p');
    blurb.className = 'blurb';
    blurb.textContent = `${ch.summary} (pp. ${ch.pages})`;
    const list = document.createElement('ul');
    for (const ex of ch.experiments) {
      const li = document.createElement('li');
      const ref = `pp. ${ex.pages}${ex.figures ? ` · fig. ${ex.figures}` : ''}`;
      if (ex.status === 'available' && ex.templates) {
        li.className = 'available';
        const name = document.createElement('span');
        name.className = 'ex-title';
        name.textContent = ex.title;
        li.append(name);
        for (const id of ex.templates) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = ex.templates.length > 1 ? `▶ ${titles.get(id) ?? id}` : '▶ Simular';
          btn.addEventListener('click', () => onSelect(id));
          li.append(btn);
          buttons.set(id, [...(buttons.get(id) ?? []), btn]);
        }
      } else {
        li.className = ex.status;
        const name = document.createElement('span');
        name.className = 'ex-title';
        name.textContent = ex.title;
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = STATUS_LABEL[ex.status as Exclude<ExperimentStatus, 'available'>];
        li.append(name, tag);
      }
      const pages = document.createElement('span');
      pages.className = 'ref';
      pages.textContent = ref;
      li.append(pages);
      list.append(li);
    }
    details.append(summary, blurb, list);
    root.append(details);
    chapterDetails.set(ch.number, details);
  }

  return {
    setActive(templateId: string) {
      for (const [id, btns] of buttons) for (const b of btns) b.classList.toggle('active', id === templateId);
      // Open the chapter where the experiment is presented (its source in the book).
      const d = chapterDetails.get(chapterOf.get(templateId) ?? 0);
      if (d) d.open = true;
    },
    collapseAll() {
      for (const btns of buttons.values()) for (const b of btns) b.classList.remove('active');
      for (const d of chapterDetails.values()) d.open = false;
    },
  };
}
