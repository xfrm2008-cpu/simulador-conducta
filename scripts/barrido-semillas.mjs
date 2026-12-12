#!/usr/bin/env node
/**
 * Validity audit: runs the whole test suite N times, each with every random
 * seed shifted by a different offset (see test/setup/seedOffset.ts), and
 * reports how often each test fails. A robust qualitative result passes under
 * every offset; one that fails often depends on luck and needs attention.
 *
 * Usage: npm run barrido -- [runs=20]
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const runs = Number(process.argv[2] ?? 20);
const dir = mkdtempSync(join(tmpdir(), 'barrido-'));
const fails = new Map();
// Tests that check exact reproducibility of a given seed are meaningless here.
const skip = ['test/rng.test.ts'];

for (let i = 1; i <= runs; i++) {
  const offset = i * 7919;
  const out = join(dir, `run-${i}.json`);
  spawnSync('npx', ['vitest', 'run', '--reporter=json', `--outputFile=${out}`, ...skip.flatMap((f) => ['--exclude', f])], {
    env: { ...process.env, SEED_OFFSET: String(offset) },
    stdio: 'ignore',
  });
  const report = JSON.parse(readFileSync(out, 'utf8'));
  for (const file of report.testResults) {
    for (const t of file.assertionResults) {
      if (t.status !== 'failed') continue;
      const key = `${file.name.replace(/.*\/test\//, 'test/')} > ${t.fullName}`;
      fails.set(key, (fails.get(key) ?? 0) + 1);
    }
  }
  process.stdout.write(`\rpasada ${i}/${runs}`);
}
process.stdout.write('\n');
if (fails.size === 0) {
  console.log(`Todas las pruebas pasaron con las ${runs} semillas.`);
} else {
  console.log('Pruebas que fallaron con alguna semilla (fallos / pasadas):');
  for (const [k, n] of [...fails].sort((a, b) => b[1] - a[1])) console.log(`  ${n}/${runs}  ${k}`);
  process.exitCode = 1;
}
