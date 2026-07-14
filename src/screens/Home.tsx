export function Home({ onStart }: { onStart: () => void }) {
  return (
    <div className="screen">
      <div className="home-art">🎤✨</div>
      <h1>Pitch Quest</h1>
      <p className="tagline">Sing, and watch your voice fly!</p>
      <button className="big-btn" onClick={onStart}>
        ▶&nbsp; Start Singing
      </button>
      <p className="hint">You’ll be asked to allow the microphone 🎙️</p>
    </div>
  );
}
