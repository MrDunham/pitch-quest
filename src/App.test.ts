import { describe, expect, it } from "vitest";
import { effectiveSongSpeed, initialExerciseForDemo, resolveExercise, singerRangeForDemo } from "./App";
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

  it("resolves warm-ups, built-in songs, and local family songs before falling back", () => {
    const custom = { id: "custom-moon", title: "Moon", emoji: "🏠", bpm: 80, leadInBeats: 4, transposable: true, notes: [{ midi: 60, startBeat: 0, durationBeats: 1 }] };
    expect(resolveExercise("five-steps").id).toBe("five-steps");
    expect(resolveExercise("itsy-bitsy-spider").id).toBe("itsy-bitsy-spider");
    expect(resolveExercise("custom-moon", [custom])).toBe(custom);
    expect(resolveExercise("unknown").id).toBe("twinkle-star");
    expect(initialExerciseForDemo(parseDemoParams("?demo=melody-perfect&song=five-steps"))).toMatchObject({ id: "five-steps" });
  });

  it("uses persisted pace for normal runs and deterministic demo pace", () => {
    expect(effectiveSongSpeed(parseDemoParams(""), 1.25)).toBe(1.25);
    expect(effectiveSongSpeed(parseDemoParams("?demo=melody-perfect"), 1.5)).toBe(1);
    expect(effectiveSongSpeed(parseDemoParams("?demo=melody-perfect&speed=0.5"), 1.5)).toBe(0.5);
  });
});
