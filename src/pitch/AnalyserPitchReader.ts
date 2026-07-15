import { PitchDetector } from "pitchy";
import { CLARITY_GATE, FFT_SIZE, HZ_MAX, HZ_MIN, RMS_GATE } from "../config";
import { hzToMidi } from "./math";
import type { PitchReading } from "./PitchSource";

/** Shared, allocation-free analyser → gated raw pitch reading path. */
export class AnalyserPitchReader {
  private readonly detector = PitchDetector.forFloat32Array(FFT_SIZE);
  private readonly buffer = new Float32Array(FFT_SIZE);
  private readonly reading: PitchReading = { midi: 0, clarity: 0, rmsDb: 0 };

  constructor(
    private readonly analyser: AnalyserNode,
    private readonly sampleRate: number,
  ) {}

  read(_nowMs: number): PitchReading | null {
    this.analyser.getFloatTimeDomainData(this.buffer);
    let sum = 0;
    for (let i = 0; i < this.buffer.length; i++) sum += this.buffer[i] * this.buffer[i];
    const rms = Math.sqrt(sum / this.buffer.length);
    if (rms < RMS_GATE) return null;
    const [hz, clarity] = this.detector.findPitch(this.buffer, this.sampleRate);
    if (clarity < CLARITY_GATE || hz < HZ_MIN || hz > HZ_MAX) return null;
    this.reading.midi = hzToMidi(hz);
    this.reading.clarity = clarity;
    this.reading.rmsDb = 20 * Math.log10(rms);
    return this.reading;
  }
}
