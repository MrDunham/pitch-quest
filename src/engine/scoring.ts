import {
  HIT_TOLERANCE_CENTS,
  MELODY_GOLD_COVERAGE,
  MELODY_SILVER_COVERAGE,
  MELODY_STAR_1_COVERAGE,
  MELODY_STAR_2_COVERAGE,
  MELODY_STAR_3_COVERAGE,
  ONSET_GRACE_MS,
  ONSET_GRACE_MAX_FRACTION,
  RELEASE_GRACE_MS,
  RELEASE_GRACE_MAX_FRACTION,
  SCORING_LATENCY_MS,
} from "../config";
import type { ExerciseNote } from "../exercises/types";
import { centsOff, centsOffFolded } from "../pitch/math";

export type MelodyMedal = "neutral" | "silver" | "gold";

export interface NoteWindow {
  startMs: number;
  endMs: number;
  eligibleStartMs: number;
  eligibleEndMs: number;
}

export function noteWindowMs(note: ExerciseNote, leadInBeats: number, beatMs: number, passOriginMs: number): NoteWindow {
  const authoredStartMs = passOriginMs + (leadInBeats + note.startBeat) * beatMs;
  const authoredEndMs = authoredStartMs + note.durationBeats * beatMs;
  return eligibleWindowMs(authoredStartMs, authoredEndMs);
}

export function eligibleWindowMs(authoredStartMs: number, authoredEndMs: number): NoteWindow {
  const startMs = authoredStartMs + SCORING_LATENCY_MS;
  const endMs = Math.max(startMs, authoredEndMs + SCORING_LATENCY_MS);
  const windowMs = endMs - startMs;
  return {
    startMs,
    endMs,
    eligibleStartMs: startMs + onsetGraceForDurationMs(windowMs),
    eligibleEndMs: endMs - releaseGraceForDurationMs(windowMs),
  };
}

function safeDuration(durationMs: number): number {
  return Number.isFinite(durationMs) ? Math.max(0, durationMs) : 0;
}

export function onsetGraceForDurationMs(durationMs: number): number {
  const safeDurationMs = safeDuration(durationMs);
  return Math.min(ONSET_GRACE_MS, ONSET_GRACE_MAX_FRACTION * safeDurationMs);
}

/** Unscored "breath" tail. Fraction cap plus the onset cap always leave a positive scored core. */
export function releaseGraceForDurationMs(durationMs: number): number {
  const safeDurationMs = safeDuration(durationMs);
  return Math.min(RELEASE_GRACE_MS, RELEASE_GRACE_MAX_FRACTION * safeDurationMs);
}

export function eligibleDurationForDurationMs(durationMs: number): number {
  const safeDurationMs = safeDuration(durationMs);
  return Math.max(0, safeDurationMs - onsetGraceForDurationMs(safeDurationMs) - releaseGraceForDurationMs(safeDurationMs));
}

export function eligibleDurationMs(window: Pick<NoteWindow, "eligibleStartMs" | "eligibleEndMs">): number {
  return safeDuration(window.eligibleEndMs - window.eligibleStartMs);
}

export function overlapMs(runStartMs: number, runEndMs: number, windowStartMs: number, windowEndMs: number): number {
  return Math.max(0, Math.min(runEndMs, windowEndMs) - Math.max(runStartMs, windowStartMs));
}

export function isMelodyHit(sungMidi: number | null, targetMidi: number, octaveAgnostic: boolean): boolean {
  if (sungMidi == null) return false;
  const error = octaveAgnostic ? centsOffFolded(sungMidi, targetMidi) : centsOff(sungMidi, targetMidi);
  // Decimal MIDI values can represent an exact 60-cent boundary as
  // 60.00000000000014; keep the documented inclusive edge inclusive.
  return Math.abs(error) <= HIT_TOLERANCE_CENTS + Number.EPSILON * 1024;
}

export function coverageForNote(hitMs: number, window: Pick<NoteWindow, "eligibleStartMs" | "eligibleEndMs">): number {
  const eligible = eligibleDurationMs(window);
  return eligible === 0 ? 0 : Math.min(1, Math.max(0, hitMs / eligible));
}

export function medalForCoverage(coverage: number): MelodyMedal {
  return coverage >= MELODY_GOLD_COVERAGE ? "gold" : coverage >= MELODY_SILVER_COVERAGE ? "silver" : "neutral";
}

export function meanCoverage(coverages: readonly number[]): number {
  if (coverages.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < coverages.length; i++) total += Math.min(1, Math.max(0, coverages[i]));
  return total / coverages.length;
}

export function starsForCoverage(mean: number, anyVoiced: boolean): 0 | 1 | 2 | 3 {
  const base: 0 | 1 | 2 | 3 = mean >= MELODY_STAR_3_COVERAGE ? 3 : mean >= MELODY_STAR_2_COVERAGE ? 2 : mean >= MELODY_STAR_1_COVERAGE ? 1 : 0;
  return (anyVoiced && base === 0 ? 1 : base) as 0 | 1 | 2 | 3;
}

/** Bank an intersected hit run without allocating for zero-duration overlap. */
export function bankHitRun(hitMsByNote: readonly number[], noteIndex: number, runStartMs: number, runEndMs: number, window: Pick<NoteWindow, "eligibleStartMs" | "eligibleEndMs">): readonly number[] {
  const added = overlapMs(runStartMs, runEndMs, window.eligibleStartMs, window.eligibleEndMs);
  if (added <= 0 || noteIndex < 0 || noteIndex >= hitMsByNote.length) return hitMsByNote;
  const next = hitMsByNote.slice();
  next[noteIndex] += added;
  return next;
}
