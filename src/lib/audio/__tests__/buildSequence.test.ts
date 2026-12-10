import { describe, expect, it } from 'vitest';
import { buildSequence, MUSIC_TRACKS, SYNTH_SONGS, type SynthSong } from '../music';

const SORTED: SynthSong = {
  bpm: 90,
  notes: [
    [70, 4, 1],
    [60, 0, 1],
    [65, 2, 1],
    [67, 2, 1],
  ],
};

describe('buildSequence', () => {
  it('sorts events by start time and keeps the input order for ties', () => {
    const events = buildSequence(SORTED);
    expect(events.map((event) => event.start)).toEqual([0, 2, 2, 4]);
    expect(events.map((event) => event.midi)).toEqual([60, 65, 67, 70]);
    expect(events.map((event) => event.duration)).toEqual([1, 1, 1, 1]);
  });

  it('transposes every note', () => {
    const events = buildSequence({ bpm: 90, notes: [[60, 0, 1]] }, { transpose: 12 });
    expect(events).toEqual([{ start: 0, duration: 1, midi: 72 }]);
  });

  it('wraps a note that crosses the loop boundary into two events', () => {
    const song: SynthSong = { bpm: 90, notes: [[60, 7, 2]] };
    const events = buildSequence(song, { loopBeats: 8 });
    expect(events).toHaveLength(2);
    expect(events).toEqual([
      { start: 0, duration: 1, midi: 60 },
      { start: 7, duration: 1, midi: 60 },
    ]);
  });

  it('keeps every wrapped event inside the loop window', () => {
    const song: SynthSong = {
      bpm: 90,
      notes: [
        [60, 6, 5],
        [62, 8, 1],
        [64, 11.5, 3],
      ],
    };
    const events = buildSequence(song, { loopBeats: 8 });
    expect(events.length).toBeGreaterThan(0);
    for (const event of events) {
      expect(event.start).toBeGreaterThanOrEqual(0);
      expect(event.start).toBeLessThan(8);
      expect(event.start + event.duration).toBeLessThanOrEqual(8 + 1e-6);
      expect(event.duration).toBeGreaterThan(0);
    }
  });

  it('drops zero-length notes', () => {
    const events = buildSequence({ bpm: 90, notes: [[60, 0, 0]] });
    expect(events).toEqual([]);
  });
});

describe('SYNTH_SONGS', () => {
  const entries = Object.entries(SYNTH_SONGS);

  it('covers every music track that can fall back to the synth', () => {
    for (const track of MUSIC_TRACKS) {
      expect(SYNTH_SONGS[track.id]).toBeDefined();
    }
  });

  for (const [id, song] of entries) {
    it(`${id} has 16..64 notes and starts on beat 0`, () => {
      expect(song.bpm).toBeGreaterThan(0);
      expect(song.notes.length).toBeGreaterThanOrEqual(16);
      expect(song.notes.length).toBeLessThanOrEqual(64);
      expect(song.notes.some((note) => note[1] === 0)).toBe(true);
      for (const [midi, start, duration] of song.notes) {
        expect(Number.isFinite(midi)).toBe(true);
        expect(midi).toBeGreaterThanOrEqual(0);
        expect(midi).toBeLessThanOrEqual(127);
        expect(start).toBeGreaterThanOrEqual(0);
        expect(duration).toBeGreaterThan(0);
      }
    });
  }
});
