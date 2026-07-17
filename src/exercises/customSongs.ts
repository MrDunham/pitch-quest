import {
  CUSTOM_SONG_DEFAULT_EMOJI,
  CUSTOM_SONG_EMOJI_MAX_CHARS,
  CUSTOM_SONG_ID_PREFIX,
  CUSTOM_SONG_ID_SLUG_MAX_CHARS,
  CUSTOM_SONG_LYRIC_MAX_CHARS,
  CUSTOM_SONG_MAX_NOTES,
  CUSTOM_SONG_TITLE_MAX_CHARS,
  CUSTOM_SONGS_STORAGE_KEY,
} from "../config";
import { validateExercise } from "../engine/melodyEngine";
import type { Exercise, ExerciseNote } from "./types";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

export type CustomSongIssue = "json" | "shape" | "title" | "emoji" | "notes" | "timing" | "lyric" | "duplicate";
export type CustomSongParseResult = { ok: true; song: Exercise } | { ok: false; issue: CustomSongIssue };

function codePointLength(value: string): number { return Array.from(value).length; }

function songIdForTitle(title: string): string {
  let slug = title.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  slug = Array.from(slug).slice(0, CUSTOM_SONG_ID_SLUG_MAX_CHARS).join("").replace(/-+$/g, "");
  return CUSTOM_SONG_ID_PREFIX + (slug || "song");
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function normalizeInput(value: unknown, existingIds: ReadonlySet<string>): CustomSongParseResult {
  const input = asRecord(value);
  if (!input) return { ok: false, issue: "shape" };
  if (!("bpm" in input) || !("leadInBeats" in input) || !("notes" in input)) return { ok: false, issue: "shape" };
  if (typeof input.title !== "string") return { ok: false, issue: "title" };
  const title = input.title.trim();
  if (codePointLength(title) === 0 || codePointLength(title) > CUSTOM_SONG_TITLE_MAX_CHARS) return { ok: false, issue: "title" };
  if (input.emoji != null && typeof input.emoji !== "string") return { ok: false, issue: "emoji" };
  const emoji = typeof input.emoji === "string" && input.emoji.trim() ? input.emoji.trim() : CUSTOM_SONG_DEFAULT_EMOJI;
  if (codePointLength(emoji) > CUSTOM_SONG_EMOJI_MAX_CHARS) return { ok: false, issue: "emoji" };
  if (!Array.isArray(input.notes) || input.notes.length === 0 || input.notes.length > CUSTOM_SONG_MAX_NOTES) return { ok: false, issue: "notes" };

  const notes: ExerciseNote[] = [];
  for (let i = 0; i < input.notes.length; i++) {
    const rawNote = asRecord(input.notes[i]);
    if (!rawNote) return { ok: false, issue: "notes" };
    let lyric: string | undefined;
    if ("lyric" in rawNote) {
      if (typeof rawNote.lyric !== "string") return { ok: false, issue: "lyric" };
      const trimmed = rawNote.lyric.trim();
      if (codePointLength(trimmed) > CUSTOM_SONG_LYRIC_MAX_CHARS) return { ok: false, issue: "lyric" };
      lyric = trimmed || undefined;
    }
    if (typeof rawNote.midi !== "number" || typeof rawNote.startBeat !== "number" || typeof rawNote.durationBeats !== "number") return { ok: false, issue: "notes" };
    notes.push({ midi: rawNote.midi, startBeat: rawNote.startBeat, durationBeats: rawNote.durationBeats, ...(lyric == null ? {} : { lyric }) });
  }

  // Surface sequencing mistakes separately from general note validation.
  // Keep malformed values on the existing "notes" path below.
  let previousEnd = 0;
  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    if (!Number.isFinite(note.startBeat) || note.startBeat < 0 || !Number.isFinite(note.durationBeats) || note.durationBeats <= 0) {
      break;
    }
    if (i > 0 && note.startBeat < previousEnd) return { ok: false, issue: "timing" };
    previousEnd = note.startBeat + note.durationBeats;
  }
  const id = songIdForTitle(title);
  if (existingIds.has(id)) return { ok: false, issue: "duplicate" };
  const song: Exercise = { id, title, emoji, bpm: input.bpm as number, leadInBeats: input.leadInBeats as number, transposable: true, notes };
  try {
    validateExercise(song);
  } catch {
    return { ok: false, issue: "notes" };
  }
  return { ok: true, song };
}

export function parseCustomSongJson(raw: string, existingIds: ReadonlySet<string>): CustomSongParseResult {
  try {
    return normalizeInput(JSON.parse(raw), existingIds);
  } catch {
    return { ok: false, issue: "json" };
  }
}

function validStoredSong(value: unknown, existingIds: ReadonlySet<string>): Exercise | null {
  const record = asRecord(value);
  if (!record || typeof record.id !== "string" || !record.id.startsWith(CUSTOM_SONG_ID_PREFIX) || record.transposable !== true) return null;
  const parsed = normalizeInput(record, existingIds);
  if (!parsed.ok || parsed.song.id !== record.id || parsed.song.title !== record.title || parsed.song.emoji !== record.emoji || parsed.song.bpm !== record.bpm || parsed.song.leadInBeats !== record.leadInBeats) return null;
  if (!Array.isArray(record.notes) || parsed.song.notes.length !== record.notes.length) return null;
  for (let i = 0; i < parsed.song.notes.length; i++) {
    const expected = parsed.song.notes[i];
    const stored = record.notes[i] as Record<string, unknown>;
    if (!stored || expected.midi !== stored.midi || expected.startBeat !== stored.startBeat || expected.durationBeats !== stored.durationBeats || expected.lyric !== stored.lyric) return null;
  }
  return parsed.song;
}

export function loadCustomSongs(storage?: StorageLike): Exercise[] {
  try {
    const target = storage ?? globalThis.localStorage;
    const raw = target?.getItem(CUSTOM_SONGS_STORAGE_KEY);
    if (raw == null) return [];
    const entries: unknown = JSON.parse(raw);
    if (!Array.isArray(entries)) return [];
    const ids = new Set<string>();
    const songs: Exercise[] = [];
    for (let i = 0; i < entries.length; i++) {
      const song = validStoredSong(entries[i], ids);
      if (!song) return [];
      ids.add(song.id);
      songs.push(song);
    }
    return songs;
  } catch {
    return [];
  }
}

export function saveCustomSongs(songs: readonly Exercise[], storage?: StorageLike): void {
  try {
    const target = storage ?? globalThis.localStorage;
    target?.setItem(CUSTOM_SONGS_STORAGE_KEY, JSON.stringify(songs));
  } catch { /* current in-memory song list remains usable */ }
}

export function removeCustomSong(songs: readonly Exercise[], id: string, storage?: StorageLike): Exercise[] {
  let found = false;
  for (let i = 0; i < songs.length; i++) if (songs[i].id === id) { found = true; break; }
  if (!found) return songs as Exercise[];
  const next = songs.filter((song) => song.id !== id);
  saveCustomSongs(next, storage);
  return next;
}
