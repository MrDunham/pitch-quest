import type { MicErrorKind } from "../pitch/MicPitchSource";

const MESSAGES: Record<MicErrorKind, { title: string; body: string }> = {
  denied: {
    title: "The microphone is turned off 🎙️",
    body:
      "On an iPad: tap the ᴀA (or ⚙️) button by the address bar, choose Website Settings → " +
      "Microphone → Allow, then try again. On a computer: click the 🎤 or lock icon in the address bar.",
  },
  notfound: {
    title: "No microphone found 🔍",
    body: "Plug in or enable a microphone, then try again.",
  },
  other: {
    title: "The microphone didn’t start 😅",
    body: "Close other apps that might be using it, then try again.",
  },
};

export function MicGate({
  kind,
  onRetry,
  onDemo,
}: {
  kind: MicErrorKind;
  onRetry: () => void;
  onDemo: () => void;
}) {
  const m = MESSAGES[kind];
  return (
    <div className="screen">
      <h2>{m.title}</h2>
      <p className="hint" style={{ maxWidth: 440 }}>
        {m.body}
      </p>
      <button className="big-btn" onClick={onRetry}>
        Try again
      </button>
      <button className="ghost-btn" onClick={onDemo}>
        Try without a microphone
      </button>
    </div>
  );
}
