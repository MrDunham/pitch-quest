import type { PitchReading, PitchSource } from "./PitchSource";
import { FAKE_ONSET_DELAY_MS } from "../config";

export type FakeBehavior =
  | "sweep" // A3 → A4 glide over 8 s, 2 s of silence, repeat
  | "scale" // C major scale up, one note per 700 ms, 1 s rest, repeat
  | "silent" // never sings
  | "perfect" // sings the engine's current target dead-on
  | "flat80" // sings 80 cents flat → should trigger the "little higher" hint
  | "octaveUp" // sings an octave above the target (octave-agnostic matching must accept)
  | "wanderThenLock"; // roams ±3 semitones for 1.5 s, then locks onto the target

export interface FakeOptions {
  jitterCents?: number;
  vibratoCents?: number;
  vibratoHz?: number;
  /** ms of "thinking" silence after a new target before singing (kid realism). */
  onsetDelayMs?: number;
}

const SCALE = [60, 62, 64, 65, 67, 69, 71, 72];
const NOTE_MS = 700;
const SCALE_REST_MS = 1000;

/**
 * Deterministic against the game clock — no Web Audio, no randomness.
 * Target-reactive behaviors (perfect/flat80/octaveUp/wanderThenLock) follow
 * whatever `getTarget` reports, so echo mode is testable end-to-end (M2).
 * Jitter + vibrato are always applied: a UI tuned only against perfectly
 * stable input looks wrong the first time a human sings into it.
 */
export class FakePitchSource implements PitchSource {
  private startMs: number | null = null;
  private lastTarget: number | null = null;
  private targetChangedAt = 0;
  private readonly reading: PitchReading = { midi: 0, clarity: 0.97, rmsDb: -20 };

  constructor(
    private behavior: FakeBehavior,
    private getTarget: () => number | null = () => null,
    private opts: FakeOptions = {},
  ) {}

  async start(): Promise<void> {}

  stop(): void {}

  read(nowMs: number): PitchReading | null {
    if (this.startMs == null) this.startMs = nowMs;
    const base = this.baseMidi(nowMs - this.startMs, nowMs);
    if (base == null) return null;
    const { jitterCents = 8, vibratoCents = 15, vibratoHz = 5 } = this.opts;
    const vibrato = vibratoCents * Math.sin((2 * Math.PI * vibratoHz * nowMs) / 1000);
    const jitter = jitterCents * (0.6 * Math.sin(nowMs * 1.31) + 0.4 * Math.sin(nowMs * 0.47));
    this.reading.midi = base + (vibrato + jitter) / 100;
    return this.reading;
  }

  private baseMidi(t: number, nowMs: number): number | null {
    switch (this.behavior) {
      case "silent":
        return null;
      case "sweep": {
        const cycle = t % 10_000;
        return cycle < 8000 ? 57 + (cycle / 8000) * 12 : null;
      }
      case "scale": {
        const cycle = t % (SCALE.length * NOTE_MS + SCALE_REST_MS);
        const i = Math.floor(cycle / NOTE_MS);
        return i < SCALE.length ? SCALE[i] : null;
      }
      default: {
        const target = this.getTarget();
        if (target == null) return null;
        if (target !== this.lastTarget) {
          this.lastTarget = target;
          this.targetChangedAt = nowMs;
        }
        const since = nowMs - this.targetChangedAt;
        if (since < (this.opts.onsetDelayMs ?? FAKE_ONSET_DELAY_MS)) return null;
        switch (this.behavior) {
          case "flat80":
            return target - 0.8;
          case "octaveUp":
            return target + 12;
          case "wanderThenLock":
            return since < 1500 ? target + 3 * Math.sin(since / 180) : target;
          default:
            return target; // perfect
        }
      }
    }
  }
}
