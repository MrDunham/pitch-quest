import { useCallback, useEffect, useRef, useState } from "react";
import { TonePlayer } from "../audio/tones";
import { AUTO_BEGIN_TIMEOUT_MS, type SongSpeed } from "../config";
import { advance, getGameTimeMs } from "../engine/clock";
import {
  loadMelodyRuntime,
  projectMelodyRuntime,
  pullPitchFrame,
  resetMelodyRuntime,
  runtime,
  setPitchSource,
  startPitchSource,
  stopPitchSource,
} from "../engine/runtime";
import { createMelodyState, stepMelody, type MelodyEvent, type MelodyResult, type MelodyState } from "../engine/melodyEngine";
import type { Exercise } from "../exercises/types";
import { HighwayCanvas } from "../highway/HighwayCanvas";
import { classifyMicError, type MicErrorKind } from "../pitch/MicPitchSource";
import type { PitchSource } from "../pitch/PitchSource";
import { useStore } from "../store";
import { useFrameLoop } from "../useFrameLoop";
import { RotateOverlay } from "./RotateOverlay";

type Status = "idle" | "starting" | "running" | "denied" | "unavailable" | "error";
interface MelodyView { phase: MelodyState["phase"]; noteIndex: number; medals: readonly string[]; countBeat: number; status: Status; }

function viewOf(state: MelodyState, status: Status): MelodyView {
  const medals = state.phase === "singPass" ? state.medals : state.phase === "results" ? state.result.medals : Array<string>(state.exercise.notes.length).fill("neutral");
  return { phase: state.phase, noteIndex: state.phase === "singPass" || state.phase === "listenPass" ? state.activeNoteIndex : -1, medals, countBeat: state.countTickBeat, status };
}

function copyFor(view: MelodyView): string {
  if (view.status === "starting") return "Getting ready…";
  if (view.status === "denied") return "Please allow the microphone, then try again.";
  if (view.status === "unavailable") return "No microphone is ready right now.";
  if (view.status === "error") return "Your song is ready for one more try.";
  if (view.phase === "countIn") return `${view.countBeat}`;
  if (view.phase === "listenPass") return "👂 Listen first";
  if (view.phase === "singPass") return "🎤 Your turn";
  return "Choose how to begin";
}

export function Melody({ exercise, speed, getSource, player, onExit, onComplete, autoBegin = false }: {
  exercise: Exercise;
  speed: SongSpeed;
  getSource: () => PitchSource | null;
  player: TonePlayer;
  onExit: () => void;
  onComplete: (result: MelodyResult) => void;
  autoBegin?: boolean;
}) {
  const settings = useStore((s) => s.settings);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const sourceRef = useRef<PitchSource | null>(getSource());
  const stateRef = useRef<MelodyState>(createMelodyState(exercise, speed));
  const statusRef = useRef<Status>(sourceRef.current && !autoBegin ? "running" : "idle");
  const [view, setView] = useState<MelodyView>(() => viewOf(stateRef.current, statusRef.current));
  const [soundReady, setSoundReady] = useState<boolean | null>(null);
  const generation = useRef(0);
  const autoTimeout = useRef<number | null>(null);
  const lastCountCue = useRef(0);
  const lastListenCue = useRef(0);
  const completeGeneration = useRef<MelodyResult | null>(null);
  const tick = useRef<Extract<MelodyEvent, { type: "TICK" }>>({ type: "TICK", gameTimeMs: 0, sungMidi: null, octaveAgnostic: true });

  const publish = useCallback((state: MelodyState) => setView(viewOf(state, statusRef.current)), []);
  const clearAuto = useCallback(() => {
    if (autoTimeout.current != null) { window.clearTimeout(autoTimeout.current); autoTimeout.current = null; }
  }, []);
  const prepareSound = useCallback(async () => {
    const ready = await player.prepare();
    setSoundReady(ready);
    return ready;
  }, [player]);
  const beginPass = useCallback(async (listenFirst: boolean, automatic = false) => {
    if (!automatic) await prepareSound();
    const now = getGameTimeMs();
    const next = stepMelody(stateRef.current, { type: "BEGIN", gameTimeMs: now, listenFirst });
    stateRef.current = next;
    projectMelodyRuntime(next, now, settingsRef.current.octaveAgnostic, settingsRef.current.noteStyle);
    publish(next);
    if (automatic) void player.prepare();
  }, [player, prepareSound, publish]);
  const beginSource = useCallback(async (automatic: boolean) => {
    const source = sourceRef.current;
    if (!source) return;
    const id = ++generation.current;
    clearAuto();
    statusRef.current = "starting";
    publish(stateRef.current);
    if (automatic) autoTimeout.current = window.setTimeout(() => {
      if (id !== generation.current) return;
      generation.current++;
      stopPitchSource();
      statusRef.current = "idle";
      publish(stateRef.current);
    }, AUTO_BEGIN_TIMEOUT_MS);
    try {
      setPitchSource(source);
      await startPitchSource();
      if (id !== generation.current) return;
      clearAuto();
      statusRef.current = "running";
      publish(stateRef.current);
      if (automatic) void beginPass(true, true);
    } catch (error) {
      if (id !== generation.current) return;
      clearAuto();
      stopPitchSource();
      const kind: MicErrorKind = classifyMicError(error);
      statusRef.current = kind === "denied" ? "denied" : kind === "notfound" ? "unavailable" : "error";
      publish(stateRef.current);
    }
  }, [beginPass, clearAuto, publish]);

  useEffect(() => {
    loadMelodyRuntime(exercise, settingsRef.current.noteStyle, stateRef.current.beatMs);
    projectMelodyRuntime(stateRef.current, getGameTimeMs(), settingsRef.current.octaveAgnostic, settingsRef.current.noteStyle);
    if (autoBegin) { void beginSource(true); void player.prepare(); }
    return () => { generation.current++; clearAuto(); player.stopReference(); resetMelodyRuntime(); };
  }, [autoBegin, beginSource, clearAuto, exercise, player, settings.noteStyle, speed]);

  useFrameLoop((rafNowMs) => {
    if (runtime.status !== "running") return;
    const gameTimeMs = advance(rafNowMs);
    pullPitchFrame(gameTimeMs);
    const event = tick.current;
    event.gameTimeMs = gameTimeMs;
    event.sungMidi = runtime.raw !== null && runtime.midi !== null ? runtime.midi : null;
    event.octaveAgnostic = settingsRef.current.octaveAgnostic;
    const previous = stateRef.current;
    const next = stepMelody(previous, event);
    stateRef.current = next;
    if (next.countTickCue !== lastCountCue.current) {
      const missedCues = next.countTickCue - lastCountCue.current;
      lastCountCue.current = next.countTickCue;
      for (let i = 0; i < missedCues; i++) player.playCountTick(settingsRef.current.toneVolume, settingsRef.current.soundOn);
    }
    if (next.listenToneCue !== lastListenCue.current) {
      lastListenCue.current = next.listenToneCue;
      const noteIndex = next.listenToneNoteIndex;
      const note = next.exercise.notes[noteIndex];
      if (next.phase === "listenPass" && next.activeNoteIndex === noteIndex && note) {
        player.playMelodyNote(note.midi, note.durationBeats * next.beatMs, settingsRef.current.toneVolume, settingsRef.current.soundOn);
      }
    }
    if (previous.phase === "listenPass" && next.phase !== "listenPass") player.stopReference();
    projectMelodyRuntime(next, gameTimeMs, event.octaveAgnostic, settingsRef.current.noteStyle);
    const oldMedals = previous.phase === "singPass" ? previous.medals : previous.phase === "results" ? previous.result.medals : null;
    const newMedals = next.phase === "singPass" ? next.medals : next.phase === "results" ? next.result.medals : null;
    const changed = previous.phase !== next.phase || (previous.phase === "singPass" || previous.phase === "listenPass") && (previous.activeNoteIndex !== (next.phase === "singPass" || next.phase === "listenPass" ? next.activeNoteIndex : -1)) || oldMedals !== newMedals || previous.countTickCue !== next.countTickCue || previous.listenToneCue !== next.listenToneCue;
    if (changed) publish(next);
    if (next.phase === "results" && completeGeneration.current !== next.result) { completeGeneration.current = next.result; onComplete(next.result); }
  }, statusRef.current === "running");

  const ready = view.status === "running";
  return (
    <main className="melody-screen" data-melody-phase={view.phase} data-note-index={view.noteIndex} data-medals={view.medals.join(",")}>
      <HighwayCanvas />
      <div className="melody-controls">
        <button className="ghost-btn corner-btn" onClick={onExit}>‹ Home</button>
        <p className="melody-copy">{copyFor(view)}</p>
        {soundReady === false && <button className="big-btn melody-small" onClick={() => void prepareSound()}>Tap for sound 🔊</button>}
        {ready && view.phase === "idle" && <div className="melody-actions"><button className="big-btn melody-small" onClick={() => void beginPass(true)}>👂 Listen first</button><button className="big-btn melody-small" onClick={() => void beginPass(false)}>🎤 Your turn</button></div>}
        {!ready && sourceRef.current && <button className="big-btn melody-small" onClick={() => void beginSource(false)} disabled={view.status === "starting"}>▶ Start Singing</button>}
      </div>
      <RotateOverlay />
    </main>
  );
}
