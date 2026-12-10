#!/usr/bin/env node
// Synthesizes the three soundtrack MP3s with ffmpeg's `aevalsrc` source.
//
// ffmpeg's expression parser refuses graphs with more than ~90 additive terms
// ("Cannot allocate memory"), so a track's waveform is emitted as one or more
// `aevalsrc` inputs — each a pure additive sum of per-note terms — that are
// summed with `amix=normalize=0`. A track that fits in a single chunk is
// rendered as one literal expression.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'public', 'audio');
const MIN_BYTES = 20 * 1024;
const SAMPLE_RATE = 44100;
const CHUNK_TERMS = 32;
const FORCE = process.argv.includes('--force');

// [midi, startBeat, durationBeats]
// Track 1 — original 3/4 music-box waltz in D major, 27 beats at 96 bpm.
const WALTZ_MELODY = [
  [69, 0, 1], [76, 1, 2],
  [74, 3, 1], [73, 4, 1], [71, 5, 1],
  [71, 6, 2], [74, 8, 1],
  [73, 9, 1], [71, 10, 1], [69, 11, 1],
  [66, 12, 1], [69, 13, 1], [71, 14, 1],
  [74, 15, 2], [71, 17, 1],
  [73, 18, 1], [71, 19, 1], [69, 20, 1],
  [67, 21, 1], [69, 22, 1], [73, 23, 1],
  [74, 24, 3],
];
const WALTZ_BASS = [
  [50, 0, 3], [50, 3, 3], [55, 6, 3], [57, 9, 3], [59, 12, 3],
  [55, 15, 3], [57, 18, 3], [57, 21, 3], [50, 24, 3],
];
const WALTZ_CHORDS = [
  [62, 1, 1], [66, 2, 1],
  [62, 4, 1], [66, 5, 1],
  [62, 7, 1], [67, 8, 1],
  [64, 10, 1], [69, 11, 1],
  [62, 13, 1], [66, 14, 1],
  [62, 16, 1], [67, 17, 1],
  [64, 19, 1], [67, 20, 1],
  [64, 22, 1], [69, 23, 1],
  [62, 25, 1], [66, 26, 1],
];

// Track 2 — ambient pad, 5 chords of 4 beats at 60 bpm in 4/4.
const PAD_NOTES = [
  [60, 0, 4], [64, 0, 4], [67, 0, 4], [74, 0, 4],
  [57, 4, 4], [64, 4, 4], [69, 4, 4], [72, 4, 4],
  [53, 8, 4], [60, 8, 4], [65, 8, 4], [69, 8, 4],
  [55, 12, 4], [62, 12, 4], [67, 12, 4], [71, 12, 4],
  [60, 16, 4], [67, 16, 4], [72, 16, 4], [76, 16, 4],
];
const PAD_SHIMMER = [
  [96, 0, 20],
  [103, 4, 16],
];

// Track 3 — "Jingle Bells" (public domain), 8 bars of 4/4 at 120 bpm in C major.
const JINGLE_MELODY = [
  [76, 0, 1], [76, 1, 1], [76, 2, 2],
  [76, 4, 1], [76, 5, 1], [76, 6, 2],
  [76, 8, 1], [79, 9, 1], [72, 10, 1.5], [74, 11.5, 0.5],
  [76, 12, 4],
  [77, 16, 1], [77, 17, 1], [77, 18, 1.5], [77, 19.5, 0.5],
  [77, 20, 1], [76, 21, 1], [76, 22, 1], [76, 23, 0.5], [76, 23.5, 0.5],
  [79, 24, 1], [79, 25, 1], [77, 26, 1], [74, 27, 1],
  [72, 28, 4],
];
const JINGLE_BASS = [
  [48, 0, 4], [48, 4, 4], [48, 8, 4], [48, 12, 4],
  [53, 16, 4], [48, 20, 4], [55, 24, 4], [48, 28, 4],
];

const TRACKS = [
  {
    name: 'merry-christmas.mp3',
    bpm: 96,
    beats: 27,
    tailSeconds: 2.5,
    terms: (beat) => [
      ...WALTZ_MELODY.map(([m, s, d]) => pluck(m, s, d, beat, 0.3, 3.0, 200, 1.0)),
      ...WALTZ_BASS.map(([m, s, d]) => pluck(m, s, d, beat, 0.18, 1.2, 60, 1.5)),
      ...WALTZ_CHORDS.map(([m, s, d]) => pluck(m, s, d, beat, 0.06, 4.0, 200, 0.8)),
    ],
  },
  {
    name: 'snowfall.mp3',
    bpm: 60,
    beats: 20,
    tailSeconds: 2,
    terms: (beat) => [
      ...PAD_NOTES.map(([m, s, d]) => pad(m, s, d, beat, 0.11)),
      ...PAD_SHIMMER.map(([m, s, d]) => shimmer(m, s, d, beat, 0.02)),
    ],
  },
  {
    name: 'box-music.mp3',
    bpm: 120,
    beats: 32,
    tailSeconds: 1.5,
    terms: (beat) => [
      ...JINGLE_MELODY.flatMap(([m, s, d]) => [
        pluck(m, s, d, beat, 0.28, 3.5, 200, 0.9),
        pluck(m + 12, s, d, beat, 0.07, 6.0, 200, 0.5),
      ]),
      ...JINGLE_BASS.map(([m, s, d]) => pluck(m, s, d, beat, 0.16, 1.4, 60, 1.2)),
    ],
  },
];

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function n(value) {
  return Number(value.toFixed(4));
}

function pluck(midi, startBeat, durationBeats, beatSeconds, amp, decay, attack, release) {
  const hz = n(midiToHz(midi));
  const t0 = n(startBeat * beatSeconds);
  const t1 = n(t0 + durationBeats * beatSeconds + release);
  return (
    `${amp}*sin(2*PI*${hz}*t)` +
    `*between(t,${t0},${t1})` +
    `*min(1,(t-${t0})*${attack})` +
    `*exp(-(t-${t0})*${decay})`
  );
}

function pad(midi, startBeat, durationBeats, beatSeconds, amp) {
  const hz = n(midiToHz(midi));
  const overlap = 0.5;
  const t0 = n(Math.max(0, startBeat * beatSeconds - overlap));
  const t1 = n((startBeat + durationBeats) * beatSeconds + overlap);
  return (
    `${amp}*(asin(sin(2*PI*${hz}*t))*2/PI)` +
    `*between(t,${t0},${t1})` +
    `*min(1,(t-${t0})*1.5)` +
    `*min(1,(${t1}-t)*1.5)`
  );
}

function shimmer(midi, startBeat, durationBeats, beatSeconds, amp) {
  const hz = n(midiToHz(midi));
  const t0 = n(startBeat * beatSeconds);
  const t1 = n((startBeat + durationBeats) * beatSeconds);
  return (
    `${amp}*sin(2*PI*${hz}*t)` +
    `*between(t,${t0},${t1})` +
    `*min(1,(t-${t0})*0.6)` +
    `*min(1,(${t1}-t)*0.6)`
  );
}

function chunkTerms(terms) {
  const chunks = [];
  for (let index = 0; index < terms.length; index += CHUNK_TERMS) {
    chunks.push(terms.slice(index, index + CHUNK_TERMS));
  }
  return chunks;
}

function hasFfmpeg() {
  const probe = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  return !probe.error && probe.status === 0;
}

function render(track) {
  const beatSeconds = 60 / track.bpm;
  const duration = n(track.beats * beatSeconds + track.tailSeconds);
  const terms = track.terms(beatSeconds);
  const chunks = chunkTerms(terms);
  const outPath = path.join(OUT_DIR, track.name);
  const args = ['-hide_banner', '-loglevel', 'error', '-y'];

  for (const chunk of chunks) {
    args.push('-f', 'lavfi', '-i', `aevalsrc='${chunk.join('+')}':s=${SAMPLE_RATE}:d=${duration}`);
  }
  if (chunks.length > 1) {
    args.push('-filter_complex', `amix=inputs=${chunks.length}:normalize=0:duration=longest`);
  }
  args.push('-ar', String(SAMPLE_RATE), '-ac', '1', '-b:a', '128k', '-f', 'mp3', outPath);

  const result = spawnSync('ffmpeg', args, { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error((result.stderr || '').trim().split('\n').slice(-1)[0] || `ffmpeg exited ${result.status}`);
  }
  return outPath;
}

function main() {
  if (!hasFfmpeg()) {
    console.warn('music: ffmpeg not found on PATH — skipping soundtrack synthesis');
    return;
  }

  mkdirSync(OUT_DIR, { recursive: true });

  for (const track of TRACKS) {
    const outPath = path.join(OUT_DIR, track.name);
    try {
      if (!FORCE && existsSync(outPath) && statSync(outPath).size > MIN_BYTES) {
        console.log(`music: skipped ${track.name}`);
        continue;
      }
      render(track);
      const bytes = statSync(outPath).size;
      console.log(`music: wrote public/audio/${track.name} (${Math.round(bytes / 1024)} KB)`);
      if (bytes <= MIN_BYTES) {
        console.warn(`music: ${track.name} is smaller than ${MIN_BYTES / 1024} KB — the app will fall back to its own synth`);
      }
    } catch (error) {
      console.warn(`music: failed to generate ${track.name} — ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

try {
  main();
} catch (error) {
  console.warn(`music: unexpected failure — ${error instanceof Error ? error.message : String(error)}`);
}

process.exit(0);
