import { describe, expect, it } from "vitest";
import type { Exercise } from "../exercises/types";
import { GUARD_GAP_MS, OCTAVE_INDICATOR_HIDE_DELAY_MS, TONE_MS } from "../config";
import { createEchoState, stepEcho, type EchoState } from "./echoEngine";
import { createMelodyState, stepMelody } from "./melodyEngine";
import { loadMelodyRuntime, projectEchoRuntime, projectMelodyRuntime, resetEchoRuntime, resetMelodyRuntime, runtime } from "./runtime";

const ROUND = [60, 64, 67, 60, 67] as const;
const ONE_NOTE: Exercise = {
  id: "one-note",
  title: "One note",
  emoji: "⭐",
  bpm: 60,
  leadInBeats: 4,
  transposable: true,
  notes: [{ midi: 60, startBeat: 0, durationBeats: 1 }],
};

function listeningEchoState(): EchoState {
  let state = stepEcho(createEchoState(1, ROUND), { type: "BEGIN", gameTimeMs: 0 });
  state = stepEcho(state, { type: "TICK", gameTimeMs: TONE_MS, sungMidi: null, octaveAgnostic: true });
  state = stepEcho(state, { type: "TICK", gameTimeMs: TONE_MS + GUARD_GAP_MS, sungMidi: null, octaveAgnostic: true });
  expect(state.phase).toBe("listening");
  return state;
}

function setSungMidi(midi: number | null): void {
  runtime.raw = midi == null ? null : { midi, clarity: 0.97, rmsDb: -20 };
  runtime.midi = midi;
}

describe("raw octave note runtime projection", () => {
  it("keeps the comet on C4 while exposing a raw C3 octave", () => {
    const state = listeningEchoState();
    resetEchoRuntime();
    setSungMidi(48);

    projectEchoRuntime(state, TONE_MS + GUARD_GAP_MS, true, "letters");

    expect(runtime.echo.sungDisplayMidi).toBe(60);
    expect(runtime.echo).toMatchObject({ rawNoteVisible: true, rawNoteRoundedMidi: 48, rawNoteLabel: "♪ C3" });

    resetEchoRuntime();
    setSungMidi(60.35);
    projectEchoRuntime(state, TONE_MS + GUARD_GAP_MS + 1, true, "letters");
    expect(runtime.echo.rawNoteVisible).toBe(false);
    resetEchoRuntime();
    setSungMidi(null);
  });

  it("uses cached solfège labels until the rounded raw MIDI changes", () => {
    const state = listeningEchoState();
    resetEchoRuntime();
    setSungMidi(48.1);
    projectEchoRuntime(state, TONE_MS + GUARD_GAP_MS, true, "solfege");
    const label = runtime.echo.rawNoteLabel;

    setSungMidi(48.4);
    projectEchoRuntime(state, TONE_MS + GUARD_GAP_MS + 1, true, "solfege");

    expect(runtime.echo.rawNoteRoundedMidi).toBe(48);
    expect(runtime.echo.rawNoteLabel).toBe("♪ do3");
    expect(runtime.echo.rawNoteLabel).toBe(label);
    resetEchoRuntime();
    setSungMidi(null);
  });

  it("holds through brief octave-boundary chatter, but clears on silence and outside an active Melody note", () => {
    const echo = listeningEchoState();
    resetEchoRuntime();
    setSungMidi(48);
    projectEchoRuntime(echo, 1_000, true, "letters");
    setSungMidi(60);
    projectEchoRuntime(echo, 1_001, true, "letters");
    expect(runtime.echo.rawNoteVisible).toBe(true);
    projectEchoRuntime(echo, 1_001 + OCTAVE_INDICATOR_HIDE_DELAY_MS, true, "letters");
    expect(runtime.echo.rawNoteVisible).toBe(false);

    let melody = stepMelody(createMelodyState(ONE_NOTE), { type: "BEGIN", gameTimeMs: 0, listenFirst: false });
    melody = stepMelody(melody, { type: "TICK", gameTimeMs: 4_000, sungMidi: null, octaveAgnostic: true });
    expect(melody.phase).toBe("singPass");
    resetMelodyRuntime();
    loadMelodyRuntime(ONE_NOTE, "letters");
    setSungMidi(48);
    projectMelodyRuntime(melody, 4_000, true, "letters");
    expect(runtime.melody.rawNoteVisible).toBe(true);
    setSungMidi(null);
    projectMelodyRuntime(melody, 4_001, true, "letters");
    expect(runtime.melody.rawNoteVisible).toBe(false);

    const countIn = stepMelody(createMelodyState(ONE_NOTE), { type: "BEGIN", gameTimeMs: 0, listenFirst: false });
    setSungMidi(48);
    projectMelodyRuntime(countIn, 0, true, "letters");
    expect(runtime.melody.rawNoteVisible).toBe(false);
    resetEchoRuntime();
    resetMelodyRuntime();
    setSungMidi(null);
  });
});
