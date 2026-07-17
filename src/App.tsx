import { useEffect, useMemo, useRef, useState } from "react";
import { TonePlayer } from "./audio/tones";
import { createPitchSource, parseDemoParams, type DemoConfig } from "./demo";
import { getEchoTargetMidi, getMelodyTargetMidi, pausePitchSource, resumePitchSource, runtime, setPitchSource, startPitchSource, stopPitchSource } from "./engine/runtime";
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
import { Settings } from "./screens/Settings";
import { BUILTIN_EXERCISES } from "./exercises/builtins";
import { BUILTIN_SONGS } from "./exercises/songs";
import type { Exercise } from "./exercises/types";
import type { MelodyResult } from "./engine/melodyEngine";
import { transposeToRange } from "./engine/transpose";
import { DEFAULT_SONG_SPEED, KID_RANGE, type SongSpeed } from "./config";
import { loadCustomSongs } from "./exercises/customSongs";
import { useStore } from "./store";
import { deviceSession } from "./platform/deviceSession";
import { ResumeOverlay } from "./screens/ResumeOverlay";

type Screen = "home" | "playground" | "echo" | "tuner" | "micgate" | "songs" | "melody" | "results" | "settings";

export function resolveExercise(id: string | undefined, customSongs: readonly Exercise[] = []): Exercise {
  const fallback = BUILTIN_SONGS.find((exercise) => exercise.id === "twinkle-star") ?? BUILTIN_EXERCISES[0];
  if (!id) return fallback;
  return BUILTIN_EXERCISES.find((exercise) => exercise.id === id) ?? BUILTIN_SONGS.find((exercise) => exercise.id === id) ?? customSongs.find((exercise) => exercise.id === id) ?? fallback;
}

export function initialExerciseForDemo(demo: Pick<DemoConfig, "experience" | "songId">, customSongs: readonly Exercise[] = []): Exercise {
  return demo.experience === "melody" ? resolveExercise(demo.songId, customSongs) : BUILTIN_EXERCISES[0];
}

export function singerRangeForDemo(demo: Pick<DemoConfig, "experience">, settings: { minMidi: number; maxMidi: number }) {
  return demo.experience === "melody" || demo.experience === "echo" || demo.experience === "playground" ? KID_RANGE : settings;
}

export function effectiveSongSpeed(demo: Pick<DemoConfig, "experience" | "songSpeed">, persistedSpeed: SongSpeed): SongSpeed {
  return demo.experience === "melody" ? demo.songSpeed ?? DEFAULT_SONG_SPEED : persistedSpeed;
}

export default function App() {
  const demo = useMemo(() => parseDemoParams(), []);
  const settings = useStore((state) => state.settings);
  const sourceRef = useRef<PitchSource | null>(demo.behavior ? createPitchSource(demo.behavior, () => getMelodyTargetMidi() ?? getEchoTargetMidi(), demo.options) : null);
  const tonePlayerRef = useRef(new TonePlayer());
  const sourceGeneration = useRef(0);
  const requestedDestination = useRef<"playground" | "echo" | "melody">("playground");
  const [screen, setScreen] = useState<Screen>(
    demo.experience === "settings" ? "settings" : demo.experience === "tuner" ? "tuner" : demo.experience === "echo" ? "echo" : demo.experience === "melody" ? "melody" : demo.experience === "playground" ? "playground" : "home",
  );
  const [micError, setMicError] = useState<MicErrorKind>("other");
  const [selectedExercise, setSelectedExercise] = useState<Exercise>(() => initialExerciseForDemo(demo, loadCustomSongs()));
  const [result, setResult] = useState<MelodyResult | null>(null);
  const [melodyRun, setMelodyRun] = useState(0);
  const [audioInterrupted, setAudioInterrupted] = useState(deviceSession.snapshot.interrupted);
  // Demos deliberately stay Kid-range deterministic, independent of persisted settings.
  const singerRange = singerRangeForDemo(demo, { minMidi: settings.rangeMinMidi, maxMidi: settings.rangeMaxMidi });
  const playableExercise = useMemo(() => transposeToRange(selectedExercise, singerRange), [selectedExercise, singerRange.minMidi, singerRange.maxMidi]);
  const effectiveSpeed = effectiveSongSpeed(demo, settings.songSpeed);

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

  useEffect(() => deviceSession.subscribe(() => {
    const interrupted = deviceSession.snapshot.interrupted;
    if (interrupted) pausePitchSource();
    setAudioInterrupted(interrupted);
  }), []);

  async function resumeSinging(): Promise<void> {
    if (await deviceSession.resume()) {
      resumePitchSource();
      setAudioInterrupted(false);
    }
  }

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
      ? createPitchSource(
        "perfect",
        requestedDestination.current === "melody" ? getMelodyTargetMidi : getEchoTargetMidi,
        requestedDestination.current === "melody" ? { onsetDelayMs: 0 } : undefined,
      )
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

  let screenNode: JSX.Element;
  if (screen === "micgate") {
    screenNode = <MicGate kind={micError} onRetry={() => void startWithMic()} onDemo={() => void startWithoutMic()} />;
  } else if (screen === "settings") {
    screenNode = <Settings onExit={() => setScreen("home")} />;
  } else if (screen === "tuner") {
    screenNode = <Tuner getSource={() => sourceRef.current} debug={demo.debug} onExit={goHome} />;
  } else if (screen === "playground") {
    screenNode = <Playground getSource={() => sourceRef.current} onExit={goHome} autoBegin={demo.behavior != null} range={demo.behavior != null ? KID_RANGE : undefined} />;
  } else if (screen === "echo") {
    screenNode = <Echo getSource={() => sourceRef.current} player={tonePlayerRef.current} onExit={goHome} autoBegin={demo.behavior != null} demoRound={demo.experience === "echo"} range={demo.behavior != null ? KID_RANGE : undefined} />;
  } else if (screen === "songs") {
    screenNode = <Songs onExit={goHome} onSelect={selectExercise} />;
  } else if (screen === "melody") {
    screenNode = <Melody key={`${melodyRun}-${playableExercise.id}-${effectiveSpeed}`} exercise={playableExercise} speed={effectiveSpeed} getSource={() => sourceRef.current} player={tonePlayerRef.current} autoBegin={demo.experience === "melody"} onExit={goHome} onComplete={(nextResult) => { setResult(nextResult); setScreen("results"); }} />;
  } else if (screen === "results" && result) {
    screenNode = <Results result={result} exercise={playableExercise} onAgain={() => { setMelodyRun((run) => run + 1); setScreen("melody"); }} onPickAnother={() => setScreen("songs")} />;
  } else {
    screenNode = <Home onStart={(destination) => void startWithMic(destination)} onSongs={() => setScreen("songs")} onSettings={() => setScreen("settings")} />;
  }
  return <>{screenNode}{audioInterrupted && <ResumeOverlay onResume={() => void resumeSinging()} />}</>;
}
