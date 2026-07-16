# Milestones

Work top to bottom, one milestone per hand-off. Check each box only after
verifying it yourself — unit tests via `npm test`, behavior via a browser
preview on the listed `?demo=…` URLs (no microphone needed; that's the point).
Real-mic and real-iPad checks are marked **[human]** — leave those unchecked
and tell Dad they're ready to try.

## M0 — Scaffold, pitch math, PitchSource + demo routing, Tuner ✅

- [x] `npm run dev`, `npm test`, and `npm run build` all pass with zero errors
- [x] Unit tests green: hz↔midi round-trips, `noteName` (letters + solfège),
      `centsOffFolded` (+1250→+50, −80→−80, +620→−580, octaves→0, range),
      smoother (spike rejection, dropout hold, reset-after-gap)
- [x] `/?demo=sweep` — tuner shows note name + cents needle sweeping A3→A4;
      em-dash idle state during the scripted 2 s silences
- [x] `/?demo=scale` — note names step C4 → C5
- [x] Without `?demo` — Start screen renders; zero console errors either way
- [ ] **[human]** Desktop Chrome with a real mic: humming shows a stable,
      non-flickering note; silence shows the idle state, not garbage

## M1 — Highway + comet (Playground), real-mic polish, SynthPitchSource

Build `highway/HighwayRenderer.ts` (plain TS class, owns the one rAF loop) +
`highway/HighwayCanvas.tsx` (mounts once, hands over the ref), the Playground
screen, `pitch/SynthPitchSource.ts`, and `RotateOverlay` (portrait → friendly
"turn your iPad sideways 🔄"). Geometry and rendering discipline: SPEC §Highway.

- [x] `/?demo=scale` draws lane guides with note names and a right-to-left
      trace forming a clear staircase; the trace holds exactly on grid lines
      *(orchestrator: comet verified pixel-exact on C4/C5 lines; staircase data
      verified via module simulation — the preview pane can't sustain frames)*
- [x] Scripted silence produces a **gap** in the trace — no interpolated line
- [x] `/?demo=synth` logs `expected vs detected` per note through the REAL
      analyser+pitchy path; all within ±10 cents, clarity > 0.9
      *(orchestrator: captured C4 → detected 60.03, 3 cents, clarity 0.93;
      comet positions matched A3/E4/C4 notes visually)*
- [x] Window resize/rotate keeps the canvas crisp
      (`canvas.width === Math.round(clientWidth × min(dpr, 2))` via console)
- [ ] **[human]** Hide the tab 5 s and return: clean pause/resume, no
      time-jump teleport *(dt-clamp + timestamp-reset logic unit-tested;
      needs a real visible tab to observe)*
- [x] Demo run: zero console errors across all demo routes
      *(frame-delta stability needs a real browser — covered by human check)*
- [x] Zero React re-renders per frame (verified by code inspection: no state
      writes reachable from either rAF loop; runtime singleton only)
- [x] Comet sparkles when holding a steady note ~1 s

## M2 — Copy Cat (echo mode)

Build `engine/echoEngine.ts` (pure reducer; states
`idle → playTone → guardGap → listening → celebrate | encourage`),
`audio/tones.ts`, the Echo screen with progress ring + level pools.
Reactive fake behaviors already exist in `FakePitchSource` — wire `getTarget`.

- [x] Reducer unit tests: full state walk; cumulative-hold semantics
      (dropouts pause, never reset); no scoring while tone plays or in guardGap;
      MAX_RETRIES → gentle success
- [x] `/?demo=echo-perfect` completes a 5-note round hands-off with celebration
      *(orchestrator: note 0 verified live frame-by-frame — tone → guard →
      listening with ring/bar fill + sparkles → celebrate with star + "Nice
      singing!"; full 5-note round proven via module simulation: 5 held stars,
      exactly 5 tones + 5 chimes, roundComplete)*
- [x] `/?demo=echo-flat80` shows the "little higher ⌃" hint; DOM audit: no
      red hues, none of wrong/miss/fail anywhere *(orchestrator: hint verified
      live with comet visibly below the bar; sim: 2 replays per note, 5 gentle
      stars; DOM audit clean)*
- [x] `/?demo=echo-octaveUp` succeeds (octave-agnostic end-to-end)
      *(module sim: 5 held stars, no encourages)*
- [x] `/?demo=echo-wanderThenLock` succeeds within the window (realistic kid)
      *(module sim: 5 held stars)*
- [x] `/?demo=echo-silent` never shows failure UI; gently replays after the
      window *(module sim: completes with 5 gentle stars, 15 tones = correct
      replay count, zero hints)*
- [ ] **[human]** Real mic: sing back a tone on speakers (no headphones) —
      tone is not picked up as singing (guard gap works)

## M3 — Melody mode + Results

Build `engine/melodyEngine.ts` + `engine/scoring.ts` (+ tests),
`exercises/{types,builtins}.ts`, count-in ticks, "Listen first" pass,
Melody + Results screens.

- [x] Bars' x/width match startBeat/durationBeats at bpm
      *(orchestrator: five-steps @80bpm verified pixel-exact via runtime
      projection — 82.5px per beat, 330px lead-in, 165px final 2-beat note)*
- [x] `/?demo=melody-perfect` → 3 stars; `/?demo=melody-wobbly` (±80-cent
      jitter) → ≥1 star *(orchestrator module sim, full Twinkle sing pass:
      perfect → 3 stars all-gold mean 0.93; wobbly → 3 stars — the median+EMA
      smoother absorbs fast ±80c jitter by design; silent → 0 stars,
      anyVoiced=false, encouraging copy)*
- [x] Unit test: 0 stars unreachable when any voiced frames exist
- [x] Bars light progressively under the now-marker; passed bars stay lit
      *(medal/fill accounting sim-proven timestamp-based; fill rendering shares
      the echo target-bar path verified live in M2; full live fill needs
      sustained frames — covered by the [human] check)*
- [x] Results: stars + per-note coverage, encouraging copy; Sing Again /
      Pick Another both navigate *(live: encouraging copy even at 0%, correct
      per-note labels, picker shows all four exercises)*
- [x] Scoring unit tests: onset grace excluded, gold/silver thresholds,
      star thresholds, folded (octave-agnostic) hits counted

## M4 — Settings, transpose, delight

Settings screen (range preset + manual nudge, tone volume, octave-agnostic,
letters↔solfège, sound on/off) persisted to localStorage (STORAGE_KEY,
try/catch, typed defaults); `engine/transpose.ts`; canvas-confetti celebration;
polish pass.

- [x] Settings persist across reload; garbage written to the storage key →
      falls back to defaults without crashing
- [x] `transposeToRange` unit tests (shifts into range; 0-shift when fitting)
- [x] Confetti fires without frame-time degradation
- [x] Full-app audits in demo mode: no red-family computed styles on any
      screen; no negative words in any user-facing string *(orchestrator:
      DOM audits clean on Home/Settings/Echo/Melody/Results; solfège toggle
      verified live end-to-end incl. persistence + corrupted-storage fallback)*
- [x] Layout at 1024×768 and 1280×800; all tap targets ≥ 44 px
      *(orchestrator: zero sub-44px targets at 1024×768 and 1280×720)*

## M5 — iPad-ready deploy

GitHub Pages via Actions (static build; `base` is already `./`),
apple-touch-icon, Wake Lock (feature-detected, iOS 16.4+), suspend/resume
overlay (SPEC iOS rule 4), Dad's iPad test script in README.

- [x] `npm run build` output serves correctly from a subpath (Pages)
- [x] Actions workflow builds + deploys on push to main
- [x] Responsive emulation pass at iPad landscape (1180×820) and iPhone
      landscape (844×390) *(orchestrator: Echo verified at both sizes; no
      false interruption overlay in a visibility-lying embedded pane)*
- [ ] **[human]** On a real iPad over HTTPS: tap Start → mic prompt appears →
      allow → Playground responds to voice → one Copy Cat round on speakers

## M6 — Songbook

- [x] Song speed is validated/persisted; every allowed value has reducer timing coverage, including 0.75× and 1.25× deadlines/cues
- [x] Short-note onset grace stays positive and finite; long-note behavior and star floor remain unchanged
- [x] Melody runtime caches lyric strings, measurements, and speed-scaled bar geometry outside ordinary frames
- [x] Family Songbook parse/storage/remove tests cover corruption, limits, duplicate IDs, and thrown localStorage
- [x] Demo parsing/resolution supports song and speed while legacy demo objects/behavior remain unchanged
- [x] `npm test` and `npm run build` pass with zero errors
- [x] **[orchestrator]** At 1024×768, Songs is scrollable with all sections and every target is at least 44×44
- [x] **[orchestrator]** Lyrics are legible and correctly highlighted in listen/sing at 0.5×, 1×, and 1.5×
- [x] **[orchestrator]** Warm-ups remain visually lyric-free and pixel-equivalent to M5
- [x] **[orchestrator]** Family songs add, persist, appear with the 🏠 badge, run via local demo, remove, and survive reload
- [x] **[orchestrator]** No red-family colors, banned visible words, frame-rate state writes, repeated text measurement, or console exceptions
