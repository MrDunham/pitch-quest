export interface ExerciseNote {
  midi: number;
  startBeat: number;
  durationBeats: number;
  /** Karaoke syllable sung on this note. Absent on warm-up exercises. */
  lyric?: string;
}

export interface Exercise {
  id: string;
  title: string;
  emoji: string;
  bpm: number;
  leadInBeats: number;
  transposable: boolean;
  notes: readonly ExerciseNote[];
}
