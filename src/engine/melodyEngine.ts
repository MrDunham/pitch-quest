import type { Exercise } from "../exercises/types";
import { SCORING_LATENCY_MS, SONG_SPEED_VALUES, type SongSpeed } from "../config";
import {
  bankHitRun,
  coverageForNote,
  isMelodyHit,
  meanCoverage,
  medalForCoverage,
  noteWindowMs,
  overlapMs,
  starsForCoverage,
  type MelodyMedal,
} from "./scoring";

interface MelodyBase {
  exercise: Exercise;
  speed: SongSpeed;
  beatMs: number;
  phaseEnteredAtMs: number;
  countTickCue: number;
  countTickBeat: number;
  listenToneCue: number;
  listenToneNoteIndex: number;
}

export interface MelodyResult {
  exerciseId: string;
  coverages: readonly number[];
  medals: readonly MelodyMedal[];
  meanCoverage: number;
  stars: 0 | 1 | 2 | 3;
  anyVoiced: boolean;
}

export type MelodyState =
  | (MelodyBase & { phase: "idle" })
  | (MelodyBase & { phase: "countIn"; destination: "listenPass" | "singPass"; passOriginMs: number; endsAtMs: number; lastCountBeat: number })
  | (MelodyBase & { phase: "listenPass"; passOriginMs: number; endsAtMs: number; nextToneIndex: number; activeNoteIndex: number })
  | (MelodyBase & { phase: "singPass"; passOriginMs: number; endsAtMs: number; activeNoteIndex: number; hitMsByNote: readonly number[]; hitRunNoteIndex: number; hitRunStartedAtMs: number | null; anyVoiced: boolean; medals: readonly MelodyMedal[] })
  | (MelodyBase & { phase: "results"; result: MelodyResult });

export type MelodyEvent =
  | { type: "BEGIN"; gameTimeMs: number; listenFirst: boolean }
  | { type: "TICK"; gameTimeMs: number; sungMidi: number | null; octaveAgnostic: boolean }
  | { type: "RESET"; gameTimeMs: number };

export function validateExercise(exercise: Exercise): void {
  if (!exercise.id || !Number.isFinite(exercise.bpm) || exercise.bpm <= 0 || !Number.isFinite(exercise.leadInBeats) || exercise.leadInBeats < 0 || exercise.notes.length === 0) {
    throw new Error("Melody exercise needs an id, notes, positive BPM, and a lead-in");
  }
  let previousEnd = 0;
  for (let i = 0; i < exercise.notes.length; i++) {
    const note = exercise.notes[i];
    if (!Number.isInteger(note.midi) || note.midi < 0 || note.midi > 127 || !Number.isFinite(note.startBeat) || note.startBeat < 0 || !Number.isFinite(note.durationBeats) || note.durationBeats <= 0 || (i > 0 && note.startBeat < previousEnd)) {
      throw new Error("Melody notes must be valid, sorted, and non-overlapping");
    }
    previousEnd = note.startBeat + note.durationBeats;
  }
}

function idleState(exercise: Exercise, speed: SongSpeed, gameTimeMs: number, cues?: MelodyBase): MelodyState {
  return {
    exercise,
    speed,
    beatMs: 60000 / (exercise.bpm * speed),
    phaseEnteredAtMs: gameTimeMs,
    countTickCue: cues?.countTickCue ?? 0,
    countTickBeat: 0,
    listenToneCue: cues?.listenToneCue ?? 0,
    listenToneNoteIndex: -1,
    phase: "idle",
  };
}

export function createMelodyState(exercise: Exercise, speed: SongSpeed): MelodyState {
  validateExercise(exercise);
  if (!SONG_SPEED_VALUES.some((value) => value === speed)) throw new Error("Unsupported song speed");
  return idleState(exercise, speed, 0);
}

function exerciseEndMs(state: Pick<MelodyBase, "exercise" | "beatMs">, passOriginMs: number): number {
  const last = state.exercise.notes[state.exercise.notes.length - 1];
  return passOriginMs + (state.exercise.leadInBeats + last.startBeat + last.durationBeats) * state.beatMs;
}

export function currentMelodyNoteIndex(state: MelodyState, gameTimeMs: number): number {
  if (state.phase !== "listenPass" && state.phase !== "singPass") return -1;
  for (let i = 0; i < state.exercise.notes.length; i++) {
    const note = state.exercise.notes[i];
    const startMs = state.passOriginMs + (state.exercise.leadInBeats + note.startBeat) * state.beatMs;
    if (gameTimeMs >= startMs && gameTimeMs < startMs + note.durationBeats * state.beatMs) return i;
  }
  return -1;
}

/** Scoring windows are latency-compensated; visual indices remain authored-time. */
export function currentMelodyScoringNoteIndex(state: MelodyState, gameTimeMs: number): number {
  if (state.phase !== "singPass") return -1;
  for (let i = 0; i < state.exercise.notes.length; i++) {
    const note = state.exercise.notes[i];
    const startMs = state.passOriginMs + (state.exercise.leadInBeats + note.startBeat) * state.beatMs + SCORING_LATENCY_MS;
    if (gameTimeMs >= startMs && gameTimeMs < startMs + note.durationBeats * state.beatMs) return i;
  }
  return -1;
}

function beginCountIn(state: MelodyState, gameTimeMs: number, destination: "listenPass" | "singPass"): MelodyState {
  const endsAtMs = gameTimeMs + state.exercise.leadInBeats * state.beatMs;
  return { ...state, phaseEnteredAtMs: gameTimeMs, phase: "countIn", destination, passOriginMs: gameTimeMs, endsAtMs, lastCountBeat: 0, countTickCue: state.countTickCue + 1, countTickBeat: 1 };
}

function enterListen(state: Extract<MelodyState, { phase: "countIn" }>): MelodyState {
  return { ...state, phaseEnteredAtMs: state.endsAtMs, phase: "listenPass", endsAtMs: exerciseEndMs(state, state.passOriginMs), nextToneIndex: 0, activeNoteIndex: -1 };
}

function enterSing(state: Extract<MelodyState, { phase: "countIn" }>): MelodyState {
  const count = state.exercise.notes.length;
  return { ...state, phaseEnteredAtMs: state.endsAtMs, phase: "singPass", endsAtMs: exerciseEndMs(state, state.passOriginMs) + SCORING_LATENCY_MS, activeNoteIndex: -1, hitMsByNote: Array<number>(count).fill(0), hitRunNoteIndex: -1, hitRunStartedAtMs: null, anyVoiced: false, medals: Array<MelodyMedal>(count).fill("neutral") };
}

function bankRun(state: Extract<MelodyState, { phase: "singPass" }>, runEndMs: number): Extract<MelodyState, { phase: "singPass" }> {
  if (state.hitRunStartedAtMs == null || state.hitRunNoteIndex < 0) return state;
  const note = state.exercise.notes[state.hitRunNoteIndex];
  const window = noteWindowMs(note, state.exercise.leadInBeats, state.beatMs, state.passOriginMs);
  const hitMsByNote = bankHitRun(state.hitMsByNote, state.hitRunNoteIndex, state.hitRunStartedAtMs, runEndMs, window);
  return hitMsByNote === state.hitMsByNote ? { ...state, hitRunStartedAtMs: null, hitRunNoteIndex: -1 } : { ...state, hitMsByNote, hitRunStartedAtMs: null, hitRunNoteIndex: -1 };
}

export function effectiveNoteHitMs(state: MelodyState, noteIndex: number, gameTimeMs: number): number {
  if (state.phase !== "singPass" || noteIndex < 0 || noteIndex >= state.exercise.notes.length) return 0;
  let hitMs = state.hitMsByNote[noteIndex];
  if (state.hitRunNoteIndex === noteIndex && state.hitRunStartedAtMs != null) {
    const window = noteWindowMs(state.exercise.notes[noteIndex], state.exercise.leadInBeats, state.beatMs, state.passOriginMs);
    hitMs += overlapMs(state.hitRunStartedAtMs, Math.min(gameTimeMs, state.endsAtMs), window.eligibleStartMs, window.eligibleEndMs);
  }
  return hitMs;
}

function medalsAt(state: Extract<MelodyState, { phase: "singPass" }>, gameTimeMs: number): readonly MelodyMedal[] {
  let medals: MelodyMedal[] | null = null;
  for (let i = 0; i < state.exercise.notes.length; i++) {
    const window = noteWindowMs(state.exercise.notes[i], state.exercise.leadInBeats, state.beatMs, state.passOriginMs);
    const hitMs = effectiveNoteHitMs(state, i, gameTimeMs);
    const medal = medalForCoverage(coverageForNote(hitMs, window));
    if (medal !== (medals ?? state.medals)[i]) {
      (medals ??= state.medals.slice())[i] = medal;
    }
  }
  return medals ?? state.medals;
}

export function finishMelodyResult(state: Extract<MelodyState, { phase: "singPass" }>): MelodyResult {
  const coverages: number[] = Array(state.exercise.notes.length);
  const medals: MelodyMedal[] = Array(state.exercise.notes.length);
  for (let i = 0; i < state.exercise.notes.length; i++) {
    const window = noteWindowMs(state.exercise.notes[i], state.exercise.leadInBeats, state.beatMs, state.passOriginMs);
    const coverage = coverageForNote(state.hitMsByNote[i], window);
    coverages[i] = coverage;
    medals[i] = medalForCoverage(coverage);
  }
  const mean = meanCoverage(coverages);
  return { exerciseId: state.exercise.id, coverages, medals, meanCoverage: mean, stars: starsForCoverage(mean, state.anyVoiced), anyVoiced: state.anyVoiced };
}

function updateCountIn(state: Extract<MelodyState, { phase: "countIn" }>, gameTimeMs: number): MelodyState {
  // Cap at this phase's deadline so a sparse tick banks every count-in onset
  // before it enters the next pass.
  const cueTimeMs = Math.min(gameTimeMs, state.endsAtMs);
  const beat = Math.min(state.exercise.leadInBeats - 1, Math.floor((cueTimeMs - state.passOriginMs) / state.beatMs));
  const updated = beat <= state.lastCountBeat
    ? state
    : { ...state, lastCountBeat: beat, countTickCue: state.countTickCue + beat - state.lastCountBeat, countTickBeat: beat + 1 };
  if (gameTimeMs >= state.endsAtMs) return updated.destination === "listenPass" ? enterListen(updated) : enterSing(updated);
  return updated;
}

function updateListen(state: Extract<MelodyState, { phase: "listenPass" }>, gameTimeMs: number): MelodyState {
  const active = currentMelodyNoteIndex(state, gameTimeMs);
  const cueTimeMs = Math.min(gameTimeMs, state.endsAtMs);
  let nextToneIndex = state.nextToneIndex;
  while (nextToneIndex < state.exercise.notes.length) {
    const note = state.exercise.notes[nextToneIndex];
    const onsetMs = state.passOriginMs + (state.exercise.leadInBeats + note.startBeat) * state.beatMs;
    if (onsetMs > cueTimeMs) break;
    nextToneIndex++;
  }
  const advanced = nextToneIndex - state.nextToneIndex;
  const updated = advanced === 0
    ? active === state.activeNoteIndex ? state : { ...state, activeNoteIndex: active }
    : {
      ...state,
      activeNoteIndex: active,
      nextToneIndex,
      listenToneCue: state.listenToneCue + advanced,
      listenToneNoteIndex: nextToneIndex - 1,
    };
  if (gameTimeMs >= state.endsAtMs) return beginCountIn(updated, state.endsAtMs, "singPass");
  return updated;
}

function updateSing(state: Extract<MelodyState, { phase: "singPass" }>, event: Extract<MelodyEvent, { type: "TICK" }>): MelodyState {
  if (event.gameTimeMs >= state.endsAtMs) {
    const banked = bankRun(state, state.endsAtMs);
    const result = finishMelodyResult(banked);
    return { ...banked, phaseEnteredAtMs: state.endsAtMs, phase: "results", result };
  }
  const active = currentMelodyNoteIndex(state, event.gameTimeMs);
  const scoringIndex = currentMelodyScoringNoteIndex(state, event.gameTimeMs);
  let next = state;
  if (event.sungMidi != null && !next.anyVoiced) next = { ...next, anyVoiced: true };
  if (next.hitRunStartedAtMs != null && next.hitRunNoteIndex !== scoringIndex) next = bankRun(next, event.gameTimeMs);
  if (next.activeNoteIndex !== active) next = { ...next, activeNoteIndex: active };
  const target = scoringIndex < 0 ? null : next.exercise.notes[scoringIndex].midi;
  const hit = target != null && isMelodyHit(event.sungMidi, target, event.octaveAgnostic);
  if (hit) {
    if (next.hitRunStartedAtMs == null) next = { ...next, hitRunNoteIndex: scoringIndex, hitRunStartedAtMs: event.gameTimeMs };
  } else if (next.hitRunStartedAtMs != null) {
    next = bankRun(next, event.gameTimeMs);
  }
  const medals = medalsAt(next, event.gameTimeMs);
  return medals === next.medals ? next : { ...next, medals };
}

export function stepMelody(state: MelodyState, event: MelodyEvent): MelodyState {
  if (!Number.isFinite(event.gameTimeMs)) return state;
  if (event.type === "BEGIN") return state.phase === "idle" ? beginCountIn(state, event.gameTimeMs, event.listenFirst ? "listenPass" : "singPass") : state;
  if (event.type === "RESET") return state.phase === "idle" || state.phase === "results" ? idleState(state.exercise, state.speed, event.gameTimeMs, state) : state;
  let next = state;
  // A tick can cross several scheduled pass deadlines. Each transition is
  // anchored to its own deadline; the loop is bounded by the fixed phase path.
  for (let i = 0; i < 5; i++) {
    const before = next;
    if (next.phase === "countIn") next = updateCountIn(next, event.gameTimeMs);
    else if (next.phase === "listenPass") next = updateListen(next, event.gameTimeMs);
    else if (next.phase === "singPass") next = updateSing(next, event);
    else return next;
    if (next.phase === "idle" || next.phase === "results") return next;
    // A phase transition needs one more pass to emit the first listen tone or
    // classify the sample in its new scheduled phase. Ordinary updates stop.
    if (next.phase !== before.phase) continue;
    if ((next.phase === "countIn" && event.gameTimeMs >= next.endsAtMs) || (next.phase === "listenPass" && event.gameTimeMs >= next.endsAtMs) || (next.phase === "singPass" && event.gameTimeMs >= next.endsAtMs)) continue;
    return next;
  }
  return next;
}
