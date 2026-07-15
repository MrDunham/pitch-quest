export function Home({ onStart }: { onStart: (destination: "playground" | "echo") => void }) {
  return (
    <div className="screen">
      <div className="home-art">🎤✨</div>
      <h1>Pitch Quest</h1>
      <p className="tagline">Sing, and watch your voice fly!</p>
      <div className="home-choices">
        <button className="big-btn" onClick={() => onStart("playground")}>🎤 Playground</button>
        <button className="big-btn" onClick={() => onStart("echo")}>👂 Copy Cat</button>
      </div>
      <p className="hint">You’ll be asked to allow the microphone 🎙️</p>
    </div>
  );
}
