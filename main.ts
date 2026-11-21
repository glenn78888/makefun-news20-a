// The entry: it writes the picture that sums up the news of Friday 20 November 2026.
//
// The picture is the newspaper front page built in news.html and rendered to entry.png by
// tools/render.mjs. It ships in this repository, so this program has nothing to draw, nothing to
// fetch and nothing to install: it copies the file to the output directory. Both runs write the
// same bytes, and the copy is checked against the file in the repository before the program
// finishes.
//
// Outside the grader's container MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('./entry.png', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const target = join(outputDir, 'entry.png');

mkdirSync(outputDir, { recursive: true });

// The same bytes, written from memory: the two runs of the program have to produce the same file.
const shipped = readFileSync(source);
writeFileSync(target, shipped);

const written = readFileSync(target);
if (!shipped.equals(written)) {
  throw new Error(`the entry.png written to ${target} differs from the one in the repository`);
}
