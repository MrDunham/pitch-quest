import { describe, expect, it } from "vitest";
import { CUSTOM_SONGS_STORAGE_KEY, STORAGE_KEY } from "../config";
import { loadCustomSongs, parseCustomSongJson, removeCustomSong, saveCustomSongs } from "./customSongs";

function storage(initial: string | null = null, throws = false) {
  let value = initial;
  return { getItem: () => { if (throws) throw new Error("blocked"); return value; }, setItem: (_key: string, next: string) => { if (throws) throw new Error("blocked"); value = next; }, value: () => value };
}

const input = {
  title: "  Moon! Beam  ",
  bpm: 80,
  leadInBeats: 4,
  notes: [{ midi: 60, startBeat: 0, durationBeats: 0.9, lyric: " hi " }, { midi: 62, startBeat: 1, durationBeats: 0.9 }],
};

function parsed(raw: unknown = input) { return parseCustomSongJson(JSON.stringify(raw), new Set()); }

describe("Family Songbook validation and storage", () => {
  it("normalizes a valid song, emoji, lyrics, and generated custom id", () => {
    const result = parsed();
    expect(result).toEqual({ ok: true, song: expect.objectContaining({ id: "custom-moon-beam", title: "Moon! Beam", emoji: "🏠", transposable: true, notes: [{ midi: 60, startBeat: 0, durationBeats: 0.9, lyric: "hi" }, { midi: 62, startBeat: 1, durationBeats: 0.9 }] }) });
    expect(parsed({ ...input, title: "Crème!!! Song" })).toMatchObject({ ok: true, song: { id: "custom-cre-me-song" } });
    expect(parsed({ ...input, title: "!!!" })).toMatchObject({ ok: true, song: { id: "custom-song" } });
    expect(parsed({ ...input, title: "a".repeat(40) })).toMatchObject({ ok: true, song: { id: `custom-${"a".repeat(32)}` } });
  });

  it("rejects malformed shape, duplicate IDs, fields, lyrics, and invalid notes", () => {
    expect(parseCustomSongJson("{", new Set())).toEqual({ ok: false, issue: "json" });
    expect(parsed([])).toEqual({ ok: false, issue: "shape" });
    expect(parsed({ ...input, title: " " })).toEqual({ ok: false, issue: "title" });
    expect(parsed({ ...input, title: "a".repeat(41) })).toEqual({ ok: false, issue: "title" });
    expect(parsed({ ...input, emoji: 7 })).toEqual({ ok: false, issue: "emoji" });
    expect(parsed({ ...input, emoji: "x".repeat(17) })).toEqual({ ok: false, issue: "emoji" });
    expect(parsed({ ...input, notes: [] })).toEqual({ ok: false, issue: "notes" });
    expect(parsed({ ...input, notes: Array.from({ length: 201 }, () => input.notes[0]) })).toEqual({ ok: false, issue: "notes" });
    expect(parsed({ ...input, bpm: 0 })).toEqual({ ok: false, issue: "notes" });
    expect(parsed({ ...input, notes: [{ midi: 128, startBeat: 0, durationBeats: 1 }] })).toEqual({ ok: false, issue: "notes" });
    expect(parsed({ ...input, notes: [{ midi: 60, startBeat: -1, durationBeats: 1 }] })).toEqual({ ok: false, issue: "notes" });
    expect(parsed({ ...input, notes: [{ midi: 60, startBeat: 0, durationBeats: 0 }] })).toEqual({ ok: false, issue: "notes" });
    expect(parsed({ ...input, notes: [{ midi: 60, startBeat: 1, durationBeats: 1 }, { midi: 62, startBeat: 0, durationBeats: 1 }] })).toEqual({ ok: false, issue: "timing" });
    expect(parsed({ ...input, notes: [{ midi: 60, startBeat: 0, durationBeats: 1 }, { midi: 62, startBeat: 0.5, durationBeats: 1 }] })).toEqual({ ok: false, issue: "timing" });
    expect(parsed({ ...input, notes: [{ midi: 60, startBeat: 0, durationBeats: 1, lyric: 3 }] })).toEqual({ ok: false, issue: "lyric" });
    expect(parsed({ ...input, notes: [{ midi: 60, startBeat: 0, durationBeats: 1, lyric: "x".repeat(25) }] })).toEqual({ ok: false, issue: "lyric" });
    expect(parseCustomSongJson(JSON.stringify(input), new Set(["custom-moon-beam"]))).toEqual({ ok: false, issue: "duplicate" });
  });

  it("round-trips atomically and handles unavailable/corrupt storage", () => {
    const result = parsed();
    if (!result.ok) return;
    const target = storage();
    saveCustomSongs([result.song], target);
    expect(target.value()).toContain(CUSTOM_SONGS_STORAGE_KEY === "voicetrainer:songs:v1" ? "custom-moon-beam" : "");
    expect(loadCustomSongs(target)).toEqual([result.song]);
    for (const target of [storage(), storage("{"), storage(JSON.stringify({})), storage(JSON.stringify([{ ...result.song }, { ...result.song }])), storage(null, true)]) {
      const loaded = loadCustomSongs(target);
      expect(loaded).toEqual([]);
      expect(loaded).not.toBe(loadCustomSongs(target));
    }
    expect(() => saveCustomSongs([result.song], storage(null, true))).not.toThrow();
    expect(CUSTOM_SONGS_STORAGE_KEY).not.toBe(STORAGE_KEY);
  });

  it("removes once, persists the exact remaining list, and preserves unmatched identity", () => {
    const first = parsed();
    const second = parsed({ ...input, title: "Sun" });
    if (!first.ok || !second.ok) return;
    const songs = [first.song, second.song];
    const target = storage();
    expect(removeCustomSong(songs, "nope", target)).toBe(songs);
    const remaining = removeCustomSong(songs, first.song.id, target);
    expect(remaining).toEqual([second.song]);
    expect(loadCustomSongs(target)).toEqual([second.song]);
  });
});
