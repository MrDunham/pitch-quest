import { useEffect, useRef } from "react";
import { HighwayRenderer } from "./HighwayRenderer";

/** Mount-only React shell for the imperative highway renderer. */
export function HighwayCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new HighwayRenderer(canvas);
    renderer.start();
    return () => renderer.destroy();
  }, []);

  return <canvas ref={canvasRef} className="highway-canvas" aria-label="Your pitch highway" />;
}
