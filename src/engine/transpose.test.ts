import { describe, expect, it } from "vitest";
import type { Exercise } from "../exercises/types";
import { transposeMidisToRange, transposeShift, transposeToRange } from "./transpose";

const exercise: Exercise = { id: "test", title: "Test", emoji: "✨", bpm: 80, leadInBeats: 4, transposable: true, notes: [{ midi: 60, startBeat: 0, durationBeats: 1 }, { midi: 72, startBeat: 1, durationBeats: 1 }] };

describe("transpose", () => {
  it("centers material below or above the singer range in whole semitones", () => {
    expect(transposeShift([60, 64], { minMidi: 45, maxMidi: 57 })).toBe(-11);
    expect(transposeShift([45, 49], { minMidi: 60, maxMidi: 72 })).toBe(19);
  });
  it("keeps fitting material and exact boundaries as the same object", () => {
    expect(transposeShift([60, 72], { minMidi: 60, maxMidi: 72 })).toBe(0);
    expect(transposeMidisToRange([60, 72], { minMidi: 60, maxMidi: 72 })).toEqual([60, 72]);
    expect(transposeToRange(exercise, { minMidi: 60, maxMidi: 72 })).toBe(exercise);
  });
  it("shifts every note uniformly without changing its timing", () => {
    const shifted = transposeToRange(exercise, { minMidi: 45, maxMidi: 57 });
    expect(shifted.notes.map((note) => note.midi)).toEqual([45, 57]);
    expect(shifted.notes.map((note) => note.startBeat)).toEqual([0, 1]);
  });
  it("honors non-transposable exercises, empty material, parity rounding, and wide material centering", () => {
    const fixed = { ...exercise, transposable: false };
    expect(transposeToRange(fixed, { minMidi: 45, maxMidi: 57 })).toBe(fixed);
    expect(transposeShift([], { minMidi: 45, maxMidi: 57 })).toBe(0);
    expect(transposeShift([4, 6], { minMidi: 0, maxMidi: 3 })).toBe(-3);
    expect(transposeShift([40, 80], { minMidi: 50, maxMidi: 60 })).toBe(-5);
  });
});
