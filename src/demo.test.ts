import { describe, expect, it, vi } from "vitest";
import { parseDemoParams } from "./demo";

describe("demo routing", () => {
  it("keeps every playground demo behavior on the playground", () => {
    for (const behavior of ["sweep", "scale", "silent", "perfect", "flat80", "octaveUp", "wanderThenLock", "synth"]) {
      expect(parseDemoParams(`?demo=${behavior}`)).toMatchObject({ experience: "playground", behavior });
    }
  });

  it("keeps the echo discriminator for M2 routing", () => {
    expect(parseDemoParams("?demo=echo-flat80")).toEqual({ experience: "echo", behavior: "flat80", debug: false });
  });

  it("routes deterministic Melody demos to Twinkle's Melody experience", () => {
    expect(parseDemoParams("?demo=melody-perfect")).toEqual({ experience: "melody", behavior: "perfect", options: { onsetDelayMs: 0 }, debug: false });
    expect(parseDemoParams("?demo=melody-wobbly")).toMatchObject({ experience: "melody", behavior: "perfect", options: { onsetDelayMs: 0, jitterCents: 0, vibratoCents: 80, vibratoHz: 0.3 } });
    expect(parseDemoParams("?demo=melody-octaveUp")).toEqual({ experience: "melody", behavior: "octaveUp", options: { onsetDelayMs: 0 }, debug: false });
  });

  it("adds song and speed only to valid Melody demo parameters", () => {
    expect(parseDemoParams("?demo=melody-perfect&song=itsy-bitsy-spider&speed=0.5")).toMatchObject({ experience: "melody", songId: "itsy-bitsy-spider", songSpeed: 0.5 });
    expect(parseDemoParams("?speed=1.5&demo=melody-wobbly&song=five-steps")).toMatchObject({ experience: "melody", songId: "five-steps", songSpeed: 1.5 });
    expect(parseDemoParams("?demo=melody-perfect")).toEqual({ experience: "melody", behavior: "perfect", options: { onsetDelayMs: 0 }, debug: false });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(parseDemoParams("?demo=melody-perfect&speed=0.8")).toMatchObject({ songSpeed: 1 });
    warn.mockRestore();
    expect(parseDemoParams("?demo=echo-perfect&song=itsy-bitsy-spider&speed=1.5")).toEqual({ experience: "echo", behavior: "perfect", debug: false });
  });

  it("preserves normal, debug, unknown-demo, and tuner override behavior", () => {
    expect(parseDemoParams("?debug=1")).toEqual({ experience: null, behavior: null, debug: true });
    expect(parseDemoParams("?tuner=1")).toEqual({ experience: "tuner", behavior: null, debug: false });
    expect(parseDemoParams("?demo=scale&debug=1")).toEqual({ experience: "playground", behavior: "scale", debug: true });
    expect(parseDemoParams("?demo=echo-perfect&tuner=1")).toEqual({ experience: "tuner", behavior: "perfect", debug: false });
    expect(parseDemoParams("?demo=settings")).toEqual({ experience: "settings", behavior: null, debug: false });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(parseDemoParams("?demo=unknown")).toEqual({ experience: "playground", behavior: "sweep", debug: false });
    expect(parseDemoParams("?demo=echo-unknown")).toEqual({ experience: "echo", behavior: "sweep", debug: false });
    expect(parseDemoParams("?demo=melody-unknown")).toEqual({ experience: "melody", behavior: "perfect", debug: false });
    warn.mockRestore();
  });
});
