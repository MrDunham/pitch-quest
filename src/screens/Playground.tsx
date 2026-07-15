import { useCallback, useEffect, useRef, useState } from "react";
import { AUTO_BEGIN_TIMEOUT_MS } from "../config";
import { advance } from "../engine/clock";
import { pullPitchFrame, runtime, setPitchSource, startPitchSource, stopPitchSource } from "../engine/runtime";
import { HighwayCanvas } from "../highway/HighwayCanvas";
import { classifyMicError, type MicErrorKind } from "../pitch/MicPitchSource";
import type { PitchSource } from "../pitch/PitchSource";
import { useFrameLoop } from "../useFrameLoop";
import { RotateOverlay } from "./RotateOverlay";
import type { MidiRange } from "../engine/transpose";

type PlaygroundStatus = "idle" | "starting" | "running" | "denied" | "unavailable" | "error";

function statusMessage(status: PlaygroundStatus): string {
  switch (status) {
    case "starting":
      return "Getting your voice highway ready…";
    case "running":
      return "Sing a note and watch your comet fly!";
    case "denied":
      return "Please allow the microphone, then try again.";
    case "unavailable":
      return "No microphone is ready right now. Try again when one is connected.";
    case "error":
      return "Your voice highway needs one more try.";
    default:
      return "Ready when you are!";
  }
}

export function Playground({
  getSource,
  onExit,
  autoBegin = false,
  range,
}: {
  getSource: () => PitchSource | null;
  onExit: () => void;
  /** Demo sources may start here; App owns real-mic startup and teardown. */
  autoBegin?: boolean;
  range?: MidiRange;
}) {
  const sourceRef = useRef<PitchSource | null>(getSource());
  const beginGeneration = useRef(0);
  const autoBeginTimeout = useRef<number | null>(null);
  const [status, setStatus] = useState<PlaygroundStatus>(sourceRef.current ? (autoBegin ? "idle" : "running") : "error");

  const clearAutoBeginTimeout = useCallback(() => {
    if (autoBeginTimeout.current != null) {
      window.clearTimeout(autoBeginTimeout.current);
      autoBeginTimeout.current = null;
    }
  }, []);

  const begin = useCallback(async (automatic = false) => {
    const source = sourceRef.current;
    if (!source) return;
    const generation = ++beginGeneration.current;
    clearAutoBeginTimeout();
    setStatus("starting");
    if (automatic) {
      autoBeginTimeout.current = window.setTimeout(() => {
        if (generation !== beginGeneration.current) return;
        beginGeneration.current++;
        stopPitchSource();
        setStatus("idle");
      }, AUTO_BEGIN_TIMEOUT_MS);
    }
    try {
      setPitchSource(source);
      await startPitchSource();
      if (generation !== beginGeneration.current) return;
      clearAutoBeginTimeout();
      setStatus("running");
    } catch (err) {
      if (generation !== beginGeneration.current) return;
      clearAutoBeginTimeout();
      stopPitchSource();
      const kind: MicErrorKind = classifyMicError(err);
      setStatus(kind === "denied" ? "denied" : kind === "notfound" ? "unavailable" : "error");
    }
  }, [clearAutoBeginTimeout]);

  useEffect(() => {
    if (autoBegin) void begin(true);
    return () => {
      beginGeneration.current++;
      clearAutoBeginTimeout();
    };
  }, [autoBegin, begin, clearAutoBeginTimeout]);

  useFrameLoop((rafNowMs) => {
    if (runtime.status !== "running") return;
    const gameTimeMs = advance(rafNowMs);
    pullPitchFrame(gameTimeMs);
  }, status === "running");

  return (
    <main className="playground-screen">
      <HighwayCanvas range={range} />
      <div className="playground-controls">
        <button className="ghost-btn corner-btn" onClick={onExit}>
          ‹ Home
        </button>
        <p className="playground-status">{statusMessage(status)}</p>
        {status !== "running" && (
          <button className="big-btn playground-start" onClick={() => void begin()} disabled={status === "starting"}>
            {status === "starting" ? "Getting ready…" : "▶ Start Singing"}
          </button>
        )}
      </div>
      <RotateOverlay />
    </main>
  );
}
