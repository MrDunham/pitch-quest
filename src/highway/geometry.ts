export interface HighwayBounds {
  minMidi: number;
  maxMidi: number;
  top: number;
  bottom: number;
}

export function midiToHighwayY(midi: number, bounds: HighwayBounds, clamp: boolean = false): number {
  const visibleMidi = clamp ? Math.min(bounds.maxMidi, Math.max(bounds.minMidi, midi)) : midi;
  const semitoneHeight = (bounds.bottom - bounds.top) / (bounds.maxMidi - bounds.minMidi);
  return bounds.bottom - (visibleMidi - bounds.minMidi) * semitoneHeight;
}

export function timeToHighwayX(nowX: number, nowMs: number, sampleMs: number, pxPerSecond: number): number {
  return nowX + ((sampleMs - nowMs) / 1000) * pxPerSecond;
}

export interface TraceRing {
  readonly timestamps: Float64Array;
  readonly midi: Float32Array;
  readonly voiced: Uint8Array;
  head: number;
  size: number;
}

export function createTraceRing(capacity: number): TraceRing {
  return {
    timestamps: new Float64Array(capacity),
    midi: new Float32Array(capacity),
    voiced: new Uint8Array(capacity),
    head: 0,
    size: 0,
  };
}

export function appendTrace(ring: TraceRing, timestamp: number, midi: number, voiced: boolean): void {
  ring.timestamps[ring.head] = timestamp;
  ring.midi[ring.head] = midi;
  ring.voiced[ring.head] = voiced ? 1 : 0;
  ring.head = (ring.head + 1) % ring.timestamps.length;
  if (ring.size < ring.timestamps.length) ring.size++;
}

export function oldestTraceIndex(ring: TraceRing): number {
  return (ring.head - ring.size + ring.timestamps.length) % ring.timestamps.length;
}

export function forEachTrace(ring: TraceRing, visit: (index: number) => void): void {
  let index = oldestTraceIndex(ring);
  for (let count = 0; count < ring.size; count++) {
    visit(index);
    index = (index + 1) % ring.timestamps.length;
  }
}

export function isTraceSegment(
  previousTimestamp: number,
  previousMidi: number,
  previousVoiced: boolean,
  timestamp: number,
  midi: number,
  voiced: boolean,
  bounds: HighwayBounds,
  penUpGapMs: number,
): boolean {
  return (
    previousVoiced &&
    voiced &&
    previousMidi >= bounds.minMidi &&
    previousMidi <= bounds.maxMidi &&
    midi >= bounds.minMidi &&
    midi <= bounds.maxMidi &&
    timestamp - previousTimestamp <= penUpGapMs
  );
}
import { HIGHWAY_MIN_SPAN_SEMITONES, HIGHWAY_RANGE_PADDING_SEMITONES } from "../config";

export interface MidiBounds { minMidi: number; maxMidi: number; }
/** Padded singer range, expanded symmetrically to guarantee readable lanes. */
export function highwayBoundsForRange(range: MidiBounds): MidiBounds {
  let minMidi = range.minMidi - HIGHWAY_RANGE_PADDING_SEMITONES;
  let maxMidi = range.maxMidi + HIGHWAY_RANGE_PADDING_SEMITONES;
  const shortfall = HIGHWAY_MIN_SPAN_SEMITONES - (maxMidi - minMidi);
  if (shortfall > 0) { minMidi -= Math.floor(shortfall / 2); maxMidi += Math.ceil(shortfall / 2); }
  return { minMidi, maxMidi };
}
