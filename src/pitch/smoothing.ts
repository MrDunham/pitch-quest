import { DROPOUT_HOLD_MS, EMA_ALPHA, MEDIAN_WINDOW } from "../config";

/**
 * Median-of-N spike rejection followed by an EMA, all in MIDI (log) domain.
 * - Brief dropouts (≤ DROPOUT_HOLD_MS) hold the last value, killing flicker.
 * - Longer silence resets all state so the next note starts fresh —
 *   otherwise the EMA glides from the stale pre-rest pitch (phantom swoop).
 */
export class PitchSmoother {
  private readonly window = new Float64Array(MEDIAN_WINDOW);
  private readonly medianScratch = new Float64Array(MEDIAN_WINDOW);
  private windowSize = 0;
  private nextWindowIndex = 0;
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
    this.window[this.nextWindowIndex] = midi;
    this.nextWindowIndex = (this.nextWindowIndex + 1) % MEDIAN_WINDOW;
    if (this.windowSize < MEDIAN_WINDOW) this.windowSize++;
    const med = this.median();
    this.ema = this.ema == null ? med : this.ema + EMA_ALPHA * (med - this.ema);
    return this.ema;
  }

  reset(): void {
    this.windowSize = 0;
    this.nextWindowIndex = 0;
    this.ema = null;
    this.lastVoicedMs = null;
  }

  private median(): number {
    for (let i = 0; i < this.windowSize; i++) this.medianScratch[i] = this.window[i];
    for (let i = 1; i < this.windowSize; i++) {
      const value = this.medianScratch[i];
      let j = i - 1;
      while (j >= 0 && this.medianScratch[j] > value) {
        this.medianScratch[j + 1] = this.medianScratch[j];
        j--;
      }
      this.medianScratch[j + 1] = value;
    }
    const mid = this.windowSize >> 1;
    return this.windowSize % 2 ? this.medianScratch[mid] : (this.medianScratch[mid - 1] + this.medianScratch[mid]) / 2;
  }
}
