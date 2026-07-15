import {
  ECHO_CELEBRATE_MS,
  ECHO_ENCOURAGE_MS,
  ECHO_LEVEL_1_POOL,
  ECHO_LEVEL_2_POOL,
  ECHO_LEVEL_3_POOL,
  HINT_DIRECTION_MAX_RAW_CENTS,
  GUARD_GAP_MS,
  HINT_MAX_CENTS,
  HINT_MIN_CENTS,
  HINT_PERSIST_MS,
  HIT_TOLERANCE_CENTS,
  HOLD_REQUIRED_MS,
  LISTEN_WINDOW_MS,
  MAX_RETRIES,
  NOTES_PER_ROUND,
  ONSET_GRACE_MS,
  TONE_MS,
} from "../config";
import { centsOff, centsOffFolded } from "../pitch/math";
import { transposeMidisToRange, type MidiRange } from "./transpose";

export type EchoLevel = 1 | 2 | 3;
export type PitchHint = "higher" | "lower" | "find";
export type StarAward = "empty" | "held" | "gentle";

interface EchoBase {
  level: EchoLevel;
  targets: readonly number[];
  noteIndex: number;
  stars: readonly StarAward[];
  retries: number;
  toneCue: number;
  chimeCue: number;
  phaseEnteredAtMs: number;
}

export type EchoState =
  | (EchoBase & { phase: "idle" })
  | (EchoBase & { phase: "playTone"; endsAtMs: number })
  | (EchoBase & { phase: "guardGap"; endsAtMs: number })
  | (EchoBase & {
      phase: "listening";
      endsAtMs: number;
      scoreOpensAtMs: number;
      bankedHeldMs: number;
      hitRunStartedAtMs: number | null;
      hintCandidate: PitchHint | null;
      hintCandidateSinceMs: number | null;
      shownHint: PitchHint | null;
    })
  | (EchoBase & { phase: "encourage"; replayAtMs: number; heldMs: number; hint: PitchHint | null })
  | (EchoBase & { phase: "celebrate"; nextAtMs: number; award: "held" | "gentle" })
  | (EchoBase & { phase: "roundComplete" });

export type EchoEvent =
  | { type: "BEGIN"; gameTimeMs: number }
  | { type: "TICK"; gameTimeMs: number; sungMidi: number | null; octaveAgnostic: boolean }
  | { type: "REPLAY"; gameTimeMs: number }
  | { type: "NEW_ROUND"; gameTimeMs: number; level: EchoLevel; targets: readonly number[] };

function validateLevel(level: EchoLevel): void {
  if (level !== 1 && level !== 2 && level !== 3) throw new Error("Invalid echo level");
}

function validateTargets(targets: readonly number[]): void {
  if (targets.length !== NOTES_PER_ROUND || targets.some((midi) => !Number.isInteger(midi) || midi < 0 || midi > 127)) {
    throw new Error(`Echo rounds need exactly ${NOTES_PER_ROUND} valid MIDI notes`);
  }
}

function idleState(level: EchoLevel, targets: readonly number[], gameTimeMs: number, toneCue = 0, chimeCue = 0): EchoState {
  validateLevel(level);
  validateTargets(targets);
  return {
    level,
    targets,
    noteIndex: 0,
    stars: Array<StarAward>(NOTES_PER_ROUND).fill("empty"),
    retries: 0,
    toneCue,
    chimeCue,
    phaseEnteredAtMs: gameTimeMs,
    phase: "idle",
  };
}

export function createEchoState(level: EchoLevel, targets: readonly number[]): EchoState {
  return idleState(level, targets, 0);
}

function playTone(state: EchoState, gameTimeMs: number, resetResults = false): EchoState {
  return {
    ...state,
    noteIndex: resetResults ? 0 : state.noteIndex,
    stars: resetResults ? Array<StarAward>(NOTES_PER_ROUND).fill("empty") : state.stars,
    retries: resetResults ? 0 : state.retries,
    toneCue: state.toneCue + 1,
    phaseEnteredAtMs: gameTimeMs,
    phase: "playTone",
    endsAtMs: gameTimeMs + TONE_MS,
  };
}

function listening(state: EchoState, gameTimeMs: number): EchoState {
  return {
    ...state,
    phaseEnteredAtMs: gameTimeMs,
    phase: "listening",
    endsAtMs: gameTimeMs + LISTEN_WINDOW_MS,
    scoreOpensAtMs: gameTimeMs + ONSET_GRACE_MS,
    bankedHeldMs: 0,
    hitRunStartedAtMs: null,
    hintCandidate: null,
    hintCandidateSinceMs: null,
    shownHint: null,
  };
}

function celebrate(state: EchoState, gameTimeMs: number, award: "held" | "gentle"): EchoState {
  const stars = state.stars.slice();
  stars[state.noteIndex] = award;
  return {
    ...state,
    stars,
    chimeCue: state.chimeCue + 1,
    phaseEnteredAtMs: gameTimeMs,
    phase: "celebrate",
    nextAtMs: gameTimeMs + ECHO_CELEBRATE_MS,
    award,
  };
}

export function currentEchoTarget(state: EchoState): number | null {
  return state.phase === "idle" || state.phase === "roundComplete" ? null : state.targets[state.noteIndex] ?? null;
}

export function effectiveHeldMs(state: EchoState, gameTimeMs: number): number {
  if (state.phase === "listening") {
    return state.bankedHeldMs + (state.hitRunStartedAtMs == null ? 0 : Math.max(0, Math.min(gameTimeMs, state.endsAtMs) - state.hitRunStartedAtMs));
  }
  return state.phase === "encourage" ? state.heldMs : state.phase === "celebrate" && state.award === "held" ? HOLD_REQUIRED_MS : 0;
}

function clearHint(state: Extract<EchoState, { phase: "listening" }>): Extract<EchoState, { phase: "listening" }> {
  return state.hintCandidate == null && state.hintCandidateSinceMs == null && state.shownHint == null
    ? state
    : { ...state, hintCandidate: null, hintCandidateSinceMs: null, shownHint: null };
}

function updateHint(
  state: Extract<EchoState, { phase: "listening" }>,
  gameTimeMs: number,
  sungMidi: number | null,
  target: number,
  octaveAgnostic: boolean,
): Extract<EchoState, { phase: "listening" }> {
  if (sungMidi == null) {
    return clearHint(state);
  }
  const raw = centsOff(sungMidi, target);
  const folded = centsOffFolded(sungMidi, target);
  const matchError = octaveAgnostic ? folded : raw;
  const magnitude = Math.abs(matchError);
  if (magnitude <= HIT_TOLERANCE_CENTS) return clearHint(state);
  const candidate: PitchHint = Math.abs(raw) <= HINT_DIRECTION_MAX_RAW_CENTS && magnitude > HINT_MIN_CENTS && magnitude <= HINT_MAX_CENTS
    ? matchError < 0 ? "higher" : "lower"
    : "find";
  if (state.hintCandidate !== candidate) {
    return { ...state, hintCandidate: candidate, hintCandidateSinceMs: gameTimeMs, shownHint: null };
  }
  if (state.shownHint !== candidate && state.hintCandidateSinceMs != null && gameTimeMs - state.hintCandidateSinceMs > HINT_PERSIST_MS) {
    return { ...state, shownHint: candidate };
  }
  return state;
}

function stepListening(state: Extract<EchoState, { phase: "listening" }>, event: Extract<EchoEvent, { type: "TICK" }>): EchoState {
  const target = currentEchoTarget(state);
  if (target == null) return state;
  let next = updateHint(state, event.gameTimeMs, event.sungMidi, target, event.octaveAgnostic);
  if (event.gameTimeMs < next.scoreOpensAtMs) return next;
  const hit = event.sungMidi != null && Math.abs(event.octaveAgnostic ? centsOffFolded(event.sungMidi, target) : centsOff(event.sungMidi, target)) <= HIT_TOLERANCE_CENTS;
  const held = effectiveHeldMs(next, event.gameTimeMs);
  if (held >= HOLD_REQUIRED_MS) return celebrate(next, event.gameTimeMs, "held");
  if (event.gameTimeMs >= next.endsAtMs) {
    if (next.retries < MAX_RETRIES) {
      return {
        ...next,
        retries: next.retries + 1,
        phaseEnteredAtMs: event.gameTimeMs,
        phase: "encourage",
        replayAtMs: event.gameTimeMs + ECHO_ENCOURAGE_MS,
        heldMs: held,
        hint: next.shownHint,
      };
    }
    return celebrate(next, event.gameTimeMs, "gentle");
  }
  if (hit) {
    return next.hitRunStartedAtMs == null ? { ...next, hitRunStartedAtMs: event.gameTimeMs } : next;
  }
  if (next.hitRunStartedAtMs == null) return next;
  return { ...next, bankedHeldMs: held, hitRunStartedAtMs: null };
}

export function stepEcho(state: EchoState, event: EchoEvent): EchoState {
  if (event.type === "NEW_ROUND") {
    if (state.phase !== "idle" && state.phase !== "roundComplete") return state;
    return idleState(event.level, event.targets, event.gameTimeMs, state.toneCue, state.chimeCue);
  }
  if (event.type === "BEGIN") return state.phase === "idle" ? playTone(state, event.gameTimeMs, true) : state;
  if (event.type === "REPLAY") return state.phase === "encourage" ? playTone(state, event.gameTimeMs) : state;
  switch (state.phase) {
    case "playTone":
      return event.gameTimeMs >= state.endsAtMs
        ? { ...state, phaseEnteredAtMs: event.gameTimeMs, phase: "guardGap", endsAtMs: event.gameTimeMs + GUARD_GAP_MS }
        : state;
    case "guardGap":
      return event.gameTimeMs >= state.endsAtMs ? listening(state, event.gameTimeMs) : state;
    case "listening":
      return stepListening(state, event);
    case "encourage":
      return event.gameTimeMs >= state.replayAtMs ? playTone(state, event.gameTimeMs) : state;
    case "celebrate":
      if (event.gameTimeMs < state.nextAtMs) return state;
      if (state.noteIndex + 1 >= state.targets.length) return { ...state, phaseEnteredAtMs: event.gameTimeMs, phase: "roundComplete" };
      return playTone({ ...state, noteIndex: state.noteIndex + 1, retries: 0 }, event.gameTimeMs);
    default:
      return state;
  }
}

function poolFor(level: EchoLevel): readonly number[] {
  validateLevel(level);
  return level === 1 ? ECHO_LEVEL_1_POOL : level === 2 ? ECHO_LEVEL_2_POOL : ECHO_LEVEL_3_POOL;
}

export function makeEchoRound(level: EchoLevel, range: MidiRange, rng: () => number = Math.random): readonly number[] {
  const pool = transposeMidisToRange(poolFor(level), range);
  const round: number[] = [];
  for (let i = 0; i < NOTES_PER_ROUND; i++) {
    let index = Math.floor(rng() * pool.length);
    index = Math.min(pool.length - 1, Math.max(0, index));
    if (i > 0 && pool[index] === round[i - 1]) index = (index + 1) % pool.length;
    round.push(pool[index]);
  }
  return round;
}
