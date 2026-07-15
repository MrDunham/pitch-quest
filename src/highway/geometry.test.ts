import { describe, expect, it } from "vitest";
import {
  appendTrace,
  createTraceRing,
  forEachTrace,
  isTraceSegment,
  midiToHighwayY,
  timeToHighwayX,
  type HighwayBounds,
  highwayBoundsForRange,
} from "./geometry";

const bounds: HighwayBounds = { minMidi: 56, maxMidi: 76, top: 32, bottom: 232 };

describe("highway geometry", () => {
  it("maps MIDI linearly and clamps comet drawing at the visible edges", () => {
    expect(midiToHighwayY(56, bounds)).toBe(232);
    expect(midiToHighwayY(76, bounds)).toBe(32);
    expect(midiToHighwayY(66, bounds)).toBe(132);
    expect(midiToHighwayY(50, bounds, true)).toBe(232);
    expect(midiToHighwayY(90, bounds, true)).toBe(32);
  });

  it("pads a singer range and guarantees the minimum visible span", () => {
    expect(highwayBoundsForRange({ minMidi: 60, maxMidi: 72 })).toEqual({ minMidi: 56, maxMidi: 76 });
    expect(highwayBoundsForRange({ minMidi: 60, maxMidi: 61 })).toEqual({ minMidi: 55, maxMidi: 67 });
  });

  it("moves history left from the now marker at the configured speed", () => {
    expect(timeToHighwayX(100, 1_000, 500, 110)).toBe(45);
  });

  it("iterates a wrapped preallocated trace ring oldest to newest", () => {
    const ring = createTraceRing(3);
    appendTrace(ring, 1, 60, true);
    appendTrace(ring, 2, 61, true);
    appendTrace(ring, 3, 62, true);
    appendTrace(ring, 4, 63, true);
    const values: number[] = [];
    forEachTrace(ring, (index) => values.push(ring.midi[index]));
    expect(values).toEqual([61, 62, 63]);
  });

  it("uses pen-up boundaries for silence, range escapes, and long gaps", () => {
    expect(isTraceSegment(0, 60, true, 100, 61, true, bounds, 120)).toBe(true);
    expect(isTraceSegment(0, 60, true, 121, 61, true, bounds, 120)).toBe(false);
    expect(isTraceSegment(0, 60, true, 10, 61, false, bounds, 120)).toBe(false);
    expect(isTraceSegment(0, 60, true, 10, 80, true, bounds, 120)).toBe(false);
  });
});
