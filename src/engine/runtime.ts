import type { PitchReading, PitchSource } from "../pitch/PitchSource";
import { PitchSmoother } from "../pitch/smoothing";
import { HOLD_REQUIRED_MS, ONSET_GRACE_MS, PX_PER_SEC } from "../config";
import { centsOffFolded, noteName, type NoteStyle } from "../pitch/math";
import { currentEchoTarget, effectiveHeldMs, type EchoState } from "./echoEngine";
import { currentMelodyNoteIndex, effectiveNoteHitMs, type MelodyState } from "./melodyEngine";
import { medalForCoverage, type MelodyMedal } from "./scoring";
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
let echoLabelStyle: NoteStyle | null = null;
const rawSnapshot: PitchReading = { midi: 0, clarity: 0, rmsDb: 0 };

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
  echo.holdProgress01 = 0;
  echoLabelStyle = null;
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
export function loadMelodyRuntime(exercise: Exercise, noteStyle: NoteStyle): void {
  const melody = runtime.melody;
  if (loadedMelodyExercise === exercise && loadedMelodyStyle === noteStyle) return;
  loadedMelodyExercise = exercise;
  loadedMelodyStyle = noteStyle;
  const beatMs = 60000 / exercise.bpm;
  const beatPx = PX_PER_SEC * beatMs / 1000;
  while (melody.bars.length < exercise.notes.length) {
    melody.bars.push({ midi: 0, label: "", startOffsetPx: 0, widthPx: 0, fill01: 0, medal: "neutral", active: false, passed: false, listenLit: false });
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
  melody.scrollOffsetPx = 0;
  loadedMelodyExercise = null;
  loadedMelodyStyle = null;
  for (let i = 0; i < melody.barCount; i++) {
    const bar = melody.bars[i];
    bar.fill01 = 0;
    bar.medal = "neutral";
    bar.active = false;
    bar.passed = false;
    bar.listenLit = false;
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
}

/** Projects Melody state into the stable renderer snapshot. */
export function projectMelodyRuntime(state: MelodyState, gameTimeMs: number, octaveAgnostic: boolean): void {
  const melody = runtime.melody;
  melody.active = true;
  melody.phase = state.phase;
  const hasPass = state.phase === "countIn" || state.phase === "listenPass" || state.phase === "singPass";
  const origin = hasPass ? state.passOriginMs : 0;
  melody.scrollOffsetPx = hasPass ? -(gameTimeMs - origin) * PX_PER_SEC / 1000 : 0;
  const activeIndex = state.phase === "listenPass" || state.phase === "singPass" ? currentMelodyNoteIndex(state, gameTimeMs) : -1;
  melody.activeNoteIndex = activeIndex;
  melody.reactiveTargetMidi = state.phase === "singPass" && activeIndex >= 0 ? state.exercise.notes[activeIndex].midi : null;
  melody.scoringOpen = state.phase === "singPass" && activeIndex >= 0;
  const sung = runtime.raw != null && runtime.midi != null && melody.scoringOpen ? runtime.midi : null;
  melody.sungDisplayMidi = sung == null || melody.reactiveTargetMidi == null ? null : octaveAgnostic ? melody.reactiveTargetMidi + centsOffFolded(sung, melody.reactiveTargetMidi) / 100 : sung;
  for (let i = 0; i < melody.barCount; i++) {
    const bar = melody.bars[i];
    const note = state.exercise.notes[i];
    const startMs = origin + (state.exercise.leadInBeats + note.startBeat) * state.beatMs;
    const endMs = startMs + note.durationBeats * state.beatMs;
    const eligibleMs = Math.max(0, endMs - Math.min(endMs, startMs + ONSET_GRACE_MS));
    bar.active = state.phase === "singPass" && activeIndex === i;
    bar.listenLit = state.phase === "listenPass" && activeIndex === i;
    if (state.phase === "singPass") {
      bar.fill01 = eligibleMs === 0 ? 0 : Math.min(1, Math.max(0, effectiveNoteHitMs(state, i, gameTimeMs) / eligibleMs));
      bar.medal = medalForCoverage(bar.fill01);
      bar.passed = gameTimeMs >= endMs;
    } else if (state.phase === "results") {
      bar.fill01 = state.result.coverages[i] ?? 0;
      bar.medal = state.result.medals[i] ?? "neutral";
      bar.passed = true;
    } else {
      bar.fill01 = 0;
      bar.medal = "neutral";
      bar.passed = false;
    }
  }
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
