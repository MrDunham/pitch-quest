import { useCallback, useEffect, useRef, useState } from "react";
import { TonePlayer } from "../audio/tones";
import {
  AUTO_BEGIN_TIMEOUT_MS,
  ECHO_PROGRESS_RING_PX,
  ECHO_PROGRESS_RING_STROKE_PX,
} from "../config";
import { advance, getGameTimeMs } from "../engine/clock";
import {
  projectEchoRuntime,
  pullPitchFrame,
  resetEchoRuntime,
  setPitchSource,
  startPitchSource,
  stopPitchSource,
  runtime,
} from "../engine/runtime";
import {
  createEchoState,
  makeEchoRound,
  stepEcho,
  type PitchHint,
  type EchoEvent,
  type EchoLevel,
  type EchoState,
  type StarAward,
} from "../engine/echoEngine";
import { HighwayCanvas } from "../highway/HighwayCanvas";
import { classifyMicError, type MicErrorKind } from "../pitch/MicPitchSource";
import type { PitchSource } from "../pitch/PitchSource";
import { useStore } from "../store";
import { useFrameLoop } from "../useFrameLoop";
import { RotateOverlay } from "./RotateOverlay";
import { celebrate } from "../celebrate";
import { transposeMidisToRange } from "../engine/transpose";

const DEMO_ROUND = [60, 64, 67, 60, 67] as const;
const RING_RADIUS = (ECHO_PROGRESS_RING_PX - ECHO_PROGRESS_RING_STROKE_PX) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

interface EchoView {
  phase: EchoState["phase"];
  noteIndex: number;
  retries: number;
  hint: PitchHint | null;
  award: "held" | "gentle" | null;
  stars: readonly StarAward[];
  roundComplete: boolean;
  status: "idle" | "starting" | "running" | "denied" | "unavailable" | "error";
}

function viewOf(state: EchoState, status: EchoView["status"]): EchoView {
  return {
    phase: state.phase,
    noteIndex: state.noteIndex,
    retries: state.retries,
    hint: state.phase === "listening" ? state.shownHint : state.phase === "encourage" ? state.hint : null,
    award: state.phase === "celebrate" ? state.award : null,
    stars: state.stars,
    roundComplete: state.phase === "roundComplete",
    status,
  };
}

function phaseCopy(view: EchoView): string {
  if (view.roundComplete) return "🌟 Round complete!";
  if (view.status === "starting") return "Getting ready…";
  if (view.status === "denied") return "Please allow the microphone, then try again.";
  if (view.status === "unavailable") return "No microphone is ready right now.";
  if (view.status === "error") return "Your Copy Cat game needs one more try.";
  if (view.phase === "playTone" || view.phase === "guardGap") return "👂 Listen";
  if (view.phase === "listening") return view.hint === "higher" ? "⌃ A little higher" : view.hint === "lower" ? "⌄ A little lower" : view.hint === "find" ? "✨ Find your note" : "🎤 Your turn";
  if (view.phase === "encourage") return "🔁 Listen again";
  if (view.phase === "celebrate") return view.award === "gentle" ? "⭐ Great trying!" : "⭐ Nice singing!";
  return "Choose a level to begin";
}

export function Echo({
  getSource,
  player,
  onExit,
  autoBegin = false,
  demoRound = false,
  range,
}: {
  getSource: () => PitchSource | null;
  player: TonePlayer;
  onExit: () => void;
  autoBegin?: boolean;
  /** Keeps all echo demos deterministic for automation. */
  demoRound?: boolean;
  range?: { minMidi: number; maxMidi: number };
}) {
  const settings = useStore((s) => s.settings);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const sourceRef = useRef<PitchSource | null>(getSource());
  const autoTimeout = useRef<number | null>(null);
  const beginGeneration = useRef(0);
  const activeRange = range ?? { minMidi: settings.rangeMinMidi, maxMidi: settings.rangeMaxMidi };
  const initialRound = demoRound ? transposeMidisToRange(DEMO_ROUND, activeRange) : makeEchoRound(1, activeRange);
  const stateRef = useRef<EchoState>(createEchoState(1, initialRound));
  const [view, setView] = useState<EchoView>(() => viewOf(stateRef.current, sourceRef.current && !autoBegin ? "running" : "idle"));
  const [soundReady, setSoundReady] = useState<boolean | null>(null);
  const statusRef = useRef<EchoView["status"]>(view.status);
  const ringRef = useRef<SVGCircleElement>(null);
  const ringValueRef = useRef<HTMLDivElement>(null);
  const lastToneCue = useRef(0);
  const lastChimeCue = useRef(0);
  const tick = useRef<Extract<EchoEvent, { type: "TICK" }>>({ type: "TICK", gameTimeMs: 0, sungMidi: null, octaveAgnostic: true });
  const roundCompleteToken = useRef<EchoState | null>(null);

  useEffect(() => {
    if (view.roundComplete && stateRef.current.phase === "roundComplete") {
      roundCompleteToken.current = stateRef.current;
      celebrate(roundCompleteToken.current);
    }
  }, [view.roundComplete]);

  const clearAutoTimeout = useCallback(() => {
    if (autoTimeout.current != null) {
      window.clearTimeout(autoTimeout.current);
      autoTimeout.current = null;
    }
  }, []);

  const publish = useCallback((state: EchoState) => {
    const next = viewOf(state, statusRef.current);
    setView(next);
  }, []);

  const prepareSound = useCallback(async (): Promise<boolean> => {
    const ready = await player.prepare();
    setSoundReady(ready);
    return ready;
  }, [player]);

  const beginRound = useCallback(async (level: EchoLevel, freshRound: boolean, automatic = false) => {
    if (!automatic) await prepareSound();
    const now = getGameTimeMs();
    let state = stateRef.current;
    const snapshotRange = range ?? { minMidi: settingsRef.current.rangeMinMidi, maxMidi: settingsRef.current.rangeMaxMidi };
    if (freshRound) state = stepEcho(state, { type: "NEW_ROUND", gameTimeMs: now, level, targets: demoRound ? transposeMidisToRange(DEMO_ROUND, snapshotRange) : makeEchoRound(level, snapshotRange) });
    state = stepEcho(state, { type: "BEGIN", gameTimeMs: now });
    stateRef.current = state;
    projectEchoRuntime(state, now, settingsRef.current.octaveAgnostic, settingsRef.current.noteStyle);
    publish(state);
    if (automatic) void player.prepare();
  }, [demoRound, player, prepareSound, publish]);

  const beginSource = useCallback(async (automatic: boolean) => {
    const source = sourceRef.current;
    if (!source) return;
    const generation = ++beginGeneration.current;
    clearAutoTimeout();
    statusRef.current = "starting";
    publish(stateRef.current);
    if (automatic) {
      autoTimeout.current = window.setTimeout(() => {
        if (generation !== beginGeneration.current) return;
        beginGeneration.current++;
        stopPitchSource();
        statusRef.current = "idle";
        publish(stateRef.current);
      }, AUTO_BEGIN_TIMEOUT_MS);
    }
    try {
      setPitchSource(source);
      await startPitchSource();
      if (generation !== beginGeneration.current) return;
      clearAutoTimeout();
      statusRef.current = "running";
      publish(stateRef.current);
      if (automatic) void beginRound(1, true, true);
    } catch (error) {
      if (generation !== beginGeneration.current) return;
      clearAutoTimeout();
      stopPitchSource();
      const kind: MicErrorKind = classifyMicError(error);
      statusRef.current = kind === "denied" ? "denied" : kind === "notfound" ? "unavailable" : "error";
      publish(stateRef.current);
    }
  }, [beginRound, clearAutoTimeout, publish]);

  useEffect(() => {
    if (autoBegin) {
      void beginSource(true);
      // Demo audio is optional: logical playback starts as soon as fake pitch does.
      void player.prepare();
    }
    return () => {
      beginGeneration.current++;
      clearAutoTimeout();
      resetEchoRuntime();
    };
  }, [autoBegin, beginSource, clearAutoTimeout, player]);

  useFrameLoop((rafNowMs) => {
    if (runtime.status !== "running") return;
    const gameTimeMs = advance(rafNowMs);
    pullPitchFrame(gameTimeMs);
    const event = tick.current;
    event.gameTimeMs = gameTimeMs;
    event.sungMidi = runtime.midi;
    event.octaveAgnostic = settingsRef.current.octaveAgnostic;
    const previous = stateRef.current;
    const next = stepEcho(previous, event);
    stateRef.current = next;
    if (next.toneCue !== lastToneCue.current) {
      lastToneCue.current = next.toneCue;
      const target = next.targets[next.noteIndex];
      if (target != null) player.playReference(target, settingsRef.current.toneVolume, settingsRef.current.soundOn);
    }
    if (next.chimeCue !== lastChimeCue.current) {
      lastChimeCue.current = next.chimeCue;
      player.playSuccess(settingsRef.current.toneVolume, settingsRef.current.soundOn);
    }
    projectEchoRuntime(next, gameTimeMs, event.octaveAgnostic, settingsRef.current.noteStyle);
    const progress = runtime.echo.holdProgress01;
    if (ringRef.current) ringRef.current.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - progress));
    if (ringValueRef.current) ringValueRef.current.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
    const phaseChanged = previous.phase !== next.phase || previous.noteIndex !== next.noteIndex || previous.retries !== next.retries;
    const hintChanged = (previous.phase === "listening" ? previous.shownHint : previous.phase === "encourage" ? previous.hint : null) !==
      (next.phase === "listening" ? next.shownHint : next.phase === "encourage" ? next.hint : null);
    if (phaseChanged || hintChanged || previous.stars !== next.stars) publish(next);
  }, statusRef.current === "running");

  const canChoose = view.status === "running" && (view.phase === "idle" || view.roundComplete);
  return (
    <main
      className="echo-screen"
      data-echo-phase={view.phase}
      data-note-index={view.noteIndex}
      data-retries={view.retries}
      data-round-complete={view.roundComplete ? "true" : "false"}
    >
      <HighwayCanvas range={range} />
      <div className="echo-hud">
        <button className="ghost-btn corner-btn" onClick={onExit} aria-label="Go home">‹ Home</button>
        <div className="echo-stars" aria-label="Round stars">
          {view.stars.map((star, index) => <span className={star === "empty" ? "echo-star" : "echo-star echo-star-filled"} key={index}>★</span>)}
        </div>
        <div className="echo-ring" ref={ringValueRef} role="progressbar" aria-label="Hold progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
          <svg viewBox={`0 0 ${ECHO_PROGRESS_RING_PX} ${ECHO_PROGRESS_RING_PX}`} aria-hidden="true">
            <circle className="echo-ring-track" cx={ECHO_PROGRESS_RING_PX / 2} cy={ECHO_PROGRESS_RING_PX / 2} r={RING_RADIUS} />
            <circle ref={ringRef} className="echo-ring-fill" cx={ECHO_PROGRESS_RING_PX / 2} cy={ECHO_PROGRESS_RING_PX / 2} r={RING_RADIUS} style={{ strokeDasharray: RING_CIRCUMFERENCE, strokeDashoffset: RING_CIRCUMFERENCE }} />
          </svg>
          <span>Hold</span>
        </div>
      </div>
      <div className="echo-bottom">
        <p className="echo-copy">{phaseCopy(view)}</p>
        {view.phase === "encourage" && <button className="big-btn echo-replay" onClick={() => { stateRef.current = stepEcho(stateRef.current, { type: "REPLAY", gameTimeMs: getGameTimeMs() }); publish(stateRef.current); }}>🔁 Listen again</button>}
        {soundReady === false && <button className="big-btn" onClick={() => void prepareSound()}>Tap for sound 🔊</button>}
        {canChoose && (
          <div className="echo-levels" aria-label="Choose Copy Cat level">
            <button className="big-btn" onClick={() => void beginRound(1, true)}>🌱 1</button>
            <button className="big-btn" onClick={() => void beginRound(2, true)}>🌟 2</button>
            <button className="big-btn" onClick={() => void beginRound(3, true)}>🚀 3</button>
          </div>
        )}
        {view.roundComplete && <button className="big-btn" onClick={() => void beginRound(1, true)}>🔁 Again</button>}
        {view.status !== "running" && sourceRef.current && <button className="big-btn" onClick={() => void beginSource(false)} disabled={view.status === "starting"}>▶ Start Copy Cat</button>}
      </div>
      <RotateOverlay />
    </main>
  );
}
