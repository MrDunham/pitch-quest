import { useEffect, useRef } from "react";
import { HighwayRenderer } from "./HighwayRenderer";
import { useStore } from "../store";
import type { MidiRange } from "../engine/transpose";

/** Mount-only React shell for the imperative highway renderer. */
export function HighwayCanvas({ range }: { range?: MidiRange }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<HighwayRenderer | null>(null);
  const rangeMinMidi = useStore((s) => s.settings.rangeMinMidi);
  const rangeMaxMidi = useStore((s) => s.settings.rangeMaxMidi);
  const noteStyle = useStore((s) => s.settings.noteStyle);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new HighwayRenderer(canvas);
    rendererRef.current = renderer;
    renderer.start();
    return () => { rendererRef.current = null; renderer.destroy(); };
  }, []);

  const activeMinMidi = range?.minMidi ?? rangeMinMidi;
  const activeMaxMidi = range?.maxMidi ?? rangeMaxMidi;
  useEffect(() => { rendererRef.current?.setSingerRange(activeMinMidi, activeMaxMidi); }, [activeMinMidi, activeMaxMidi]);
  useEffect(() => { rendererRef.current?.setNoteStyle(noteStyle); }, [noteStyle]);

  return <canvas ref={canvasRef} className="highway-canvas" aria-label="Your pitch highway" />;
}
