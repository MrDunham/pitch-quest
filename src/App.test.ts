import { describe, expect, it } from "vitest";
import { initialExerciseForDemo, singerRangeForDemo } from "./App";
import { parseDemoParams } from "./demo";
import { BUILTIN_EXERCISES } from "./exercises/builtins";

describe("demo exercise selection", () => {
  it("runs Melody demo URLs with Twinkle while normal selection starts with Five Steps", () => {
    expect(initialExerciseForDemo(parseDemoParams("?demo=melody-perfect")).id).toBe("twinkle-star");
    expect(initialExerciseForDemo(parseDemoParams("?demo=melody-wobbly")).id).toBe("twinkle-star");
    expect(initialExerciseForDemo(parseDemoParams("")).id).toBe(BUILTIN_EXERCISES[0].id);
  });

  it("keeps all playable demo URLs on the Kid range despite persisted settings", () => {
    const persisted = { minMidi: 45, maxMidi: 57 };
    expect(singerRangeForDemo(parseDemoParams("?demo=melody-perfect"), persisted)).toEqual({ minMidi: 60, maxMidi: 72 });
    expect(singerRangeForDemo(parseDemoParams("?demo=echo-perfect"), persisted)).toEqual({ minMidi: 60, maxMidi: 72 });
    expect(singerRangeForDemo(parseDemoParams(""), persisted)).toBe(persisted);
  });
});
