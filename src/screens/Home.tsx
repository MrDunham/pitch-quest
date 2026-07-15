export function Home({ onStart, onSongs, onSettings }: { onStart: (destination: "playground" | "echo") => void; onSongs: () => void; onSettings: () => void }) {
  return (
    <div className="screen">
      <button className="ghost-btn settings-gear" aria-label="Settings" onClick={onSettings}>⚙</button>
      <div className="home-art">🎤✨</div>
      <h1>Pitch Quest</h1>
      <p className="tagline">Sing, and watch your voice fly!</p>
      <div className="home-choices">
        <button className="big-btn" onClick={() => onStart("playground")}>🎤 Playground</button>
        <button className="big-btn" onClick={() => onStart("echo")}>👂 Copy Cat</button>
        <button className="big-btn" onClick={onSongs}>🎵 Songs</button>
      </div>
      <p className="hint">You’ll be asked to allow the microphone 🎙️</p>
    </div>
  );
}
