import { describe, expect, it } from "vitest";
import {
  ECHO_CELEBRATE_MS,
  GUARD_GAP_MS,
  HINT_PERSIST_MS,
  HOLD_REQUIRED_MS,
  LISTEN_WINDOW_MS,
  MAX_RETRIES,
  NOTES_PER_ROUND,
  ONSET_GRACE_MS,
  TONE_MS,
} from "../config";
import {
  createEchoState,
  currentEchoTarget,
  effectiveHeldMs,
  makeEchoRound,
  stepEcho,
  type EchoState,
} from "./echoEngine";

const ROUND = [60, 64, 67, 60, 67] as const;

function beginListening(state: EchoState, at = 0): EchoState {
  let next = stepEcho(state, { type: "BEGIN", gameTimeMs: at });
  next = stepEcho(next, { type: "TICK", gameTimeMs: at + TONE_MS, sungMidi: 60, octaveAgnostic: true });
  next = stepEcho(next, { type: "TICK", gameTimeMs: at + TONE_MS + GUARD_GAP_MS, sungMidi: 60, octaveAgnostic: true });
  expect(next.phase).toBe("listening");
  return next;
}

describe("echo reducer", () => {
  it("walks idle through a held award, next note, and round complete", () => {
    let state = createEchoState(1, ROUND);
    expect(currentEchoTarget(state)).toBeNull();
    state = stepEcho(state, { type: "BEGIN", gameTimeMs: 0 });
    expect(state).toMatchObject({ phase: "playTone", toneCue: 1, noteIndex: 0, retries: 0 });
    state = stepEcho(state, { type: "TICK", gameTimeMs: TONE_MS, sungMidi: 60, octaveAgnostic: true });
    expect(state.phase).toBe("guardGap");
    state = stepEcho(state, { type: "TICK", gameTimeMs: TONE_MS + GUARD_GAP_MS, sungMidi: 60, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "listening", bankedHeldMs: 0 });
    const open = TONE_MS + GUARD_GAP_MS + ONSET_GRACE_MS;
    state = stepEcho(state, { type: "TICK", gameTimeMs: open, sungMidi: 60, octaveAgnostic: true });
    expect(state.phase).toBe("listening");
    state = stepEcho(state, { type: "TICK", gameTimeMs: open + HOLD_REQUIRED_MS, sungMidi: 60, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "celebrate", award: "held", chimeCue: 1 });
    expect(state.stars[0]).toBe("held");
    state = stepEcho(state, { type: "TICK", gameTimeMs: open + HOLD_REQUIRED_MS + ECHO_CELEBRATE_MS, sungMidi: null, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "playTone", noteIndex: 1, retries: 0, toneCue: 2 });

    for (let index = 1; index < NOTES_PER_ROUND; index++) {
      state = beginListening(state, state.phase === "playTone" ? state.phaseEnteredAtMs : 0);
      const opensAt = state.phase === "listening" ? state.scoreOpensAtMs : 0;
      state = stepEcho(state, { type: "TICK", gameTimeMs: opensAt, sungMidi: ROUND[index], octaveAgnostic: true });
      state = stepEcho(state, { type: "TICK", gameTimeMs: opensAt + HOLD_REQUIRED_MS, sungMidi: ROUND[index], octaveAgnostic: true });
      expect(state.phase).toBe("celebrate");
      state = stepEcho(state, { type: "TICK", gameTimeMs: state.phase === "celebrate" ? state.nextAtMs : 0, sungMidi: null, octaveAgnostic: true });
    }
    expect(state.phase).toBe("roundComplete");
    expect(state.stars).toEqual(["held", "held", "held", "held", "held"]);
  });

  it("does not score tone, guard, or onset grace, and uses cumulative hold", () => {
    let state = beginListening(createEchoState(1, ROUND));
    const listening = state.phase === "listening" ? state : null;
    expect(listening).not.toBeNull();
    const open = listening!.scoreOpensAtMs;
    state = stepEcho(state, { type: "TICK", gameTimeMs: open - 1, sungMidi: 60, octaveAgnostic: true });
    expect(effectiveHeldMs(state, open - 1)).toBe(0);
    state = stepEcho(state, { type: "TICK", gameTimeMs: open, sungMidi: 60, octaveAgnostic: true });
    state = stepEcho(state, { type: "TICK", gameTimeMs: open + 400, sungMidi: null, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "listening", bankedHeldMs: 400, hitRunStartedAtMs: null });
    state = stepEcho(state, { type: "TICK", gameTimeMs: open + 400, sungMidi: 60, octaveAgnostic: true });
    state = stepEcho(state, { type: "TICK", gameTimeMs: open + 750, sungMidi: null, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "listening", bankedHeldMs: 750 });
    state = stepEcho(state, { type: "TICK", gameTimeMs: open + 750, sungMidi: 60, octaveAgnostic: true });
    state = stepEcho(state, { type: "TICK", gameTimeMs: open + 1000, sungMidi: 60, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "celebrate", award: "held" });
  });

  it("returns the identical state for non-edge ticks and awards gentle success at the retry ceiling", () => {
    let state = beginListening(createEchoState(1, ROUND));
    const open = state.phase === "listening" ? state.scoreOpensAtMs : 0;
    state = stepEcho(state, { type: "TICK", gameTimeMs: open, sungMidi: 60, octaveAgnostic: true });
    const uninterrupted = stepEcho(state, { type: "TICK", gameTimeMs: open + 100, sungMidi: 60, octaveAgnostic: true });
    expect(uninterrupted).toBe(state);

    state = createEchoState(1, ROUND);
    for (let retry = 0; retry <= MAX_RETRIES; retry++) {
      state = beginListening(state, retry === 0 ? 0 : state.phaseEnteredAtMs);
      const end = state.phase === "listening" ? state.endsAtMs : 0;
      state = stepEcho(state, { type: "TICK", gameTimeMs: end, sungMidi: null, octaveAgnostic: true });
      if (retry < MAX_RETRIES) {
        expect(state).toMatchObject({ phase: "encourage", retries: retry + 1 });
        state = stepEcho(state, { type: "REPLAY", gameTimeMs: end + 1 });
        expect(state.phase).toBe("playTone");
      }
    }
    expect(state).toMatchObject({ phase: "celebrate", award: "gentle", retries: MAX_RETRIES });
    expect(state.stars[0]).toBe("gentle");
  });

  it("ignores NEW_ROUND while listening and honors it after round complete", () => {
    const listening = beginListening(createEchoState(1, ROUND));
    const ignored = stepEcho(listening, { type: "NEW_ROUND", gameTimeMs: 99, level: 1, targets: [] });
    expect(ignored).toBe(listening);

    const complete: EchoState = { ...createEchoState(1, ROUND), phase: "roundComplete" };
    const nextRound = [62, 65, 69, 65, 62] as const;
    const restarted = stepEcho(complete, { type: "NEW_ROUND", gameTimeMs: 100, level: 2, targets: nextRound });
    expect(restarted).toMatchObject({ phase: "idle", level: 2, targets: nextRound, noteIndex: 0 });
    expect(restarted).not.toBe(complete);
  });

  it("persists folded direction hints strictly beyond the configured duration", () => {
    let state = beginListening(createEchoState(1, ROUND));
    const open = state.phase === "listening" ? state.scoreOpensAtMs : 0;
    state = stepEcho(state, { type: "TICK", gameTimeMs: open, sungMidi: 59.2, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "listening", hintCandidate: "higher", shownHint: null });
    state = stepEcho(state, { type: "TICK", gameTimeMs: open + HINT_PERSIST_MS, sungMidi: 59.2, octaveAgnostic: true });
    expect(state.phase === "listening" && state.shownHint).toBeNull();
    state = stepEcho(state, { type: "TICK", gameTimeMs: open + HINT_PERSIST_MS + 1, sungMidi: 59.2, octaveAgnostic: true });
    expect(state.phase === "listening" && state.shownHint).toBe("higher");
    state = beginListening(createEchoState(1, ROUND));
    const open2 = state.phase === "listening" ? state.scoreOpensAtMs : 0;
    state = stepEcho(state, { type: "TICK", gameTimeMs: open2, sungMidi: 60.8, octaveAgnostic: true });
    expect(state.phase === "listening" && state.hintCandidate).toBe("lower");
    state = stepEcho(state, { type: "TICK", gameTimeMs: open2 + 1, sungMidi: 60, octaveAgnostic: true });
    expect(state.phase === "listening" && state.hintCandidate).toBeNull();
    state = stepEcho(state, { type: "TICK", gameTimeMs: open2 + 2, sungMidi: 64, octaveAgnostic: true });
    expect(state.phase === "listening" && state.hintCandidate).toBe("find");
  });

  it("uses a persisted neutral find hint outside raw directional range while retaining octave matching", () => {
    const c5Round = [72, 64, 67, 60, 67] as const;
    let state = beginListening(createEchoState(1, c5Round));
    const open = state.phase === "listening" ? state.scoreOpensAtMs : 0;
    // C3 + 80 cents folds to C5 + 80 cents, but is too far in raw pitch to
    // safely prescribe an up/down direction.
    state = stepEcho(state, { type: "TICK", gameTimeMs: open, sungMidi: 48.8, octaveAgnostic: true });
    state = stepEcho(state, { type: "TICK", gameTimeMs: open + HINT_PERSIST_MS + 1, sungMidi: 48.8, octaveAgnostic: true });
    expect(state.phase === "listening" && state.shownHint).toBe("find");

    state = beginListening(createEchoState(1, c5Round));
    const open2 = state.phase === "listening" ? state.scoreOpensAtMs : 0;
    // B4 - 80 cents is below C5 and remains safely directionally meaningful.
    state = stepEcho(state, { type: "TICK", gameTimeMs: open2, sungMidi: 70.2, octaveAgnostic: true });
    state = stepEcho(state, { type: "TICK", gameTimeMs: open2 + HINT_PERSIST_MS + 1, sungMidi: 70.2, octaveAgnostic: true });
    expect(state.phase === "listening" && state.shownHint).toBe("higher");

    state = beginListening(createEchoState(1, c5Round));
    const open3 = state.phase === "listening" ? state.scoreOpensAtMs : 0;
    state = stepEcho(state, { type: "TICK", gameTimeMs: open3, sungMidi: 48, octaveAgnostic: true });
    state = stepEcho(state, { type: "TICK", gameTimeMs: open3 + HOLD_REQUIRED_MS, sungMidi: 48, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "celebrate", award: "held" });
  });

  it("folds octaves for matching, validates supplied rounds, and draws level pools without adjacent duplicates", () => {
    let state = beginListening(createEchoState(1, ROUND));
    const open = state.phase === "listening" ? state.scoreOpensAtMs : 0;
    state = stepEcho(state, { type: "TICK", gameTimeMs: open, sungMidi: 72, octaveAgnostic: true });
    state = stepEcho(state, { type: "TICK", gameTimeMs: open + HOLD_REQUIRED_MS, sungMidi: 72, octaveAgnostic: true });
    expect(state).toMatchObject({ phase: "celebrate", award: "held" });
    expect(() => createEchoState(1, [60])).toThrow();
    expect(() => createEchoState(1, [60, 60, 60, 60, 128])).toThrow();
    for (const level of [1, 2, 3] as const) {
      const round = makeEchoRound(level, { minMidi: 60, maxMidi: 72 }, () => 0);
      expect(round).toHaveLength(NOTES_PER_ROUND);
      for (let index = 1; index < round.length; index++) expect(round[index]).not.toBe(round[index - 1]);
    }
    expect(LISTEN_WINDOW_MS).toBeGreaterThan(HOLD_REQUIRED_MS);
  });

  it("transposes a pool before selection while preserving its intervals", () => {
    const choices = [0, 0.5, 0.99, 0, 0.5];
    const grownup = makeEchoRound(1, { minMidi: 45, maxMidi: 57 }, () => choices.shift() ?? 0);
    expect(grownup).toEqual([48, 52, 55, 48, 52]);
  });
});
