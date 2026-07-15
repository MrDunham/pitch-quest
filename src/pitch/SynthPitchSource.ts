import {
  FFT_SIZE,
  SYNTH_ATTACK_MS,
  SYNTH_GAIN,
  SYNTH_GAP_MS,
  SYNTH_NOTE_MS,
  SYNTH_RELEASE_MS,
  SYNTH_SCHEDULE_AHEAD_MS,
} from "../config";
import { midiToHz } from "./math";
import { AnalyserPitchReader } from "./AnalyserPitchReader";
import type { PitchReading, PitchSource } from "./PitchSource";
import { synthSlotAt } from "./synthSchedule";
import { deviceSession } from "../platform/deviceSession";

/**
 * A silent oscillator routed only to an analyser. It exercises precisely the
 * same pitch detector and gates as the microphone path without requesting a
 * permission or producing audible audio.
 */
export class SynthPitchSource implements PitchSource {
  private ctx: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private reader: AnalyserPitchReader | null = null;
  private startMs: number | null = null;
  private scheduledUntilMs = 0;
  private lastLoggedNote = -1;
  private starting: Promise<void> | null = null;
  private generation = 0;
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
    try {
      const ctx = new AudioContext();
      // The pending context is owned before resume(), so a timeout, pagehide,
      // or replacement source closes this exact instance.
      this.ctx = ctx;
      this.unregisterContext = deviceSession.registerContext(ctx, "source");
      await ctx.resume();
      if (generation !== this.generation) return;

      const oscillator = ctx.createOscillator();
      this.oscillator = oscillator;
      const gain = ctx.createGain();
      this.gain = gain;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      oscillator.type = "triangle";
      gain.gain.value = 0;
      oscillator.connect(gain);
      gain.connect(analyser); // intentionally never connect to destination
      oscillator.start();
      if (generation !== this.generation) return;
      this.reader = new AnalyserPitchReader(analyser, ctx.sampleRate);
    } catch (err) {
      if (generation === this.generation) this.releaseOwnedResources();
      throw err;
    }
  }

  read(nowMs: number): PitchReading | null {
    if (!this.ctx || !this.reader) return null;
    if (this.startMs == null) this.startMs = nowMs;
    const elapsedMs = nowMs - this.startMs;
    this.scheduleThrough(elapsedMs, elapsedMs + SYNTH_SCHEDULE_AHEAD_MS);
    const reading = this.reader.read(nowMs);
    const slot = synthSlotAt(elapsedMs);
    if (slot.midi != null && slot.settled && slot.noteNumber !== this.lastLoggedNote && reading) {
      const centsError = (reading.midi - slot.midi) * 100;
      console.info("[synth]", {
        expectedMidi: slot.midi,
        detectedMidi: reading.midi,
        centsError,
        pass: Math.abs(centsError) <= 10,
        clarity: reading.clarity,
      });
      this.lastLoggedNote = slot.noteNumber;
    }
    return reading;
  }

  private scheduleThrough(logicalElapsedMs: number, targetMs: number): void {
    if (!this.ctx || !this.oscillator || !this.gain) return;
    const stepMs = SYNTH_NOTE_MS + SYNTH_GAP_MS;
    while (this.scheduledUntilMs < targetMs) {
      const slot = synthSlotAt(this.scheduledUntilMs);
      const startSec = this.ctx.currentTime + Math.max(0, this.scheduledUntilMs - logicalElapsedMs) / 1000;
      this.oscillator.frequency.setValueAtTime(midiToHz(slot.midi ?? 60), startSec);
      this.gain.gain.setValueAtTime(0, startSec);
      this.gain.gain.linearRampToValueAtTime(SYNTH_GAIN, startSec + SYNTH_ATTACK_MS / 1000);
      this.gain.gain.setValueAtTime(SYNTH_GAIN, startSec + (SYNTH_NOTE_MS - SYNTH_RELEASE_MS) / 1000);
      this.gain.gain.linearRampToValueAtTime(0, startSec + SYNTH_NOTE_MS / 1000);
      this.scheduledUntilMs += stepMs;
    }
  }

  stop(): void {
    this.generation++;
    this.starting = null;
    this.releaseOwnedResources();
    this.startMs = null;
    this.scheduledUntilMs = 0;
    this.lastLoggedNote = -1;
  }

  private releaseOwnedResources(): void {
    try {
      this.oscillator?.stop();
    } catch {
      // stop() is intentionally idempotent; an already-stopped oscillator is fine.
    }
    this.oscillator?.disconnect();
    this.gain?.disconnect();
    this.unregisterContext?.();
    this.unregisterContext = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.oscillator = null;
    this.gain = null;
    this.reader = null;
  }
}
