import { useRef } from "react";
import { advance } from "../engine/clock";
import { snapshotPitchReading, runtime } from "../engine/runtime";
import { midiToHz, noteLabel } from "../pitch/math";
import type { PitchSource } from "../pitch/PitchSource";
import { PitchSmoother } from "../pitch/smoothing";
import { useStore } from "../store";
import { useFrameLoop } from "../useFrameLoop";

const IN_TUNE_CENTS = 15;

/**
 * M0 screen: live note name + a ±50-cent dial. All per-frame updates go
 * straight to DOM nodes via refs — no React state at frame rate (hard rule).
 * Doubles as the debugging tuner later (M1 replaces it as the main view).
 */
export function Tuner({
  getSource,
  debug,
  onExit,
}: {
  getSource: () => PitchSource | null;
  debug: boolean;
  onExit: () => void;
}) {
  const noteStyle = useStore((s) => s.settings.noteStyle);
  const styleRef = useRef(noteStyle);
  styleRef.current = noteStyle;

  const pcRef = useRef<HTMLSpanElement>(null);
  const octRef = useRef<HTMLSpanElement>(null);
  const hzRef = useRef<HTMLDivElement>(null);
  const needleRef = useRef<HTMLDivElement>(null);
  const dialRef = useRef<HTMLDivElement>(null);
  const debugRef = useRef<HTMLDivElement>(null);
  const smoother = useRef(new PitchSmoother());
  const fps = useRef({ count: 0, since: 0 });

  useFrameLoop((rafNowMs) => {
    if (runtime.status === "paused") return;
    const nowMs = advance(rafNowMs);
    const src = getSource();
    const raw = src ? src.read(nowMs) : null;
    const midi = smoother.current.push(raw?.midi ?? null, nowMs);
    runtime.raw = snapshotPitchReading(raw);
    runtime.midi = midi;

    const pc = pcRef.current;
    const oct = octRef.current;
    const hz = hzRef.current;
    const needle = needleRef.current;
    const dial = dialRef.current;
    if (!pc || !oct || !hz || !needle || !dial) return;

    if (midi == null) {
      pc.textContent = "—";
      oct.textContent = "";
      hz.textContent = "sing a note!";
      needle.style.opacity = "0";
      dial.classList.remove("in-tune");
    } else {
      const nearest = Math.round(midi);
      const label = noteLabel(nearest, styleRef.current);
      pc.textContent = label.pc;
      oct.textContent = String(label.octave);
      hz.textContent = `${midiToHz(midi).toFixed(1)} Hz`;
      const cents = (midi - nearest) * 100; // [-50, +50] by construction
      needle.style.opacity = "1";
      needle.style.left = `${50 + cents * 0.9}%`; // ±50c → ±45% of dial width
      dial.classList.toggle("in-tune", Math.abs(cents) <= IN_TUNE_CENTS);
    }

    if (debug && debugRef.current) {
      const f = fps.current;
      f.count++;
      if (nowMs - f.since > 250) {
        const rate = Math.round((f.count * 1000) / (nowMs - f.since || 1));
        debugRef.current.textContent =
          `fps ${rate} · raw ${raw ? raw.midi.toFixed(2) : "–"} · smooth ${midi?.toFixed(2) ?? "–"}` +
          (raw ? ` · clarity ${raw.clarity.toFixed(2)} · ${raw.rmsDb.toFixed(0)} dB` : "");
        f.count = 0;
        f.since = nowMs;
      }
    }
  });

  return (
    <div className="screen">
      <button className="ghost-btn corner-btn" onClick={onExit}>
        ‹ Home
      </button>
      <div className="tuner-note">
        <span className="tuner-pc" ref={pcRef}>
          —
        </span>
        <span className="tuner-oct" ref={octRef} />
      </div>
      <div className="dial" ref={dialRef}>
        <div className="dial-center" />
        <div className="needle" ref={needleRef} style={{ opacity: 0 }} />
      </div>
      <div className="dial-labels">
        <span>⌄ lower</span>
        <span>✨ just right</span>
        <span>higher ⌃</span>
      </div>
      <div className="tuner-hz" ref={hzRef}>
        sing a note!
      </div>
      {debug && <div className="debug-hud" ref={debugRef} />}
    </div>
  );
}
