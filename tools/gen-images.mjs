// Generates the illustrations for the 20 November 2026 news image with MiniMax's image-01 model.
//
//   MINIMAX_API_KEY=... node tools/gen-images.mjs
//
// The key is read from the environment only. It is never printed, echoed or written to disk:
// the script logs the HTTP status code and the API's base_resp object, nothing else.
//
// Each illustration is a scene, a place or an object that stands for the story it accompanies.
// No real person is depicted and no recognisable face is generated, no image imitates a press
// photograph, and no picture carries text, lettering or a logo: every word on the final page is
// drawn by the HTML/CSS layout in news.html.

import { mkdirSync, writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const API_URL = 'https://api.minimax.io/v1/image_generation';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW_DIR = join(ROOT, 'assets', 'raw');
const OUT_DIR = join(ROOT, 'assets');

const apiKey = process.env.MINIMAX_API_KEY;
if (!apiKey) {
  console.error('MINIMAX_API_KEY is not set; nothing to do.');
  process.exit(1);
}

// The look we want: a real camera, 35mm film grain, natural light, slightly imperfect framing.
const LOOK =
  'shot on 35mm film, visible grain, natural available light, imperfect off-centre composition, ' +
  'muted realistic colour, no plastic sheen, no over-smoothed skin, no digital look';

// Scenes only: no identifiable people, no press-photo imitation, no text, no logos.
const IMAGES = [
  {
    name: 'strike',
    aspect: '3:2',
    prompt:
      'Dark night over a dense city seen from a rooftop: rows of black apartment blocks below, ' +
      'several separate thin bright trails of tracer fire crossing the smoky night sky in ' +
      'different directions, lit windows in the buildings. No lightning, no single bolt, no flash, ' +
      'no sunrise, no sun on the horizon. Empty streets, nobody in sight. No text, no lettering, ' +
      'no logos. ' + LOOK,
  },
  {
    name: 'tankers',
    aspect: '16:9',
    prompt:
      'A large crude-oil tanker seen far off on a grey choppy sea under a low overcast sky, a small ' +
      'grey naval vessel as a distant silhouette near the horizon, no flags, no markings. Nobody on ' +
      'deck. No text, no lettering, no logos. ' + LOOK,
  },
  {
    name: 'summit',
    aspect: '16:9',
    prompt:
      'An empty formal conference hall at dusk: a long polished wooden table, three high-backed ' +
      'chairs, water glasses and paper pads, a tall window with a distant city skyline. No people, ' +
      'no flags, no emblems, no text, no lettering, no logos. ' + LOOK,
  },
  {
    name: 'gaza',
    aspect: '16:9',
    prompt:
      'A concrete separation wall and coils of wire under a dusty dusk sky, the silhouette of an ' +
      'armoured tank on a rubble-strewn street, damaged apartment facades behind. No people, no ' +
      'uniforms, no flags, no text, no lettering, no logos. ' + LOOK,
  },
  {
    name: 'tents',
    aspect: '16:9',
    prompt:
      'Rows of white aid tents and plastic shelters stretching across dry scrubland at sunrise, dust ' +
      'haze, distant hills, a track of tyre marks in the dirt. No people, no text, no lettering, no ' +
      'logos. ' + LOOK,
  },
  {
    name: 'harbour',
    aspect: '16:9',
    prompt:
      'A wide night view of a modern East Asian harbour skyline, container cranes and tower lights ' +
      'reflected in black water, soft bokeh, unreadable abstract signage. No people, no text, no ' +
      'lettering, no logos. ' + LOOK,
  },
  {
    name: 'flood',
    aspect: '16:9',
    prompt:
      'A flooded suburban street at grey dusk, cars standing half submerged in brown floodwater, a ' +
      'submerged bus shelter and bare tree branches, a house with water up to its door. No people, ' +
      'no text, no lettering, no logos. ' + LOOK,
  },
  {
    name: 'tennis',
    aspect: '16:9',
    prompt:
      'An empty outdoor tennis stadium at night under bright floodlights, a green hard court, rows ' +
      'of empty blue seats, long shadows. No players, no crowd, no text, no lettering, no logos. ' +
      + LOOK,
  },
];

mkdirSync(RAW_DIR, { recursive: true });
mkdirSync(OUT_DIR, { recursive: true });

async function generate(spec) {
  const rawPath = join(RAW_DIR, `${spec.name}.png`);
  const body = {
    model: 'image-01',
    prompt: spec.prompt,
    response_format: 'base64',
    n: 1,
    aspect_ratio: spec.aspect,
    prompt_optimizer: false,
  };

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  const status = res.status;
  const text = await res.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    payload = { base_resp: { status_msg: 'response was not JSON' } };
  }

  console.log(`${spec.name}: http ${status} base_resp ${JSON.stringify(payload.base_resp)}`);

  if (status !== 200) return false;

  const b64 = payload?.data?.image_base64?.[0];
  if (!b64) {
    console.log(`${spec.name}: no image in the response, skipped`);
    return false;
  }

  writeFileSync(rawPath, Buffer.from(b64, 'base64'));

  // Compress to a web-sized JPEG: the cards are printed at a few hundred pixels wide, and the
  // page has to stay well under the 1 MiB budget for the whole image.
  const outPath = join(OUT_DIR, `${spec.name}.jpg`);
  execFileSync('sips', [
    '-s', 'format', 'jpeg',
    '-s', 'formatOptions', '72',
    '-Z', '560',
    rawPath,
    '--out', outPath,
  ], { stdio: 'ignore' });
  unlinkSync(rawPath);

  const { statSync } = await import('node:fs');
  console.log(`${spec.name}: ${outPath} (${statSync(outPath).size} bytes)`);
  return true;
}

for (const spec of IMAGES) {
  if (existsSync(join(OUT_DIR, `${spec.name}.jpg`))) {
    console.log(`${spec.name}: already present, skipped`);
    continue;
  }
  let ok = false;
  for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
    try {
      ok = await generate(spec);
    } catch (err) {
      console.log(`${spec.name}: attempt ${attempt} failed (${err.message})`);
    }
    if (!ok) await new Promise((r) => setTimeout(r, 3000 * attempt));
  }
  if (!ok) console.log(`${spec.name}: GAVE UP`);
}
