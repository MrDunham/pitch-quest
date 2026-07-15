import type { PitchReading, PitchSource } from "../pitch/PitchSource";
import { PitchSmoother } from "../pitch/smoothing";
import { HOLD_REQUIRED_MS } from "../config";
import { centsOffFolded, noteName } from "../pitch/math";
import { currentEchoTarget, effectiveHeldMs, type EchoState } from "./echoEngine";

export interface EchoRuntimeSnapshot {
  active: boolean;
  targetMidi: number | null;
  targetLabel: string;
  targetVisible: boolean;
  scoringOpen: boolean;
  sungDisplayMidi: number | null;
  holdProgress01: number;
}

export interface RuntimeSnapshot {
  raw: PitchReading | null;
  /** Smoothed MIDI pitch, or null when silent. */
  midi: number | null;
  status: "idle" | "starting" | "running";
  echo: EchoRuntimeSnapshot;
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
};

let source: PitchSource | null = null;
let smoother = new PitchSmoother();
let sourceGeneration = 0;
const rawSnapshot: PitchReading = { midi: 0, clarity: 0, rmsDb: 0 };

function reset(): void {
  smoother.reset();
  runtime.raw = null;
  runtime.midi = null;
  resetEchoRuntime();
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
}

/** Scalar callback for reactive demos; never allocates. */
export function getEchoTargetMidi(): number | null {
  return runtime.echo.targetMidi;
}

/** Projects reducer state into the stable canvas/DOM runtime snapshot. */
export function projectEchoRuntime(state: EchoState, gameTimeMs: number, octaveAgnostic: boolean): void {
  const echo = runtime.echo;
  const target = currentEchoTarget(state);
  const listening = state.phase === "listening";
  const visible = target != null;
  echo.active = true;
  echo.targetVisible = visible;
  echo.scoringOpen = listening && gameTimeMs >= state.scoreOpensAtMs && gameTimeMs < state.endsAtMs;
  if (echo.targetMidi !== target) {
    echo.targetMidi = target;
    echo.targetLabel = target == null ? "" : noteName(target);
  }
  if (state.phase === "celebrate") echo.holdProgress01 = 1;
  else echo.holdProgress01 = Math.min(1, Math.max(0, effectiveHeldMs(state, gameTimeMs) / HOLD_REQUIRED_MS));
  const sung = runtime.raw != null && runtime.midi != null && listening && target != null ? runtime.midi : null;
  echo.sungDisplayMidi = sung == null || target == null ? null : octaveAgnostic ? target + centsOffFolded(sung, target) / 100 : sung;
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
  if (generation === sourceGeneration) runtime.status = "running";
}

export function stopPitchSource(): void {
  sourceGeneration++;
  source?.stop();
  reset();
  runtime.status = "idle";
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
