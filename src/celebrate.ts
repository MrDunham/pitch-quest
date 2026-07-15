import confetti from "canvas-confetti";
import {
  CONFETTI_COLORS, CONFETTI_ORIGIN_Y, CONFETTI_PARTICLE_COUNT,
  CONFETTI_SPREAD_DEG, CONFETTI_START_VELOCITY,
} from "./config";

const celebrated = new WeakSet<object>();

/** Event-time celebration guard, safe across StrictMode effect replays. */
export function celebrate(token: object): void {
  if (celebrated.has(token)) return;
  celebrated.add(token);
  confetti({ particleCount: CONFETTI_PARTICLE_COUNT, spread: CONFETTI_SPREAD_DEG, startVelocity: CONFETTI_START_VELOCITY, origin: { y: CONFETTI_ORIGIN_Y }, colors: [...CONFETTI_COLORS], disableForReducedMotion: true });
}
