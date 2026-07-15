import { describe, expect, it, vi } from "vitest";
import { CONFETTI_COLORS } from "./config";

const fire = vi.fn();
vi.mock("canvas-confetti", () => ({ default: fire }));

describe("celebrate", () => {
  it("fires only once per object token with the palette-only options", async () => {
    const { celebrate } = await import("./celebrate");
    const first = {}; const second = {};
    celebrate(first); celebrate(first); celebrate(second);
    expect(fire).toHaveBeenCalledTimes(2);
    expect(fire.mock.calls[0][0]).toMatchObject({ colors: [...CONFETTI_COLORS], disableForReducedMotion: true });
    expect(CONFETTI_COLORS).toEqual(["#58e6ff", "#ffd75e", "#8b7bff", "#c7d0e8"]);
  });
});
