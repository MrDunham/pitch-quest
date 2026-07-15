import { useEffect } from "react";
import type { Exercise } from "../exercises/types";
import type { MelodyResult } from "../engine/melodyEngine";
import { noteName } from "../pitch/math";
import { useStore } from "../store";
import { celebrate } from "../celebrate";

export function Results({ result, exercise, onAgain, onPickAnother }: { result: MelodyResult; exercise: Exercise; onAgain: () => void; onPickAnother: () => void }) {
  const noteStyle = useStore((state) => state.settings.noteStyle);
  useEffect(() => { if (result.stars >= 2) celebrate(result); }, [result]);
  return (
    <main className="results-screen screen" data-stars={result.stars}>
      <h2>Your voice made the song shine!</h2>
      <div className="result-stars" aria-label={`${result.stars} stars`}>
        {[0, 1, 2].map((index) => <span className={index < result.stars ? "result-star result-star-filled" : "result-star"} key={index}>★</span>)}
      </div>
      <div className="coverage-list" aria-label="Note coverage">
        {exercise.notes.map((note, index) => {
          const coverage = Math.round(Math.min(1, Math.max(0, result.coverages[index] ?? 0)) * 100);
          const medal = result.medals[index] ?? "neutral";
          return <div className="coverage-row" key={`${note.startBeat}-${note.midi}`} data-medal={medal}>
            <span>{noteName(note.midi, noteStyle)}</span><span className="coverage-track"><span style={{ width: `${coverage}%` }} /></span><span>{coverage}%</span>
          </div>;
        })}
      </div>
      <div className="result-actions">
        <button className="big-btn" onClick={onAgain}>🔁 Sing Again</button>
        <button className="ghost-btn" onClick={onPickAnother}>🎵 Pick Another</button>
      </div>
    </main>
  );
}
