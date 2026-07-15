import { BUILTIN_EXERCISES } from "../exercises/builtins";
import type { Exercise } from "../exercises/types";

export function Songs({ onSelect, onExit }: { onSelect: (exercise: Exercise) => void; onExit: () => void }) {
  return (
    <main className="songs-screen screen">
      <button className="ghost-btn corner-btn" onClick={onExit}>‹ Home</button>
      <h2>Choose a song</h2>
      <div className="song-list">
        {BUILTIN_EXERCISES.map((exercise) => (
          <button className="song-card" key={exercise.id} onClick={() => onSelect(exercise)}>
            <span className="song-emoji">{exercise.emoji}</span>
            <span>{exercise.title}</span>
          </button>
        ))}
      </div>
    </main>
  );
}
