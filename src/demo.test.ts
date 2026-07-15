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
    expect(parseDemoParams("?demo=melody-perfect")).toEqual({ experience: "melody", behavior: "perfect", options: undefined, debug: false });
    expect(parseDemoParams("?demo=melody-wobbly")).toMatchObject({ experience: "melody", behavior: "perfect", options: { jitterCents: 0, vibratoCents: 80, vibratoHz: 0.3 } });
    expect(parseDemoParams("?demo=melody-octaveUp")).toEqual({ experience: "melody", behavior: "octaveUp", options: undefined, debug: false });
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
