import { describe, expect, it } from "vitest";
import { PitchSmoother } from "./smoothing";

describe("PitchSmoother", () => {
  it("rejects a single-frame spike", () => {
    const s = new PitchSmoother();
    let t = 0;
    const out: number[] = [];
    for (const midi of [60, 60, 60, 72, 60, 60, 60]) {
      out.push(s.push(midi, (t += 16))!);
    }
    for (const o of out) expect(Math.abs(o - 60)).toBeLessThan(0.5);
  });

  it("holds the last value through a brief dropout", () => {
    const s = new PitchSmoother();
    s.push(60, 0);
    s.push(60, 16);
    expect(s.push(null, 100)).not.toBeNull(); // ≤150 ms since last voiced frame
  });

  it("resets after a long gap — no glide from the stale pitch", () => {
    const s = new PitchSmoother();
    s.push(60, 0);
    expect(s.push(null, 400)).toBeNull(); // >150 ms → reset and report silence
    expect(s.push(67, 416)).toBeCloseTo(67, 9); // fresh EMA seeds exactly at the new note
  });

  it("resets when voiced samples are separated by a long gap (rAF starved)", () => {
    const s = new PitchSmoother();
    s.push(60, 0);
    s.push(60, 16);
    expect(s.push(72, 2000)).toBeCloseTo(72, 9); // no stale-median blend across the gap
  });

  it("is null while silent from the start", () => {
    const s = new PitchSmoother();
    expect(s.push(null, 0)).toBeNull();
  });

  it("replaces the oldest sample when its fixed median ring rolls over", () => {
    const s = new PitchSmoother();
    let t = 0;
    for (let i = 0; i < 5; i++) s.push(60, (t += 16));
    expect(s.push(72, (t += 16))).toBeCloseTo(60, 9); // four 60s still dominate
    s.push(72, (t += 16));
    s.push(72, (t += 16));
    s.push(72, (t += 16));
    expect(s.push(72, (t += 16))).toBeGreaterThan(67); // the five 60s were replaced
  });
});
