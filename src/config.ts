// ─── Every tunable in the app lives here. Tweak freely, Dad. ─────────────────

// Pitch detection
export const FFT_SIZE = 2048; // 42.7 ms @ 48 kHz — covers adult male through child voices
export const RMS_GATE = 0.01; // below this = silence
export const CLARITY_GATE = 0.9; // MPM confidence gate (kills breathy-onset octave errors)
export const HZ_MIN = 60;
export const HZ_MAX = 1500;

// Source startup
export const AUTO_BEGIN_TIMEOUT_MS = 1_500;

// Smoothing (always in MIDI/log domain, never Hz)
export const MEDIAN_WINDOW = 5;
export const EMA_ALPHA = 0.3;
export const DROPOUT_HOLD_MS = 150; // hold last pitch through blips; longer gap = full reset

// Matching / scoring
export const HIT_TOLERANCE_CENTS = 60; // |centsOffFolded| ≤ this = on pitch (generous!)
export const HINT_MIN_CENTS = 60; // direction hints shown when…
export const HINT_MAX_CENTS = 300; // …min < |err| ≤ max…
export const HINT_DIRECTION_MAX_RAW_CENTS = 600; // raw pitch must be this close before an up/down hint is safe
export const HINT_PERSIST_MS = 400; // …and it has persisted this long
export const ONSET_GRACE_MS = 200; // first ms of every note is never scored
export const ONSET_GRACE_MAX_FRACTION = 0.4; // short notes: cap onset grace at this share of the note
// Trailing "breath zone": the last ms of every note is never scored either, so a
// child can taper off early to catch a breath before the next note without losing
// coverage. Symmetric to onset grace — only the middle of each note is scored.
export const RELEASE_GRACE_MS = 150;
export const RELEASE_GRACE_MAX_FRACTION = 0.35; // onset+release caps stay < 1 → a positive scored core always remains
// Melody sing-pass scoring alignment only; never moves bars, tones, count-ins, or highway timing.
export const SCORING_LATENCY_MS = 140;
// Keep Echo and Playground demos feeling like a person finding the note.
// Melody demos override this with zero so dense notes remain scoreable.
export const FAKE_ONSET_DELAY_MS = 250;

// Copy Cat (echo mode)
export const TONE_MS = 900;
export const GUARD_GAP_MS = 150; // after tone ends, before scoring opens (speaker tail)
export const LISTEN_WINDOW_MS = 6000;
export const HOLD_REQUIRED_MS = 1000; // cumulative in-tolerance time to succeed
export const MAX_RETRIES = 2; // then gentle success anyway
export const NOTES_PER_ROUND = 5;
export const ECHO_CELEBRATE_MS = 1_100;
export const ECHO_ENCOURAGE_MS = 1_400;
export const ECHO_LEVEL_1_POOL = [60, 64, 67] as const;
export const ECHO_LEVEL_2_POOL = [60, 62, 64, 67, 69, 72] as const;
export const ECHO_LEVEL_3_POOL = [57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76] as const;

// Reference tones
export const TONE_GAIN = 0.5;
export const TONE_LOWPASS_HZ = 2000;
export const TONE_ATTACK_MS = 20;
export const TONE_RELEASE_MS = 150;
export const SUCCESS_CHIME_MIDI = [72, 79] as const;
export const SUCCESS_CHIME_MS = 450;
export const SUCCESS_CHIME_GAIN_RATIO = 0.35;

// Melody (M3)
export const COUNT_IN_TICK_MIDI = 84;
export const COUNT_IN_TICK_MS = 70;
export const COUNT_IN_TICK_GAIN_RATIO = 0.18;
export const MELODY_LISTEN_GAP_MS = 40;
// Song speed
export const SONG_SPEED_VALUES = [0.5, 0.75, 1, 1.25, 1.5] as const;
export type SongSpeed = (typeof SONG_SPEED_VALUES)[number];
export const DEFAULT_SONG_SPEED: SongSpeed = 1;
export const SONG_SPEED_EMOJIS = ["🐢", "🐢", "🚶", "🐇", "🐇"] as const;

// Karaoke lyrics
export const MELODY_LYRIC_FONT =
  "700 16px ui-rounded, system-ui, sans-serif";
export const MELODY_LYRIC_ACTIVE_FONT =
  "800 19px ui-rounded, system-ui, sans-serif";
export const MELODY_LYRIC_OFFSET_PX = 8;
export const MELODY_LYRIC_UPCOMING_ALPHA = 0.64;
export const MELODY_LYRIC_PASSED_ALPHA = 0.46;
export const MELODY_LYRIC_ACTIVE_ALPHA = 1;

// Family Songbook
export const CUSTOM_SONGS_STORAGE_KEY = "voicetrainer:songs:v1";
export const CUSTOM_SONG_DEFAULT_EMOJI = "🏠";
export const CUSTOM_SONG_ID_PREFIX = "custom-";
export const CUSTOM_SONG_ID_SLUG_MAX_CHARS = 32;
export const CUSTOM_SONG_TITLE_MAX_CHARS = 40;
export const CUSTOM_SONG_EMOJI_MAX_CHARS = 16;
export const CUSTOM_SONG_LYRIC_MAX_CHARS = 24;
export const CUSTOM_SONG_MAX_NOTES = 200;
export const MELODY_SILVER_COVERAGE = 0.4;
export const MELODY_GOLD_COVERAGE = 0.7;
export const MELODY_STAR_1_COVERAGE = 0.25;
export const MELODY_STAR_2_COVERAGE = 0.5;
export const MELODY_STAR_3_COVERAGE = 0.75;

// Highway
export const PX_PER_SEC = 110;
export const NOW_X_FRAC = 0.25;
export const TRACE_SECONDS = 5;
export const DT_CLAMP_MS = 50; // frame-time clamp: hiccups become slow-motion, never teleports
// Legacy initial values only; operational highway bounds derive from singer range.
export const HIGHWAY_MIN_MIDI = 56;
export const HIGHWAY_MAX_MIDI = 76;
export const HIGHWAY_RANGE_PADDING_SEMITONES = 4;
export const HIGHWAY_MIN_SPAN_SEMITONES = 12;
export const HIGHWAY_VERTICAL_PADDING_PX = 32;
export const HIGHWAY_TRACE_CAPACITY = 512;
export const HIGHWAY_TRACE_SAMPLE_MS = 16;
export const HIGHWAY_PEN_UP_GAP_MS = 120;
export const HIGHWAY_TRACE_WIDTH_PX = 4;
export const CANVAS_MAX_DPR = 2;

export const COMET_RADIUS_PX = 10;
export const COMET_GLOW_RADIUS_PX = 28;
export const COMET_HOLD_MS = 1_000;
export const COMET_HOLD_TOLERANCE_CENTS = 20;
export const COMET_SPARKLE_COUNT = 16;
export const COMET_SPARKLE_LIFETIME_MS = 650;
export const COMET_SPARKLE_SPEED_MIN_PX_S = 24;
export const COMET_SPARKLE_SPEED_MAX_PX_S = 72;
export const COMET_GLOW_ALPHA = 0.8;
export const COMET_HIGHLIGHT_OFFSET_RATIO = 0.35;
export const COMET_HIGHLIGHT_RADIUS_RATIO = 0.35;
export const COMET_SPARKLE_RADIUS_RATIO = 0.35;
export const HIGHWAY_GRID_LINE_WIDTH_PX = 1;
export const HIGHWAY_GRID_FONT = "700 13px ui-rounded, system-ui, sans-serif";
export const HIGHWAY_DIRECTION_FONT = "700 20px ui-rounded, system-ui, sans-serif";
export const ECHO_TARGET_BAR_WIDTH_PX = 180;
export const ECHO_TARGET_BAR_HEIGHT_RATIO = 0.8;
export const ECHO_TARGET_BAR_RADIUS_PX = 12;
export const ECHO_PROGRESS_RING_PX = 136;
export const ECHO_PROGRESS_RING_STROKE_PX = 14;
export const MELODY_BAR_HEIGHT_RATIO = 0.8;
export const MELODY_BAR_RADIUS_PX = 10;
export const MELODY_BAR_UPCOMING_ALPHA = 0.72;
export const MELODY_BAR_PASSED_ALPHA = 0.95;
export const MELODY_BAR_ACTIVE_GLOW_PX = 10;
export const MELODY_WOBBLY_DRIFT_CENTS = 80;
export const MELODY_WOBBLY_DRIFT_HZ = 0.3;

// Octave-folded drawing transparency
export const OCTAVE_INDICATOR_SHIFT_SEMITONES = 12;
export const OCTAVE_INDICATOR_HIDE_DELAY_MS = 300;
export const OCTAVE_INDICATOR_WIDTH_PX = 88;
export const OCTAVE_INDICATOR_HEIGHT_PX = 30;
export const OCTAVE_INDICATOR_RIGHT_PX = 18;
export const OCTAVE_INDICATOR_TOP_PX = 18;
export const OCTAVE_INDICATOR_ECHO_TOP_PX = 160;
export const OCTAVE_INDICATOR_RADIUS_PX = 15;
export const OCTAVE_INDICATOR_BORDER_PX = 1;
export const OCTAVE_INDICATOR_FONT = "700 14px ui-rounded, system-ui, sans-serif";

export const SYNTH_MELODY_MIDI = [57, 60, 64, 69, 64, 60] as const;
export const SYNTH_NOTE_MS = 1_400;
export const SYNTH_GAP_MS = 200;
export const SYNTH_SETTLE_MS = 350;
export const SYNTH_GAIN = 0.2;
export const SYNTH_ATTACK_MS = 8;
export const SYNTH_RELEASE_MS = 12;
export const SYNTH_SCHEDULE_AHEAD_MS = 12_000;

// Vocal ranges (MIDI)
export const KID_RANGE = { minMidi: 60, maxMidi: 72 }; // ~C4–C5
export const GROWNUP_RANGE = { minMidi: 45, maxMidi: 57 }; // ~A2–A3
export const RANGE_CLAMP_MIN_MIDI = 36;
export const RANGE_CLAMP_MAX_MIDI = 84;
export const RANGE_MIN_SPAN_SEMITONES = 12;
export const RANGE_STEP_SEMITONES = 1;
export const TONE_VOLUME_MIN = 0;
export const TONE_VOLUME_MAX = 1;
export const TONE_VOLUME_STEP = 0.05;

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
  targetSilver: "#c7d0e8",
  targetNeutralFill: "#6873ad",
  accent: "#8b7bff",
} as const;

export const CONFETTI_PARTICLE_COUNT = 90;
export const CONFETTI_SPREAD_DEG = 70;
export const CONFETTI_START_VELOCITY = 42;
export const CONFETTI_ORIGIN_Y = 0.7;
export const CONFETTI_COLORS = [COLORS.trace, COLORS.glow, COLORS.accent, COLORS.targetSilver] as const;

export const STORAGE_KEY = "voicetrainer:v1";
