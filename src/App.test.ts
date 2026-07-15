import { describe, expect, it } from "vitest";
import { initialExerciseForDemo } from "./App";
import { parseDemoParams } from "./demo";
import { BUILTIN_EXERCISES } from "./exercises/builtins";

describe("demo exercise selection", () => {
  it("runs Melody demo URLs with Twinkle while normal selection starts with Five Steps", () => {
    expect(initialExerciseForDemo(parseDemoParams("?demo=melody-perfect")).id).toBe("twinkle-a");
    expect(initialExerciseForDemo(parseDemoParams("?demo=melody-wobbly")).id).toBe("twinkle-a");
    expect(initialExerciseForDemo(parseDemoParams("")).id).toBe(BUILTIN_EXERCISES[0].id);
  });
});
