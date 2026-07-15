import { FFT_SIZE } from "../config";
import { AnalyserPitchReader } from "./AnalyserPitchReader";
import type { PitchReading, PitchSource } from "./PitchSource";
import { deviceSession } from "../platform/deviceSession";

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
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private reader: AnalyserPitchReader | null = null;
  private generation = 0;
  private starting: Promise<void> | null = null;
  private unregisterContext: (() => void) | null = null;

  async start(): Promise<void> {
    if (this.starting) return this.starting;
    if (this.ctx) return;
    const generation = ++this.generation;
    this.starting = this.startImpl(generation);
    try {
      await this.starting;
    } finally {
      if (generation === this.generation) this.starting = null;
    }
  }

  private async startImpl(generation: number): Promise<void> {
    // iOS rule: request the mic FIRST, create the AudioContext only after it
    // resolves — avoids Safari's context-at-44100 vs capture-at-48000 mismatch
    // (symptom: analyser reads pure silence). Constraints are plain ideals,
    // never `exact:` — older Safari would throw OverconstrainedError. These
    // three processors are designed for speech and mangle sustained sung tones
    // (AGC especially), so we ask for them off and accept whatever we get.
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      if (generation !== this.generation) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      // Register ownership before every await. stop() can now release these
      // resources while resume or later construction is still pending.
      this.stream = stream;
      const ctx = new AudioContext();
      this.ctx = ctx;
      this.unregisterContext = deviceSession.registerContext(ctx, "source");
      await ctx.resume();
      if (generation !== this.generation) return;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      const sourceNode = ctx.createMediaStreamSource(stream);
      this.sourceNode = sourceNode;
      sourceNode.connect(analyser);
      this.reader = new AnalyserPitchReader(analyser, ctx.sampleRate);
    } catch (err) {
      if (generation === this.generation) this.releaseOwnedResources();
      throw err;
    }
  }

  read(nowMs: number): PitchReading | null {
    return this.reader?.read(nowMs) ?? null;
  }

  stop(): void {
    this.generation++;
    this.starting = null;
    this.releaseOwnedResources();
  }

  private releaseOwnedResources(): void {
    // Must fully release the mic or the iPad's orange in-use dot stays lit.
    this.stream?.getTracks().forEach((t) => t.stop());
    this.sourceNode?.disconnect();
    this.unregisterContext?.();
    this.unregisterContext = null;
    void this.ctx?.close().catch(() => {});
    this.stream = null;
    this.sourceNode = null;
    this.ctx = null;
    this.reader = null;
  }
}
