import type { Exercise } from "./types";

export const BUILTIN_EXERCISES: readonly Exercise[] = [
  { id: "five-steps", emoji: "🪜", title: "Five Steps Up and Down", bpm: 80, leadInBeats: 4, transposable: true, notes: [
    { midi: 60, startBeat: 0, durationBeats: 1 }, { midi: 62, startBeat: 1, durationBeats: 1 }, { midi: 64, startBeat: 2, durationBeats: 1 },
    { midi: 65, startBeat: 3, durationBeats: 1 }, { midi: 67, startBeat: 4, durationBeats: 1 }, { midi: 65, startBeat: 5, durationBeats: 1 },
    { midi: 64, startBeat: 6, durationBeats: 1 }, { midi: 62, startBeat: 7, durationBeats: 1 }, { midi: 60, startBeat: 8, durationBeats: 2 },
  ] },
  { id: "rocket-ship", emoji: "🚀", title: "Rocket Ship", bpm: 90, leadInBeats: 4, transposable: true, notes: [
    { midi: 60, startBeat: 0, durationBeats: 1 }, { midi: 64, startBeat: 1, durationBeats: 1 }, { midi: 67, startBeat: 2, durationBeats: 1 },
    { midi: 72, startBeat: 3, durationBeats: 2 }, { midi: 67, startBeat: 5, durationBeats: 1 }, { midi: 64, startBeat: 6, durationBeats: 1 }, { midi: 60, startBeat: 7, durationBeats: 2 },
  ] },
  { id: "cuckoo-bird", emoji: "🐦", title: "Cuckoo Bird", bpm: 76, leadInBeats: 4, transposable: true, notes: [
    { midi: 67, startBeat: 0, durationBeats: 1 }, { midi: 64, startBeat: 1, durationBeats: 2 }, { midi: 67, startBeat: 4, durationBeats: 1 },
    { midi: 64, startBeat: 5, durationBeats: 2 }, { midi: 67, startBeat: 8, durationBeats: 1 }, { midi: 64, startBeat: 9, durationBeats: 2 },
  ] },
  { id: "twinkle-a", emoji: "⭐", title: "Twinkle Twinkle", bpm: 100, leadInBeats: 4, transposable: true, notes: [
    { midi: 60, startBeat: 0, durationBeats: 1 }, { midi: 60, startBeat: 1, durationBeats: 1 }, { midi: 67, startBeat: 2, durationBeats: 1 }, { midi: 67, startBeat: 3, durationBeats: 1 },
    { midi: 69, startBeat: 4, durationBeats: 1 }, { midi: 69, startBeat: 5, durationBeats: 1 }, { midi: 67, startBeat: 6, durationBeats: 2 }, { midi: 65, startBeat: 8, durationBeats: 1 },
    { midi: 65, startBeat: 9, durationBeats: 1 }, { midi: 64, startBeat: 10, durationBeats: 1 }, { midi: 64, startBeat: 11, durationBeats: 1 }, { midi: 62, startBeat: 12, durationBeats: 1 },
    { midi: 62, startBeat: 13, durationBeats: 1 }, { midi: 60, startBeat: 14, durationBeats: 2 },
  ] },
];
