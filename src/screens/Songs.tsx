import { useState } from "react";
import { SONG_SPEED_EMOJIS, SONG_SPEED_VALUES } from "../config";
import { BUILTIN_EXERCISES } from "../exercises/builtins";
import { loadCustomSongs } from "../exercises/customSongs";
import { BUILTIN_SONGS } from "../exercises/songs";
import type { Exercise } from "../exercises/types";
import { useStore } from "../store";

export function Songs({ onSelect, onExit }: { onSelect: (exercise: Exercise) => void; onExit: () => void }) {
  const settings = useStore((state) => state.settings);
  const setSettings = useStore((state) => state.setSettings);
  const [customSongs] = useState(() => loadCustomSongs());
  const cards = (songs: readonly Exercise[], family = false) => songs.map((exercise) => (
    <button className="song-card" key={exercise.id} onClick={() => onSelect(exercise)}>
      <span className="song-emoji">{exercise.emoji}</span><span>{exercise.title}</span>{family && <span className="family-badge">🏠 Family</span>}
    </button>
  ));
  return (
    <main className="songs-screen screen">
      <button className="ghost-btn corner-btn" onClick={onExit}>‹ Home</button>
      <h2>Choose a song</h2>
      <section className="song-speed-picker" data-song-speed-picker="true" data-current-song-speed={settings.songSpeed}><h3>Pick your pace</h3><div className="song-speed-options">{SONG_SPEED_VALUES.map((value, index) => <button className="song-speed-button" key={value} data-song-speed={value} aria-pressed={settings.songSpeed === value} aria-label={`Song speed ${value} times`} onClick={() => setSettings({ songSpeed: value })}>{SONG_SPEED_EMOJIS[index]} {value}×</button>)}</div></section>
      <section className="song-section"><h3 className="song-section-heading">Warm-ups</h3><div className="song-list">{cards(BUILTIN_EXERCISES)}</div></section>
      <section className="song-section"><h3 className="song-section-heading">Songs</h3><div className="song-list">{cards(BUILTIN_SONGS)}</div></section>
      <section className="song-section"><h3 className="song-section-heading">Family Songbook</h3>{customSongs.length === 0 ? <p className="hint">Add a family favorite in Settings 🏠</p> : <div className="song-list">{cards(customSongs, true)}</div>}</section>
    </main>
  );
}
