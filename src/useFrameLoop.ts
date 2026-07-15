import { useEffect, useRef } from "react";

/**
 * One rAF loop per mounted consumer; always calls the latest callback.
 * Inside the callback, mutate DOM nodes via refs or draw to canvas —
 * never set React state (hard rule; see CLAUDE.md).
 */
export function useFrameLoop(cb: (rafNowMs: number, dtMs: number) => void, enabled: boolean = true): void {
  const cbRef = useRef(cb);
  cbRef.current = cb;
  useEffect(() => {
    if (!enabled) return;
    let id = 0;
    let previous = 0;
    const loop = (nowMs: number) => {
      const dtMs = previous === 0 ? 0 : nowMs - previous;
      previous = nowMs;
      cbRef.current(nowMs, dtMs);
      id = requestAnimationFrame(loop);
    };
    const onVisibility = () => {
      previous = 0;
    };
    id = requestAnimationFrame(loop);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled]);
}
