import { DROPOUT_HOLD_MS, EMA_ALPHA, MEDIAN_WINDOW } from "../config";

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Median-of-N spike rejection followed by an EMA, all in MIDI (log) domain.
 * - Brief dropouts (≤ DROPOUT_HOLD_MS) hold the last value, killing flicker.
 * - Longer silence resets all state so the next note starts fresh —
 *   otherwise the EMA glides from the stale pre-rest pitch (phantom swoop).
 */
export class PitchSmoother {
  private window: number[] = [];
  private ema: number | null = null;
  private lastVoicedMs: number | null = null;

  push(midi: number | null, nowMs: number): number | null {
    if (midi == null) {
      if (this.lastVoicedMs != null && nowMs - this.lastVoicedMs <= DROPOUT_HOLD_MS) {
        return this.ema;
      }
      this.reset();
      return null;
    }
    // A long gap between VOICED samples (tab was hidden, rAF starved) also
    // resets — otherwise the median window mixes seconds-old pitches.
    if (this.lastVoicedMs != null && nowMs - this.lastVoicedMs > DROPOUT_HOLD_MS) {
      this.reset();
    }
    this.lastVoicedMs = nowMs;
    this.window.push(midi);
    if (this.window.length > MEDIAN_WINDOW) this.window.shift();
    const med = median(this.window);
    this.ema = this.ema == null ? med : this.ema + EMA_ALPHA * (med - this.ema);
    return this.ema;
  }

  reset(): void {
    this.window = [];
    this.ema = null;
    this.lastVoicedMs = null;
  }
}
