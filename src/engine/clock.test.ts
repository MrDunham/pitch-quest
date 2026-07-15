import { describe, expect, it } from "vitest";
import { DT_CLAMP_MS } from "../config";
import { advance, getGameTimeMs, resetGameClock } from "./clock";

describe("game clock", () => {
  it("starts at zero, advances by visible frame deltas, and clamps hiccups", () => {
    resetGameClock();
    expect(advance(1_000)).toBe(0);
    expect(advance(1_016)).toBe(16);
    expect(advance(2_000)).toBe(16 + DT_CLAMP_MS);
    expect(getGameTimeMs()).toBe(16 + DT_CLAMP_MS);
  });

  it("resets frame bookkeeping without adding a stale first-frame delta", () => {
    resetGameClock();
    advance(100);
    advance(120);
    resetGameClock();
    expect(advance(10_000)).toBe(0);
  });
});
