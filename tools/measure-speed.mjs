// Measures how fast the published game loads, with Lighthouse and the Chrome already
// installed on the machine, and compares the result with the limits below.
//
//   node tools/measure-speed.mjs https://example.github.io/ortoaventura/
//
// Lighthouse loads the page as a mid-range phone on a slow 4G connection would. One run
// varies with the machine it runs on, so the page is loaded several times and the middle
// value of each measurement is kept. Prints a table, adds it to the workflow run's summary
// page when there is one, and exits with an error if a limit is exceeded.
import { execFile } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const RUNS = 3;

// What "still fast" means. The limits are for the machines GitHub runs this on, which are
// slower than a laptop: the same site that shows its main content in 1.1 s from a laptop
// took 2.7 s there. So that limit is Google's boundary for a slow page (4 s), not the one
// for a good page (2.5 s). The download limit is about a third above the size on the day
// this was written (360 KB).
const LIMITS = [
  { id: 'score', label: 'Lighthouse performance score', unit: '/ 100', min: 90 },
  { id: 'lcp', label: 'Main content visible', unit: 's', max: 4 },
  { id: 'tbt', label: 'Time the page does not respond', unit: 'ms', max: 200 },
  { id: 'bytes', label: 'Download size of the first visit', unit: 'KB', max: 480 },
];
// Shown for information, with no limit.
const EXTRAS = [
  { id: 'fcp', label: 'First content visible', unit: 's' },
  { id: 'server', label: 'Server answers the page request in', unit: 'ms' },
  { id: 'requests', label: 'Files requested', unit: '' },
];

const url = process.argv[2];
if (!url) {
  console.error('Usage: node tools/measure-speed.mjs <address of the published game>');
  process.exit(2);
}

const lighthouse = fileURLToPath(new URL('../node_modules/.bin/lighthouse', import.meta.url));
const workDir = mkdtempSync(join(tmpdir(), 'measure-speed-'));

async function loadOnce(run) {
  const report = join(workDir, `run-${run}.json`);
  await promisify(execFile)(
    lighthouse,
    [
      url,
      '--only-categories=performance',
      '--output=json',
      `--output-path=${report}`,
      '--quiet',
      // --no-sandbox: the hosted runners do not allow Chrome's sandbox.
      '--chrome-flags=--headless=new --no-sandbox',
    ],
    { maxBuffer: 16 * 1024 * 1024 },
  );
  const { audits, categories, runtimeError } = JSON.parse(readFileSync(report, 'utf8'));
  if (runtimeError) throw new Error(`Lighthouse could not load the page: ${runtimeError.message}`);
  return {
    score: categories.performance.score * 100,
    lcp: audits['largest-contentful-paint'].numericValue / 1000,
    fcp: audits['first-contentful-paint'].numericValue / 1000,
    tbt: audits['total-blocking-time'].numericValue,
    bytes: audits['total-byte-weight'].numericValue / 1024,
    server: audits['server-response-time'].numericValue,
    requests: audits['network-requests'].details.items.length,
  };
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const show = (value, unit) =>
  `${unit === 's' ? value.toFixed(1) : Math.round(value)}${unit ? ` ${unit}` : ''}`;

const runs = [];
try {
  for (let run = 1; run <= RUNS; run += 1) runs.push(await loadOnce(run));
} finally {
  rmSync(workDir, { recursive: true, force: true });
}

const result = Object.fromEntries(Object.keys(runs[0]).map((id) => [id, median(runs.map((r) => r[id]))]));

const rows = [];
const exceeded = [];
for (const { id, label, unit, min, max } of LIMITS) {
  const ok = min === undefined ? result[id] <= max : result[id] >= min;
  const limit = min === undefined ? `at most ${show(max, unit)}` : `at least ${show(min, unit)}`;
  if (!ok) exceeded.push(`${label}: ${show(result[id], unit)} (limit: ${limit})`);
  rows.push(`| ${label} | ${show(result[id], unit)} | ${limit} | ${ok ? 'OK' : 'Over the limit'} |`);
}
for (const { id, label, unit } of EXTRAS) rows.push(`| ${label} | ${show(result[id], unit)} | | |`);

const summary = [
  '## How fast the game loads',
  '',
  `${url}, as a mid-range phone on slow 4G, middle value of ${RUNS} loads.`,
  '',
  '| Measurement | Result | Limit | |',
  '| --- | --- | --- | --- |',
  ...rows,
  '',
].join('\n');

console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);

if (exceeded.length > 0) {
  console.error(`The game loads more slowly than it should:\n- ${exceeded.join('\n- ')}`);
  process.exit(1);
}
