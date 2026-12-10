#!/usr/bin/env node
// Generates six dreamy placeholder "photo" textures with ffmpeg lavfi sources.
// No network, no external images, no fonts (geq + drawbox only).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'public', 'photos');
const SIZE = 512;
const MIN_BYTES = 5 * 1024;
const FORCE = process.argv.includes('--force');

// Each recipe is a gradient palette plus a soft "light source" motif so the
// output reads as a warm out-of-focus snapshot rather than a flat colour.
const PHOTOS = [
  {
    name: 'photo-1.jpg',
    colors: ['0xffe9a8', '0xffb347', '0xf7797d', '0x7b3fa0'],
    seed: 11,
    glow: { x: 300, y: 190, radius: 9000, r: 46, g: 34, b: 16 },
    boxes: [{ x: 64, y: 330, w: 384, h: 110, color: 'white@0.07' }],
  },
  {
    name: 'photo-2.jpg',
    colors: ['0xffdde1', '0xf7a8b8', '0xd96b8a', '0x5b2a6b'],
    seed: 23,
    glow: { x: 210, y: 240, radius: 12000, r: 40, g: 22, b: 30 },
    boxes: [{ x: 176, y: 96, w: 160, h: 320, color: 'white@0.06' }],
  },
  {
    name: 'photo-3.jpg',
    colors: ['0xc9f7f0', '0x6fd6c8', '0x2a9d9b', '0x134e5e'],
    seed: 37,
    glow: { x: 256, y: 150, radius: 10000, r: 30, g: 42, b: 40 },
    boxes: [
      { x: 96, y: 300, w: 320, h: 96, color: 'white@0.06' },
      { x: 150, y: 360, w: 212, h: 60, color: 'black@0.05' },
    ],
  },
  {
    name: 'photo-4.jpg',
    colors: ['0xe9d8ff', '0xb08cff', '0x7a4fd6', '0x2b1a5c'],
    seed: 53,
    glow: { x: 330, y: 300, radius: 11000, r: 36, g: 28, b: 50 },
    boxes: [{ x: 96, y: 96, w: 320, h: 320, color: 'white@0.05' }],
  },
  {
    name: 'photo-5.jpg',
    colors: ['0xfff1c9', '0xffc56b', '0xf08a3c', '0x8c3b1a'],
    seed: 71,
    glow: { x: 170, y: 170, radius: 8500, r: 50, g: 36, b: 12 },
    boxes: [
      { x: 60, y: 250, w: 392, h: 70, color: 'white@0.07' },
      { x: 120, y: 330, w: 272, h: 46, color: 'black@0.05' },
    ],
  },
  {
    name: 'photo-6.jpg',
    colors: ['0xf2f8ff', '0xbcd9ff', '0x7fa9e8', '0x2c4a7c'],
    seed: 89,
    glow: { x: 256, y: 120, radius: 13000, r: 34, g: 38, b: 48 },
    boxes: [{ x: 70, y: 360, w: 372, h: 84, color: 'white@0.09' }],
  },
];

function hasFfmpeg() {
  const probe = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  return !probe.error && probe.status === 0;
}

function gradientSource(photo) {
  return (
    `gradients=s=${SIZE}x${SIZE}` +
    `:c0=${photo.colors[0]}:c1=${photo.colors[1]}:c2=${photo.colors[2]}:c3=${photo.colors[3]}` +
    ':x0=0:y0=0:x1=512:y1=512:nb_colors=4' +
    `:seed=${photo.seed}:duration=1`
  );
}

function glowFilter(glow) {
  const falloff = `exp(-((X-${glow.x})*(X-${glow.x})+(Y-${glow.y})*(Y-${glow.y}))/${glow.radius})`;
  return (
    `geq=r='clip(r(X,Y)+${glow.r}*${falloff},0,255)'` +
    `:g='clip(g(X,Y)+${glow.g}*${falloff},0,255)'` +
    `:b='clip(b(X,Y)+${glow.b}*${falloff},0,255)'`
  );
}

function boxFilters(boxes) {
  return boxes
    .map((box) => `drawbox=x=${box.x}:y=${box.y}:w=${box.w}:h=${box.h}:color=${box.color}:t=fill`)
    .join(',');
}

function buildArgs(photo, outPath, withGlow) {
  const chain = [boxFilters(photo.boxes), 'gblur=sigma=18'];
  if (withGlow) chain.push(glowFilter(photo.glow));
  chain.push('noise=alls=10:allf=t', 'vignette=PI/5');
  return [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'lavfi',
    '-i',
    gradientSource(photo),
    '-vf',
    chain.join(','),
    '-frames:v',
    '1',
    '-q:v',
    '3',
    outPath,
  ];
}

function run(args) {
  const result = spawnSync('ffmpeg', args, { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error((result.stderr || '').trim().split('\n').slice(-1)[0] || `ffmpeg exited ${result.status}`);
  }
}

function main() {
  if (!hasFfmpeg()) {
    console.warn('photos: ffmpeg not found on PATH — skipping placeholder photo generation');
    return;
  }

  mkdirSync(OUT_DIR, { recursive: true });

  for (const photo of PHOTOS) {
    const outPath = path.join(OUT_DIR, photo.name);
    try {
      if (!FORCE && existsSync(outPath) && statSync(outPath).size > MIN_BYTES) {
        console.log(`photos: skipped ${photo.name.replace(/\.jpg$/, '')}`);
        continue;
      }
      try {
        run(buildArgs(photo, outPath, true));
      } catch (glowError) {
        console.warn(
          `photos: geq variant failed for ${photo.name} (${glowError instanceof Error ? glowError.message : String(glowError)}) — retrying without geq`,
        );
        run(buildArgs(photo, outPath, false));
      }
      const bytes = statSync(outPath).size;
      console.log(`photos: wrote public/photos/${photo.name} (${Math.round(bytes / 1024)} KB)`);
      if (bytes <= MIN_BYTES) {
        console.warn(`photos: ${photo.name} is smaller than ${MIN_BYTES / 1024} KB`);
      }
    } catch (error) {
      console.warn(`photos: failed to generate ${photo.name} — ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

try {
  main();
} catch (error) {
  console.warn(`photos: unexpected failure — ${error instanceof Error ? error.message : String(error)}`);
}

process.exit(0);
