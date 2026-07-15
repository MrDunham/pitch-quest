import { DT_CLAMP_MS } from "../config";

let gameTimeMs = 0;
let lastRafMs: number | null = null;

/**
 * Advances the pause-aware logical game clock once for a visible engine frame.
 * Hidden wall-clock time is never added: visibility changes discard the next
 * frame delta instead of letting it become a catch-up jump.
 */
export function advance(rafNowMs: number): number {
  // Deliberately no document.hidden check: on real browsers rAF simply stops
  // firing while hidden (that absence IS the pause), and some embedded
  // webviews report hidden while still compositing frames — trusting the
  // flag would freeze the game there. The visibilitychange reset below plus
  // the DT_CLAMP_MS bound make any resume seamless either way.
  if (lastRafMs != null) {
    gameTimeMs += Math.min(Math.max(0, rafNowMs - lastRafMs), DT_CLAMP_MS);
  }
  lastRafMs = rafNowMs;
  return gameTimeMs;
}

/** The latest logical time; render loops read it but never advance it. */
export function getGameTimeMs(): number {
  return gameTimeMs;
}

/** Starts a fresh logical session. Primarily useful for isolated tests. */
export function resetGameClock(): void {
  gameTimeMs = 0;
  lastRafMs = null;
}

/** Discards elapsed wall time before the next visible engine frame. */
export function resetFrameBookkeeping(): void {
  lastRafMs = null;
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", resetFrameBookkeeping);
}
