import { useEffect, useRef } from "react";

export function ResumeOverlay({ onResume }: { onResume: () => void }) {
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    buttonRef.current?.focus();
  }, []);

  return (
    <div className="resume-overlay" data-audio-interrupted="true" role="dialog" aria-modal="true" aria-label="Continue singing">
      <button ref={buttonRef} className="resume-card" onClick={onResume}>
        Tap to keep singing 🎤
      </button>
    </div>
  );
}
