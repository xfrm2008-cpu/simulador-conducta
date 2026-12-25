#!/usr/bin/env node
/**
 * Builds the study guide for Bouton (2016) in two versions, as PDF:
 *   - estudiante: summaries, simulator practices and questions with space to answer;
 *   - tutor: the same plus the answer to every question.
 *
 * Content lives in guia/contenido/*.md (Spanish). Experiment data (title,
 * pages, procedure, expected result, questions) comes from the simulator
 * itself, so the guide and the app never disagree.
 *
 * Usage (from the repository root):
 *   npm run build                 # the simulator, needed for the screenshots
 *   node guia/capturas.mjs        # one screenshot per experiment (guia/.capturas)
 *   node guia/construir.mjs [carpeta-de-salida]
 *
 * Needs Playwright with Chromium (preinstalled in the cloud environment) and
 * pdftotext (poppler) for the page numbers of the table of contents.
 */
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { esc, inline, md, tokenize, renderSimple } from './md.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GUIA = join(ROOT, 'guia');
const BUILD = join(GUIA, '.build');
const SHOTS = join(GUIA, '.capturas');
// Practices whose picture is taken with 30 subjects per group (same list as capturas.mjs).
const THIRTY = new Set(['radial-codigo']);
const OUT = resolve(process.argv[2] ?? join(GUIA, 'salida'));
mkdirSync(BUILD, { recursive: true });
mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- data
const vite = await createServer({ root: ROOT, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
const engine = await vite.ssrLoadModule('/src/engine/index.ts');
const { QUESTIONS } = await vite.ssrLoadModule('/src/content/questions.ts');
const { READINGS } = await vite.ssrLoadModule('/src/content/readings.ts');
const { CHAPTERS } = await vite.ssrLoadModule('/src/content/chapters.ts');
const { createSession } = await vite.ssrLoadModule('/src/worker/simulationHost.ts');
const { EDITABLE_TEMPLATES } = await vite.ssrLoadModule('/src/ui/lab.ts');
await vite.close();
const { TEMPLATES, FixedStepRunner, TICK_MS, isShaping } = engine;
const templateById = new Map(TEMPLATES.map((t) => [t.id, t]));
const editable = new Set(EDITABLE_TEMPLATES.map((t) => t.id));
const SITE = 'https://xfrm2008-cpu.github.io/simulador-conducta/';

/** Simulated duration (s) of the longest group, to recommend a speed. */
function simSeconds(t) {
  let max = 0;
  for (const g of t.groups) {
    if (isShaping(g.protocol)) return Infinity;
    const r = new FixedStepRunner(createSession(g.protocol, 1));
    r.runToEnd();
    max = Math.max(max, (r.steps * TICK_MS) / 1000);
  }
  return max;
}

/** Where each template appears in the simulator's index: chapter, experiment title, button label. */
const placement = new Map();
for (const ch of CHAPTERS) {
  for (const ex of ch.experiments) {
    for (const id of ex.templates ?? []) {
      if (!placement.has(id)) placement.set(id, { chapter: ch, experiment: ex, button: ex.templates.length > 1 ? templateById.get(id)?.title : 'Simular' });
    }
  }
}

// Experiments whose effect shows in most runs but not all (see docs/decisiones-de-diseno.md).
const VARIABLE = new Set(['devaluacion-reforzador', 'castigo-dos-palancas', 'ondansetron-devaluacion']);

const durationText = (s) => (s < 120 ? `${Math.round(s)} s` : s < 7200 ? `${Math.round(s / 60)} min` : s < 172800 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} días`);

// ---------------------------------------------------------------- content
function readContent(file) {
  const raw = readFileSync(join(GUIA, 'contenido', file), 'utf8');
  const fm = {};
  let body = raw;
  const m = raw.match(/^---\n([\s\S]*?)\n---\n/);
  if (m) {
    for (const line of m[1].split('\n')) {
      const kv = line.match(/^(\w+):\s*(.*)$/);
      if (kv) fm[kv[1]] = kv[2];
    }
    body = raw.slice(m[0].length);
  }
  return { fm, tokens: tokenize(body) };
}

const glossary = new Map(); // term -> { en, page, def, chapter }
const practiceNumbers = new Map(); // template id -> "3.4", set when the practice is first rendered
const toc = []; // { level, text, marker }
let markerCount = 0;
let finalPass = false; // second rendering: page numbers known, markers become empty link targets
const marker = (level, text) => {
  const id = `ZZT${String(++markerCount).padStart(3, '0')}ZZ`;
  toc.push({ level, text, marker: id });
  return `<span class="mk" id="${id}">${finalPass ? '' : id}</span>`;
};

/**
 * Turn "capítulo 9", "capítulos 2 y 6" and "práctica 1.1" in running text into
 * links to that chapter or practice. Only text outside tags and outside
 * existing links is touched.
 */
function crossLinks(html) {
  let inLink = 0;
  return html.split(/(<[^>]+>)/).map((part) => {
    if (part.startsWith('<')) {
      if (/^<a[\s>]/i.test(part)) inLink++;
      else if (/^<\/a>/i.test(part)) inLink = Math.max(0, inLink - 1);
      return part;
    }
    if (inLink) return part;
    return part
      .replace(/\b([Pp]rácticas?) (\d+\.\d+)\b/g, (m, w, n) => {
        const id = [...practiceNumbers].find(([, v]) => v === n)?.[0];
        return id ? `<a class="xref" href="#prac-${id}">${w} ${n}</a>` : m;
      })
      .replace(/\b(capítulos?) (\d+)((?:,? (?:y|o)? ?\d+)*)/gi, (m, w, n, rest) => {
        const link = (k) => (CHAPTERS.some((c) => c.number === Number(k)) ? `<a class="xref" href="#cap-${k}">${k}</a>` : k);
        return `${w} ${link(n)}${rest.replace(/\d+/g, link)}`;
      });
  }).join('');
}

/** Parse "key: value" lines and "> key: value" answer lines of a block body. */
function blockFields(body) {
  const fields = { steps: [], answers: {}, rest: [] };
  for (const line of body.split('\n')) {
    const a = line.match(/^>\s*(antes|despues|después|probar)\s*:\s*(.*)$/i);
    if (a) {
      const k = a[1].toLowerCase().replace('é', 'e');
      fields.answers[k] = (fields.answers[k] ? fields.answers[k] + ' ' : '') + a[2];
      continue;
    }
    const s = line.match(/^\+\s*(.*)$/);
    if (s) { fields.steps.push(s[1]); continue; }
    fields.rest.push(line);
  }
  return fields;
}

function answerBox(text, tutor) {
  if (tutor) return `<div class="answer"><span class="answer-tag">Respuesta</span> ${inline(text ?? '(sin respuesta)')}</div>`;
  return '<div class="write"><i></i><i></i><i></i></div>';
}

function practice(id, body, ctx, tutor) {
  const t = templateById.get(id);
  if (!t) throw new Error(`Plantilla desconocida en la guía: ${id}`);
  ctx.used.add(id);
  ctx.practiceNo++;
  practiceNumbers.set(id, `${ctx.chapter}.${ctx.practiceNo}`);
  const q = QUESTIONS[id];
  const f = blockFields(body);
  const place = placement.get(id);
  const secs = simSeconds(t);
  const shaping = secs === Infinity;
  const hasComparison = Boolean(t.figure);
  const fig = t.source.figures ? `, fig. ${t.source.figures}` : '';
  const steps = [];
  steps.push(
    place
      ? `En el índice de la izquierda abre el <strong>capítulo ${place.chapter.number}</strong>, busca «${esc(place.experiment.title)}» y pulsa <strong>▶ ${esc(place.button)}</strong>.`
      : `Abre el experimento «${esc(t.title)}».`,
  );
  steps.push('Lee la ficha (procedimiento y «Qué debería observar») y responde por escrito la pregunta <em>Antes de iniciar</em>.');
  if (shaping) {
    steps.push('Deja la velocidad en <strong>x1</strong> y pulsa <strong>▶ Iniciar</strong>. En el panel «Tú entrenas», pulsa <strong>Dar bolita</strong> (o la barra espaciadora) cada vez que la rata haga algo un poco más parecido a presionar la palanca que antes.');
    steps.push('Compara tu rata con la del ayudante automático y con la que no recibe comida. Cuando tu rata presione sola, la palanca empieza a dar comida por sí misma.');
  } else if (secs <= 15 * 60) {
    steps.push(`Deja la semilla en 1, elige <strong>x10</strong> y pulsa <strong>▶ Iniciar</strong>. Observa la caja: la sesión simulada dura unos ${durationText(secs)}.`);
  } else {
    steps.push(`Deja la semilla en 1, elige <strong>x10</strong>, pulsa <strong>▶ Iniciar</strong> y observa la caja un par de minutos. La sesión simulada dura unos ${durationText(secs)}: para ver el resultado completo pulsa <strong>Hasta el final</strong>.`);
  }
  for (const s of f.steps) steps.push(inline(s));
  steps.push(
    hasComparison
      ? `Abre la pestaña <strong>Gráficas de cada grupo</strong> y luego <strong>Comparación de grupos</strong>, que reúne a todos los grupos como la figura del libro${fig ? ` (${fig.slice(2)})` : ''}.`
      : 'Abre la pestaña <strong>Gráficas de cada grupo</strong> y compara las curvas de los grupos.',
  );
  steps.push('Responde las preguntas <em>Después de ver los resultados</em> y prueba la variación propuesta. Si quieres tus datos, pulsa <strong>⬇ Datos (CSV)</strong>.');
  if (editable.has(id)) steps.push('Para ver o cambiar los parámetros de este experimento (grupos, fases, estímulos, duración), pulsa <strong>⚙ Ver parámetros en el laboratorio</strong> en la ficha: se abre el Laboratorio libre con este diseño cargado.');
  if (VARIABLE.has(id)) steps.push('Este efecto aparece en la gran mayoría de las corridas, pero no en todas, como con animales reales: repite con las semillas 2 y 3, o con <strong>30 por grupo</strong> en <strong>Sujetos en cada grupo</strong> y mira la media.');

  const shot = existsSync(join(SHOTS, `${id}.jpg`)) ? `<figure class="shot"><img src="${pathToFileURL(join(SHOTS, `${id}.jpg`)).href}" alt=""><figcaption>Resultado en el simulador con la semilla 1${THIRTY.has(id) ? ' y 30 ratas por grupo' : ''}.</figcaption></figure>` : '';
  const groups = t.groups.map((g) => esc(g.name)).join(' · ');
  const extra = f.rest.join('\n').trim();
  return `<section class="practice" id="prac-${id}"><div class="practice-top">
  <div class="practice-head"><span class="practice-no">Práctica&nbsp;${ctx.chapter}.${ctx.practiceNo}</span>${marker(3, `Práctica ${ctx.chapter}.${ctx.practiceNo}: ${t.title}`)}
    <h4><a class="practice-link" href="${SITE}#${id}">${esc(t.title)}<span class="open-sim">abrir en el simulador</span></a></h4>
    <div class="source">Libro: pp. ${esc(t.source.pages)}${esc(fig)} · Grupos: ${groups}</div></div>
  <p class="lead">${esc(t.summary)}</p></div>
  ${extra ? md(extra) : ''}
  ${keepWithFirst('<h5>Paso a paso</h5>', 'steps', steps.map((s) => `<li>${s}</li>`))}
  <div class="qa"><div class="q"><span class="q-tag">Antes de iniciar</span> ${esc(q?.predict ?? '')}</div>${answerBox(f.answers.antes, tutor)}</div>
  <div class="expected"><strong>Qué debería observar.</strong> ${esc(t.expected)}</div>
  ${shot}
  ${reading(id)}
  <div class="qa"><div class="q"><span class="q-tag">Después de ver los resultados</span> ${esc(q?.reflect ?? '')}</div>${answerBox(f.answers.despues, tutor)}</div>
  <div class="qa"><div class="q"><span class="q-tag">Para probar</span> ${esc(q?.tryIt ?? '')}</div>${answerBox(f.answers.probar, tutor)}</div>
</section>`;
}

/** How to read the result charts and what to compare in the book's figure. */
function reading(id) {
  const r = READINGS[id];
  if (!r) return '';
  return `<div class="box reading"><div class="box-title">Cómo leer la gráfica</div><p>${inline(r.read)}</p><p><strong>Compárala con el libro.</strong> ${inline(r.book)}</p></div>`;
}

/**
 * A heading and a list whose first item can never be split across pages: the
 * heading and item 1 go in an unbreakable block, the rest continue the
 * numbering in a second list.
 */
function keepWithFirst(heading, cls, items) {
  const [first, ...rest] = items;
  return `<div class="keep">${heading}<ol class="${cls}">${first ?? ''}</ol></div>${rest.length ? `<ol class="${cls} cont" start="2">${rest.join('')}</ol>` : ''}`;
}

function review(body, tutor, title = 'Preguntas de repaso') {
  // "? question" starts an item; "= answer" lines belong to the last item.
  const items = [];
  for (const line of body.split('\n')) {
    if (line.startsWith('?')) items.push({ q: line.slice(1).trim(), a: '' });
    else if (line.startsWith('=') && items.length) items[items.length - 1].a += (items[items.length - 1].a ? ' ' : '') + line.slice(1).trim();
    else if (line.trim() && items.length) {
      const last = items[items.length - 1];
      if (last.a) last.a += ' ' + line.trim();
      else last.q += ' ' + line.trim();
    }
  }
  return `<section class="review">${keepWithFirst(`<h3>${esc(title)}</h3>`, 'review-list', items.map((it) => `<li><div class="q">${inline(it.q)}</div>${answerBox(it.a, tutor)}</li>`))}</section>`;
}

function renderBlock(tok, ctx, tutor) {
  const { kind, args, body } = tok;
  switch (kind) {
    case 'objetivos':
      return `<div class="box goals"><div class="box-title">En este capítulo aprenderá a…</div>${md(body)}</div>`;
    case 'concepto': {
      const [term, page] = args.split('|').map((s) => s.trim());
      const m = term.match(/^(.*?)\s*\((.*)\)$/);
      const es = m ? m[1] : term;
      const en = m ? m[2] : '';
      if (!glossary.has(es.toLowerCase())) glossary.set(es.toLowerCase(), { es, en, page: page ?? '', def: body.trim(), chapter: ctx.chapter });
      return `<div class="concept"><div class="concept-term">${inline(es)}${en ? ` <span class="en">(${inline(en)})</span>` : ''}${page ? ` <span class="pp">${esc(page)}</span>` : ''}</div>${md(body)}</div>`;
    }
    case 'teoria':
      return `<div class="box theory"><div class="box-title">Teoría · ${inline(args)}</div>${md(body)}</div>`;
    case 'libro':
      return `<div class="book-ref"><span class="book-tag">En el libro</span> ${inline(args)} ${body.trim() ? inline(body.trim().replace(/\n/g, ' ')) : ''}</div>`;
    case 'simulador':
      return `<div class="box sim"><div class="box-title">En el simulador</div>${md(body)}</div>`;
    case 'ejemplo':
      return `<div class="box example"><div class="box-title">Ejemplo${args ? ` · ${inline(args)}` : ''}</div>${md(body)}</div>`;
    case 'figura': {
      const [file, caption] = args.split('|').map((s) => s.trim());
      const path = file.startsWith('captura:') ? join(SHOTS, file.slice(8)) : join(GUIA, 'figuras', file);
      if (!existsSync(path)) console.warn(`Falta la figura ${path}`);
      return `<figure class="${file.startsWith('captura:') ? 'shot' : 'diagram'}"><img src="${pathToFileURL(path).href}" alt=""><figcaption>${inline(caption ?? '')}</figcaption></figure>`;
    }
    case 'practica':
      return practice(args, body, ctx, tutor);
    case 'revisita': {
      const t = templateById.get(args);
      if (!t || !practiceNumbers.has(args)) throw new Error(`:::revisita ${args}: la práctica no apareció antes`);
      ctx.used.add(args);
      return `<div class="box sim revisit"><div class="box-title"><a class="xref" href="#prac-${args}">Vuelve a la práctica ${practiceNumbers.get(args)} · ${esc(t.title)}</a></div>${md(body)}</div>`;
    }
    case 'repaso':
      return review(body, tutor, args || 'Preguntas de repaso');
    case 'solotutor':
      return tutor ? `<div class="box tutor-note"><div class="box-title">Nota para el tutor</div>${md(body)}</div>` : '';
    default:
      throw new Error(`Bloque desconocido :::${kind}`);
  }
}

function renderTokens(tokens, ctx, tutor) {
  const html = [];
  for (const tok of tokens) {
    if (tok.type === 'block') html.push(renderBlock(tok, ctx, tutor));
    else if (tok.type === 'heading') {
      const pages = tok.pages ? ` <span class="pp">pp. ${esc(tok.pages)}</span>` : '';
      const mk = tok.level === 2 ? marker(2, tok.text) : '';
      html.push(`<h${tok.level + 1}>${mk}${inline(tok.text)}${pages}</h${tok.level + 1}>`);
    } else html.push(renderSimple([tok]));
  }
  return html.join('\n');
}

// ---------------------------------------------------------------- document
function buildHtml(tutor, pageMap) {
  finalPass = Boolean(pageMap);
  glossary.clear();
  practiceNumbers.clear();
  toc.length = 0;
  markerCount = 0;
  const files = readdirSync(join(GUIA, 'contenido')).filter((f) => f.endsWith('.md')).sort();
  const parts = [];
  const missing = [];
  for (const file of files) {
    const { fm, tokens } = readContent(file);
    if (fm.capitulo) {
      const n = Number(fm.capitulo);
      const ch = CHAPTERS.find((c) => c.number === n);
      const ctx = { chapter: n, practiceNo: 0, used: new Set() };
      // The chapter's own entry goes into the table of contents before its sections.
      const chapterMarker = marker(1, `Capítulo ${n}. ${ch.title}`);
      const body = renderTokens(tokens, ctx, tutor);
      const all = TEMPLATES.filter((t) => placement.get(t.id)?.chapter.number === n).map((t) => t.id);
      const left = all.filter((id) => !ctx.used.has(id));
      if (left.length) missing.push(`cap. ${n}: ${left.join(', ')}`);
      parts.push(`<article class="chapter" id="cap-${n}">
  <header class="chapter-open">${chapterMarker}
    <div class="chapter-kicker">Capítulo ${n} · pp. ${esc(ch.pages)}</div>
    <h1>${esc(ch.title)}</h1>
    <div class="chapter-en">${esc(fm.titulo_en ?? '')}</div>
  </header>
  ${crossLinks(body)}
</article>`);
    } else {
      const ctx = { chapter: 0, practiceNo: 0, used: new Set() };
      const title = fm.titulo ?? '';
      parts.push(`<article class="front">${title ? `<h1>${marker(1, title)}${esc(title)}</h1>` : ''}${crossLinks(renderTokens(tokens, ctx, tutor))}</article>`);
    }
  }
  if (missing.length) console.warn('Prácticas sin incluir en la guía:\n  ' + missing.join('\n  '));

  const glossaryHtml = `<article class="glossary"><h1>${marker(1, 'Glosario')}Glosario</h1>
  <p class="lead">Los términos están en español, con el término original del libro entre paréntesis y la página donde el libro lo define.</p>
  <dl>${[...glossary.values()]
    .sort((a, b) => a.es.localeCompare(b.es, 'es'))
    .map((g) => `<div class="gl"><dt>${inline(g.es)}${g.en ? ` <span class="en">(${inline(g.en)})</span>` : ''} <span class="pp">${esc(g.page)}</span></dt><dd>${md(g.def)}</dd></div>`)
    .join('')}</dl></article>`;

  const tocHtml = `<nav class="toc"><h1>Contenido</h1><ol>${toc
    .filter((e) => e.level <= 2)
    .map((e) => `<li class="l${e.level}"><a href="#${e.marker}"><span class="t">${esc(e.text)}</span><span class="dots"></span><span class="n">${pageMap?.get(e.marker) ?? '00'}</span></a></li>`)
    .join('')}</ol></nav>`;

  const version = tutor ? 'Versión para el tutor, con respuestas' : 'Versión para el estudiante';
  const logo = pathToFileURL(join(ROOT, 'src/assets/samay.svg')).href;
  const css = readFileSync(join(GUIA, 'estilos.css'), 'utf8').replaceAll('../src/assets/', pathToFileURL(join(ROOT, 'src/assets')).href + '/');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Guía de estudio · ${version}</title><style>${css}</style></head>
<body class="${tutor ? 'tutor' : 'student'}">
<section class="cover">
  <img class="cover-logo" src="${logo}" alt="">
  <div class="cover-brand">Samay · Psicología integral</div>
  <h1>Guía de estudio</h1>
  <div class="cover-sub">Aprendizaje y conducta: una síntesis contemporánea<br><span>Bouton, M. E. (2016). <em>Learning and Behavior: A Contemporary Synthesis</em> (2.ª ed.)</span></div>
  <div class="cover-sim">con el Simulador de análisis experimental de la conducta</div>
  <div class="cover-version">${version}</div>
</section>
${tocHtml}
${parts.join('\n')}
${glossaryHtml}
</body></html>`;
}

async function toPdf(html, file) {
  const htmlFile = join(BUILD, basename(file).replace(/\.pdf$/, '.html'));
  writeFileSync(htmlFile, html);
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const pdf = join(file.startsWith('/') ? '' : BUILD, file);
  await page.pdf({
    path: pdf,
    format: 'A4',
    printBackground: true,
    outline: true, // PDF bookmarks from the headings
    tagged: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;font:8px Helvetica,Arial,sans-serif;color:#5b5d78;padding:0 14mm;display:flex;justify-content:space-between"><span>Guía de estudio · Bouton (2016) · Samay</span><span class="pageNumber"></span></div>',
    margin: { top: '16mm', bottom: '16mm', left: '0', right: '0' },
  });
  await browser.close();
  return pdf;
}

/** Page of each TOC marker, read back from a first rendering. */
function readMarkers(pdf) {
  const text = execFileSync('pdftotext', ['-layout', pdf, '-'], { maxBuffer: 1 << 28 }).toString();
  const map = new Map();
  text.split('\f').forEach((pageText, i) => {
    for (const m of pageText.matchAll(/ZZT\d{3}ZZ/g)) if (!map.has(m[0])) map.set(m[0], i + 1);
  });
  return map;
}

for (const tutor of [false, true]) {
  const name = tutor ? 'guia-estudio-bouton-tutor.pdf' : 'guia-estudio-bouton-estudiante.pdf';
  const first = await toPdf(buildHtml(tutor, null), `borrador-${name}`);
  const pages = readMarkers(first);
  const finalPdf = await toPdf(buildHtml(tutor, pages), join(OUT, name));
  try {
    execFileSync('python3', [join(GUIA, 'arreglar-marcadores.py'), finalPdf], { stdio: 'inherit' });
  } catch {
    console.warn('No se pudieron corregir los marcadores (requiere python3 con pikepdf).');
  }
  console.log(`${finalPdf}: ${execFileSync('pdfinfo', [finalPdf]).toString().match(/Pages:\s+(\d+)/)?.[1]} páginas`);
}
