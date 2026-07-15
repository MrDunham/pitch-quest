import { useEffect, useState } from "react";

function isPortrait(): boolean {
  return window.matchMedia("(orientation: portrait)").matches;
}

/** A low-frequency orientation-only overlay; it never restarts the pitch source. */
export function RotateOverlay() {
  const [portrait, setPortrait] = useState(isPortrait);

  useEffect(() => {
    const query = window.matchMedia("(orientation: portrait)");
    const update = () => setPortrait(query.matches);
    const legacyQuery = query as MediaQueryList & {
      addListener(listener: (event: MediaQueryListEvent) => void): void;
      removeListener(listener: (event: MediaQueryListEvent) => void): void;
    };
    const supportsEvents = typeof (query as { addEventListener?: unknown }).addEventListener === "function";
    if (supportsEvents) {
      query.addEventListener("change", update);
    } else {
      legacyQuery.addListener(update);
    }
    window.addEventListener("resize", update);
    return () => {
      if (supportsEvents) {
        query.removeEventListener("change", update);
      } else {
        legacyQuery.removeListener(update);
      }
      window.removeEventListener("resize", update);
    };
  }, []);

  if (!portrait) return null;
  return (
    <div className="rotate-overlay" role="status" aria-live="polite">
      <div className="rotate-card">
        <div className="rotate-emoji">🔄</div>
        <strong>Turn your iPad sideways</strong>
        <span>so your voice has lots of room to fly!</span>
      </div>
    </div>
  );
}
