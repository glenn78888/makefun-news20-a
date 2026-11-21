// Renders news.html into the 1024 x 1024 entry.png with Chrome in headless mode.
//
//   node tools/render.mjs
//
// Nothing is installed: it drives the Chrome that is already on the machine, takes the
// screenshot, and if the PNG is over the 1 MiB the gate allows it re-encodes the image as a
// JPEG (the name stays entry.png; the file is told apart by its first bytes) and then copies
// the result to out/entry.png so the program can be run straight from the repository.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync, renameSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const HTML = join(ROOT, 'news.html');
const ENTRY = join(ROOT, 'entry.png');
const OUT_DIR = join(ROOT, 'out');

const SIZE = 1024;
const MAX_BYTES = 1024 * 1024;

const CHROME_CANDIDATES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
];

const chrome = CHROME_CANDIDATES.find((p) => existsSync(p));
if (!chrome) {
  console.error('No Chrome or Chromium found on this machine.');
  process.exit(1);
}

function sips(args) {
  return execFileSync('sips', args, { encoding: 'utf8' });
}

function dimensions(file) {
  const out = sips(['-g', 'pixelWidth', '-g', 'pixelHeight', file]);
  const w = Number(/pixelWidth:\s*(\d+)/.exec(out)?.[1] ?? 0);
  const h = Number(/pixelHeight:\s*(\d+)/.exec(out)?.[1] ?? 0);
  return { w, h };
}

const profile = join(tmpdir(), `makefun-chrome-${process.pid}`);
mkdirSync(profile, { recursive: true });

function shoot(flag) {
  rmSync(ENTRY, { force: true });
  execFileSync(chrome, [
    flag,
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--force-device-scale-factor=1',
    '--allow-file-access-from-files',
    `--user-data-dir=${profile}`,
    '--virtual-time-budget=8000',
    `--window-size=${SIZE},${SIZE}`,
    `--screenshot=${ENTRY}`,
    `file://${HTML}`,
  ], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 120000 });

  return existsSync(ENTRY) && statSync(ENTRY).size > 0;
}

let shot = false;
for (const flag of ['--headless=new', '--headless']) {
  try {
    shot = shoot(flag);
  } catch (err) {
    const detail = (err.stderr ? err.stderr.toString() : err.message).trim().split('\n').slice(-3).join(' ');
    console.error(`${flag} failed: ${detail}`);
  }
  if (shot) break;
}

rmSync(profile, { recursive: true, force: true });

if (!shot) {
  console.error('Chrome produced no screenshot.');
  process.exit(1);
}

let { w, h } = dimensions(ENTRY);
console.log(`rendered ${w} x ${h}, ${statSync(ENTRY).size} bytes`);

if (w !== SIZE || h !== SIZE) {
  sips(['-z', String(SIZE), String(SIZE), ENTRY, '--out', ENTRY]);
  ({ w, h } = dimensions(ENTRY));
  console.log(`resized to ${w} x ${h}`);
}

if (statSync(ENTRY).size > MAX_BYTES) {
  const jpeg = join(ROOT, 'out', 'entry.jpg');
  mkdirSync(OUT_DIR, { recursive: true });
  sips(['-s', 'format', 'jpeg', '-s', 'formatOptions', '88', ENTRY, '--out', jpeg]);
  renameSync(jpeg, ENTRY);
  console.log(`re-encoded as JPEG, ${statSync(ENTRY).size} bytes`);
}

mkdirSync(OUT_DIR, { recursive: true });
copyFileSync(ENTRY, join(OUT_DIR, 'entry.png'));

const bytes = statSync(ENTRY).size;
console.log(`entry.png: ${w} x ${h}, ${bytes} bytes (limit ${MAX_BYTES})`);
if (bytes > MAX_BYTES) {
  console.error('Still over the limit.');
  process.exit(1);
}
