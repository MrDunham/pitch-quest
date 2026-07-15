import type { PitchReading, PitchSource } from "../pitch/PitchSource";
import { PitchSmoother } from "../pitch/smoothing";

export interface RuntimeSnapshot {
  raw: PitchReading | null;
  /** Smoothed MIDI pitch, or null when silent. */
  midi: number | null;
  status: "idle" | "starting" | "running";
}

/**
 * Frame-rate mutable state, written by the rAF loop and read by canvas/DOM-ref
 * renderers. NEVER mirror any of this into React state or Zustand per frame.
 */
export const runtime: RuntimeSnapshot = {
  raw: null as PitchReading | null,
  midi: null as number | null,
  status: "idle",
};

let source: PitchSource | null = null;
let smoother = new PitchSmoother();
let sourceGeneration = 0;
const rawSnapshot: PitchReading = { midi: 0, clarity: 0, rmsDb: 0 };

function reset(): void {
  smoother.reset();
  runtime.raw = null;
  runtime.midi = null;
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
