import {
  RANGE_CLAMP_MAX_MIDI, RANGE_CLAMP_MIN_MIDI, RANGE_MIN_SPAN_SEMITONES,
  SONG_SPEED_VALUES, STORAGE_KEY, TONE_VOLUME_MAX, TONE_VOLUME_MIN,
} from "./config";
import type { Settings } from "./store";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function copy(settings: Settings): Settings { return { ...settings }; }

function valid(value: unknown): value is Settings {
  if (value == null || typeof value !== "object") return false;
  const s = value as Record<string, unknown>;
  return (s.noteStyle === "letters" || s.noteStyle === "solfege") &&
    (s.rangePreset === "kid" || s.rangePreset === "grownup" || s.rangePreset === "custom") &&
    typeof s.octaveAgnostic === "boolean" && typeof s.soundOn === "boolean" &&
    typeof s.rangeMinMidi === "number" && Number.isFinite(s.rangeMinMidi) && Number.isInteger(s.rangeMinMidi) &&
    typeof s.rangeMaxMidi === "number" && Number.isFinite(s.rangeMaxMidi) && Number.isInteger(s.rangeMaxMidi) &&
    typeof s.toneVolume === "number" && Number.isFinite(s.toneVolume) &&
    SONG_SPEED_VALUES.some((speed) => s.songSpeed === speed) &&
    s.rangeMinMidi >= RANGE_CLAMP_MIN_MIDI && s.rangeMaxMidi <= RANGE_CLAMP_MAX_MIDI &&
    s.rangeMaxMidi - s.rangeMinMidi >= RANGE_MIN_SPAN_SEMITONES &&
    s.toneVolume >= TONE_VOLUME_MIN && s.toneVolume <= TONE_VOLUME_MAX;
}

export function loadSettings(defaults: Settings, storage?: StorageLike): Settings {
  try {
    const target = storage ?? globalThis.localStorage;
    const raw = target?.getItem(STORAGE_KEY);
    if (raw == null) return copy(defaults);
    const parsed: unknown = JSON.parse(raw);
    return valid(parsed) ? copy(parsed) : copy(defaults);
  } catch { return copy(defaults); }
}

export function saveSettings(settings: Settings, storage?: StorageLike): void {
  try {
    const target = storage ?? globalThis.localStorage;
    target?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch { /* in-memory settings remain usable */ }
}
