import { SYNTH_GAP_MS, SYNTH_MELODY_MIDI, SYNTH_NOTE_MS, SYNTH_SETTLE_MS } from "../config";

export interface SynthSlot {
  midi: number | null;
  /** Monotonic note number; useful for one comparison log per note occurrence. */
  noteNumber: number;
  settled: boolean;
}

export const SYNTH_CYCLE_MS = (SYNTH_NOTE_MS + SYNTH_GAP_MS) * SYNTH_MELODY_MIDI.length;

/** Returns the note or intentional rest active at elapsed source time. */
export function synthSlotAt(elapsedMs: number): SynthSlot {
  const safeElapsed = Math.max(0, elapsedMs);
  const cycle = Math.floor(safeElapsed / SYNTH_CYCLE_MS);
  const withinCycle = safeElapsed - cycle * SYNTH_CYCLE_MS;
  const stepMs = SYNTH_NOTE_MS + SYNTH_GAP_MS;
  const step = Math.min(SYNTH_MELODY_MIDI.length - 1, Math.floor(withinCycle / stepMs));
  const withinStep = withinCycle - step * stepMs;
  const noteNumber = cycle * SYNTH_MELODY_MIDI.length + step;
  if (withinStep >= SYNTH_NOTE_MS) return { midi: null, noteNumber, settled: false };
  return {
    midi: SYNTH_MELODY_MIDI[step],
    noteNumber,
    settled: withinStep >= SYNTH_SETTLE_MS,
  };
}
