import type { PitchReading, PitchSource } from "../pitch/PitchSource";
import { PitchSmoother } from "../pitch/smoothing";
import {
  HOLD_REQUIRED_MS,
  OCTAVE_INDICATOR_HIDE_DELAY_MS,
  OCTAVE_INDICATOR_SHIFT_SEMITONES,
  PX_PER_SEC,
  SCORING_LATENCY_MS,
} from "../config";
import { centsOffFolded, noteLabel, noteName, type NoteStyle } from "../pitch/math";
import { currentEchoTarget, effectiveHeldMs, type EchoState } from "./echoEngine";
import { currentMelodyNoteIndex, currentMelodyScoringNoteIndex, type MelodyState } from "./melodyEngine";
import { eligibleDurationForDurationMs, medalForCoverage, onsetGraceForDurationMs, releaseGraceForDurationMs, type MelodyMedal } from "./scoring";
import type { Exercise } from "../exercises/types";
import { deviceSession } from "../platform/deviceSession";
import { resetFrameBookkeeping } from "./clock";

export interface EchoRuntimeSnapshot {
  active: boolean;
  targetMidi: number | null;
  targetLabel: string;
  targetVisible: boolean;
  scoringOpen: boolean;
  sungDisplayMidi: number | null;
  rawNoteVisible: boolean;
  rawNoteRoundedMidi: number | null;
  rawNoteLabel: string;
  holdProgress01: number;
}

export interface MelodyRuntimeBar {
  midi: number;
  label: string;
  startOffsetPx: number;
  widthPx: number;
  fill01: number;
  medal: MelodyMedal;
  active: boolean;
  passed: boolean;
  listenLit: boolean;
  lyric: string;
  lyricPassed: boolean;
  eligibleDurationMs: number;
  /** Cached scoring bounds relative to a sing-pass origin; frame projection reads scalars only. */
  eligibleStartOffsetMs: number;
  eligibleEndOffsetMs: number;
}

export interface MelodyRuntimeSnapshot {
  active: boolean;
  phase: MelodyState["phase"];
  bars: MelodyRuntimeBar[];
  barCount: number;
  activeNoteIndex: number;
  reactiveTargetMidi: number | null;
  scoringOpen: boolean;
  sungDisplayMidi: number | null;
  rawNoteVisible: boolean;
  rawNoteRoundedMidi: number | null;
  rawNoteLabel: string;
  scrollOffsetPx: number;
  beatPx: number;
  minMidi: number;
  maxMidi: number;
  rangeToken: number;
}

export interface RuntimeSnapshot {
  raw: PitchReading | null;
  /** Smoothed MIDI pitch, or null when silent. */
  midi: number | null;
  status: "idle" | "starting" | "running" | "paused";
  echo: EchoRuntimeSnapshot;
  melody: MelodyRuntimeSnapshot;
}

/**
 * Frame-rate mutable state, written by the rAF loop and read by canvas/DOM-ref
 * renderers. NEVER mirror any of this into React state or Zustand per frame.
 */
export const runtime: RuntimeSnapshot = {
  raw: null as PitchReading | null,
  midi: null as number | null,
  status: "idle",
  // This object is intentionally never replaced: the frame loop mutates it
  // and the canvas reads it without React/Zustand subscriptions.
  echo: {
    active: false,
    targetMidi: null,
    targetLabel: "",
    targetVisible: false,
    scoringOpen: false,
    sungDisplayMidi: null,
    rawNoteVisible: false,
    rawNoteRoundedMidi: null,
    rawNoteLabel: "",
    holdProgress01: 0,
  },
  melody: {
    active: false,
    phase: "idle",
    bars: [],
    barCount: 0,
    activeNoteIndex: -1,
    reactiveTargetMidi: null,
    scoringOpen: false,
    sungDisplayMidi: null,
    rawNoteVisible: false,
    rawNoteRoundedMidi: null,
    rawNoteLabel: "",
    scrollOffsetPx: 0,
    beatPx: 0,
    minMidi: 56,
    maxMidi: 76,
    rangeToken: 0,
  },
};

let source: PitchSource | null = null;
let smoother = new PitchSmoother();
let sourceGeneration = 0;
let loadedMelodyExercise: Exercise | null = null;
let loadedMelodyStyle: NoteStyle | null = null;
let loadedMelodyBeatMs = Number.NaN;
let echoLabelStyle: NoteStyle | null = null;
const rawSnapshot: PitchReading = { midi: 0, clarity: 0, rmsDb: 0 };

const rawNoteLabelsLetters: string[] = new Array(128);
const rawNoteLabelsSolfege: string[] = new Array(128);
for (let midi = 0; midi <= 127; midi++) {
  const letters = noteLabel(midi, "letters");
  const solfege = noteLabel(midi, "solfege");
  rawNoteLabelsLetters[midi] = `♪ ${letters.pc}${letters.octave}`;
  rawNoteLabelsSolfege[midi] = `♪ ${solfege.pc}${solfege.octave}`;
}

interface RawNoteIndicatorTiming {
  hideStartedAtMs: number;
  labelStyle: NoteStyle | null;
}

const echoRawNoteIndicatorTiming: RawNoteIndicatorTiming = { hideStartedAtMs: -1, labelStyle: null };
const melodyRawNoteIndicatorTiming: RawNoteIndicatorTiming = { hideStartedAtMs: -1, labelStyle: null };

function reset(): void {
  smoother.reset();
  runtime.raw = null;
  runtime.midi = null;
  resetEchoRuntime();
  resetMelodyRuntime();
}

export function resetEchoRuntime(): void {
  const echo = runtime.echo;
  echo.active = false;
  echo.targetMidi = null;
  echo.targetLabel = "";
  echo.targetVisible = false;
  echo.scoringOpen = false;
  echo.sungDisplayMidi = null;
  echo.rawNoteVisible = false;
  echo.rawNoteRoundedMidi = null;
  echo.rawNoteLabel = "";
  echo.holdProgress01 = 0;
  echoLabelStyle = null;
  echoRawNoteIndicatorTiming.hideStartedAtMs = -1;
  echoRawNoteIndicatorTiming.labelStyle = null;
}

/** Scalar callback for reactive demos; never allocates. */
export function getEchoTargetMidi(): number | null {
  return runtime.echo.targetMidi;
}

/** Scalar callback for Melody's reactive fake source; never allocates. */
export function getMelodyTargetMidi(): number | null {
  return runtime.melody.reactiveTargetMidi;
}

/** Allocate bars only while selecting an exercise, never during playback. */
export function loadMelodyRuntime(exercise: Exercise, noteStyle: NoteStyle, beatMs: number): void {
  const melody = runtime.melody;
  if (loadedMelodyExercise === exercise && loadedMelodyStyle === noteStyle && loadedMelodyBeatMs === beatMs) return;
  loadedMelodyExercise = exercise;
  loadedMelodyStyle = noteStyle;
  loadedMelodyBeatMs = beatMs;
  const beatPx = PX_PER_SEC * beatMs / 1000;
  while (melody.bars.length < exercise.notes.length) {
    melody.bars.push({ midi: 0, label: "", startOffsetPx: 0, widthPx: 0, fill01: 0, medal: "neutral", active: false, passed: false, listenLit: false, lyric: "", lyricPassed: false, eligibleDurationMs: 0, eligibleStartOffsetMs: 0, eligibleEndOffsetMs: 0 });
  }
  melody.barCount = exercise.notes.length;
  melody.beatPx = beatPx;
  let minMidi = 127;
  let maxMidi = 0;
  for (let i = 0; i < exercise.notes.length; i++) {
    const note = exercise.notes[i];
    const bar = melody.bars[i];
    bar.midi = note.midi;
    bar.label = noteName(note.midi, noteStyle);
    bar.startOffsetPx = (exercise.leadInBeats + note.startBeat) * beatPx;
    bar.widthPx = note.durationBeats * beatPx;
    bar.fill01 = 0;
    bar.medal = "neutral";
    bar.active = false;
    bar.passed = false;
    bar.listenLit = false;
    bar.lyric = note.lyric ?? "";
    bar.lyricPassed = false;
    const authoredStartOffsetMs = (exercise.leadInBeats + note.startBeat) * beatMs;
    const durationMs = note.durationBeats * beatMs;
    bar.eligibleStartOffsetMs = authoredStartOffsetMs + SCORING_LATENCY_MS + onsetGraceForDurationMs(durationMs);
    bar.eligibleEndOffsetMs = authoredStartOffsetMs + durationMs + SCORING_LATENCY_MS - releaseGraceForDurationMs(durationMs);
    bar.eligibleDurationMs = eligibleDurationForDurationMs(durationMs);
    if (note.midi < minMidi) minMidi = note.midi;
    if (note.midi > maxMidi) maxMidi = note.midi;
  }
  melody.minMidi = minMidi - 4;
  melody.maxMidi = maxMidi + 4;
  melody.rangeToken++;
}

export function resetMelodyRuntime(): void {
  const melody = runtime.melody;
  melody.active = false;
  melody.phase = "idle";
  melody.activeNoteIndex = -1;
  melody.reactiveTargetMidi = null;
  melody.scoringOpen = false;
  melody.sungDisplayMidi = null;
  melody.rawNoteVisible = false;
  melody.rawNoteRoundedMidi = null;
  melody.rawNoteLabel = "";
  melody.scrollOffsetPx = 0;
  loadedMelodyExercise = null;
  loadedMelodyStyle = null;
  loadedMelodyBeatMs = Number.NaN;
  melodyRawNoteIndicatorTiming.hideStartedAtMs = -1;
  melodyRawNoteIndicatorTiming.labelStyle = null;
  for (let i = 0; i < melody.barCount; i++) {
    const bar = melody.bars[i];
    bar.fill01 = 0;
    bar.medal = "neutral";
    bar.active = false;
    bar.passed = false;
    bar.listenLit = false;
    bar.lyricPassed = false;
  }
}

/** Projects reducer state into the stable canvas/DOM runtime snapshot. */
export function projectEchoRuntime(state: EchoState, gameTimeMs: number, octaveAgnostic: boolean, noteStyle: NoteStyle): void {
  const echo = runtime.echo;
  const target = currentEchoTarget(state);
  const listening = state.phase === "listening";
  const visible = target != null;
  echo.active = true;
  echo.targetVisible = visible;
  echo.scoringOpen = listening && gameTimeMs >= state.scoreOpensAtMs && gameTimeMs < state.endsAtMs;
  if (echo.targetMidi !== target || echoLabelStyle !== noteStyle) {
    echo.targetMidi = target;
    echoLabelStyle = noteStyle;
    echo.targetLabel = target == null ? "" : noteName(target, noteStyle);
  }
  if (state.phase === "celebrate") echo.holdProgress01 = 1;
  else echo.holdProgress01 = Math.min(1, Math.max(0, effectiveHeldMs(state, gameTimeMs) / HOLD_REQUIRED_MS));
  const sung = runtime.raw != null && runtime.midi != null && listening && target != null ? runtime.midi : null;
  echo.sungDisplayMidi = sung == null || target == null ? null : octaveAgnostic ? target + centsOffFolded(sung, target) / 100 : sung;
  updateRawNoteIndicator(echo, echoRawNoteIndicatorTiming, gameTimeMs, listening, octaveAgnostic, noteStyle);
}

/** Projects Melody state into the stable renderer snapshot. */
export function projectMelodyRuntime(state: MelodyState, gameTimeMs: number, octaveAgnostic: boolean, noteStyle: NoteStyle): void {
  const melody = runtime.melody;
  melody.active = true;
  melody.phase = state.phase;
  const hasPass = state.phase === "countIn" || state.phase === "listenPass" || state.phase === "singPass";
  const origin = hasPass ? state.passOriginMs : 0;
  melody.scrollOffsetPx = hasPass ? -(gameTimeMs - origin) * PX_PER_SEC / 1000 : 0;
  const activeIndex = state.phase === "listenPass" || state.phase === "singPass" ? currentMelodyNoteIndex(state, gameTimeMs) : -1;
  const scoringIndex = state.phase === "singPass" ? currentMelodyScoringNoteIndex(state, gameTimeMs) : -1;
  melody.activeNoteIndex = activeIndex;
  // Keep highway bars and lyrics on authored time, but let the reactive demo,
  // folded trace, and raw indicator follow the latency-compensated scorer.
  melody.reactiveTargetMidi = scoringIndex >= 0 ? state.exercise.notes[scoringIndex].midi : null;
  melody.scoringOpen = scoringIndex >= 0;
  const sung = runtime.raw != null && runtime.midi != null && melody.scoringOpen ? runtime.midi : null;
  melody.sungDisplayMidi = sung == null || melody.reactiveTargetMidi == null ? null : octaveAgnostic ? melody.reactiveTargetMidi + centsOffFolded(sung, melody.reactiveTargetMidi) / 100 : sung;
  updateRawNoteIndicator(melody, melodyRawNoteIndicatorTiming, gameTimeMs, melody.scoringOpen, octaveAgnostic, noteStyle);
  for (let i = 0; i < melody.barCount; i++) {
    const bar = melody.bars[i];
    const note = state.exercise.notes[i];
    const startMs = origin + (state.exercise.leadInBeats + note.startBeat) * state.beatMs;
    const endMs = startMs + note.durationBeats * state.beatMs;
    bar.active = state.phase === "singPass" && activeIndex === i;
    bar.listenLit = state.phase === "listenPass" && activeIndex === i;
    if (state.phase === "singPass") {
      let hitMs = state.hitMsByNote[i];
      if (state.hitRunNoteIndex === i && state.hitRunStartedAtMs != null) {
        const eligibleStartMs = origin + bar.eligibleStartOffsetMs;
        const eligibleEndMs = origin + bar.eligibleEndOffsetMs;
        hitMs += Math.max(0, Math.min(gameTimeMs, state.endsAtMs, eligibleEndMs) - Math.max(state.hitRunStartedAtMs, eligibleStartMs));
      }
      bar.fill01 = bar.eligibleDurationMs === 0 ? 0 : Math.min(1, Math.max(0, hitMs / bar.eligibleDurationMs));
      bar.medal = medalForCoverage(bar.fill01);
      bar.passed = gameTimeMs >= endMs;
      bar.lyricPassed = gameTimeMs >= endMs;
    } else if (state.phase === "results") {
      bar.fill01 = state.result.coverages[i] ?? 0;
      bar.medal = state.result.medals[i] ?? "neutral";
      bar.passed = true;
      bar.lyricPassed = true;
    } else {
      bar.fill01 = 0;
      bar.medal = "neutral";
      bar.passed = false;
      bar.lyricPassed = (state.phase === "listenPass") && gameTimeMs >= endMs;
    }
  }
}

/** Updates the cached raw-note label without allocating on the frame path. */
function updateRawNoteIndicator(
  projection: EchoRuntimeSnapshot | MelodyRuntimeSnapshot,
  timing: RawNoteIndicatorTiming,
  gameTimeMs: number,
  activeNote: boolean,
  octaveAgnostic: boolean,
  noteStyle: NoteStyle,
): void {
  const sung = runtime.midi;
  const display = projection.sungDisplayMidi;
  let visible = false;

  if (activeNote && octaveAgnostic && runtime.raw != null && sung != null && display != null) {
    if (Math.abs(sung - display) >= OCTAVE_INDICATOR_SHIFT_SEMITONES) {
      timing.hideStartedAtMs = -1;
      visible = true;
    } else if (projection.rawNoteVisible) {
      if (timing.hideStartedAtMs < 0) timing.hideStartedAtMs = gameTimeMs;
      visible = gameTimeMs - timing.hideStartedAtMs < OCTAVE_INDICATOR_HIDE_DELAY_MS;
    }
  }

  if (!visible) {
    timing.hideStartedAtMs = -1;
    if (projection.rawNoteVisible) {
      projection.rawNoteVisible = false;
      projection.rawNoteRoundedMidi = null;
      projection.rawNoteLabel = "";
    }
    timing.labelStyle = null;
    return;
  }

  const roundedMidi = Math.max(0, Math.min(127, Math.round(sung!)));
  if (!projection.rawNoteVisible || projection.rawNoteRoundedMidi !== roundedMidi || timing.labelStyle !== noteStyle) {
    projection.rawNoteRoundedMidi = roundedMidi;
    projection.rawNoteLabel = (noteStyle === "solfege" ? rawNoteLabelsSolfege : rawNoteLabelsLetters)[roundedMidi];
    timing.labelStyle = noteStyle;
  }
  projection.rawNoteVisible = true;
}

export function setPitchSource(next: PitchSource): void {
  if (source !== next) source?.stop();
  source = next;
  sourceGeneration++;
  reset();
  runtime.status = "idle";
}

export async function startPitchSource(): Promise<void> {
  if (!source) return;
  const generation = ++sourceGeneration;
  runtime.status = "starting";
  reset();
  await source.start();
  if (generation === sourceGeneration) {
    runtime.status = "running";
    deviceSession.start();
  }
}

export function stopPitchSource(): void {
  sourceGeneration++;
  deviceSession.stop();
  source?.stop();
  reset();
  runtime.status = "idle";
}

/** Pauses frame work while retaining the existing source and audio resources. */
export function pausePitchSource(): void {
  if (runtime.status !== "running") return;
  smoother.reset();
  runtime.raw = null;
  runtime.midi = null;
  resetFrameBookkeeping();
  runtime.status = "paused";
}

/** Only the device-session gesture recovery may make a paused source run again. */
export function resumePitchSource(): void {
  if (runtime.status !== "paused" || deviceSession.snapshot.interrupted) return;
  runtime.status = "running";
}

/** Copies a possibly aliased source reading into the stable runtime snapshot. */
export function snapshotPitchReading(reading: PitchReading | null): PitchReading | null {
  if (reading == null) return null;
  rawSnapshot.midi = reading.midi;
  rawSnapshot.clarity = reading.clarity;
  rawSnapshot.rmsDb = reading.rmsDb;
  return rawSnapshot;
}

/** Pull exactly once per engine frame; canvas reads the resulting singleton. */
export function pullPitchFrame(gameTimeMs: number): void {
  const raw = runtime.status === "running" && source ? source.read(gameTimeMs) : null;
  runtime.raw = snapshotPitchReading(raw);
  runtime.midi = smoother.push(raw?.midi ?? null, gameTimeMs);
}

export function getRuntimeSnapshot(): Readonly<RuntimeSnapshot> {
  return runtime;
}
