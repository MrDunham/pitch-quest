import { useState } from "react";
import { useStore } from "../store";
import { noteName } from "../pitch/math";
import {
  GROWNUP_RANGE, KID_RANGE, RANGE_CLAMP_MAX_MIDI, RANGE_CLAMP_MIN_MIDI,
  RANGE_MIN_SPAN_SEMITONES, RANGE_STEP_SEMITONES, TONE_VOLUME_MAX,
  TONE_VOLUME_MIN, TONE_VOLUME_STEP,
} from "../config";
import { BUILTIN_EXERCISES } from "../exercises/builtins";
import { BUILTIN_SONGS } from "../exercises/songs";
import { loadCustomSongs, parseCustomSongJson, removeCustomSong, saveCustomSongs, type CustomSongIssue } from "../exercises/customSongs";
import type { Exercise } from "../exercises/types";

export function Settings({ onExit }: { onExit: () => void }) {
  const settings = useStore((state) => state.settings);
  const setSettings = useStore((state) => state.setSettings);
  const [customJson, setCustomJson] = useState("");
  const [customSongs, setCustomSongs] = useState<Exercise[]>(() => loadCustomSongs());
  const [feedback, setFeedback] = useState<CustomSongIssue | "saved" | "removed" | null>(null);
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
    "data-setting-song-speed": settings.songSpeed,
  };
  const feedbackCopy: Record<CustomSongIssue | "saved" | "removed", string> = {
    json: "Almost! Paste one song as JSON.",
    shape: "Almost! Add a tempo, lead-in, and notes.",
    title: "Almost! Add a title up to 40 characters.",
    emoji: "Almost! Choose one short emoji.",
    notes: "Almost! Keep this song to 200 notes or fewer.",
    timing: "Almost! Put notes in order without overlaps.",
    lyric: "Almost! Keep each lyric syllable to 24 characters.",
    duplicate: "Almost! A family song with this title is already here.",
    saved: "Saved! Your family song is ready 🎵",
    removed: "Songbook updated ✨",
  };
  const addCustomSong = () => {
    const ids = new Set([...customSongs, ...BUILTIN_EXERCISES, ...BUILTIN_SONGS].map((song) => song.id));
    const parsed = parseCustomSongJson(customJson, ids);
    if (!parsed.ok) { setFeedback(parsed.issue); return; }
    const next = [...customSongs, parsed.song];
    setCustomSongs(next);
    saveCustomSongs(next);
    setCustomJson("");
    setFeedback("saved");
  };
  const remove = (id: string) => {
    setCustomSongs((songs) => removeCustomSong(songs, id));
    setFeedback("removed");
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
    <section className="settings-section" data-family-songbook="true" data-family-song-count={customSongs.length}>
      <h3>Family Songbook</h3>
      <p className="hint">Paste a song your family can sing together. It stays on this device.</p>
      <label className="custom-song-label">Song JSON
        <textarea className="custom-song-textarea" data-custom-song-json="true" value={customJson} onChange={(event) => setCustomJson(event.target.value)} />
      </label>
      <button className="setting-choice" data-custom-song-add="true" onClick={addCustomSong}>Add to Songbook 🎵</button>
      {feedback != null ? <p className="custom-song-feedback" role="status" data-custom-song-feedback={feedback}>{feedbackCopy[feedback]}</p> : customSongs.length === 0 ? <p className="custom-song-feedback" role="status">Your family songs will appear here.</p> : null}
      <div className="family-song-list">
        {customSongs.map((song) => <div className="custom-song-row" data-custom-song-id={song.id} key={song.id}><span>{song.emoji} {song.title}</span><button className="ghost-btn" data-custom-song-remove={song.id} onClick={() => remove(song.id)}>Remove</button></div>)}
      </div>
    </section>
  </main>;
}
