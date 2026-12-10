#!/usr/bin/env node
// Idempotent asset bootstrap run before `vite dev` / `vite build`.
// Never fails the build: every step is guarded and the process always exits 0.
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  openSync,
  readSync,
  closeSync,
  rmSync,
  statSync,
} from 'node:fs';
import { open } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const WASM_SRC = path.join(ROOT, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const WASM_DEST = path.join(PUBLIC_DIR, 'mediapipe', 'wasm');
const MODEL_PATH = path.join(PUBLIC_DIR, 'mediapipe', 'hand_landmarker.task');
const MODEL_TEMP = `${MODEL_PATH}.part`;
const MODEL_MIN_BYTES = 1024 * 1024;
const MODEL_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const HEADER_SCAN_BYTES = 64;
const ATTEMPT_TIMEOUT_MS = 25_000;
const TOTAL_BUDGET_MS = 60_000;

const MODEL_URLS = [
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm/hand_landmarker.task',
  'https://huggingface.co/datasets/Xenova/mediapipe-models/resolve/main/hand_landmarker.task',
];

const MUSIC_FILES = ['merry-christmas.mp3', 'snowfall.mp3', 'box-music.mp3'];
const PHOTO_FILES = [
  'photo-1.jpg',
  'photo-2.jpg',
  'photo-3.jpg',
  'photo-4.jpg',
  'photo-5.jpg',
  'photo-6.jpg',
];

function sizeOf(target) {
  try {
    return statSync(target).size;
  } catch {
    return -1;
  }
}

function copyWasm() {
  if (!existsSync(WASM_SRC)) {
    console.warn(`assets: MediaPipe wasm source missing at ${WASM_SRC} — skipping`);
    return false;
  }
  mkdirSync(WASM_DEST, { recursive: true });
  for (const entry of readdirSync(WASM_SRC, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const from = path.join(WASM_SRC, entry.name);
    const to = path.join(WASM_DEST, entry.name);
    if (sizeOf(to) === sizeOf(from)) continue;
    try {
      copyFileSync(from, to);
    } catch (error) {
      console.warn(`assets: failed to copy ${entry.name} — ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return hasWasm();
}

function hasWasm() {
  try {
    return readdirSync(WASM_DEST).some((name) => name.endsWith('.wasm'));
  } catch {
    return false;
  }
}

async function downloadModel() {
  if (sizeOf(MODEL_PATH) > MODEL_MIN_BYTES) {
    if (isModelBundle(MODEL_PATH)) return true;
    console.warn('assets: existing hand-landmark model is not a valid bundle — re-downloading');
    rmSync(MODEL_PATH, { force: true });
  }

  const deadline = Date.now() + TOTAL_BUDGET_MS;
  for (const url of MODEL_URLS) {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        console.warn('assets: model download budget exhausted');
        return false;
      }
      try {
        const ok = await downloadAttempt(url, Math.min(ATTEMPT_TIMEOUT_MS, remaining));
        if (ok) return true;
      } catch (error) {
        console.warn(
          `assets: model download attempt ${attempt} failed for ${url} — ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      rmSync(MODEL_TEMP, { force: true });
    }
  }

  console.warn(
    `assets: could not fetch the hand-landmark model — drop it manually at ${MODEL_PATH} to enable gestures`,
  );
  return false;
}

async function downloadAttempt(url, timeoutMs) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (!response.body) throw new Error('empty response body');

  const handle = await open(MODEL_TEMP, 'w');
  let bytes = 0;
  try {
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        await handle.write(value);
        bytes += value.byteLength;
      }
    }
  } finally {
    await handle.close();
  }

  if (bytes <= MODEL_MIN_BYTES) {
    throw new Error(`download too small (${bytes} bytes)`);
  }
  if (!isModelBundle(MODEL_TEMP)) {
    throw new Error('downloaded file is not a model bundle (expected a zip archive)');
  }
  renameSync(MODEL_TEMP, MODEL_PATH);
  return true;
}

/**
 * A `.task` file is a zip bundle. Checking for the zip signature stops a CDN
 * error page or an HTML response from being written to disk as if it were the
 * model. MediaPipe prefixes the archive with a small padding header, so the
 * signature is searched for rather than read at offset 0.
 */
function isModelBundle(target) {
  try {
    const header = Buffer.alloc(HEADER_SCAN_BYTES);
    const fd = openSync(target, 'r');
    try {
      readSync(fd, header, 0, HEADER_SCAN_BYTES, 0);
    } finally {
      closeSync(fd);
    }
    return header.indexOf(MODEL_MAGIC) !== -1;
  } catch {
    return false;
  }
}

function runGenerator(scriptName) {
  try {
    const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts', scriptName)], {
      cwd: ROOT,
      stdio: 'inherit',
    });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`exited with code ${result.status}`);
  } catch (error) {
    console.warn(`assets: ${scriptName} failed — ${error instanceof Error ? error.message : String(error)}`);
  }
}

function hasAll(dir, names) {
  return names.every((name) => sizeOf(path.join(PUBLIC_DIR, dir, name)) > 0);
}

async function main() {
  let wasmOk = false;
  let modelOk = false;

  try {
    wasmOk = copyWasm();
  } catch (error) {
    console.warn(`assets: wasm step failed — ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    modelOk = await downloadModel();
  } catch (error) {
    console.warn(`assets: model step failed — ${error instanceof Error ? error.message : String(error)}`);
  }

  runGenerator('generate-music.mjs');
  runGenerator('generate-photos.mjs');

  const musicOk = hasAll('audio', MUSIC_FILES);
  const photosOk = hasAll('photos', PHOTO_FILES);
  const mark = (ok) => (ok ? '✓' : '✗');
  console.log(
    `assets: wasm ${mark(wasmOk)} model ${mark(modelOk)} music ${mark(musicOk)} photos ${mark(photosOk)}`,
  );
}

try {
  await main();
} catch (error) {
  console.warn(`assets: unexpected failure — ${error instanceof Error ? error.message : String(error)}`);
}

process.exit(0);
