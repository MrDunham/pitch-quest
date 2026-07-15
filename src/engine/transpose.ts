import type { Exercise } from "../exercises/types";

export interface MidiRange { minMidi: number; maxMidi: number; }

export function transposeShift(midis: readonly number[], range: MidiRange): number {
  if (midis.length === 0 || (midis.every((midi) => midi >= range.minMidi && midi <= range.maxMidi))) return 0;
  let min = midis[0]; let max = midis[0];
  for (let i = 1; i < midis.length; i++) { min = Math.min(min, midis[i]); max = Math.max(max, midis[i]); }
  return Math.round((range.minMidi + range.maxMidi - min - max) / 2);
}

export function transposeMidisToRange(midis: readonly number[], range: MidiRange): readonly number[] {
  const shift = transposeShift(midis, range);
  return shift === 0 ? midis : midis.map((midi) => midi + shift);
}

export function transposeToRange(exercise: Exercise, range: MidiRange): Exercise {
  if (!exercise.transposable) return exercise;
  const shift = transposeShift(exercise.notes.map((note) => note.midi), range);
  if (shift === 0) return exercise;
  return { ...exercise, notes: exercise.notes.map((note) => ({ ...note, midi: note.midi + shift })) };
}
