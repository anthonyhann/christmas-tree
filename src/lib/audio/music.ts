import { assetUrl } from './assetUrl';

/** One selectable piece of music. */
export type MusicTrack = { id: string; title: string; credit?: string; url?: string };

/** Playback state of the music player. */
export type MusicStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

/** Imperative music player with a Howler → Web Audio synth → error fallback chain. */
export type MusicPlayer = {
  readonly status: MusicStatus;
  readonly track: MusicTrack | null;
  readonly tracks: MusicTrack[];
  play(id?: string): Promise<void>;
  pause(): void;
  toggle(): Promise<void>;
  setVolume(v: number): void;
  select(id: string): void;
  onChange(cb: (status: MusicStatus, track: MusicTrack | null) => void): () => void;
};

/** A single note of a synthesized song: `[midi, startBeat, durationBeats]`. */
export type SynthNote = readonly [midi: number, startBeat: number, durationBeats: number];

/** A synthesized song: tempo plus a flat note array. */
export type SynthSong = { bpm: number; notes: readonly SynthNote[] };

/** One absolute-time note produced by {@link buildSequence}. */
export type SequenceEvent = { start: number; duration: number; midi: number };

/** Every track the player can play, in menu order. */
export const MUSIC_TRACKS: MusicTrack[] = [
  {
    id: 'merry-christmas',
    title: '冬夜华尔兹 (Synth)',
    credit: '原创 3/4 拍旋律 · 音乐盒音色',
    url: 'audio/merry-christmas.mp3',
  },
  { id: 'snowfall', title: 'Snowfall (Synth)', credit: '合成氛围曲', url: 'audio/snowfall.mp3' },
  { id: 'box-music', title: '八音盒 · 铃儿响叮当', credit: 'Web Audio 合成', url: 'audio/box-music.mp3' },
];

/** Track used when `play()` is called without an id. */
export const DEFAULT_TRACK_ID = 'merry-christmas';

const WINTER_WALTZ: SynthSong = {
  bpm: 96,
  notes: [
    [67, 0, 1],
    [72, 1, 1],
    [74, 2, 1],
    [76, 3, 1],
    [72, 4, 1],
    [74, 5, 1],
    [71, 6, 2],
    [72, 8, 1],
    [74, 9, 1],
    [76, 10, 1],
    [79, 11, 2],
    [77, 13, 1],
    [74, 14, 1],
    [76, 15, 2],
    [74, 17, 1],
    [71, 18, 2],
    [69, 20, 1],
    [71, 21, 1],
    [72, 22, 2],
    [60, 0, 3],
    [64, 3, 3],
    [65, 6, 2],
    [60, 8, 3],
    [64, 11, 2],
    [65, 13, 2],
    [62, 15, 2],
    [64, 17, 3],
    [62, 20, 2],
    [67, 22, 2],
  ],
};

const SNOWFALL: SynthSong = {
  bpm: 60,
  notes: [
    [60, 0, 4],
    [64, 0, 4],
    [67, 0, 4],
    [71, 0, 4],
    [57, 4, 4],
    [60, 4, 4],
    [64, 4, 4],
    [69, 4, 4],
    [53, 8, 4],
    [57, 8, 4],
    [60, 8, 4],
    [65, 8, 4],
    [55, 12, 4],
    [59, 12, 4],
    [62, 12, 4],
    [67, 12, 4],
    [48, 16, 4],
    [55, 16, 4],
    [60, 16, 4],
    [64, 16, 4],
    [72, 18, 2],
    [67, 20, 2],
    [64, 22, 2],
    [79, 22, 2],
  ],
};

const BOX_MUSIC: SynthSong = {
  bpm: 120,
  notes: [
    [64, 0, 1],
    [64, 1, 1],
    [64, 2, 2],
    [64, 4, 1],
    [64, 5, 1],
    [64, 6, 2],
    [64, 8, 1],
    [67, 9, 1],
    [60, 10, 1.5],
    [62, 11.5, 0.5],
    [64, 12, 4],
    [65, 16, 1],
    [65, 17, 1],
    [65, 18, 1.5],
    [65, 19.5, 0.5],
    [65, 20, 1],
    [64, 21, 1],
    [64, 22, 1],
    [64, 23, 0.5],
    [64, 23.5, 0.5],
    [64, 24, 1],
    [67, 25, 1],
    [60, 26, 1.5],
    [62, 27.5, 0.5],
    [64, 28, 4],
  ],
};

/** The built-in synthesized songs, exported for testing. */
export const SYNTH_SONGS: Record<string, SynthSong> = {
  'merry-christmas': WINTER_WALTZ,
  snowfall: SNOWFALL,
  'box-music': BOX_MUSIC,
};

const BEAT_EPSILON = 1e-6;
const MIN_NOTE_DURATION = 1e-4;

function finiteOr(value: number | undefined, fallback: number): number {
  return value !== undefined && Number.isFinite(value) ? value : fallback;
}

function pushWrapped(
  out: SequenceEvent[],
  midi: number,
  start: number,
  duration: number,
  loopBeats: number,
): void {
  let cursor = start;
  let remaining = duration;
  let guard = 0;
  while (remaining > BEAT_EPSILON && guard < 8) {
    const offset = ((cursor % loopBeats) + loopBeats) % loopBeats;
    const room = loopBeats - offset;
    const piece = Math.min(remaining, room);
    if (piece > BEAT_EPSILON) {
      out.push({ start: offset, duration: Math.max(piece, MIN_NOTE_DURATION), midi });
    }
    cursor = offset + piece;
    remaining -= piece;
    guard += 1;
    if (room <= BEAT_EPSILON) {
      break;
    }
  }
}

/**
 * Converts a song into absolute-time (in beats) note events sorted by start.
 * @param song the song to flatten
 * @param opts `transpose` shifts every note in semitones; `loopBeats` wraps
 * every event into `[0, loopBeats)`, splitting notes that cross the boundary
 */
export function buildSequence(
  song: SynthSong,
  opts: { transpose?: number; loopBeats?: number } = {},
): SequenceEvent[] {
  const transpose = finiteOr(opts.transpose, 0);
  const requestedLoop = finiteOr(opts.loopBeats, 0);
  const loopBeats = requestedLoop > 0 ? requestedLoop : 0;
  const out: SequenceEvent[] = [];

  for (const [midi, startBeat, durationBeats] of song.notes) {
    const start = finiteOr(startBeat, 0);
    const duration = Math.max(finiteOr(durationBeats, 0), 0);
    const note = Number.isFinite(midi) ? midi + transpose : midi;
    if (duration <= BEAT_EPSILON) {
      continue;
    }
    if (loopBeats > 0) {
      pushWrapped(out, note, start, duration, loopBeats);
    } else {
      out.push({ start, duration: Math.max(duration, MIN_NOTE_DURATION), midi: note });
    }
  }

  return out
    .map((event, index) => ({ event, index }))
    .sort((a, b) => a.event.start - b.event.start || a.index - b.index)
    .map((entry) => entry.event);
}

type HowlInstance = {
  play(): number;
  pause(): unknown;
  stop(): unknown;
  unload(): unknown;
  volume(value: number): unknown;
};

type HowlConstructor = new (options: {
  src: string[];
  loop?: boolean;
  volume?: number;
  html5?: boolean;
  onload?: () => void;
  onloaderror?: (id: number, error: unknown) => void;
  onplay?: () => void;
  onplayerror?: (id: number, error: unknown) => void;
}) => HowlInstance;

type AudioContextLike = {
  currentTime: number;
  destination: AudioNode;
  state: string;
  resume(): Promise<void>;
  suspend(): Promise<void>;
  createGain(): GainNode;
  createOscillator(): OscillatorNode;
  createBiquadFilter(): BiquadFilterNode;
};

type SynthTimbre = {
  wave: OscillatorType;
  attack: number;
  release: number;
  peak: number;
  lowpass: number;
};

const TIMBRES: Record<string, SynthTimbre> = {
  'merry-christmas': { wave: 'sine', attack: 0.008, release: 0.7, peak: 0.3, lowpass: 3600 },
  snowfall: { wave: 'triangle', attack: 0.5, release: 1.4, peak: 0.14, lowpass: 1800 },
  'box-music': { wave: 'sine', attack: 0.005, release: 0.45, peak: 0.28, lowpass: 4400 },
};

const DEFAULT_TIMBRE: SynthTimbre = { wave: 'sine', attack: 0.01, release: 0.5, peak: 0.25, lowpass: 3200 };
const SCHEDULER_INTERVAL_MS = 200;
const SCHEDULE_AHEAD_SECONDS = 1.2;
const HOWLER_TIMEOUT_MS = 12000;
const START_DELAY_SECONDS = 0.08;
const SILENCE_FLOOR = 0.0001;

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function findTrack(id: string): MusicTrack | null {
  for (const track of MUSIC_TRACKS) {
    if (track.id === id) {
      return track;
    }
  }
  return null;
}

function resolveAudioContext(): AudioContextLike | null {
  if (!isBrowser()) {
    return null;
  }
  const scope = window as unknown as Record<string, unknown>;
  const candidate = scope.AudioContext ?? scope.webkitAudioContext;
  if (typeof candidate !== 'function') {
    return null;
  }
  try {
    return new (candidate as new () => AudioContextLike)();
  } catch {
    return null;
  }
}

async function loadHowlConstructor(): Promise<HowlConstructor> {
  const module = (await import('howler')) as unknown as { Howl?: HowlConstructor };
  if (typeof module.Howl !== 'function') {
    throw new Error('howler did not expose Howl');
  }
  return module.Howl;
}

type SynthHandle = {
  stop(): void;
  setVolume(value: number): void;
  suspend(): void;
  resume(): void;
};

function createSynth(songId: string, context: AudioContextLike, getVolume: () => number): SynthHandle {
  const song = SYNTH_SONGS[songId];
  const timbre = TIMBRES[songId] ?? DEFAULT_TIMBRE;
  const secondsPerBeat = 60 / (song?.bpm ?? 96);
  const events = song === undefined ? [] : buildSequence(song);
  const loopSeconds = events.reduce((max, event) => Math.max(max, event.start + event.duration), 0) * secondsPerBeat;
  const spanSeconds = Math.max(loopSeconds, secondsPerBeat);

  const master = context.createGain();
  master.gain.value = getVolume();
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = timbre.lowpass;
  master.connect(filter);
  filter.connect(context.destination);

  const oscillators: OscillatorNode[] = [];
  let nextLoopAt = context.currentTime + START_DELAY_SECONDS;
  let timer: ReturnType<typeof setInterval> | null = null;

  function playNote(midi: number, at: number, duration: number): void {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = timbre.wave;
    oscillator.frequency.setValueAtTime(midiToFrequency(midi), at);
    envelope.gain.setValueAtTime(SILENCE_FLOOR, at);
    envelope.gain.exponentialRampToValueAtTime(timbre.peak, at + timbre.attack);
    envelope.gain.exponentialRampToValueAtTime(SILENCE_FLOOR, at + Math.max(duration, timbre.attack) + timbre.release);
    oscillator.connect(envelope);
    envelope.connect(master);
    oscillator.start(at);
    oscillator.stop(at + Math.max(duration, timbre.attack) + timbre.release + 0.05);
    oscillators.push(oscillator);
    oscillator.onended = () => {
      const index = oscillators.indexOf(oscillator);
      if (index >= 0) {
        oscillators.splice(index, 1);
      }
      try {
        envelope.disconnect();
      } catch {
        return;
      }
    };
  }

  function scheduleLoop(base: number): void {
    for (const event of events) {
      playNote(event.midi, base + event.start * secondsPerBeat, event.duration * secondsPerBeat);
    }
  }

  function pump(): void {
    while (nextLoopAt - context.currentTime < SCHEDULE_AHEAD_SECONDS) {
      scheduleLoop(nextLoopAt);
      nextLoopAt += spanSeconds;
    }
  }

  pump();
  timer = setInterval(pump, SCHEDULER_INTERVAL_MS);

  return {
    stop(): void {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
      for (const oscillator of [...oscillators]) {
        try {
          oscillator.stop();
        } catch {
          continue;
        }
      }
      oscillators.length = 0;
      try {
        master.disconnect();
        filter.disconnect();
      } catch {
        return;
      }
    },
    setVolume(value: number): void {
      master.gain.setTargetAtTime(value, context.currentTime, 0.02);
    },
    suspend(): void {
      void context.suspend().catch(() => undefined);
    },
    resume(): void {
      void context.resume().catch(() => undefined);
    },
  };
}

/**
 * Creates a music player. Every track first tries its Howler file; if the file
 * is missing or fails to play, a built-in Web Audio rendition takes over; if
 * Web Audio is unavailable the status becomes `'error'`. No method ever
 * rejects, and in a non-browser environment every method is a no-op.
 */
export function createMusicPlayer(): MusicPlayer {
  let status: MusicStatus = 'idle';
  let currentId = DEFAULT_TRACK_ID;
  let volume = 0.6;
  let howl: HowlInstance | null = null;
  let synth: SynthHandle | null = null;
  let context: AudioContextLike | null = null;
  let token = 0;
  const listeners = new Set<(status: MusicStatus, track: MusicTrack | null) => void>();

  function currentTrack(): MusicTrack | null {
    return findTrack(currentId);
  }

  function notify(): void {
    const track = currentTrack();
    for (const listener of [...listeners]) {
      try {
        listener(status, track);
      } catch {
        continue;
      }
    }
  }

  function setStatus(next: MusicStatus): void {
    status = next;
    notify();
  }

  function teardown(): void {
    const activeHowl = howl;
    howl = null;
    if (activeHowl !== null) {
      try {
        activeHowl.stop();
        activeHowl.unload();
      } catch {
        return;
      }
    }
    const activeSynth = synth;
    synth = null;
    if (activeSynth !== null) {
      activeSynth.stop();
    }
  }

  function startSynth(songId: string): boolean {
    if (context === null) {
      context = resolveAudioContext();
    }
    if (context === null) {
      return false;
    }
    try {
      synth = createSynth(songId, context, () => volume);
    } catch {
      synth = null;
      return false;
    }
    if (context.state === 'suspended') {
      void context.resume().catch(() => undefined);
    }
    return true;
  }

  function tryHowl(url: string, guard: number): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      let settled = false;
      let timeout: ReturnType<typeof setTimeout> | null = null;
      const settle = (ok: boolean): void => {
        if (settled) {
          return;
        }
        settled = true;
        if (timeout !== null) {
          clearTimeout(timeout);
          timeout = null;
        }
        resolve(ok);
      };
      const fail = (): void => {
        if (guard !== token) {
          settle(false);
          return;
        }
        const activeHowl = howl;
        howl = null;
        if (activeHowl !== null) {
          try {
            activeHowl.stop();
            activeHowl.unload();
          } catch {
            settle(false);
            return;
          }
        }
        settle(false);
      };
      timeout = setTimeout(fail, HOWLER_TIMEOUT_MS);
      loadHowlConstructor()
        .then((HowlCtor) => {
          if (settled || guard !== token) {
            settle(false);
            return;
          }
          const instance = new HowlCtor({
            src: [url],
            loop: true,
            volume,
            html5: false,
            onloaderror: () => fail(),
            onplayerror: () => fail(),
            onplay: () => {
              if (guard === token) {
                settle(true);
              }
            },
          });
          howl = instance;
          instance.play();
        })
        .catch(() => fail());
    });
  }

  async function play(id?: string): Promise<void> {
    if (!isBrowser()) {
      return;
    }
    const nextId = id ?? currentId;
    const track = findTrack(nextId);
    if (track === null) {
      setStatus('error');
      return;
    }
    if (status === 'playing' && nextId === currentId && (howl !== null || synth !== null)) {
      return;
    }

    teardown();
    currentId = nextId;
    token += 1;
    const guard = token;
    setStatus('loading');

    let played = false;
    if (track.url !== undefined) {
      try {
        played = await tryHowl(assetUrl(track.url), guard);
      } catch {
        played = false;
      }
    }
    if (guard !== token) {
      return;
    }
    if (played) {
      setStatus('playing');
      return;
    }
    if (startSynth(track.id)) {
      setStatus('playing');
      return;
    }
    setStatus('error');
  }

  function pause(): void {
    if (!isBrowser()) {
      return;
    }
    const activeHowl = howl;
    if (activeHowl !== null) {
      try {
        activeHowl.pause();
      } catch {
        howl = null;
      }
    }
    if (synth !== null) {
      synth.suspend();
    }
    if (status === 'playing' || status === 'loading') {
      setStatus('paused');
    }
  }

  function setVolume(value: number): void {
    volume = clamp01(value);
    const activeHowl = howl;
    if (activeHowl !== null) {
      try {
        activeHowl.volume(volume);
      } catch {
        howl = null;
      }
    }
    if (synth !== null) {
      synth.setVolume(volume);
    }
  }

  function select(id: string): void {
    if (!isBrowser() || findTrack(id) === null || id === currentId) {
      return;
    }
    currentId = id;
    if (status === 'playing' || status === 'loading') {
      void play(id);
      return;
    }
    notify();
  }

  return {
    get status(): MusicStatus {
      return status;
    },
    get track(): MusicTrack | null {
      return currentTrack();
    },
    get tracks(): MusicTrack[] {
      return [...MUSIC_TRACKS];
    },
    play,
    pause,
    async toggle(): Promise<void> {
      if (status === 'playing') {
        pause();
        return;
      }
      await play();
    },
    setVolume,
    select,
    onChange(cb: (status: MusicStatus, track: MusicTrack | null) => void): () => void {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}

let sharedPlayer: MusicPlayer | null = null;

/** Returns the process-wide player, creating it on first use. */
export function getMusicPlayer(): MusicPlayer {
  if (sharedPlayer === null) {
    sharedPlayer = createMusicPlayer();
  }
  return sharedPlayer;
}
