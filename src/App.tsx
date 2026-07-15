import { useEffect, useMemo, useRef, useState } from "react";
import { createPitchSource, parseDemoParams } from "./demo";
import { setPitchSource, startPitchSource, stopPitchSource } from "./engine/runtime";
import { FakePitchSource } from "./pitch/FakePitchSource";
import { classifyMicError, MicPitchSource, type MicErrorKind } from "./pitch/MicPitchSource";
import type { PitchSource } from "./pitch/PitchSource";
import { Home } from "./screens/Home";
import { MicGate } from "./screens/MicGate";
import { Playground } from "./screens/Playground";
import { Tuner } from "./screens/Tuner";

type Screen = "home" | "playground" | "tuner" | "micgate";

export default function App() {
  const demo = useMemo(() => parseDemoParams(), []);
  const sourceRef = useRef<PitchSource | null>(demo.behavior ? createPitchSource(demo.behavior) : null);
  const sourceGeneration = useRef(0);
  const [screen, setScreen] = useState<Screen>(
    demo.experience === "tuner" ? "tuner" : demo.experience === "playground" || demo.experience === "echo" ? "playground" : "home",
  );
  const [micError, setMicError] = useState<MicErrorKind>("other");

  const destinationScreen: Screen = demo.experience === "tuner" ? "tuner" : "playground";

  function stopOwnedSource(): void {
    sourceGeneration.current++;
    sourceRef.current?.stop();
    sourceRef.current = null;
    stopPitchSource();
  }

  // iOS: never leave the mic (and its orange in-use dot) held on page exit.
  useEffect(() => {
    const onHide = () => {
      stopOwnedSource();
    };
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, []);

  async function startWithMic() {
    const generation = ++sourceGeneration.current;
    sourceRef.current?.stop();
    stopPitchSource();
    const src = new MicPitchSource();
    // Own the source before awaiting: pagehide and a second tap can now tear
    // down this exact pending stream/context instead of leaving it orphaned.
    sourceRef.current = src;
    setPitchSource(src);
    try {
      await startPitchSource();
      if (generation !== sourceGeneration.current || sourceRef.current !== src) {
        src.stop();
        return;
      }
      setScreen(destinationScreen);
    } catch (err) {
      src.stop();
      if (generation !== sourceGeneration.current || sourceRef.current !== src) return;
      stopPitchSource();
      sourceRef.current = null;
      setMicError(classifyMicError(err));
      setScreen("micgate");
    }
  }

  async function startWithoutMic() {
    const generation = ++sourceGeneration.current;
    sourceRef.current?.stop();
    stopPitchSource();
    const src = new FakePitchSource("sweep");
    sourceRef.current = src;
    setPitchSource(src);
    try {
      await startPitchSource();
      if (generation !== sourceGeneration.current || sourceRef.current !== src) {
        src.stop();
        return;
      }
      setScreen(destinationScreen);
    } catch {
      src.stop();
      if (generation !== sourceGeneration.current || sourceRef.current !== src) return;
      stopPitchSource();
      sourceRef.current = null;
      setMicError("other");
      setScreen("micgate");
    }
  }

  function goHome() {
    stopOwnedSource();
    setScreen("home");
  }

  if (screen === "micgate") {
    return <MicGate kind={micError} onRetry={startWithMic} onDemo={() => void startWithoutMic()} />;
  }
  if (screen === "tuner") {
    return <Tuner getSource={() => sourceRef.current} debug={demo.debug} onExit={goHome} />;
  }
  if (screen === "playground") {
    return <Playground getSource={() => sourceRef.current} onExit={goHome} autoBegin={demo.behavior != null} />;
  }
  return <Home onStart={startWithMic} />;
}
