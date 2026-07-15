# Pitch Quest — working agreements

A Rock Band-style pitch-training game for a 5–7 year old taking voice lessons.
Primary device: iPad/iPhone Safari. 100% client-side. Read `docs/SPEC.md` before
implementing anything; work milestone-by-milestone from `docs/MILESTONES.md` and
check boxes as acceptance criteria are verified.

## Commands

- `npm run dev` — dev server at http://localhost:5173 (mic works on localhost)
- `npm run dev:lan` — HTTPS + `--host` for testing from an iPad on the LAN
- `npm test` — vitest, single run
- `npm run build` — typecheck (`tsc --noEmit`) + production build

## Hard rules (non-negotiable)

1. **No new dependencies** beyond package.json without asking. No backend. No analytics. No data leaves the device.
2. **Never set React state (or call Zustand `set()`) at frame rate.** Per-frame data flows: PitchSource → `engine/runtime.ts` (plain mutable singleton) → canvas / DOM-ref writes inside `useFrameLoop`. Zustand (`src/store.ts`) holds settings/screen/results only.
3. **Every tunable lives in `src/config.ts`** — thresholds, timings, speeds, colors. No magic numbers in components or engines.
4. **Pure logic stays pure and tested**: `pitch/math.ts`, `pitch/smoothing.ts`, `engine/scoring.ts`, `engine/transpose.ts`, and the mode engines (which are pure reducers, `step(state, event): state`). Audio and canvas layers stay thin and untested.
5. **Every feature must be exercisable without a microphone** via `?demo=…` (see `src/demo.ts`). After each milestone, verify in a browser preview using the demo URLs in `docs/MILESTONES.md`.
6. **Encouragement rules are product requirements**: no red hues anywhere, none of the words wrong/miss/fail/bad in any user-facing string, direction hints (⌃/⌄) instead of error states, stars only fill up.
7. **iOS Safari rules in `docs/SPEC.md` §iOS are non-negotiable** — mic-before-AudioContext ordering, ideal (never exact) constraints, no Permissions API pre-flight, full mic teardown on exit/pagehide.

## State of the project

- **M0 complete**: scaffold, pitch math + smoothing (tested), PitchSource
  abstraction (Mic + Fake), demo routing, tuner screen.
- **M1 code complete, pending browser verification**: Playground highway canvas,
  comet/trace rendering, SynthPitchSource, rotate overlay, and pure geometry /
  synth scheduling tests are implemented. See `docs/MILESTONES.md` for the
  browser and human checks still to run.
- **M2 code complete, pending browser verification**: Copy Cat’s pure echo
  reducer (tested), reference tones, Echo HUD/progress ring, target highway
  projection, level pools, and deterministic echo demos are implemented. See
  `docs/MILESTONES.md` for browser and human checks still to run.

- **M3 code complete, pending browser verification**: Melody’s timestamp-based
  reducer and scoring (tested), built-in exercises, count-in/listen/sing flow,
  runtime highway bars, Results, picker, and deterministic Melody demos are
  implemented. See `docs/MILESTONES.md` for browser checks still to run.
- **M4 code complete, pending browser verification**: Settings persistence and
  validation, singer-range transposition/highway bounds, note-style wiring,
  event-token confetti, and focused unit tests are implemented. See
  `docs/MILESTONES.md` for the remaining visual audit and layout checks.
- **M5 code complete, pending external Pages/iPad verification**: local Pages
  workflow, touch icon/meta, relative build assets, source-session Wake Lock,
  interruption recovery overlay, and deployment/iPad README are implemented.
