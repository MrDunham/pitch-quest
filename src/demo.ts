import type { FakeBehavior, FakeOptions } from "./pitch/FakePitchSource";
import { FakePitchSource } from "./pitch/FakePitchSource";
import type { PitchSource } from "./pitch/PitchSource";
import { SynthPitchSource } from "./pitch/SynthPitchSource";
import { DEFAULT_SONG_SPEED, MELODY_WOBBLY_DRIFT_CENTS, MELODY_WOBBLY_DRIFT_HZ, SONG_SPEED_VALUES, type SongSpeed } from "./config";

export type DemoMode = FakeBehavior | "synth";
export type DemoExperience = "playground" | "echo" | "melody" | "tuner" | "settings";

export interface DemoConfig {
  /** null = normal app (real microphone flow). */
  experience: DemoExperience | null;
  behavior: DemoMode | null;
  options?: FakeOptions;
  debug: boolean;
  songId?: string;
  songSpeed?: SongSpeed;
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
 * ?demo=sweep | scale | silent … selects the playground with a FakePitchSource.
 * ?demo=echo-perfect | echo-flat80 … same behaviors, named from echo mode's view (M2).
 * ?demo=synth selects the SynthPitchSource DSP self-test (M1).
 * ?tuner=1 selects the tuner regardless of the selected demo behavior.
 * ?debug=1 shows the fps/pitch HUD.
 */
export function parseDemoParams(search: string = window.location.search): DemoConfig {
  const params = new URLSearchParams(search);
  const debug = params.get("debug") === "1";
  const raw = params.get("demo");
  const tuner = params.get("tuner") === "1";
  if (raw == null) return { experience: tuner ? "tuner" : null, behavior: null, debug };
  if (raw === "settings") return { experience: "settings", behavior: null, debug };
  if (raw === "synth") return { experience: tuner ? "tuner" : "playground", behavior: "synth", debug };
  if (raw === "melody-perfect" || raw === "melody-wobbly" || raw === "melody-octaveUp") {
    const result: DemoConfig = {
      experience: tuner ? "tuner" : "melody",
      behavior: raw === "melody-octaveUp" ? "octaveUp" : "perfect",
      options: raw === "melody-wobbly"
        ? { onsetDelayMs: 0, jitterCents: 0, vibratoCents: MELODY_WOBBLY_DRIFT_CENTS, vibratoHz: MELODY_WOBBLY_DRIFT_HZ }
        : { onsetDelayMs: 0 },
      debug,
    };
    if (!tuner) {
      const songId = params.get("song");
      if (songId) result.songId = songId;
      const speedText = params.get("speed");
      if (speedText != null) {
        const speed = SONG_SPEED_VALUES.find((value) => String(value) === speedText);
        if (speed == null) { console.warn(`[demo] unsupported song speed "${speedText}" — using ${DEFAULT_SONG_SPEED}`); result.songSpeed = DEFAULT_SONG_SPEED; }
        else result.songSpeed = speed;
      }
    }
    return result;
  }
  if (raw.startsWith("melody-")) {
    console.warn(`[demo] unknown demo "${raw}" — falling back to "melody-perfect"`);
    return { experience: tuner ? "tuner" : "melody", behavior: "perfect", debug };
  }
  const echo = raw.startsWith("echo-");
  const name = (echo ? raw.slice(5) : raw) as FakeBehavior;
  if (!BEHAVIORS.includes(name)) {
    console.warn(`[demo] unknown demo "${raw}" — falling back to "sweep"`);
    return { experience: tuner ? "tuner" : echo ? "echo" : "playground", behavior: "sweep", debug };
  }
  return { experience: tuner ? "tuner" : echo ? "echo" : "playground", behavior: name, debug };
}

/** Creates no browser resources until the caller explicitly starts the source. */
export function createPitchSource(
  behavior: DemoMode,
  getTarget: () => number | null = () => null,
  options?: FakeOptions,
): PitchSource {
  return behavior === "synth" ? new SynthPitchSource() : new FakePitchSource(behavior, getTarget, options);
}
