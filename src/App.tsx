import { useEffect, useMemo, useState } from "react";
import { parseDemoParams } from "./demo";
import { FakePitchSource } from "./pitch/FakePitchSource";
import { classifyMicError, MicPitchSource, type MicErrorKind } from "./pitch/MicPitchSource";
import type { PitchSource } from "./pitch/PitchSource";
import { Home } from "./screens/Home";
import { MicGate } from "./screens/MicGate";
import { Tuner } from "./screens/Tuner";

// Module singleton: survives React 18 StrictMode double-mounts, and there is
// only ever one live source (starting a new one always stops the old one).
let activeSource: PitchSource | null = null;

function swapSource(next: PitchSource | null): void {
  activeSource?.stop();
  activeSource = next;
}

type Screen = "home" | "tuner" | "micgate";

export default function App() {
  const demo = useMemo(() => parseDemoParams(), []);
  const [screen, setScreen] = useState<Screen>(demo.behavior ? "tuner" : "home");
  const [micError, setMicError] = useState<MicErrorKind>("other");

  // Demo mode auto-starts with a fake source — no mic, no permission prompt.
  useEffect(() => {
    if (demo.behavior && !activeSource) {
      const src = new FakePitchSource(demo.behavior);
      void src.start();
      activeSource = src;
    }
  }, [demo]);

  // iOS: never leave the mic (and its orange in-use dot) held on page exit.
  useEffect(() => {
    const onHide = () => activeSource?.stop();
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, []);

  async function startWithMic() {
    const src = new MicPitchSource();
    try {
      await src.start();
      swapSource(src);
      setScreen("tuner");
    } catch (err) {
      src.stop();
      setMicError(classifyMicError(err));
      setScreen("micgate");
    }
  }

  function startWithoutMic() {
    const src = new FakePitchSource("sweep");
    void src.start();
    swapSource(src);
    setScreen("tuner");
  }

  function goHome() {
    swapSource(null);
    setScreen("home");
  }

  if (screen === "micgate") {
    return <MicGate kind={micError} onRetry={startWithMic} onDemo={startWithoutMic} />;
  }
  if (screen === "tuner") {
    return <Tuner getSource={() => activeSource} debug={demo.debug} onExit={goHome} />;
  }
  return <Home onStart={startWithMic} />;
}
