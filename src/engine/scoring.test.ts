import { describe, expect, it } from "vitest";
import { ONSET_GRACE_MS, RELEASE_GRACE_MS, SCORING_LATENCY_MS } from "../config";
import type { ExerciseNote } from "../exercises/types";
import {
  bankHitRun,
  coverageForNote,
  isMelodyHit,
  medalForCoverage,
  meanCoverage,
  noteWindowMs,
  onsetGraceForDurationMs,
  releaseGraceForDurationMs,
  eligibleDurationForDurationMs,
  starsForCoverage,
} from "./scoring";

const CORE = ONSET_GRACE_MS + RELEASE_GRACE_MS; // total unscored grace on a long note (350ms)

const NOTE: ExerciseNote = { midi: 60, startBeat: 0, durationBeats: 1 };

describe("Melody scoring", () => {
  it("shifts scoring windows and trims onset + breath grace from both ends", () => {
    const window = noteWindowMs({ midi: 60, startBeat: 0, durationBeats: 0.75 }, 4, 1000, 0);
    expect(window).toEqual({ startMs: 4_140, endMs: 4_890, eligibleStartMs: 4_340, eligibleEndMs: 4_740 });
    expect(window.eligibleEndMs - window.eligibleStartMs).toBe(750 - CORE);
    expect(SCORING_LATENCY_MS).toBe(140);
  });

  it("excludes onset + breath grace and banks timestamp overlap across a large jump", () => {
    const window = noteWindowMs(NOTE, 4, 1000, 0);
    const banked = bankHitRun([0], 0, window.startMs, window.endMs + 9_000, window);
    expect(banked[0]).toBe(1000 - CORE);
    expect(coverageForNote(banked[0], window)).toBe(1);
  });

  it("lets a child release early for a breath without losing coverage", () => {
    // 1000ms note; sing only up to where the breath zone begins, then go silent.
    const window = noteWindowMs(NOTE, 4, 1000, 0);
    const breathStartsMs = window.eligibleEndMs; // last 150ms is unscored
    const banked = bankHitRun([0], 0, window.startMs, breathStartsMs, window);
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

  it("caps onset + breath grace fractionally for short notes and keeps all coverage finite", () => {
    // Long notes: full absolute grace on each end (200ms + 150ms).
    expect(onsetGraceForDurationMs(500)).toBe(200);
    expect(releaseGraceForDurationMs(500)).toBe(150);
    expect(eligibleDurationForDurationMs(500)).toBe(150);
    expect(onsetGraceForDurationMs(1000)).toBe(200);
    expect(releaseGraceForDurationMs(1000)).toBe(150);
    expect(eligibleDurationForDurationMs(1000)).toBe(650);
    // Short note (180ms): both grace ends shrink with the note, core stays positive.
    expect(onsetGraceForDurationMs(180)).toBe(72);
    expect(releaseGraceForDurationMs(180)).toBeCloseTo(63); // 0.35×180 = 62.999… in float
    expect(eligibleDurationForDurationMs(180)).toBeCloseTo(45);
    for (const duration of [0, -1, Number.NaN, Infinity]) {
      expect(onsetGraceForDurationMs(duration)).toBe(0);
      expect(releaseGraceForDurationMs(duration)).toBe(0);
      expect(eligibleDurationForDurationMs(duration)).toBe(0);
    }
    expect(coverageForNote(1, { eligibleStartMs: 2, eligibleEndMs: 2 })).toBe(0);
    expect(coverageForNote(1, { eligibleStartMs: 3, eligibleEndMs: 2 })).toBe(0);
    expect(coverageForNote(-4, { eligibleStartMs: 0, eligibleEndMs: 10 })).toBe(0);
    expect(coverageForNote(20, { eligibleStartMs: 0, eligibleEndMs: 10 })).toBe(1);
  });

  it("keeps a positive scored core for the shortest authored notes at any speed", () => {
    // 0.3-beat note at 1.5× (Itsy Bitsy's fastest): ~174ms. Core must stay > 0.
    for (const durationMs of [45, 108, 174, 180, 260]) {
      const eligible = eligibleDurationForDurationMs(durationMs);
      expect(eligible, `duration ${durationMs}ms`).toBeGreaterThan(0);
      expect(eligible).toBeLessThan(durationMs);
    }
  });

  it("banks exactly the positive eligible time of a short note", () => {
    const window = noteWindowMs({ midi: 60, startBeat: 0, durationBeats: 0.18 }, 0, 1000, 0);
    const banked = bankHitRun([0], 0, window.startMs, window.endMs, window);
    expect(banked[0]).toBeCloseTo(45);
    expect(coverageForNote(banked[0], window)).toBe(1);
  });
});
