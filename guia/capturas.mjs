#!/usr/bin/env node
/**
 * One screenshot per experiment for the study guide (guia/.capturas/<id>.jpg),
 * taken from the built simulator (run `npm run build` first) with seed 1:
 * the "Comparación de grupos" tab when the experiment has one, otherwise the
 * charts of the first groups.
 *
 * Usage: node guia/capturas.mjs [id ...]
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const OUT = process.env.CAPTURAS_OUT ?? join(ROOT, 'guia', '.capturas');
mkdirSync(OUT, { recursive: true });
if (!existsSync(join(DIST, 'index.html'))) throw new Error('Falta dist/: ejecute npm run build');

// Experiments whose guide picture shows the charts of each group, cropped to the
// plots (reviewed chapter by chapter with the author of the guide).
const CHART_SHOTS = new Set(['supresion-condicionada']);

// Experiments without a comparison tab whose charts do not fit in one picture: keep
// only the ones that match the book, so that no chart or legend is cut in half.
const KEEP_CHARTS = {
  'castigo-dos-palancas': /en cada palanca/,
  'devaluacion-reforzador': /en cada palanca/,
  'ondansetron-devaluacion': /en cada palanca/,
  'discriminacion-luz': /Registro acumulativo|fig\. 7\.5/,
  'sustitutos-complementos': /./,
  'evitacion-senalada': /./,
  'habituacion-orientacion': /./,
};
// One animal is too noisy for the figure to show: take these with 30 subjects per group.
const THIRTY = new Set(['radial-codigo']);
const MAX_HEIGHT = 1000;

const ids = process.argv.slice(2).length
  ? process.argv.slice(2)
  : [...readFileSync(join(ROOT, 'src/engine/templates.ts'), 'utf8').matchAll(/^\s+id: '([a-z0-9-]+)'/gm)].map((m) => m[1]);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  let p = join(DIST, decodeURIComponent(req.url.split('?')[0]));
  if (p.endsWith('/')) p += 'index.html';
  if (!p.startsWith(DIST) || !existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' });
  res.end(readFileSync(p));
}).listen(0);
const url = `http://localhost:${server.address().port}/`;

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1180, height: 900 }, deviceScaleFactor: 1.6 });
await page.goto(url);
await page.evaluate(() => localStorage.setItem('simulador-conducta/guia-vista', '1'));
await page.reload();

// Views of the interface for the guide's introduction.
if (!process.argv.slice(2).length) {
  await page.evaluate(() => { location.hash = 'supresion-condicionada'; });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(OUT, 'tour-indice.jpg'), type: 'jpeg', quality: 80 });
  await page.locator('[data-speed="10"]:visible').click();
  await page.locator('#play').click();
  await page.waitForTimeout(9000);
  await page.locator('#play').click();
  await page.locator('#groups').screenshot({ path: join(OUT, 'tour-caja.jpg'), type: 'jpeg', quality: 80 });
  await page.locator('#reset').click();

  // Thirty subjects per group: the group charts with every animal's line.
  await page.evaluate(() => { location.hash = 'supresion-condicionada'; });
  await page.waitForTimeout(500);
  await page.locator('button[data-subjects="30"]:visible').click();
  await page.waitForTimeout(300);
  await page.locator('#end').click();
  await page.waitForFunction(() => document.querySelector('#play')?.textContent?.includes('Iniciar') || document.querySelector('#play')?.disabled, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await page.locator('[role=tab][data-tab="graficas"]').click();
  await page.locator('button[data-overlay="animals"]').click();
  await page.waitForTimeout(600);
  {
    const b = await groupsBox();
    await page.screenshot({ path: join(OUT, 'tour-30-sujetos.jpg'), type: 'jpeg', quality: 80, fullPage: true, clip: { x: b.x, y: b.y, width: b.width, height: Math.min(b.height, 760) } });
  }
  await page.locator('button[data-overlay="animals"]').click();
  await page.locator('button[data-subjects="1"]:visible').click();
  await page.locator('#reset').click();

  // The Manual Lab, for its guide chapter: complete the first phase with the steps'
  // button, then keep the header, the clock, the box, the controls and the steps.
  for (const [id, until] of [['bloqueo-kamin', '.manual-grid'], ['discriminacion-luz', '.manual-grid']]) {
    await page.evaluate((x) => { location.hash = `laboratorio-manual/${x}`; }, id);
    await page.waitForTimeout(800);
    await page.locator('#manual button', { hasText: 'Completar la fase por mí' }).first().click();
    await page.waitForTimeout(2500);
    const clip = await page.evaluate((sel) => {
      const top = document.querySelector('#manual .manual-header').getBoundingClientRect();
      const bottom = document.querySelector(`#manual ${sel}`).getBoundingClientRect();
      return { x: top.left + scrollX, y: top.top + scrollY, width: top.width, height: bottom.bottom - top.top };
    }, until);
    await page.screenshot({ path: join(OUT, `lab-manual-${id === 'bloqueo-kamin' ? 'bloqueo' : 'discriminacion'}.jpg`), type: 'jpeg', quality: 80, fullPage: true, clip });
  }
}

/** Box of the group cards in page coordinates (boundingBox() is relative to the scrolled viewport). */
async function groupsBox() {
  return page.evaluate(() => {
    const r = document.querySelector('#groups').getBoundingClientRect();
    return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height };
  });
}

for (const id of ids) {
  await page.evaluate((x) => { location.hash = x; }, id);
  await page.waitForTimeout(300);
  if (THIRTY.has(id)) {
    await page.locator('button[data-subjects="30"]:visible').click();
    await page.waitForTimeout(300);
  }
  const comparison = page.locator('[role=tab][data-tab="comparacion"]');
  if (id === 'moldeamiento') {
    await page.locator('[role=tab][data-tab="caja"]').click();
    await page.locator('[data-speed="10"]:visible').click();
    await page.locator('#play').click();
    const give = page.getByRole('button', { name: /Dar bolita/ });
    for (let i = 0; i < 16; i++) { await page.waitForTimeout(500); await give.click(); }
    await page.waitForTimeout(4000);
    await page.locator('#play').click();
  } else {
    await page.locator('#end').click();
    await page.waitForFunction(() => document.querySelector('#play')?.textContent?.includes('Iniciar') || document.querySelector('#play')?.disabled, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(700);
  }
  if (id === 'moldeamiento') { /* keep the box: the student's rat and the helper */ }
  else if (CHART_SHOTS.has(id)) {
    await page.locator('[role=tab][data-tab="graficas"]').click();
    await page.waitForTimeout(500);
    // Keep each group's name and its charts: hide the lamps, status and counters above them.
    await page.evaluate(() => {
      for (const g of document.querySelectorAll('#groups .group')) {
        for (const c of g.children) {
          if (c.tagName === 'H3' || c.tagName === 'CANVAS' && !c.classList.contains('box')) break;
          if (c.matches('.lamps, .status')) c.style.display = 'none';
        }
      }
    });
    await page.waitForTimeout(300);
    const b = await groupsBox();
    const clip = { x: b.x, y: b.y, width: b.width, height: Math.min(b.height, 760) };
    await page.screenshot({ path: join(OUT, `${id}.jpg`), type: 'jpeg', quality: 80, fullPage: true, clip });
    process.stdout.write(`\r${id}                         `);
    continue;
  }
  else if (await comparison.isVisible()) await comparison.click();
  else await page.locator('[role=tab][data-tab="graficas"]').click();
  if (KEEP_CHARTS[id]) {
    await page.evaluate((keep) => {
      const re = new RegExp(keep);
      for (const n of document.querySelectorAll('#groups .group > .lamps, #groups .group > .status')) n.style.display = 'none';
      for (const charts of document.querySelectorAll('#groups .charts')) {
        let on = true;
        for (const c of charts.children) {
          if (c.tagName === 'H3') on = re.test(c.textContent);
          if (!on) c.style.display = 'none';
        }
      }
    }, KEEP_CHARTS[id].source);
  }
  await page.waitForTimeout(500);
  const box = await groupsBox();
  if (box.height > MAX_HEIGHT) console.warn(`\n${id}: la captura sale cortada (${Math.round(box.height)} px)`);
  await page.screenshot({ path: join(OUT, `${id}.jpg`), type: 'jpeg', quality: 80, fullPage: true, clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, MAX_HEIGHT) } });
  if (THIRTY.has(id)) await page.locator('button[data-subjects="1"]:visible').click();
  process.stdout.write(`\r${id}                         `);
}
process.stdout.write('\n');
await browser.close();
server.close();
