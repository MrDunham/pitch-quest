import type { Exercise } from "./types";

// ─── Built-in songs — all traditional / public domain ────────────────────────
//
// Every melody here is public domain: traditional children's songs (19th
// century or earlier origins) plus "Happy Birthday to You" (ruled public
// domain in 2016). Copyrighted songs must never be added to this file — the
// repo and the deployed site are public. Families add their own songs on
// device via the Family Songbook (Settings), which stays in localStorage.
//
// Authoring conventions:
// - Durations run ~90% of written length (quarter = 0.9, eighth = 0.45) so
//   repeated notes read as separate bars and each note ends with a breath.
// - 6/8 songs (Itsy Bitsy, Row Your Boat) use beat = dotted-quarter pulse;
//   eighths sit on a 0 / .33 / .67 grid with duration 0.3, quarters 0.6.
//   Grid gaps are ≥ 0.03 beats, far above float error, so validation holds.
// - One lyric syllable per note. "⭐" in Happy Birthday is the name slot —
//   sing the birthday kid's name there.

export const BUILTIN_SONGS: readonly Exercise[] = [
  { id: "hot-cross-buns", emoji: "🥐", title: "Hot Cross Buns", bpm: 92, leadInBeats: 4, transposable: true, notes: [
    { midi: 64, startBeat: 0, durationBeats: 0.9, lyric: "Hot" }, { midi: 62, startBeat: 1, durationBeats: 0.9, lyric: "cross" }, { midi: 60, startBeat: 2, durationBeats: 1.8, lyric: "buns!" },
    { midi: 64, startBeat: 4, durationBeats: 0.9, lyric: "Hot" }, { midi: 62, startBeat: 5, durationBeats: 0.9, lyric: "cross" }, { midi: 60, startBeat: 6, durationBeats: 1.8, lyric: "buns!" },
    { midi: 60, startBeat: 8, durationBeats: 0.45, lyric: "One" }, { midi: 60, startBeat: 8.5, durationBeats: 0.45, lyric: "a" }, { midi: 60, startBeat: 9, durationBeats: 0.45, lyric: "pen-" }, { midi: 60, startBeat: 9.5, durationBeats: 0.45, lyric: "ny," },
    { midi: 62, startBeat: 10, durationBeats: 0.45, lyric: "two" }, { midi: 62, startBeat: 10.5, durationBeats: 0.45, lyric: "a" }, { midi: 62, startBeat: 11, durationBeats: 0.45, lyric: "pen-" }, { midi: 62, startBeat: 11.5, durationBeats: 0.45, lyric: "ny," },
    { midi: 64, startBeat: 12, durationBeats: 0.9, lyric: "hot" }, { midi: 62, startBeat: 13, durationBeats: 0.9, lyric: "cross" }, { midi: 60, startBeat: 14, durationBeats: 1.9, lyric: "buns!" },
  ] },

  { id: "rain-rain", emoji: "🌧️", title: "Rain, Rain, Go Away", bpm: 84, leadInBeats: 4, transposable: true, notes: [
    { midi: 67, startBeat: 0, durationBeats: 0.9, lyric: "Rain," }, { midi: 64, startBeat: 1, durationBeats: 0.9, lyric: "rain," },
    { midi: 67, startBeat: 2, durationBeats: 0.45, lyric: "go" }, { midi: 67, startBeat: 2.5, durationBeats: 0.45, lyric: "a-" }, { midi: 64, startBeat: 3, durationBeats: 0.9, lyric: "way," },
    { midi: 67, startBeat: 5, durationBeats: 0.45, lyric: "come" }, { midi: 67, startBeat: 5.5, durationBeats: 0.45, lyric: "a-" }, { midi: 64, startBeat: 6, durationBeats: 0.9, lyric: "gain" },
    { midi: 69, startBeat: 7, durationBeats: 0.45, lyric: "an-" }, { midi: 67, startBeat: 7.5, durationBeats: 0.45, lyric: "oth-" }, { midi: 67, startBeat: 8, durationBeats: 0.45, lyric: "er" }, { midi: 64, startBeat: 8.5, durationBeats: 1.9, lyric: "day." },
  ] },

  { id: "twinkle-star", emoji: "⭐", title: "Twinkle, Twinkle, Little Star", bpm: 100, leadInBeats: 4, transposable: true, notes: [
    { midi: 60, startBeat: 0, durationBeats: 0.9, lyric: "Twin-" }, { midi: 60, startBeat: 1, durationBeats: 0.9, lyric: "kle," }, { midi: 67, startBeat: 2, durationBeats: 0.9, lyric: "twin-" }, { midi: 67, startBeat: 3, durationBeats: 0.9, lyric: "kle," },
    { midi: 69, startBeat: 4, durationBeats: 0.9, lyric: "lit-" }, { midi: 69, startBeat: 5, durationBeats: 0.9, lyric: "tle" }, { midi: 67, startBeat: 6, durationBeats: 1.8, lyric: "star," },
    { midi: 65, startBeat: 8, durationBeats: 0.9, lyric: "how" }, { midi: 65, startBeat: 9, durationBeats: 0.9, lyric: "I" }, { midi: 64, startBeat: 10, durationBeats: 0.9, lyric: "won-" }, { midi: 64, startBeat: 11, durationBeats: 0.9, lyric: "der" },
    { midi: 62, startBeat: 12, durationBeats: 0.9, lyric: "what" }, { midi: 62, startBeat: 13, durationBeats: 0.9, lyric: "you" }, { midi: 60, startBeat: 14, durationBeats: 1.8, lyric: "are!" },
    { midi: 67, startBeat: 16, durationBeats: 0.9, lyric: "Up" }, { midi: 67, startBeat: 17, durationBeats: 0.9, lyric: "a-" }, { midi: 65, startBeat: 18, durationBeats: 0.9, lyric: "bove" }, { midi: 65, startBeat: 19, durationBeats: 0.9, lyric: "the" },
    { midi: 64, startBeat: 20, durationBeats: 0.9, lyric: "world" }, { midi: 64, startBeat: 21, durationBeats: 0.9, lyric: "so" }, { midi: 62, startBeat: 22, durationBeats: 1.8, lyric: "high," },
    { midi: 67, startBeat: 24, durationBeats: 0.9, lyric: "like" }, { midi: 67, startBeat: 25, durationBeats: 0.9, lyric: "a" }, { midi: 65, startBeat: 26, durationBeats: 0.9, lyric: "dia-" }, { midi: 65, startBeat: 27, durationBeats: 0.9, lyric: "mond" },
    { midi: 64, startBeat: 28, durationBeats: 0.9, lyric: "in" }, { midi: 64, startBeat: 29, durationBeats: 0.9, lyric: "the" }, { midi: 62, startBeat: 30, durationBeats: 1.8, lyric: "sky." },
    { midi: 60, startBeat: 32, durationBeats: 0.9, lyric: "Twin-" }, { midi: 60, startBeat: 33, durationBeats: 0.9, lyric: "kle," }, { midi: 67, startBeat: 34, durationBeats: 0.9, lyric: "twin-" }, { midi: 67, startBeat: 35, durationBeats: 0.9, lyric: "kle," },
    { midi: 69, startBeat: 36, durationBeats: 0.9, lyric: "lit-" }, { midi: 69, startBeat: 37, durationBeats: 0.9, lyric: "tle" }, { midi: 67, startBeat: 38, durationBeats: 1.8, lyric: "star," },
    { midi: 65, startBeat: 40, durationBeats: 0.9, lyric: "how" }, { midi: 65, startBeat: 41, durationBeats: 0.9, lyric: "I" }, { midi: 64, startBeat: 42, durationBeats: 0.9, lyric: "won-" }, { midi: 64, startBeat: 43, durationBeats: 0.9, lyric: "der" },
    { midi: 62, startBeat: 44, durationBeats: 0.9, lyric: "what" }, { midi: 62, startBeat: 45, durationBeats: 0.9, lyric: "you" }, { midi: 60, startBeat: 46, durationBeats: 1.9, lyric: "are!" },
  ] },

  { id: "mary-lamb", emoji: "🐑", title: "Mary Had a Little Lamb", bpm: 104, leadInBeats: 4, transposable: true, notes: [
    { midi: 64, startBeat: 0, durationBeats: 0.9, lyric: "Ma-" }, { midi: 62, startBeat: 1, durationBeats: 0.9, lyric: "ry" }, { midi: 60, startBeat: 2, durationBeats: 0.9, lyric: "had" }, { midi: 62, startBeat: 3, durationBeats: 0.9, lyric: "a" },
    { midi: 64, startBeat: 4, durationBeats: 0.9, lyric: "lit-" }, { midi: 64, startBeat: 5, durationBeats: 0.9, lyric: "tle" }, { midi: 64, startBeat: 6, durationBeats: 1.8, lyric: "lamb," },
    { midi: 62, startBeat: 8, durationBeats: 0.9, lyric: "lit-" }, { midi: 62, startBeat: 9, durationBeats: 0.9, lyric: "tle" }, { midi: 62, startBeat: 10, durationBeats: 1.8, lyric: "lamb," },
    { midi: 64, startBeat: 12, durationBeats: 0.9, lyric: "lit-" }, { midi: 67, startBeat: 13, durationBeats: 0.9, lyric: "tle" }, { midi: 67, startBeat: 14, durationBeats: 1.8, lyric: "lamb." },
    { midi: 64, startBeat: 16, durationBeats: 0.9, lyric: "Ma-" }, { midi: 62, startBeat: 17, durationBeats: 0.9, lyric: "ry" }, { midi: 60, startBeat: 18, durationBeats: 0.9, lyric: "had" }, { midi: 62, startBeat: 19, durationBeats: 0.9, lyric: "a" },
    { midi: 64, startBeat: 20, durationBeats: 0.9, lyric: "lit-" }, { midi: 64, startBeat: 21, durationBeats: 0.9, lyric: "tle" }, { midi: 64, startBeat: 22, durationBeats: 0.9, lyric: "lamb," }, { midi: 64, startBeat: 23, durationBeats: 0.9, lyric: "its" },
    { midi: 62, startBeat: 24, durationBeats: 0.9, lyric: "fleece" }, { midi: 62, startBeat: 25, durationBeats: 0.9, lyric: "was" }, { midi: 64, startBeat: 26, durationBeats: 0.9, lyric: "white" }, { midi: 62, startBeat: 27, durationBeats: 0.9, lyric: "as" },
    { midi: 60, startBeat: 28, durationBeats: 3.6, lyric: "snow." },
  ] },

  // Melody verified against published beginner notation (noobnotes.net,
  // Merriam Music): G | CCC DEE | EDCDEC | EEFG GFEFGE | CCDE EDCDEC | reprise.
  { id: "itsy-bitsy-spider", emoji: "🕷️", title: "The Itsy Bitsy Spider", bpm: 69, leadInBeats: 4, transposable: true, notes: [
    { midi: 55, startBeat: 0, durationBeats: 0.3, lyric: "The" },
    { midi: 60, startBeat: 0.33, durationBeats: 0.3, lyric: "it-" }, { midi: 60, startBeat: 0.67, durationBeats: 0.3, lyric: "sy" }, { midi: 60, startBeat: 1, durationBeats: 0.3, lyric: "bit-" }, { midi: 62, startBeat: 1.33, durationBeats: 0.3, lyric: "sy" },
    { midi: 64, startBeat: 1.67, durationBeats: 0.3, lyric: "spi-" }, { midi: 64, startBeat: 2, durationBeats: 0.3, lyric: "der" },
    { midi: 64, startBeat: 2.33, durationBeats: 0.3, lyric: "went" }, { midi: 62, startBeat: 2.67, durationBeats: 0.3, lyric: "up" }, { midi: 60, startBeat: 3, durationBeats: 0.3, lyric: "the" },
    { midi: 62, startBeat: 3.33, durationBeats: 0.3, lyric: "wa-" }, { midi: 64, startBeat: 3.67, durationBeats: 0.3, lyric: "ter" }, { midi: 60, startBeat: 4, durationBeats: 1.9, lyric: "spout." },
    { midi: 64, startBeat: 6, durationBeats: 0.3, lyric: "Down" }, { midi: 64, startBeat: 6.33, durationBeats: 0.3, lyric: "came" }, { midi: 65, startBeat: 6.67, durationBeats: 0.3, lyric: "the" }, { midi: 67, startBeat: 7, durationBeats: 0.9, lyric: "rain" },
    { midi: 67, startBeat: 8, durationBeats: 0.3, lyric: "and" }, { midi: 65, startBeat: 8.33, durationBeats: 0.3, lyric: "washed" }, { midi: 64, startBeat: 8.67, durationBeats: 0.3, lyric: "the" },
    { midi: 65, startBeat: 9, durationBeats: 0.3, lyric: "spi-" }, { midi: 67, startBeat: 9.33, durationBeats: 0.3, lyric: "der" }, { midi: 64, startBeat: 9.67, durationBeats: 1.9, lyric: "out." },
    { midi: 60, startBeat: 12, durationBeats: 0.3, lyric: "Out" }, { midi: 60, startBeat: 12.33, durationBeats: 0.3, lyric: "came" }, { midi: 62, startBeat: 12.67, durationBeats: 0.3, lyric: "the" }, { midi: 64, startBeat: 13, durationBeats: 0.9, lyric: "sun" },
    { midi: 64, startBeat: 14, durationBeats: 0.3, lyric: "and" }, { midi: 62, startBeat: 14.33, durationBeats: 0.3, lyric: "dried" }, { midi: 60, startBeat: 14.67, durationBeats: 0.3, lyric: "up" },
    { midi: 62, startBeat: 15, durationBeats: 0.3, lyric: "all" }, { midi: 64, startBeat: 15.33, durationBeats: 0.3, lyric: "the" }, { midi: 60, startBeat: 15.67, durationBeats: 1.9, lyric: "rain." },
    { midi: 55, startBeat: 18, durationBeats: 0.3, lyric: "And" }, { midi: 55, startBeat: 18.33, durationBeats: 0.3, lyric: "the" },
    { midi: 60, startBeat: 18.67, durationBeats: 0.3, lyric: "it-" }, { midi: 60, startBeat: 19, durationBeats: 0.3, lyric: "sy" }, { midi: 60, startBeat: 19.33, durationBeats: 0.3, lyric: "bit-" }, { midi: 62, startBeat: 19.67, durationBeats: 0.3, lyric: "sy" },
    { midi: 64, startBeat: 20, durationBeats: 0.3, lyric: "spi-" }, { midi: 64, startBeat: 20.33, durationBeats: 0.3, lyric: "der" },
    { midi: 64, startBeat: 20.67, durationBeats: 0.3, lyric: "climbed" }, { midi: 62, startBeat: 21, durationBeats: 0.3, lyric: "up" }, { midi: 60, startBeat: 21.33, durationBeats: 0.3, lyric: "the" },
    { midi: 62, startBeat: 21.67, durationBeats: 0.3, lyric: "spout" }, { midi: 64, startBeat: 22, durationBeats: 0.3, lyric: "a-" }, { midi: 60, startBeat: 22.33, durationBeats: 1.9, lyric: "gain!" },
  ] },

  { id: "row-your-boat", emoji: "🚣", title: "Row, Row, Row Your Boat", bpm: 76, leadInBeats: 4, transposable: true, notes: [
    { midi: 60, startBeat: 0, durationBeats: 0.9, lyric: "Row," }, { midi: 60, startBeat: 1, durationBeats: 0.9, lyric: "row," },
    { midi: 60, startBeat: 2, durationBeats: 0.6, lyric: "row" }, { midi: 62, startBeat: 2.67, durationBeats: 0.3, lyric: "your" }, { midi: 64, startBeat: 3, durationBeats: 0.9, lyric: "boat" },
    { midi: 64, startBeat: 4, durationBeats: 0.6, lyric: "gent-" }, { midi: 62, startBeat: 4.67, durationBeats: 0.3, lyric: "ly" }, { midi: 64, startBeat: 5, durationBeats: 0.6, lyric: "down" }, { midi: 65, startBeat: 5.67, durationBeats: 0.3, lyric: "the" },
    { midi: 67, startBeat: 6, durationBeats: 1.9, lyric: "stream." },
    { midi: 72, startBeat: 8, durationBeats: 0.3, lyric: "Mer-" }, { midi: 72, startBeat: 8.33, durationBeats: 0.3, lyric: "ri-" }, { midi: 72, startBeat: 8.67, durationBeats: 0.3, lyric: "ly," },
    { midi: 67, startBeat: 9, durationBeats: 0.3, lyric: "mer-" }, { midi: 67, startBeat: 9.33, durationBeats: 0.3, lyric: "ri-" }, { midi: 67, startBeat: 9.67, durationBeats: 0.3, lyric: "ly," },
    { midi: 64, startBeat: 10, durationBeats: 0.3, lyric: "mer-" }, { midi: 64, startBeat: 10.33, durationBeats: 0.3, lyric: "ri-" }, { midi: 64, startBeat: 10.67, durationBeats: 0.3, lyric: "ly," },
    { midi: 60, startBeat: 11, durationBeats: 0.3, lyric: "mer-" }, { midi: 60, startBeat: 11.33, durationBeats: 0.3, lyric: "ri-" }, { midi: 60, startBeat: 11.67, durationBeats: 0.3, lyric: "ly," },
    { midi: 67, startBeat: 12, durationBeats: 0.6, lyric: "life" }, { midi: 65, startBeat: 12.67, durationBeats: 0.3, lyric: "is" }, { midi: 64, startBeat: 13, durationBeats: 0.6, lyric: "but" }, { midi: 62, startBeat: 13.67, durationBeats: 0.3, lyric: "a" },
    { midi: 60, startBeat: 14, durationBeats: 1.9, lyric: "dream." },
  ] },

  { id: "are-you-sleeping", emoji: "🔔", title: "Are You Sleeping?", bpm: 100, leadInBeats: 4, transposable: true, notes: [
    { midi: 60, startBeat: 0, durationBeats: 0.9, lyric: "Are" }, { midi: 62, startBeat: 1, durationBeats: 0.9, lyric: "you" }, { midi: 64, startBeat: 2, durationBeats: 0.9, lyric: "sleep-" }, { midi: 60, startBeat: 3, durationBeats: 0.9, lyric: "ing," },
    { midi: 60, startBeat: 4, durationBeats: 0.9, lyric: "are" }, { midi: 62, startBeat: 5, durationBeats: 0.9, lyric: "you" }, { midi: 64, startBeat: 6, durationBeats: 0.9, lyric: "sleep-" }, { midi: 60, startBeat: 7, durationBeats: 0.9, lyric: "ing," },
    { midi: 64, startBeat: 8, durationBeats: 0.9, lyric: "Bro-" }, { midi: 65, startBeat: 9, durationBeats: 0.9, lyric: "ther" }, { midi: 67, startBeat: 10, durationBeats: 1.8, lyric: "John?" },
    { midi: 64, startBeat: 12, durationBeats: 0.9, lyric: "Bro-" }, { midi: 65, startBeat: 13, durationBeats: 0.9, lyric: "ther" }, { midi: 67, startBeat: 14, durationBeats: 1.8, lyric: "John?" },
    { midi: 67, startBeat: 16, durationBeats: 0.45, lyric: "Mor-" }, { midi: 69, startBeat: 16.5, durationBeats: 0.45, lyric: "ning" }, { midi: 67, startBeat: 17, durationBeats: 0.45, lyric: "bells" }, { midi: 65, startBeat: 17.5, durationBeats: 0.45, lyric: "are" },
    { midi: 64, startBeat: 18, durationBeats: 0.9, lyric: "ring-" }, { midi: 60, startBeat: 19, durationBeats: 0.9, lyric: "ing," },
    { midi: 67, startBeat: 20, durationBeats: 0.45, lyric: "mor-" }, { midi: 69, startBeat: 20.5, durationBeats: 0.45, lyric: "ning" }, { midi: 67, startBeat: 21, durationBeats: 0.45, lyric: "bells" }, { midi: 65, startBeat: 21.5, durationBeats: 0.45, lyric: "are" },
    { midi: 64, startBeat: 22, durationBeats: 0.9, lyric: "ring-" }, { midi: 60, startBeat: 23, durationBeats: 0.9, lyric: "ing." },
    { midi: 60, startBeat: 24, durationBeats: 0.9, lyric: "Ding," }, { midi: 55, startBeat: 25, durationBeats: 0.9, lyric: "ding," }, { midi: 60, startBeat: 26, durationBeats: 1.8, lyric: "dong!" },
    { midi: 60, startBeat: 28, durationBeats: 0.9, lyric: "Ding," }, { midi: 55, startBeat: 29, durationBeats: 0.9, lyric: "ding," }, { midi: 60, startBeat: 30, durationBeats: 1.9, lyric: "dong!" },
  ] },

  { id: "london-bridge", emoji: "🌉", title: "London Bridge", bpm: 104, leadInBeats: 4, transposable: true, notes: [
    { midi: 67, startBeat: 0, durationBeats: 0.45, lyric: "Lon-" }, { midi: 69, startBeat: 0.5, durationBeats: 0.45, lyric: "don" }, { midi: 67, startBeat: 1, durationBeats: 0.45, lyric: "Bridge" }, { midi: 65, startBeat: 1.5, durationBeats: 0.45, lyric: "is" },
    { midi: 64, startBeat: 2, durationBeats: 0.45, lyric: "fall-" }, { midi: 65, startBeat: 2.5, durationBeats: 0.45, lyric: "ing" }, { midi: 67, startBeat: 3, durationBeats: 0.9, lyric: "down," },
    { midi: 62, startBeat: 4, durationBeats: 0.45, lyric: "fall-" }, { midi: 64, startBeat: 4.5, durationBeats: 0.45, lyric: "ing" }, { midi: 65, startBeat: 5, durationBeats: 0.9, lyric: "down," },
    { midi: 64, startBeat: 6, durationBeats: 0.45, lyric: "fall-" }, { midi: 65, startBeat: 6.5, durationBeats: 0.45, lyric: "ing" }, { midi: 67, startBeat: 7, durationBeats: 0.9, lyric: "down." },
    { midi: 67, startBeat: 8, durationBeats: 0.45, lyric: "Lon-" }, { midi: 69, startBeat: 8.5, durationBeats: 0.45, lyric: "don" }, { midi: 67, startBeat: 9, durationBeats: 0.45, lyric: "Bridge" }, { midi: 65, startBeat: 9.5, durationBeats: 0.45, lyric: "is" },
    { midi: 64, startBeat: 10, durationBeats: 0.45, lyric: "fall-" }, { midi: 65, startBeat: 10.5, durationBeats: 0.45, lyric: "ing" }, { midi: 67, startBeat: 11, durationBeats: 0.9, lyric: "down," },
    { midi: 62, startBeat: 12, durationBeats: 0.9, lyric: "my" }, { midi: 67, startBeat: 13, durationBeats: 0.9, lyric: "fair" }, { midi: 64, startBeat: 14, durationBeats: 0.9, lyric: "la-" }, { midi: 60, startBeat: 15, durationBeats: 1.9, lyric: "dy!" },
  ] },

  { id: "old-macdonald", emoji: "🚜", title: "Old MacDonald", bpm: 92, leadInBeats: 4, transposable: true, notes: [
    { midi: 60, startBeat: 0, durationBeats: 0.9, lyric: "Old" }, { midi: 60, startBeat: 1, durationBeats: 0.9, lyric: "Mac-" }, { midi: 60, startBeat: 2, durationBeats: 0.9, lyric: "Don-" }, { midi: 55, startBeat: 3, durationBeats: 0.9, lyric: "ald" },
    { midi: 57, startBeat: 4, durationBeats: 0.9, lyric: "had" }, { midi: 57, startBeat: 5, durationBeats: 0.9, lyric: "a" }, { midi: 55, startBeat: 6, durationBeats: 1.8, lyric: "farm," },
    { midi: 64, startBeat: 8, durationBeats: 0.9, lyric: "E" }, { midi: 64, startBeat: 9, durationBeats: 0.9, lyric: "I" }, { midi: 62, startBeat: 10, durationBeats: 0.9, lyric: "E" }, { midi: 62, startBeat: 11, durationBeats: 0.9, lyric: "I" },
    { midi: 60, startBeat: 12, durationBeats: 1.8, lyric: "O!" },
    { midi: 55, startBeat: 14.5, durationBeats: 0.45, lyric: "And" },
    { midi: 60, startBeat: 15, durationBeats: 0.9, lyric: "on" }, { midi: 60, startBeat: 16, durationBeats: 0.9, lyric: "his" }, { midi: 60, startBeat: 17, durationBeats: 0.9, lyric: "farm" }, { midi: 55, startBeat: 18, durationBeats: 0.9, lyric: "he" },
    { midi: 57, startBeat: 19, durationBeats: 0.9, lyric: "had" }, { midi: 57, startBeat: 20, durationBeats: 0.9, lyric: "a" }, { midi: 55, startBeat: 21, durationBeats: 1.8, lyric: "duck," },
    { midi: 64, startBeat: 23, durationBeats: 0.9, lyric: "E" }, { midi: 64, startBeat: 24, durationBeats: 0.9, lyric: "I" }, { midi: 62, startBeat: 25, durationBeats: 0.9, lyric: "E" }, { midi: 62, startBeat: 26, durationBeats: 0.9, lyric: "I" },
    { midi: 60, startBeat: 27, durationBeats: 1.8, lyric: "O!" },
    { midi: 55, startBeat: 29, durationBeats: 0.45, lyric: "With" }, { midi: 55, startBeat: 29.5, durationBeats: 0.45, lyric: "a" },
    { midi: 60, startBeat: 30, durationBeats: 0.9, lyric: "quack" }, { midi: 60, startBeat: 31, durationBeats: 0.9, lyric: "quack" }, { midi: 60, startBeat: 32, durationBeats: 1.8, lyric: "here" },
    { midi: 55, startBeat: 34, durationBeats: 0.45, lyric: "and" }, { midi: 55, startBeat: 34.5, durationBeats: 0.45, lyric: "a" },
    { midi: 60, startBeat: 35, durationBeats: 0.9, lyric: "quack" }, { midi: 60, startBeat: 36, durationBeats: 0.9, lyric: "quack" }, { midi: 60, startBeat: 37, durationBeats: 1.8, lyric: "there," },
    { midi: 60, startBeat: 39, durationBeats: 0.45, lyric: "here" }, { midi: 60, startBeat: 39.5, durationBeats: 0.45, lyric: "a" }, { midi: 60, startBeat: 40, durationBeats: 0.9, lyric: "quack," },
    { midi: 60, startBeat: 41, durationBeats: 0.45, lyric: "there" }, { midi: 60, startBeat: 41.5, durationBeats: 0.45, lyric: "a" }, { midi: 60, startBeat: 42, durationBeats: 0.9, lyric: "quack," },
    { midi: 60, startBeat: 43, durationBeats: 0.45, lyric: "ev-" }, { midi: 60, startBeat: 43.5, durationBeats: 0.45, lyric: "ery-" }, { midi: 60, startBeat: 44, durationBeats: 0.45, lyric: "where" }, { midi: 60, startBeat: 44.5, durationBeats: 0.45, lyric: "a" },
    { midi: 60, startBeat: 45, durationBeats: 0.9, lyric: "quack" }, { midi: 60, startBeat: 46, durationBeats: 0.9, lyric: "quack." },
    { midi: 60, startBeat: 48, durationBeats: 0.9, lyric: "Old" }, { midi: 60, startBeat: 49, durationBeats: 0.9, lyric: "Mac-" }, { midi: 60, startBeat: 50, durationBeats: 0.9, lyric: "Don-" }, { midi: 55, startBeat: 51, durationBeats: 0.9, lyric: "ald" },
    { midi: 57, startBeat: 52, durationBeats: 0.9, lyric: "had" }, { midi: 57, startBeat: 53, durationBeats: 0.9, lyric: "a" }, { midi: 55, startBeat: 54, durationBeats: 1.8, lyric: "farm," },
    { midi: 64, startBeat: 56, durationBeats: 0.9, lyric: "E" }, { midi: 64, startBeat: 57, durationBeats: 0.9, lyric: "I" }, { midi: 62, startBeat: 58, durationBeats: 0.9, lyric: "E" }, { midi: 62, startBeat: 59, durationBeats: 0.9, lyric: "I" },
    { midi: 60, startBeat: 60, durationBeats: 2.7, lyric: "O!" },
  ] },

  // Public domain since the 2016 Warner/Chappell ruling. "⭐" = sing the
  // birthday kid's name. leadInBeats 3 gives a proper waltz count-in.
  { id: "happy-birthday", emoji: "🎂", title: "Happy Birthday", bpm: 116, leadInBeats: 3, transposable: true, notes: [
    { midi: 55, startBeat: 0, durationBeats: 0.45, lyric: "Hap-" }, { midi: 55, startBeat: 0.5, durationBeats: 0.45, lyric: "py" },
    { midi: 57, startBeat: 1, durationBeats: 0.9, lyric: "birth-" }, { midi: 55, startBeat: 2, durationBeats: 0.9, lyric: "day" }, { midi: 60, startBeat: 3, durationBeats: 0.9, lyric: "to" }, { midi: 59, startBeat: 4, durationBeats: 1.8, lyric: "you," },
    { midi: 55, startBeat: 6, durationBeats: 0.45, lyric: "hap-" }, { midi: 55, startBeat: 6.5, durationBeats: 0.45, lyric: "py" },
    { midi: 57, startBeat: 7, durationBeats: 0.9, lyric: "birth-" }, { midi: 55, startBeat: 8, durationBeats: 0.9, lyric: "day" }, { midi: 62, startBeat: 9, durationBeats: 0.9, lyric: "to" }, { midi: 60, startBeat: 10, durationBeats: 1.8, lyric: "you," },
    { midi: 55, startBeat: 12, durationBeats: 0.45, lyric: "hap-" }, { midi: 55, startBeat: 12.5, durationBeats: 0.45, lyric: "py" },
    { midi: 67, startBeat: 13, durationBeats: 0.9, lyric: "birth-" }, { midi: 64, startBeat: 14, durationBeats: 0.9, lyric: "day" }, { midi: 60, startBeat: 15, durationBeats: 0.9, lyric: "dear" },
    { midi: 59, startBeat: 16, durationBeats: 0.9, lyric: "⭐" }, { midi: 57, startBeat: 17, durationBeats: 0.9, lyric: "⭐" },
    { midi: 65, startBeat: 18, durationBeats: 0.45, lyric: "hap-" }, { midi: 65, startBeat: 18.5, durationBeats: 0.45, lyric: "py" },
    { midi: 64, startBeat: 19, durationBeats: 0.9, lyric: "birth-" }, { midi: 60, startBeat: 20, durationBeats: 0.9, lyric: "day" }, { midi: 62, startBeat: 21, durationBeats: 0.9, lyric: "to" }, { midi: 60, startBeat: 22, durationBeats: 2.7, lyric: "you!" },
  ] },
];
