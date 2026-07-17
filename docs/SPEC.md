# Pitch Quest — product & technical spec

A "Rock Band"-style voice trainer for a **5–7 year old** starting voice lessons.
Mic input → real-time pitch detection → a horizontal note highway where target
notes scroll right-to-left toward a fixed "now" marker and the singer's live
pitch is drawn as a glowing comet. Melody songs can show karaoke syllables on
their highway bars. The app never records voice or fetches/imports songs from a
service. Primary device: **iPad/iPhone Safari** (landscape); development on
desktop Chrome. 100% client-side; settings and private Family Songbook JSON persist.

The singer must feel **encouraged**: no fail states, no red, no negative words —
these are acceptance-tested product requirements, not styling suggestions.

## Modes

### Playground (free-sing)
Mic on, comet flies up/down on her voice over a semitone grid; nearest note
name shown big; sparkle burst for holding any note ~1 s. No goals, no score.
This teaches the pitch↔space mapping and is the default mode.

### Copy Cat (echo) — the core lesson loop
`engine/echoEngine.ts`, a pure reducer:

```
idle → playTone (TONE_MS) → guardGap (GUARD_GAP_MS)
     → listening (LISTEN_WINDOW_MS; success = HOLD_REQUIRED_MS CUMULATIVE
                  in-tolerance time — dropouts pause, never reset, the tally)
        ├─ success → celebrate (chime + confetti + star) → next note
        └─ window ends → encourage (⌃/⌄ hint, "listen again 🔁", replay tone)
             └─ after MAX_RETRIES → gentle success anyway ("good try! ⭐") → next
```

A round = NOTES_PER_ROUND notes from the level pool. L1 {C4, E4, G4};
L2 pentatonic C4–A4; L3 full scale + wider leaps. Difficulty changes the pool
only — the loop never changes. **No scoring while a tone plays** (sequencing +
guard gap means the mic never hears the reference tone during scoring, so
speakers work without headphones).

### Melody
Short exercises with a 4-beat count-in; optional "Listen first" pass (bars
highlight as tones play), then "Your turn" pass scores. Every warm-up,
built-in song, and Family Songbook song has speed stops at 0.5×, 0.75×, 1×,
1.25×, and 1.5×, with `beatMs = 60000 / (bpm * speed)`. See Scoring.

## Scoring (unambiguous)

- A frame **hits** iff voiced (RMS > RMS_GATE, clarity ≥ CLARITY_GATE) and
  `|centsOffFolded(sung, target)| ≤ HIT_TOLERANCE_CENTS` (60 = generous).
- Per-note **coverage** = hitTimeMs / eligibleTimeMs. Only the **middle** of each
  note is scored — a symmetric grace is trimmed from both ends so a child can
  arrive a little late and taper off early to breathe without losing coverage:
  - onset (breathy onsets read subharmonics; doubles as timing forgiveness):
    `Math.min(ONSET_GRACE_MS, ONSET_GRACE_MAX_FRACTION * noteDurationMs)`
  - release / breath zone:
    `Math.min(RELEASE_GRACE_MS, RELEASE_GRACE_MAX_FRACTION * noteDurationMs)`
  The two fraction caps sum to < 1, so a positive scored core always remains even
  for the shortest notes. Notes ≥ 500 ms keep the full 200 ms + 150 ms absolute
  grace. Because coverage shrinks the window from both ends, this is strictly
  forgiving: it can only raise a child's score, never lower it. Melody sing-pass
  scoring windows shift by SCORING_LATENCY_MS (140 ms) for pitch-detection
  alignment only; bars, tones, count-ins, highway timing, and the listen pass
  remain authored-time. Latency remains absolute at every speed.
- Bar turns **gold ≥ 0.7**, **silver ≥ 0.4**, else stays neutral (never "failed").
- Stars from mean coverage ≥ **0.25 / 0.5 / 0.75**; **floor of 1 star whenever
  any voiced frames occurred** — 0 stars is unreachable in practice.
- **Octave-agnostic matching is ON by default** (a young child sings reference
  tones in her own octave). Drawing rule: while a target note is active, plot
  the trace at the *folded* position `targetMidi + centsOffFolded/100`;
  free-sing plots raw MIDI. A muted raw-note pill accompanies octave-folded
  drawing whenever the raw pitch is at least an octave away, so the folded
  comet remains kid-friendly while the source octave stays clear. Without
  this, an octave-up singer draws 12 semitones off-lane while "succeeding" —
  visually incoherent.
- Direction hints (⌃ sing higher / ⌄ sing lower) use the matching error only
  when raw error is within ±600 cents and
  `HINT_MIN_CENTS < |matching err| ≤ HINT_MAX_CENTS`, persisted
  > HINT_PERSIST_MS. Otherwise, non-matches use the persisted neutral
  `✨ Find your note` hint. Octave-equivalent pitches still match, and no
  automatic range tip is shown.

```ts
/** Signed cents from target, folded to the nearest octave. Range [-600, 600). */
export function centsOffFolded(sungMidi: number, targetMidi: number): number {
  const cents = (sungMidi - targetMidi) * 100;
  return ((cents % 1200) + 1800) % 1200 - 600;
}
// canonical tests: +1250 → +50; -80 → -80; +620 → -580
```

## Pitch pipeline

`getUserMedia` → `AnalyserNode` (fftSize = FFT_SIZE = 2048) polled once per rAF
frame → `pitchy` (McLeod Pitch Method) → gates → smoothing. 2048 samples =
42.7 ms @ 48 kHz: an adult male at 100 Hz gets 4+ periods in the window, a
child at 200–600 Hz gets 8–25. Do not raise fftSize; do not use an
AudioWorklet — rAF polling of `getFloatTimeDomainData` (which always returns
the most recent fftSize samples) loses nothing for a foreground game.

```ts
analyser.getFloatTimeDomainData(buf);           // ONE preallocated Float32Array(FFT_SIZE)
const rms = Math.sqrt(sumOfSquares(buf) / buf.length);
const [hz, clarity] = detector.findPitch(buf, ctx.sampleRate);  // NEVER hardcode sample rate
const voiced = rms > RMS_GATE && clarity > CLARITY_GATE && hz > HZ_MIN && hz < HZ_MAX;
```

Smoothing (`pitch/smoothing.ts`): median-of-MEDIAN_WINDOW then EMA(EMA_ALPHA),
**always in MIDI (log) domain, never Hz**. Dropouts ≤ DROPOUT_HOLD_MS hold the
last value; longer silence **resets** the smoother (else the EMA glides from
the stale pre-rest pitch — phantom swoop). Renderers treat null as pen-up: no
line segment across gaps.

Use `pitchy`'s API exactly: `PitchDetector.forFloat32Array(FFT_SIZE)` and
`detector.findPitch(buf, sampleRate)` → `[hz, clarity]`. The buffer length must
equal the detector's construction length. Ignore pitchy's built-in volume
gating — our explicit RMS gate is the single, testable gate.

## The three PitchSources (testability keystone)

`PitchSource` is **pull-based**: the rAF loop calls `read(nowMs)`; pull keeps
fake sources deterministic against the game clock (see `pitch/PitchSource.ts`).

1. **MicPitchSource** — the real pipeline above.
2. **FakePitchSource** — no Web Audio at all. Behaviors: `sweep`, `scale`,
   `silent` (self-driving) and `perfect`, `flat80`, `octaveUp`,
   `wanderThenLock` (reactive: constructed with `getTarget()` peeking at engine
   state, so echo mode is testable hands-off). All behaviors get jitter +
   vibrato so the UI is never tuned against unnaturally stable input.
3. **SynthPitchSource** (M1) — an `OscillatorNode` wired straight into the
   AnalyserNode (no mic, no permission), reusing the REAL detection code.
   `?demo=synth` plays a scripted melody and logs `expected vs detected` MIDI
   per note; assert agreement within ±10 cents from the console. This verifies
   the actual DSP path headlessly.

`src/demo.ts` routes `?demo=…` → source selection; `?debug=1` shows the
fps/pitch HUD. Melody demos accept `song=<id>` and allowed
`speed=0.5|0.75|1|1.25|1.5`. **Every feature must be exercisable through a
demo URL.**

## Highway geometry (M1+)

All constants from `config.ts`. `nowX = NOW_X_FRAC × width`; notes scroll
right→left at PX_PER_SEC; `x(t) = nowX + (t − tNow) × pxPerSec`. Y is linear in
MIDI over `[exerciseMin − 4, exerciseMax + 4]` semitones (free-sing: the range
preset window); the trace clamps at edges with a soft ⌃/⌄ arrow. Faint line per
semitone, labels at each C and on target notes. Target notes are rounded bars
one semitone tall × 0.8, neutral → filling left-to-right with gold as
in-tolerance time accrues. Non-empty lyric syllables draw beneath Melody bars,
using cached text measurements refreshed only when the exercise/style/speed
token changes; warm-ups without lyrics render unchanged. Sung trace = last TRACE_SECONDS from a
**preallocated ring buffer**, drawn left of nowX; comet head sits at nowX.

Rendering discipline:
- One rAF loop in a plain-TS `HighwayRenderer` class; the React component
  mounts a canvas once and hands over the ref. React re-renders never touch it.
- DPR-crisp canvas, on mount + ResizeObserver:
  ```ts
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // then draw in CSS pixels everywhere
  ```
- Game clock = `performance.now()` pause-aware accumulator; clamp
  `dt ≤ DT_CLAMP_MS` (hiccups become slow-motion, never teleports); pause on
  `visibilitychange`. **No Web Audio lookahead scheduler** — this is a
  pitch-hold game, not a rhythm game; tones fire when the loop crosses their
  start time (≤16 ms slop is inaudible here).
- No allocation in the frame loop: preallocated buffers, no closures/`map`/
  template strings per frame, note-name lookup table indexed by MIDI.

## Reference tones

`audio/tones.ts`: triangle oscillator → lowpass (TONE_LOWPASS_HZ) → gain
envelope (attack ~20 ms, release ~150 ms), gain TONE_GAIN scaled by the
settings volume. Also a soft success chime. iOS ducks speaker volume while the
mic is open (play-and-record session) — sequencing already avoids
tone-vs-scoring overlap; the volume slider covers the rest.

## Exercises

```ts
interface ExerciseNote { midi: number; startBeat: number; durationBeats: number; lyric?: string }
interface Exercise {
  id: string; title: string; emoji: string; bpm: number;
  leadInBeats: number; transposable: boolean;
  notes: ExerciseNote[];  // sorted, non-overlapping; gaps = rests
}
```

Built-ins (`exercises/builtins.ts`; all transposable, leadInBeats 4):

- 🪜 **Five Steps Up and Down** @80 — C4 D4 E4 F4 G4 F4 E4 D4 (quarters), C4 ×2 beats
- 🚀 **Rocket Ship** @90 — C4 E4 G4, C5 ×2, G4 E4, C4 ×2
- 🐦 **Cuckoo Bird** @76 — (G4, E4 ×2 beats, 1-beat rest) ×3 — rests exercise pen-up gaps
- ⭐ **Twinkle Twinkle** (A section) @100 — C4 C4 G4 G4 A4 A4 G4×2, F4 F4 E4 E4 D4 D4 C4×2

`engine/transpose.ts`: shift by whole semitones so the exercise centers in the
singer's preset range (KID_RANGE default, GROWNUP_RANGE for Dad); 0-shift when
already fitting. Pure, tested.

Built-in songs are a public-domain collection with optional lyric syllables.
Family Songbook songs are separately pasted as validated JSON and remain only
on the device.

## iOS Safari rules (non-negotiable)

1. Call `getUserMedia` from the Start button's tap handler and **create the
   AudioContext only after the mic promise resolves** — avoids Safari's
   context-at-44100 vs capture-at-48000 mismatch (symptom: analyser reads pure
   silence). Never hardcode a sample rate anywhere.
2. Constraints `{ echoCancellation: false, noiseSuppression: false,
   autoGainControl: false }` as plain ideals, **never `exact:`** (older Safari
   throws `OverconstrainedError`). AGC is the singing-killer; partial support
   is acceptable degradation.
3. **No Permissions API pre-flight** (unreliable on Safari). Branch on the
   `getUserMedia` rejection name: `NotAllowedError` → friendly how-to-allow
   screen with a "Try without a microphone" demo button; `NotFoundError` →
   "no mic found".
4. Siri/calls/tab-switch suspend the AudioContext: listen to
   `audioContext.onstatechange` + `visibilitychange`, auto-pause, show a
   "Tap to keep singing" overlay that calls `resume()`.
5. Secure context required for the mic: `localhost` in dev, `npm run dev:lan`
   (basic-ssl) for iPad-on-LAN testing, GitHub Pages (M5) for the real URL.
6. Full mic teardown on screen exit and `pagehide`: stop tracks, disconnect
   nodes, close the context — or the iPad's orange in-use dot stays lit.

## Other implementation gotchas

- **React 18 StrictMode double-mounts** effects in dev: audio/source lifecycle
  lives in module singletons with guarded `init()` and idempotent `stop()`
  (see `App.tsx`); never create AudioContexts inside `useEffect` bodies.
- **localStorage**: settings use `voicetrainer:v1` only through
  `settingsStorage.ts`; Family Songbook uses `voicetrainer:songs:v1` only
  through `customSongs.ts`. Both wrap access in try/catch.
- **Words audit**: user-facing strings live in one place per screen; no
  wrong/miss/fail/bad. **Color audit**: no red-family hues anywhere (COLORS).
- Note names: letters default (C, D, E), solfège toggle in settings —
  `pitch/math.ts` `noteLabel(midi, style)`.

## Cut / deferred (do NOT scaffold for these)

Cut: AudioWorklet, latency calibration, ML pitch detection, voice
recording/playback, spectrograms, vibrato display, file upload, remote catalog
import, MIDI import, network sync, difficulty/tolerance menus, auto-range
wizard. The paste-JSON Family Songbook is the only custom-song path.
Deferred past M5: progress history/profiles, PWA offline install, more
exercise packs.
