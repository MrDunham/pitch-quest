import { useStore } from "../store";
import { noteName } from "../pitch/math";
import {
  GROWNUP_RANGE, KID_RANGE, RANGE_CLAMP_MAX_MIDI, RANGE_CLAMP_MIN_MIDI,
  RANGE_MIN_SPAN_SEMITONES, RANGE_STEP_SEMITONES, TONE_VOLUME_MAX,
  TONE_VOLUME_MIN, TONE_VOLUME_STEP,
} from "../config";

export function Settings({ onExit }: { onExit: () => void }) {
  const settings = useStore((state) => state.settings);
  const setSettings = useStore((state) => state.setSettings);
  const setPreset = (preset: "kid" | "grownup") => {
    const range = preset === "kid" ? KID_RANGE : GROWNUP_RANGE;
    setSettings({ rangePreset: preset, ...range });
  };
  const nudge = (side: "min" | "max", delta: number) => {
    const key = side === "min" ? "rangeMinMidi" : "rangeMaxMidi";
    const value = settings[key] + delta * RANGE_STEP_SEMITONES;
    if (side === "min") {
      if (value < RANGE_CLAMP_MIN_MIDI || value > settings.rangeMaxMidi - RANGE_MIN_SPAN_SEMITONES) return;
    } else if (value > RANGE_CLAMP_MAX_MIDI || value < settings.rangeMinMidi + RANGE_MIN_SPAN_SEMITONES) return;
    setSettings({ [key]: value, rangePreset: "custom" });
  };
  const rangeAttrs = {
    "data-setting-screen": "true",
    "data-setting-range-preset": settings.rangePreset,
    "data-setting-min-midi": settings.rangeMinMidi,
    "data-setting-max-midi": settings.rangeMaxMidi,
    "data-setting-tone-volume": settings.toneVolume,
    "data-setting-octave-agnostic": String(settings.octaveAgnostic),
    "data-setting-note-style": settings.noteStyle,
    "data-setting-sound-on": String(settings.soundOn),
  };
  return <main className="settings-screen" {...rangeAttrs}>
    <button className="ghost-btn settings-home" onClick={onExit}>‹ Home</button>
    <h2>Settings</h2>
    <section className="settings-section">
      <h3>Singer’s comfortable range</h3>
      <div className="preset-row">
        <button data-setting-control="kid" className="setting-choice" aria-pressed={settings.rangePreset === "kid"} onClick={() => setPreset("kid")}>Kid</button>
        <button data-setting-control="grownup" className="setting-choice" aria-pressed={settings.rangePreset === "grownup"} onClick={() => setPreset("grownup")}>Grown-up</button>
      </div>
      <div className="range-row">
        <div className="stepper"><span>Low: {noteName(settings.rangeMinMidi, settings.noteStyle)}</span><button data-setting-control="min-down" aria-label="Lower range minimum" disabled={settings.rangeMinMidi <= RANGE_CLAMP_MIN_MIDI} onClick={() => nudge("min", -1)}>−</button><button data-setting-control="min-up" aria-label="Raise range minimum" disabled={settings.rangeMinMidi >= settings.rangeMaxMidi - RANGE_MIN_SPAN_SEMITONES} onClick={() => nudge("min", 1)}>+</button></div>
        <div className="stepper"><span>High: {noteName(settings.rangeMaxMidi, settings.noteStyle)}</span><button data-setting-control="max-down" aria-label="Lower range maximum" disabled={settings.rangeMaxMidi <= settings.rangeMinMidi + RANGE_MIN_SPAN_SEMITONES} onClick={() => nudge("max", -1)}>−</button><button data-setting-control="max-up" aria-label="Raise range maximum" disabled={settings.rangeMaxMidi >= RANGE_CLAMP_MAX_MIDI} onClick={() => nudge("max", 1)}>+</button></div>
      </div>
      <input className="range-slider" aria-label="Range minimum" type="range" min={RANGE_CLAMP_MIN_MIDI} max={settings.rangeMaxMidi - RANGE_MIN_SPAN_SEMITONES} value={settings.rangeMinMidi} onChange={(event) => setSettings({ rangeMinMidi: Number(event.target.value), rangePreset: "custom" })} />
    </section>
    <section className="settings-section"><h3>Reference tone</h3>
      <label className="setting-slider">Volume <input data-setting-control="volume" type="range" min={TONE_VOLUME_MIN} max={TONE_VOLUME_MAX} step={TONE_VOLUME_STEP} value={settings.toneVolume} onChange={(event) => setSettings({ toneVolume: Number(event.target.value) })} /></label>
      <button data-setting-control="sound-on" className="setting-switch" aria-pressed={settings.soundOn} onClick={() => setSettings({ soundOn: !settings.soundOn })}>Sound {settings.soundOn ? "on" : "off"}</button>
    </section>
    <section className="settings-section"><h3>How notes work</h3>
      <button data-setting-control="octave-agnostic" className="setting-switch" aria-pressed={settings.octaveAgnostic} onClick={() => setSettings({ octaveAgnostic: !settings.octaveAgnostic })}>Match any octave {settings.octaveAgnostic ? "on" : "off"}</button>
      <button data-setting-control="note-style" className="setting-switch" aria-pressed={settings.noteStyle === "solfege"} onClick={() => setSettings({ noteStyle: settings.noteStyle === "letters" ? "solfege" : "letters" })}>{settings.noteStyle === "letters" ? "Letters" : "Solfège"}</button>
    </section>
  </main>;
}
