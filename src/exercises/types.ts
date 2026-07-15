export interface ExerciseNote {
  midi: number;
  startBeat: number;
  durationBeats: number;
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
