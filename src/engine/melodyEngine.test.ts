import { describe, expect, it } from "vitest";
import { BUILTIN_EXERCISES } from "../exercises/builtins";
import type { Exercise } from "../exercises/types";
import { ONSET_GRACE_MS, SCORING_LATENCY_MS } from "../config";
import { createMelodyState, currentMelodyNoteIndex, currentMelodyScoringNoteIndex, stepMelody, type MelodyState } from "./melodyEngine";

const SHORT: Exercise = { id: "short", title: "Short", emoji: "⭐", bpm: 60, leadInBeats: 4, transposable: true, notes: [
  { midi: 60, startBeat: 0, durationBeats: 1 }, { midi: 62, startBeat: 1, durationBeats: 1 },
] };

const QUARTERS: Exercise = { id: "quarters", title: "Quarters", emoji: "⭐", bpm: 100, leadInBeats: 4, transposable: true, notes: [
  { midi: 60, startBeat: 0, durationBeats: 1 }, { midi: 62, startBeat: 1, durationBeats: 1 },
] };

function singState(): Extract<MelodyState, { phase: "singPass" }> {
  let state = stepMelody(createMelodyState(SHORT), { type: "BEGIN", gameTimeMs: 0, listenFirst: false });
  state = stepMelody(state, { type: "TICK", gameTimeMs: 4000, sungMidi: null, octaveAgnostic: true });
  expect(state.phase).toBe("singPass");
  return state as Extract<MelodyState, { phase: "singPass" }>;
}

describe("Melody reducer", () => {
  it("validates built-ins and preserves authored rests", () => {
    for (const exercise of BUILTIN_EXERCISES) expect(() => createMelodyState(exercise)).not.toThrow();
    const cuckoo = BUILTIN_EXERCISES.find((exercise) => exercise.id === "cuckoo-bird")!;
    let state = stepMelody(createMelodyState(cuckoo), { type: "BEGIN", gameTimeMs: 0, listenFirst: false });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 4 * (60000 / cuckoo.bpm) + 3.5 * (60000 / cuckoo.bpm), sungMidi: null, octaveAgnostic: true });
    expect(currentMelodyNoteIndex(state, state.phase === "singPass" ? state.passOriginMs + 7.5 * state.beatMs : 0)).toBe(-1);
  });

  it("anchors count-ins and listen tones to scheduled time, including repeated notes", () => {
    const repeated: Exercise = { id: "repeated", title: "Repeated", emoji: "⭐", bpm: 100, leadInBeats: 4, transposable: true, notes: [
      { midi: 60, startBeat: 0, durationBeats: 1 }, { midi: 60, startBeat: 1, durationBeats: 1 },
    ] };
    let state = stepMelody(createMelodyState(repeated), { type: "BEGIN", gameTimeMs: 100, listenFirst: true });
    expect(state).toMatchObject({ phase: "countIn", countTickCue: 1, countTickBeat: 1 });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 100 + 2.5 * state.beatMs, sungMidi: null, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "countIn", countTickCue: 3, countTickBeat: 3 });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 100 + 4 * state.beatMs, sungMidi: null, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "listenPass", listenToneCue: 1, listenToneNoteIndex: 0 });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 100 + 5 * state.beatMs, sungMidi: null, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "listenPass", listenToneCue: 2, listenToneNoteIndex: 1 });
  });

  it("banks all count-in cues when one tick reaches its deadline", () => {
    let state = stepMelody(createMelodyState(SHORT), { type: "BEGIN", gameTimeMs: 0, listenFirst: false });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 4000, sungMidi: null, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "singPass", countTickCue: 4, countTickBeat: 4 });
  });

  it("banks all listen cues when one tick crosses the full listen pass", () => {
    let state = stepMelody(createMelodyState(SHORT), { type: "BEGIN", gameTimeMs: 0, listenFirst: true });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 6000, sungMidi: null, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "countIn", listenToneCue: SHORT.notes.length, listenToneNoteIndex: SHORT.notes.length - 1 });
  });

  it("banks full eligible duration over sparse jumps and leaves unseen notes empty", () => {
    let state: MelodyState = singState();
    const origin = state.passOriginMs;
    state = stepMelody(state, { type: "TICK", gameTimeMs: origin + 4140, sungMidi: 60, octaveAgnostic: true });
    state = stepMelody(state, { type: "TICK", gameTimeMs: origin + 5140, sungMidi: null, octaveAgnostic: true });
    expect(state.phase).toBe("singPass");
    if (state.phase !== "singPass") return;
    expect(state.hitMsByNote[0]).toBe(1000 - ONSET_GRACE_MS);
    state = stepMelody(state, { type: "TICK", gameTimeMs: origin + 6000 + SCORING_LATENCY_MS, sungMidi: null, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "results" });
    if (state.phase === "results") {
      expect(state.result.coverages).toEqual([1, 0]);
      expect(state.result.stars).toBe(2);
    }
  });

  it("makes zero stars unreachable after any voiced sing sample, even in a rest", () => {
    const restExercise: Exercise = { ...SHORT, notes: [{ midi: 60, startBeat: 1, durationBeats: 1 }] };
    let state = stepMelody(createMelodyState(restExercise), { type: "BEGIN", gameTimeMs: 0, listenFirst: false });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 4000, sungMidi: 77, octaveAgnostic: true });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 6000 + SCORING_LATENCY_MS, sungMidi: null, octaveAgnostic: true });
    expect(state.phase).toBe("results");
    if (state.phase === "results") expect(state.result).toMatchObject({ anyVoiced: true, stars: 1 });
  });

  it("returns identity during uninterrupted hit runs", () => {
    let state: MelodyState = singState();
    state = stepMelody(state, { type: "TICK", gameTimeMs: 4000, sungMidi: 60, octaveAgnostic: true });
    const same = stepMelody(state, { type: "TICK", gameTimeMs: 4050, sungMidi: 60, octaveAgnostic: true });
    expect(same).toBe(state);
  });

  it("keeps visual indices authored-time while banking compensated quarter-note scoring through the final tail", () => {
    let state = stepMelody(createMelodyState(QUARTERS), { type: "BEGIN", gameTimeMs: 0, listenFirst: false });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 2400, sungMidi: null, octaveAgnostic: true });
    expect(state.phase).toBe("singPass");
    if (state.phase !== "singPass") return;

    state = stepMelody(state, { type: "TICK", gameTimeMs: 2540, sungMidi: 60, octaveAgnostic: true });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 3100, sungMidi: 60, octaveAgnostic: true });
    expect(currentMelodyNoteIndex(state, 3100)).toBe(1);
    expect(currentMelodyScoringNoteIndex(state, 3100)).toBe(0);
    if (state.phase !== "singPass") return;
    expect(state.activeNoteIndex).toBe(1);
    expect(state.hitRunNoteIndex).toBe(0);

    state = stepMelody(state, { type: "TICK", gameTimeMs: 3140, sungMidi: 62, octaveAgnostic: true });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 3740, sungMidi: 62, octaveAgnostic: true });
    expect(state.phase).toBe("results");
    if (state.phase === "results") {
      expect(state.result.coverages).toEqual([1, 1]);
      expect(state.result.medals).toEqual(["gold", "gold"]);
    }
  });

  it("keeps listen-pass indices and deadline on authored time", () => {
    let state = stepMelody(createMelodyState(QUARTERS), { type: "BEGIN", gameTimeMs: 0, listenFirst: true });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 2400, sungMidi: null, octaveAgnostic: true });
    expect(state.phase).toBe("listenPass");
    expect(currentMelodyNoteIndex(state, 3100)).toBe(1);
    state = stepMelody(state, { type: "TICK", gameTimeMs: 3600, sungMidi: null, octaveAgnostic: true });
    expect(state.phase).toBe("countIn");
  });
});
