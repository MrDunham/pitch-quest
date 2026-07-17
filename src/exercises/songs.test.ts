import { describe, expect, it } from "vitest";
import { validateExercise } from "../engine/melodyEngine";
import { BUILTIN_EXERCISES } from "./builtins";
import { BUILTIN_SONGS } from "./songs";

describe("built-in songs", () => {
  it("every song passes melody validation (sorted, non-overlapping, valid MIDI)", () => {
    for (const song of BUILTIN_SONGS) expect(() => validateExercise(song), song.id).not.toThrow();
  });

  it("every song note carries a lyric syllable", () => {
    for (const song of BUILTIN_SONGS) {
      for (const note of song.notes) {
        expect(note.lyric, `${song.id} @ beat ${note.startBeat}`).toBeTruthy();
      }
    }
  });

  it("song ids are unique across warm-ups and songs", () => {
    const ids = [...BUILTIN_EXERCISES, ...BUILTIN_SONGS].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("melodies stay inside a singable authored range (G3–C5) and are transposable", () => {
    for (const song of BUILTIN_SONGS) {
      expect(song.transposable, song.id).toBe(true);
      for (const note of song.notes) {
        expect(note.midi, `${song.id} @ beat ${note.startBeat}`).toBeGreaterThanOrEqual(55);
        expect(note.midi, `${song.id} @ beat ${note.startBeat}`).toBeLessThanOrEqual(72);
      }
    }
  });

  it("adjacent notes leave a visible gap so repeated pitches read as separate bars", () => {
    for (const song of BUILTIN_SONGS) {
      for (let i = 1; i < song.notes.length; i++) {
        const prev = song.notes[i - 1];
        const gap = song.notes[i].startBeat - (prev.startBeat + prev.durationBeats);
        expect(gap, `${song.id} @ beat ${song.notes[i].startBeat}`).toBeGreaterThanOrEqual(0.02);
      }
    }
  });
});
