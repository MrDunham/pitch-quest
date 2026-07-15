/** One raw reading. midi is UNsmoothed here — smoothing is the consumer's job. */
export interface PitchReading {
  /** Fractional MIDI note number (69 = A4 = 440 Hz). */
  midi: number;
  /** MPM clarity 0..1; real sources only emit readings that already pass the gate. */
  clarity: number;
  rmsDb: number;
}

/**
 * PULL-based: the rAF loop calls read(gameTimeMs) once per frame. Pull (not
 * callbacks) keeps fake sources perfectly deterministic against the game clock.
 *
 * read() may return one mutable object reused on every voiced frame. Consumers
 * must copy fields they need immediately and never retain a reading across frames.
 *
 * Implementations:
 * - MicPitchSource   — the real getUserMedia → AnalyserNode → pitchy pipeline
 * - FakePitchSource  — scripted behaviors via ?demo=…, no Web Audio at all
 * - SynthPitchSource — (M1) oscillator through the REAL analyser+pitchy path,
 *   verifying the DSP end-to-end with no mic and no permission prompt
 */
export interface PitchSource {
  start(): Promise<void>;
  /** Idempotent; must release the mic (tracks, nodes, context) if held. */
  stop(): void;
  read(nowMs: number): PitchReading | null;
}
