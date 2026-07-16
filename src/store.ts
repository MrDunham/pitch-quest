import { create } from "zustand";
import type { NoteStyle } from "./pitch/math";
import { DEFAULT_SONG_SPEED, type SongSpeed } from "./config";
import { loadSettings, saveSettings } from "./settingsStorage";

export interface Settings {
  noteStyle: NoteStyle;
  rangePreset: "kid" | "grownup" | "custom";
  rangeMinMidi: number;
  rangeMaxMidi: number;
  octaveAgnostic: boolean;
  toneVolume: number;
  soundOn: boolean;
  songSpeed: SongSpeed;
}

export const DEFAULT_SETTINGS: Settings = {
  noteStyle: "letters",
  rangePreset: "kid",
  rangeMinMidi: 60,
  rangeMaxMidi: 72,
  octaveAgnostic: true,
  toneVolume: 0.5,
  soundOn: true,
  songSpeed: DEFAULT_SONG_SPEED,
};

interface AppState {
  settings: Settings;
  setSettings: (patch: Partial<Settings>) => void;
}

// Event-rate state only (settings, screens, results). Frame-rate data lives in
// engine/runtime.ts — calling set() from the rAF loop is banned (it would
// notify React subscribers 60×/second). M4 adds localStorage persistence
// (versioned key, try/catch); in-memory until then.
export const useStore = create<AppState>()((set) => ({
  settings: loadSettings(DEFAULT_SETTINGS),
  setSettings: (patch) => set((s) => {
    const settings = { ...s.settings, ...patch };
    saveSettings(settings);
    return { settings };
  }),
}));
