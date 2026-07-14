export const A4_MIDI = 69;
export const A4_HZ = 440;

export function hzToMidi(hz: number): number {
  return A4_MIDI + 12 * Math.log2(hz / A4_HZ);
}

export function midiToHz(midi: number): number {
  return A4_HZ * 2 ** ((midi - A4_MIDI) / 12);
}

const LETTERS = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const SOLFEGE = ["do", "do♯", "re", "re♯", "mi", "fa", "fa♯", "sol", "sol♯", "la", "la♯", "si"];

export type NoteStyle = "letters" | "solfege";

export function noteLabel(midi: number, style: NoteStyle = "letters"): { pc: string; octave: number } {
  const m = Math.round(midi);
  const table = style === "solfege" ? SOLFEGE : LETTERS;
  return { pc: table[((m % 12) + 12) % 12], octave: Math.floor(m / 12) - 1 };
}

export function noteName(midi: number, style: NoteStyle = "letters"): string {
  const { pc, octave } = noteLabel(midi, style);
  return `${pc}${octave}`;
}

/** Signed cents from target, no octave folding. */
export function centsOff(sungMidi: number, targetMidi: number): number {
  return (sungMidi - targetMidi) * 100;
}

/** Signed cents from target, folded to the nearest octave. Range [-600, 600). */
export function centsOffFolded(sungMidi: number, targetMidi: number): number {
  const cents = (sungMidi - targetMidi) * 100;
  return ((cents % 1200) + 1800) % 1200 - 600;
}
