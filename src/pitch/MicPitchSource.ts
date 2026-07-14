import { PitchDetector } from "pitchy";
import { CLARITY_GATE, FFT_SIZE, HZ_MAX, HZ_MIN, RMS_GATE } from "../config";
import { hzToMidi } from "./math";
import type { PitchReading, PitchSource } from "./PitchSource";

export type MicErrorKind = "denied" | "notfound" | "other";

export function classifyMicError(err: unknown): MicErrorKind {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "notfound";
  return "other";
}

export class MicPitchSource implements PitchSource {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private detector = PitchDetector.forFloat32Array(FFT_SIZE);
  private buf = new Float32Array(FFT_SIZE); // allocated once, reused every frame

  async start(): Promise<void> {
    if (this.ctx) return; // guarded init: StrictMode remounts / double-taps are no-ops

    // iOS rule: request the mic FIRST, create the AudioContext only after it
    // resolves — avoids Safari's context-at-44100 vs capture-at-48000 mismatch
    // (symptom: analyser reads pure silence). Constraints are plain ideals,
    // never `exact:` — older Safari would throw OverconstrainedError. These
    // three processors are designed for speech and mangle sustained sung tones
    // (AGC especially), so we ask for them off and accept whatever we get.
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    this.ctx = new AudioContext();
    await this.ctx.resume();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = FFT_SIZE;
    this.sourceNode = this.ctx.createMediaStreamSource(this.stream);
    this.sourceNode.connect(this.analyser);
  }

  read(_nowMs: number): PitchReading | null {
    if (!this.analyser || !this.ctx) return null;
    this.analyser.getFloatTimeDomainData(this.buf);
    let sum = 0;
    for (let i = 0; i < this.buf.length; i++) sum += this.buf[i] * this.buf[i];
    const rms = Math.sqrt(sum / this.buf.length);
    if (rms < RMS_GATE) return null;
    const [hz, clarity] = this.detector.findPitch(this.buf, this.ctx.sampleRate);
    if (clarity < CLARITY_GATE || hz < HZ_MIN || hz > HZ_MAX) return null;
    return { midi: hzToMidi(hz), clarity, rmsDb: 20 * Math.log10(rms) };
  }

  stop(): void {
    // Must fully release the mic or the iPad's orange in-use dot stays lit.
    this.stream?.getTracks().forEach((t) => t.stop());
    this.sourceNode?.disconnect();
    void this.ctx?.close().catch(() => {});
    this.stream = null;
    this.sourceNode = null;
    this.analyser = null;
    this.ctx = null;
  }
}
