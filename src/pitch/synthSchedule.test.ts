import { describe, expect, it } from "vitest";
import { SYNTH_GAP_MS, SYNTH_MELODY_MIDI, SYNTH_NOTE_MS, SYNTH_SETTLE_MS } from "../config";
import { SYNTH_CYCLE_MS, synthSlotAt } from "./synthSchedule";

describe("synth schedule", () => {
  it("selects each melody note and its intentional gap", () => {
    expect(synthSlotAt(0)).toMatchObject({ midi: SYNTH_MELODY_MIDI[0], noteNumber: 0, settled: false });
    expect(synthSlotAt(SYNTH_SETTLE_MS)).toMatchObject({ midi: SYNTH_MELODY_MIDI[0], settled: true });
    expect(synthSlotAt(SYNTH_NOTE_MS)).toMatchObject({ midi: null, noteNumber: 0 });
    expect(synthSlotAt(SYNTH_NOTE_MS + SYNTH_GAP_MS)).toMatchObject({ midi: SYNTH_MELODY_MIDI[1], noteNumber: 1 });
  });

  it("loops with a monotonically increasing note number", () => {
    const first = synthSlotAt(0);
    const looped = synthSlotAt(SYNTH_CYCLE_MS);
    expect(looped.midi).toBe(first.midi);
    expect(looped.noteNumber).toBe(SYNTH_MELODY_MIDI.length);
  });
});
