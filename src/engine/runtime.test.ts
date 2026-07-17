import { describe, expect, it } from "vitest";
import type { Exercise } from "../exercises/types";
import { BUILTIN_SONGS } from "../exercises/songs";
import { GUARD_GAP_MS, OCTAVE_INDICATOR_HIDE_DELAY_MS, PX_PER_SEC, TONE_MS } from "../config";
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

const COMPENSATED_PAIR: Exercise = {
  id: "compensated-pair",
  title: "Compensated pair",
  emoji: "⭐",
  bpm: 100,
  leadInBeats: 4,
  transposable: true,
  notes: [{ midi: 60, startBeat: 0, durationBeats: 1 }, { midi: 62, startBeat: 1, durationBeats: 1 }],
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

    let melody = stepMelody(createMelodyState(ONE_NOTE, 1), { type: "BEGIN", gameTimeMs: 0, listenFirst: false });
    melody = stepMelody(melody, { type: "TICK", gameTimeMs: 4_000, sungMidi: null, octaveAgnostic: true });
    expect(melody.phase).toBe("singPass");
    resetMelodyRuntime();
    loadMelodyRuntime(ONE_NOTE, "letters", melody.beatMs);
    setSungMidi(48);
    projectMelodyRuntime(melody, 4_140, true, "letters");
    expect(runtime.melody.rawNoteVisible).toBe(true);
    setSungMidi(null);
    projectMelodyRuntime(melody, 4_141, true, "letters");
    expect(runtime.melody.rawNoteVisible).toBe(false);

    const countIn = stepMelody(createMelodyState(ONE_NOTE, 1), { type: "BEGIN", gameTimeMs: 0, listenFirst: false });
    setSungMidi(48);
    projectMelodyRuntime(countIn, 0, true, "letters");
    expect(runtime.melody.rawNoteVisible).toBe(false);
    resetEchoRuntime();
    resetMelodyRuntime();
    setSungMidi(null);
  });
});

describe("Melody runtime songbook cache", () => {
  const LYRIC_NOTE: Exercise = { ...ONE_NOTE, id: "lyric-note", notes: [{ midi: 60, startBeat: 0, durationBeats: 0.18, lyric: "Hi" }] };

  it("uses supplied beat duration for geometry and fractional eligible fill", () => {
    resetMelodyRuntime();
    loadMelodyRuntime(LYRIC_NOTE, "letters", 1000 / 1.5);
    expect(runtime.melody.beatPx).toBeCloseTo(PX_PER_SEC / 1.5);
    expect(runtime.melody.bars[0]).toMatchObject({ lyric: "Hi", lyricPassed: false });
    expect(runtime.melody.bars[0].eligibleDurationMs).toBeCloseTo(30);
    const firstBar = runtime.melody.bars[0];
    loadMelodyRuntime(LYRIC_NOTE, "letters", 1000 / 1.5);
    expect(runtime.melody.bars[0]).toBe(firstBar);
    loadMelodyRuntime(LYRIC_NOTE, "letters", 1000);
    expect(runtime.melody.beatPx).toBe(PX_PER_SEC);
  });

  it("tracks lyric passage independently through listen, sing, and results", () => {
    let state = stepMelody(createMelodyState(LYRIC_NOTE, 1), { type: "BEGIN", gameTimeMs: 0, listenFirst: true });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 4000, sungMidi: null, octaveAgnostic: true });
    expect(state.phase).toBe("listenPass");
    if (state.phase !== "listenPass") return;
    projectMelodyRuntime(state, 4200, true, "letters");
    expect(runtime.melody.bars[0].lyricPassed).toBe(true);
    state = stepMelody(state, { type: "TICK", gameTimeMs: state.endsAtMs, sungMidi: null, octaveAgnostic: true });
    state = stepMelody(state, { type: "TICK", gameTimeMs: state.phase === "countIn" ? state.endsAtMs : 0, sungMidi: null, octaveAgnostic: true });
    if (state.phase !== "singPass") return;
    projectMelodyRuntime(state, state.endsAtMs, true, "letters");
    expect(runtime.melody.bars[0].lyricPassed).toBe(true);
  });

  it("keeps bars on authored time while reactive scoring and folded display use the compensated note", () => {
    let state = stepMelody(createMelodyState(COMPENSATED_PAIR, 1), { type: "BEGIN", gameTimeMs: 0, listenFirst: false });
    state = stepMelody(state, { type: "TICK", gameTimeMs: 2400, sungMidi: null, octaveAgnostic: true });
    expect(state.phase).toBe("singPass");
    if (state.phase !== "singPass") return;
    resetMelodyRuntime();
    loadMelodyRuntime(COMPENSATED_PAIR, "letters", state.beatMs);
    setSungMidi(48);

    projectMelodyRuntime(state, 3100, true, "letters");

    expect(runtime.melody.activeNoteIndex).toBe(1);
    expect(runtime.melody.bars[1].active).toBe(true);
    expect(runtime.melody).toMatchObject({ reactiveTargetMidi: 60, scoringOpen: true, sungDisplayMidi: 60 });
    resetMelodyRuntime();
    setSungMidi(null);
  });

  it("gets a perfect 1.5× Itsy Bitsy result from the runtime-projected demo target", () => {
    const itsy = BUILTIN_SONGS.find((song) => song.id === "itsy-bitsy-spider")!;
    let state = stepMelody(createMelodyState(itsy, 1.5), { type: "BEGIN", gameTimeMs: 0, listenFirst: false });
    state = stepMelody(state, { type: "TICK", gameTimeMs: itsy.leadInBeats * state.beatMs, sungMidi: null, octaveAgnostic: true });
    expect(state.phase).toBe("singPass");
    if (state.phase !== "singPass") return;
    const passOriginMs = state.passOriginMs;
    const deadlineMs = state.endsAtMs; // breath grace ends each note's window before the pass deadline
    resetMelodyRuntime();
    loadMelodyRuntime(itsy, "letters", state.beatMs);

    for (let i = 0; i < itsy.notes.length; i++) {
      const bar = runtime.melody.bars[i];
      const eligibleStartMs = passOriginMs + bar.eligibleStartOffsetMs;
      const eligibleEndMs = passOriginMs + bar.eligibleEndOffsetMs;
      projectMelodyRuntime(state, eligibleStartMs, true, "letters");
      const target = runtime.melody.reactiveTargetMidi;
      expect(target).toBe(itsy.notes[i].midi);
      // Sing a hair past each end of the eligible core (still inside the note's grace
      // padding) so the banked run fully covers it regardless of sub-ms float drift
      // between cached bar offsets and the reducer's own window.
      state = stepMelody(state, { type: "TICK", gameTimeMs: eligibleStartMs - 15, sungMidi: target, octaveAgnostic: true });
      state = stepMelody(state, { type: "TICK", gameTimeMs: eligibleEndMs + 15, sungMidi: null, octaveAgnostic: true });
    }
    // The frame loop keeps ticking to the pass deadline after the last note's breath zone.
    state = stepMelody(state, { type: "TICK", gameTimeMs: deadlineMs, sungMidi: null, octaveAgnostic: true });

    expect(state.phase).toBe("results");
    if (state.phase === "results") {
      expect(state.result.coverages).toEqual(Array(itsy.notes.length).fill(1));
      expect(state.result.medals).toEqual(Array(itsy.notes.length).fill("gold"));
      expect(state.result.stars).toBe(3);
    }
    resetMelodyRuntime();
  });
});
