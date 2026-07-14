import { useEffect, useRef } from "react";

/**
 * One rAF loop per mounted consumer; always calls the latest callback.
 * Inside the callback, mutate DOM nodes via refs or draw to canvas —
 * never set React state (hard rule; see CLAUDE.md).
 */
export function useFrameLoop(cb: (nowMs: number) => void): void {
  const cbRef = useRef(cb);
  cbRef.current = cb;
  useEffect(() => {
    let id = requestAnimationFrame(function loop(t) {
      cbRef.current(t);
      id = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(id);
  }, []);
}
