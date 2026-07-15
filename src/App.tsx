import { useEffect, useMemo, useRef, useState } from "react";
import { TonePlayer } from "./audio/tones";
import { createPitchSource, parseDemoParams, type DemoConfig } from "./demo";
import { getEchoTargetMidi, getMelodyTargetMidi, runtime, setPitchSource, startPitchSource, stopPitchSource } from "./engine/runtime";
import { classifyMicError, MicPitchSource, type MicErrorKind } from "./pitch/MicPitchSource";
import type { PitchSource } from "./pitch/PitchSource";
import { Home } from "./screens/Home";
import { MicGate } from "./screens/MicGate";
import { Playground } from "./screens/Playground";
import { Echo } from "./screens/Echo";
import { Tuner } from "./screens/Tuner";
import { Songs } from "./screens/Songs";
import { Melody } from "./screens/Melody";
import { Results } from "./screens/Results";
import { BUILTIN_EXERCISES } from "./exercises/builtins";
import type { Exercise } from "./exercises/types";
import type { MelodyResult } from "./engine/melodyEngine";

type Screen = "home" | "playground" | "echo" | "tuner" | "micgate" | "songs" | "melody" | "results";

export function initialExerciseForDemo(demo: Pick<DemoConfig, "experience">): Exercise {
  return demo.experience === "melody"
    ? BUILTIN_EXERCISES.find((exercise) => exercise.id === "twinkle-a") ?? BUILTIN_EXERCISES[0]
    : BUILTIN_EXERCISES[0];
}

export default function App() {
  const demo = useMemo(() => parseDemoParams(), []);
  const sourceRef = useRef<PitchSource | null>(demo.behavior ? createPitchSource(demo.behavior, () => getMelodyTargetMidi() ?? getEchoTargetMidi(), demo.options) : null);
  const tonePlayerRef = useRef(new TonePlayer());
  const sourceGeneration = useRef(0);
  const requestedDestination = useRef<"playground" | "echo" | "melody">("playground");
  const [screen, setScreen] = useState<Screen>(
    demo.experience === "tuner" ? "tuner" : demo.experience === "echo" ? "echo" : demo.experience === "melody" ? "melody" : demo.experience === "playground" ? "playground" : "home",
  );
  const [micError, setMicError] = useState<MicErrorKind>("other");
  const [selectedExercise, setSelectedExercise] = useState<Exercise>(() => initialExerciseForDemo(demo));
  const [result, setResult] = useState<MelodyResult | null>(null);
  const [melodyRun, setMelodyRun] = useState(0);

  function stopOwnedSource(): void {
    sourceGeneration.current++;
    sourceRef.current?.stop();
    sourceRef.current = null;
    stopPitchSource();
    tonePlayerRef.current.close();
  }

  // iOS: never leave the mic (and its orange in-use dot) held on page exit.
  useEffect(() => {
    const onHide = () => {
      stopOwnedSource();
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      sourceGeneration.current++;
      sourceRef.current?.stop();
      stopPitchSource();
      tonePlayerRef.current.close();
    };
  }, []);

  async function startWithMic(destination: "playground" | "echo" | "melody" = requestedDestination.current) {
    requestedDestination.current = destination;
    const generation = ++sourceGeneration.current;
    sourceRef.current?.stop();
    stopPitchSource();
    tonePlayerRef.current.close();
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
      if (destination === "echo" || destination === "melody") void tonePlayerRef.current.prepare();
      setScreen(destination);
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
    tonePlayerRef.current.close();
    const src = requestedDestination.current === "echo" || requestedDestination.current === "melody"
      ? createPitchSource("perfect", requestedDestination.current === "melody" ? getMelodyTargetMidi : getEchoTargetMidi)
      : createPitchSource("sweep");
    sourceRef.current = src;
    setPitchSource(src);
    try {
      await startPitchSource();
      if (generation !== sourceGeneration.current || sourceRef.current !== src) {
        src.stop();
        return;
      }
      setScreen(requestedDestination.current);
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

  function selectExercise(exercise: Exercise) {
    setSelectedExercise(exercise);
    setResult(null);
    setMelodyRun((run) => run + 1);
    requestedDestination.current = "melody";
    if (sourceRef.current && runtime.status === "running") setScreen("melody");
    else void startWithMic("melody");
  }

  if (screen === "micgate") {
    return <MicGate kind={micError} onRetry={() => void startWithMic()} onDemo={() => void startWithoutMic()} />;
  }
  if (screen === "tuner") {
    return <Tuner getSource={() => sourceRef.current} debug={demo.debug} onExit={goHome} />;
  }
  if (screen === "playground") {
    return <Playground getSource={() => sourceRef.current} onExit={goHome} autoBegin={demo.behavior != null} />;
  }
  if (screen === "echo") {
    return <Echo getSource={() => sourceRef.current} player={tonePlayerRef.current} onExit={goHome} autoBegin={demo.behavior != null} demoRound={demo.experience === "echo"} />;
  }
  if (screen === "songs") return <Songs onExit={goHome} onSelect={selectExercise} />;
  if (screen === "melody") {
    return <Melody key={melodyRun} exercise={selectedExercise} getSource={() => sourceRef.current} player={tonePlayerRef.current} autoBegin={demo.experience === "melody"} onExit={goHome} onComplete={(nextResult) => { setResult(nextResult); setScreen("results"); }} />;
  }
  if (screen === "results" && result) {
    return <Results result={result} exercise={selectedExercise} onAgain={() => { setMelodyRun((run) => run + 1); setScreen("melody"); }} onPickAnother={() => setScreen("songs")} />;
  }
  return <Home onStart={(destination) => void startWithMic(destination)} onSongs={() => setScreen("songs")} />;
}
