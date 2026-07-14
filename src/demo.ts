import type { FakeBehavior } from "./pitch/FakePitchSource";

export interface DemoConfig {
  /** null = normal app (real microphone flow). */
  behavior: FakeBehavior | null;
  debug: boolean;
}

const BEHAVIORS: readonly FakeBehavior[] = [
  "sweep",
  "scale",
  "silent",
  "perfect",
  "flat80",
  "octaveUp",
  "wanderThenLock",
];

/**
 * ?demo=sweep | scale | silent … selects a FakePitchSource behavior (no mic needed).
 * ?demo=echo-perfect | echo-flat80 … same behaviors, named from echo mode's view (M2).
 * ?demo=synth selects the SynthPitchSource DSP self-test (M1).
 * ?debug=1 shows the fps/pitch HUD.
 */
export function parseDemoParams(search: string = window.location.search): DemoConfig {
  const params = new URLSearchParams(search);
  const debug = params.get("debug") === "1";
  const raw = params.get("demo");
  if (raw == null) return { behavior: null, debug };
  const name = (raw.startsWith("echo-") ? raw.slice(5) : raw) as FakeBehavior;
  if (!BEHAVIORS.includes(name)) {
    console.warn(`[demo] unknown demo "${raw}" — falling back to "sweep"`);
    return { behavior: "sweep", debug };
  }
  return { behavior: name, debug };
}
