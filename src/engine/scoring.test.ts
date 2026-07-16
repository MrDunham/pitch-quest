import { describe, expect, it } from "vitest";
import { ONSET_GRACE_MS, SCORING_LATENCY_MS } from "../config";
import type { ExerciseNote } from "../exercises/types";
import {
  bankHitRun,
  coverageForNote,
  isMelodyHit,
  medalForCoverage,
  meanCoverage,
  noteWindowMs,
  onsetGraceForDurationMs,
  eligibleDurationForDurationMs,
  starsForCoverage,
} from "./scoring";

const NOTE: ExerciseNote = { midi: 60, startBeat: 0, durationBeats: 1 };

describe("Melody scoring", () => {
  it("shifts scoring windows without changing their eligible duration", () => {
    const window = noteWindowMs({ midi: 60, startBeat: 0, durationBeats: 0.75 }, 4, 1000, 0);
    expect(window).toEqual({ startMs: 4_140, endMs: 4_890, eligibleStartMs: 4_340, eligibleEndMs: 4_890 });
    expect(window.eligibleEndMs - window.eligibleStartMs).toBe(750 - ONSET_GRACE_MS);
    expect(SCORING_LATENCY_MS).toBe(140);
  });

  it("excludes onset grace and banks timestamp overlap across a large jump", () => {
    const window = noteWindowMs(NOTE, 4, 1000, 0);
    const banked = bankHitRun([0], 0, window.startMs, window.endMs + 9_000, window);
    expect(banked[0]).toBe(1000 - ONSET_GRACE_MS);
    expect(coverageForNote(banked[0], window)).toBe(1);
  });

  it("uses inclusive folded matching and respects octave matching settings", () => {
    expect(isMelodyHit(60.6, 60, true)).toBe(true);
    expect(isMelodyHit(72, 60, true)).toBe(true);
    expect(isMelodyHit(72, 60, false)).toBe(false);
  });

  it("classifies medal and star boundaries with an encouraging voiced floor", () => {
    expect(medalForCoverage(0.399)).toBe("neutral");
    expect(medalForCoverage(0.4)).toBe("silver");
    expect(medalForCoverage(0.7)).toBe("gold");
    expect(starsForCoverage(0.249, false)).toBe(0);
    expect(starsForCoverage(0.25, false)).toBe(1);
    expect(starsForCoverage(0.5, false)).toBe(2);
    expect(starsForCoverage(0.75, false)).toBe(3);
    expect(starsForCoverage(0, true)).toBe(1);
    expect(meanCoverage([2, -1])).toBe(0.5);
  });

  it("caps onset grace fractionally for short notes and keeps all coverage finite", () => {
    expect(onsetGraceForDurationMs(500)).toBe(200);
    expect(eligibleDurationForDurationMs(500)).toBe(300);
    expect(onsetGraceForDurationMs(1000)).toBe(200);
    expect(eligibleDurationForDurationMs(1000)).toBe(800);
    expect(onsetGraceForDurationMs(180)).toBe(72);
    expect(eligibleDurationForDurationMs(180)).toBe(108);
    for (const duration of [0, -1, Number.NaN, Infinity]) {
      expect(onsetGraceForDurationMs(duration)).toBe(0);
      expect(eligibleDurationForDurationMs(duration)).toBe(0);
    }
    expect(coverageForNote(1, { eligibleStartMs: 2, eligibleEndMs: 2 })).toBe(0);
    expect(coverageForNote(1, { eligibleStartMs: 3, eligibleEndMs: 2 })).toBe(0);
    expect(coverageForNote(-4, { eligibleStartMs: 0, eligibleEndMs: 10 })).toBe(0);
    expect(coverageForNote(20, { eligibleStartMs: 0, eligibleEndMs: 10 })).toBe(1);
  });

  it("banks exactly the positive eligible time of a short note", () => {
    const window = noteWindowMs({ midi: 60, startBeat: 0, durationBeats: 0.18 }, 0, 1000, 0);
    const banked = bankHitRun([0], 0, window.startMs, window.endMs, window);
    expect(banked[0]).toBe(108);
    expect(coverageForNote(banked[0], window)).toBe(1);
  });
});
