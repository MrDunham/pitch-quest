import {
  COUNT_IN_TICK_GAIN_RATIO,
  COUNT_IN_TICK_MIDI,
  COUNT_IN_TICK_MS,
  MELODY_LISTEN_GAP_MS,
  SUCCESS_CHIME_GAIN_RATIO,
  SUCCESS_CHIME_MIDI,
  SUCCESS_CHIME_MS,
  TONE_ATTACK_MS,
  TONE_GAIN,
  TONE_LOWPASS_HZ,
  TONE_MS,
  TONE_RELEASE_MS,
} from "../config";
import { midiToHz } from "../pitch/math";
import { deviceSession } from "../platform/deviceSession";

interface Voice {
  oscillator: OscillatorNode;
  filter: BiquadFilterNode;
  gain: GainNode;
}

/** A lazy, reusable reference-tone player. Construction is browser-resource free. */
export class TonePlayer {
  private context: AudioContext | null = null;
  private preparing: Promise<boolean> | null = null;
  private generation = 0;
  private reference: Voice | null = null;
  private readonly voices = new Set<Voice>();
  private unregisterContext: (() => void) | null = null;

  prepare(): Promise<boolean> {
    if (this.preparing) return this.preparing;
    const generation = this.generation;
    let context = this.context;
    if (context?.state === "closed") {
      this.unregisterContext?.();
      this.unregisterContext = null;
      this.context = null;
      context = null;
    }
    if (!context) {
      const Ctor = globalThis.AudioContext ?? (globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor || generation !== this.generation) return Promise.resolve(false);
      try {
        context = new Ctor();
      } catch {
        return Promise.resolve(false);
      }
      if (generation !== this.generation) {
        void context.close().catch(() => {});
        return Promise.resolve(false);
      }
      this.context = context;
      this.unregisterContext = deviceSession.registerContext(context, "tone");
    }
    const pending = this.waitForRunning(context, generation);
    this.preparing = pending;
    void pending.finally(() => {
      if (this.preparing === pending) this.preparing = null;
    });
    return pending;
  }

  playReference(midi: number, toneVolume: number, soundOn: boolean): void {
    this.stopReference();
    if (!soundOn || !this.context || this.context.state !== "running") return;
    const voice = this.createVoice(midi, TONE_GAIN * toneVolume, TONE_MS);
    this.reference = voice;
  }

  playCountTick(toneVolume: number, soundOn: boolean): void {
    if (!soundOn || !this.context || this.context.state !== "running") return;
    this.createVoice(COUNT_IN_TICK_MIDI, TONE_GAIN * toneVolume * COUNT_IN_TICK_GAIN_RATIO, COUNT_IN_TICK_MS);
  }

  playMelodyNote(midi: number, durationMs: number, toneVolume: number, soundOn: boolean): void {
    this.stopReference();
    if (!soundOn || !this.context || this.context.state !== "running") return;
    this.reference = this.createVoice(midi, TONE_GAIN * toneVolume, Math.max(0, durationMs - MELODY_LISTEN_GAP_MS));
  }

  playSuccess(toneVolume: number, soundOn: boolean): void {
    if (!soundOn || !this.context || this.context.state !== "running") return;
    for (const midi of SUCCESS_CHIME_MIDI) this.createVoice(midi, TONE_GAIN * toneVolume * SUCCESS_CHIME_GAIN_RATIO, SUCCESS_CHIME_MS);
  }

  close(): void {
    this.generation++;
    this.preparing = null;
    this.stopAllVoices();
    const context = this.context;
    this.context = null;
    this.unregisterContext?.();
    this.unregisterContext = null;
    if (context) {
      if (context.state !== "closed") void context.close().catch(() => {});
    }
  }

  private async waitForRunning(context: AudioContext, generation: number): Promise<boolean> {
    try {
      if (context.state !== "running") await context.resume();
    } catch {
      return false;
    }
    return generation === this.generation && this.context === context && context.state === "running";
  }

  private createVoice(midi: number, peakGain: number, durationMs: number): Voice {
    const context = this.context!;
    const oscillator = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const now = context.currentTime;
    const end = now + durationMs / 1000;
    const releaseStart = Math.max(now + TONE_ATTACK_MS / 1000, end - TONE_RELEASE_MS / 1000);
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(midiToHz(midi), now);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(TONE_LOWPASS_HZ, now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(Math.max(0, peakGain), now + TONE_ATTACK_MS / 1000);
    gain.gain.setValueAtTime(Math.max(0, peakGain), releaseStart);
    gain.gain.linearRampToValueAtTime(0, end);
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    const voice = { oscillator, filter, gain };
    this.voices.add(voice);
    oscillator.onended = () => {
      this.voices.delete(voice);
      if (this.reference === voice) this.reference = null;
      oscillator.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    oscillator.start(now);
    oscillator.stop(end);
    return voice;
  }

  stopReference(): void {
    if (!this.reference) return;
    this.stopVoice(this.reference);
    this.reference = null;
  }

  private stopAllVoices(): void {
    for (const voice of [...this.voices]) this.stopVoice(voice);
    this.reference = null;
  }

  private stopVoice(voice: Voice): void {
    this.voices.delete(voice);
    voice.oscillator.onended = null;
    try {
      voice.oscillator.stop();
    } catch {
      // An ended oscillator is already safely detached by its onended handler.
    }
    voice.oscillator.disconnect();
    voice.filter.disconnect();
    voice.gain.disconnect();
  }
}
