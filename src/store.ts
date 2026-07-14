import { create } from "zustand";
import type { NoteStyle } from "./pitch/math";

export interface Settings {
  noteStyle: NoteStyle;
  rangePreset: "kid" | "grownup";
  octaveAgnostic: boolean;
  toneVolume: number;
  soundOn: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  noteStyle: "letters",
  rangePreset: "kid",
  octaveAgnostic: true,
  toneVolume: 0.5,
  soundOn: true,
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
  settings: DEFAULT_SETTINGS,
  setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
}));
