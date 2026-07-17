import { describe, expect, it } from "vitest";
import { SONG_SPEED_VALUES, STORAGE_KEY } from "./config";
import { DEFAULT_SETTINGS, type Settings } from "./store";
import { loadSettings, saveSettings } from "./settingsStorage";

function fake(initial: string | null = null, throws = false) {
  let value = initial;
  return { getItem: () => { if (throws) throw new Error("blocked"); return value; }, setItem: (_key: string, next: string) => { if (throws) throw new Error("blocked"); value = next; }, value: () => value };
}
const valid: Settings = { ...DEFAULT_SETTINGS, rangePreset: "custom", rangeMinMidi: 48, rangeMaxMidi: 64, noteStyle: "solfege" };

describe("settings storage", () => {
  it("returns fresh defaults for a missing key, garbage, invalid fields, and throwing storage", () => {
    for (const storage of [fake(), fake("{"), fake(JSON.stringify({ ...valid, noteStyle: "notes" })), fake(JSON.stringify({ ...valid, toneVolume: Infinity })), fake(null, true)]) {
      const loaded = loadSettings(DEFAULT_SETTINGS, storage);
      expect(loaded).toEqual(DEFAULT_SETTINGS);
      expect(loaded).not.toBe(DEFAULT_SETTINGS);
    }
  });
  it("round-trips a complete valid object and swallows failed writes", () => {
    const storage = fake();
    saveSettings(valid, storage);
    expect(storage.value()).toBe(JSON.stringify(valid));
    expect(loadSettings(DEFAULT_SETTINGS, storage)).toEqual(valid);
    expect(() => saveSettings(valid, fake(null, true))).not.toThrow();
    expect(STORAGE_KEY).toBe("voicetrainer:v1");
  });
  it("requires one exact configured song speed and never partially hydrates", () => {
    expect(DEFAULT_SETTINGS.songSpeed).toBe(1);
    for (const songSpeed of SONG_SPEED_VALUES) {
      const storage = fake(JSON.stringify({ ...valid, songSpeed }));
      expect(loadSettings(DEFAULT_SETTINGS, storage)).toMatchObject({ ...valid, songSpeed });
    }
    for (const songSpeed of [undefined, "1", 0, 0.8, 1.5001, Number.NaN, Infinity]) {
      const storage = fake(JSON.stringify({ ...valid, songSpeed }));
      expect(loadSettings(DEFAULT_SETTINGS, storage)).toEqual(DEFAULT_SETTINGS);
    }
  });
  it("falls back when reading the global storage getter throws", () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get: () => { throw new Error("storage unavailable"); },
    });
    try {
      expect(loadSettings(DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
      expect(() => saveSettings(valid)).not.toThrow();
    } finally {
      if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
      else delete (globalThis as { localStorage?: Storage }).localStorage;
    }
  });
});
