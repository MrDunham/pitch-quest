// ─── Every tunable in the app lives here. Tweak freely, Dad. ─────────────────

// Pitch detection
export const FFT_SIZE = 2048; // 42.7 ms @ 48 kHz — covers adult male through child voices
export const RMS_GATE = 0.01; // below this = silence
export const CLARITY_GATE = 0.9; // MPM confidence gate (kills breathy-onset octave errors)
export const HZ_MIN = 60;
export const HZ_MAX = 1500;

// Smoothing (always in MIDI/log domain, never Hz)
export const MEDIAN_WINDOW = 5;
export const EMA_ALPHA = 0.3;
export const DROPOUT_HOLD_MS = 150; // hold last pitch through blips; longer gap = full reset

// Matching / scoring
export const HIT_TOLERANCE_CENTS = 60; // |centsOffFolded| ≤ this = on pitch (generous!)
export const HINT_MIN_CENTS = 60; // direction hints shown when…
export const HINT_MAX_CENTS = 300; // …min < |err| ≤ max…
export const HINT_PERSIST_MS = 400; // …and it has persisted this long
export const ONSET_GRACE_MS = 200; // first ms of every note is never scored

// Copy Cat (echo mode)
export const TONE_MS = 900;
export const GUARD_GAP_MS = 150; // after tone ends, before scoring opens (speaker tail)
export const LISTEN_WINDOW_MS = 6000;
export const HOLD_REQUIRED_MS = 1000; // cumulative in-tolerance time to succeed
export const MAX_RETRIES = 2; // then gentle success anyway
export const NOTES_PER_ROUND = 5;

// Reference tones
export const TONE_GAIN = 0.5;
export const TONE_LOWPASS_HZ = 2000;

// Highway
export const PX_PER_SEC = 110;
export const NOW_X_FRAC = 0.25;
export const TRACE_SECONDS = 5;
export const DT_CLAMP_MS = 50; // frame-time clamp: hiccups become slow-motion, never teleports

// Vocal ranges (MIDI)
export const KID_RANGE = { minMidi: 60, maxMidi: 72 }; // ~C4–C5
export const GROWNUP_RANGE = { minMidi: 45, maxMidi: 57 }; // ~A2–A3

// Colors — product rule: NO RED anywhere in this app.
export const COLORS = {
  bg: "#0e1230",
  panel: "#171c3f",
  grid: "#262c58",
  gridC: "#3a4180",
  text: "#eef1ff",
  muted: "#8891c9",
  trace: "#58e6ff",
  glow: "#ffd75e",
  target: "#4a548f",
  targetHit: "#ffd75e",
  accent: "#8b7bff",
} as const;

export const STORAGE_KEY = "voicetrainer:v1";
