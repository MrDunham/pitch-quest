import type { PitchReading } from "../pitch/PitchSource";

/**
 * Frame-rate mutable state, written by the rAF loop and read by canvas/DOM-ref
 * renderers. NEVER mirror any of this into React state or Zustand per frame.
 */
export const runtime = {
  raw: null as PitchReading | null,
  /** Smoothed MIDI pitch, or null when silent. */
  midi: null as number | null,
};
