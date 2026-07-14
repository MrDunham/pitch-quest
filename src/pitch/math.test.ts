import { describe, expect, it } from "vitest";
import { centsOffFolded, hzToMidi, midiToHz, noteName } from "./math";

describe("hz↔midi", () => {
  it("A4 = 440 Hz = midi 69", () => {
    expect(hzToMidi(440)).toBeCloseTo(69, 10);
    expect(midiToHz(69)).toBeCloseTo(440, 10);
  });

  it("round-trips", () => {
    for (const m of [40, 57.3, 60, 72.5, 84]) {
      expect(hzToMidi(midiToHz(m))).toBeCloseTo(m, 9);
    }
  });

  it("an octave doubles the frequency", () => {
    expect(midiToHz(72) / midiToHz(60)).toBeCloseTo(2, 9);
  });
});

describe("noteName", () => {
  it("letters", () => {
    expect(noteName(60)).toBe("C4");
    expect(noteName(69)).toBe("A4");
    expect(noteName(61)).toBe("C♯4");
    expect(noteName(59)).toBe("B3");
  });

  it("solfège", () => {
    expect(noteName(60, "solfege")).toBe("do4");
    expect(noteName(67, "solfege")).toBe("sol4");
  });

  it("rounds fractional midi to the nearest note", () => {
    expect(noteName(60.4)).toBe("C4");
    expect(noteName(60.6)).toBe("C♯4");
  });
});

describe("centsOffFolded", () => {
  // The three canonical cases from the spec:
  it("+1250 folds to +50", () => expect(centsOffFolded(72.5, 60)).toBeCloseTo(50, 6));
  it("-80 stays -80", () => expect(centsOffFolded(59.2, 60)).toBeCloseTo(-80, 6));
  it("+620 folds to -580", () => expect(centsOffFolded(66.2, 60)).toBeCloseTo(-580, 6));

  it("exact octaves fold to 0", () => {
    expect(centsOffFolded(72, 60)).toBeCloseTo(0, 6);
    expect(centsOffFolded(48, 60)).toBeCloseTo(0, 6);
  });

  it("stays within [-600, 600)", () => {
    for (let sung = 40; sung <= 90; sung += 0.37) {
      const e = centsOffFolded(sung, 60);
      expect(e).toBeGreaterThanOrEqual(-600);
      expect(e).toBeLessThan(600);
    }
  });
});
