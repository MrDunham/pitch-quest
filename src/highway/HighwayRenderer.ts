import {
  CANVAS_MAX_DPR,
  COLORS,
  COMET_GLOW_ALPHA,
  COMET_GLOW_RADIUS_PX,
  COMET_HIGHLIGHT_OFFSET_RATIO,
  COMET_HIGHLIGHT_RADIUS_RATIO,
  COMET_HOLD_MS,
  COMET_HOLD_TOLERANCE_CENTS,
  COMET_RADIUS_PX,
  COMET_SPARKLE_COUNT,
  COMET_SPARKLE_LIFETIME_MS,
  COMET_SPARKLE_RADIUS_RATIO,
  COMET_SPARKLE_SPEED_MAX_PX_S,
  COMET_SPARKLE_SPEED_MIN_PX_S,
  HIGHWAY_DIRECTION_FONT,
  HIGHWAY_GRID_FONT,
  HIGHWAY_GRID_LINE_WIDTH_PX,
  HIGHWAY_MAX_MIDI,
  HIGHWAY_MIN_MIDI,
  HIGHWAY_PEN_UP_GAP_MS,
  HIGHWAY_TRACE_CAPACITY,
  HIGHWAY_TRACE_SAMPLE_MS,
  HIGHWAY_TRACE_WIDTH_PX,
  HIGHWAY_VERTICAL_PADDING_PX,
  ECHO_TARGET_BAR_HEIGHT_RATIO,
  ECHO_TARGET_BAR_RADIUS_PX,
  ECHO_TARGET_BAR_WIDTH_PX,
  MELODY_BAR_ACTIVE_GLOW_PX,
  MELODY_BAR_HEIGHT_RATIO,
  MELODY_BAR_PASSED_ALPHA,
  MELODY_BAR_RADIUS_PX,
  MELODY_BAR_UPCOMING_ALPHA,
  MELODY_LYRIC_ACTIVE_ALPHA,
  MELODY_LYRIC_ACTIVE_FONT,
  MELODY_LYRIC_FONT,
  MELODY_LYRIC_OFFSET_PX,
  MELODY_LYRIC_PASSED_ALPHA,
  MELODY_LYRIC_UPCOMING_ALPHA,
  NOW_X_FRAC,
  CUSTOM_SONG_MAX_NOTES,
  OCTAVE_INDICATOR_BORDER_PX,
  OCTAVE_INDICATOR_ECHO_TOP_PX,
  OCTAVE_INDICATOR_FONT,
  OCTAVE_INDICATOR_HEIGHT_PX,
  OCTAVE_INDICATOR_RADIUS_PX,
  OCTAVE_INDICATOR_RIGHT_PX,
  OCTAVE_INDICATOR_TOP_PX,
  OCTAVE_INDICATOR_WIDTH_PX,
  PX_PER_SEC,
  TRACE_SECONDS,
} from "../config";
import { getGameTimeMs } from "../engine/clock";
import { getRuntimeSnapshot, type EchoRuntimeSnapshot, type MelodyRuntimeSnapshot, type RuntimeSnapshot } from "../engine/runtime";
import {
  appendTrace,
  createTraceRing,
  isTraceSegment,
  midiToHighwayY,
  oldestTraceIndex,
  timeToHighwayX,
  type HighwayBounds,
} from "./geometry";
import { highwayBoundsForRange } from "./geometry";
import { noteName, type NoteStyle } from "../pitch/math";

/** The non-React owner of one crisp, pause-aware pitch highway canvas. */
export class HighwayRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly trace = createTraceRing(HIGHWAY_TRACE_CAPACITY);
  private readonly sparkleX = new Float32Array(COMET_SPARKLE_COUNT);
  private readonly sparkleY = new Float32Array(COMET_SPARKLE_COUNT);
  private readonly sparkleVX = new Float32Array(COMET_SPARKLE_COUNT);
  private readonly sparkleVY = new Float32Array(COMET_SPARKLE_COUNT);
  private readonly sparkleDirectionX = new Float32Array(COMET_SPARKLE_COUNT);
  private readonly sparkleDirectionY = new Float32Array(COMET_SPARKLE_COUNT);
  private readonly sparkleSpeed = new Float32Array(COMET_SPARKLE_COUNT);
  private readonly sparkleBorn = new Float64Array(COMET_SPARKLE_COUNT);
  private readonly sparkleActive = new Uint8Array(COMET_SPARKLE_COUNT);
  private width = 0;
  private height = 0;
  private nowX = 0;
  private bounds: HighwayBounds = {
    minMidi: HIGHWAY_MIN_MIDI,
    maxMidi: HIGHWAY_MAX_MIDI,
    top: HIGHWAY_VERTICAL_PADDING_PX,
    bottom: HIGHWAY_VERTICAL_PADDING_PX,
  };
  private running = false;
  private frameId = 0;
  private previousGameTimeMs: number | null = null;
  private lastTraceSampleMs = -Infinity;
  private holdAnchor: number | null = null;
  private holdStartedMs = 0;
  private sparkledThisHold = false;
  private resizeObserver: ResizeObserver | null = null;
  private labels: string[] = [];
  private melodyRangeToken = -1;
  private usingMelodyBounds = false;
  private singerMinMidi = 60;
  private singerMaxMidi = 72;
  private noteStyle: NoteStyle = "letters";
  private readonly lyricWidth = new Float32Array(CUSTOM_SONG_MAX_NOTES);
  private readonly lyricActiveWidth = new Float32Array(CUSTOM_SONG_MAX_NOTES);

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly readRuntime: () => Readonly<RuntimeSnapshot> = getRuntimeSnapshot,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Pitch highway needs a 2D canvas");
    this.ctx = ctx;
    const speedRange = COMET_SPARKLE_SPEED_MAX_PX_S - COMET_SPARKLE_SPEED_MIN_PX_S;
    for (let i = 0; i < COMET_SPARKLE_COUNT; i++) {
      const angle = (Math.PI * 2 * i) / COMET_SPARKLE_COUNT;
      this.sparkleDirectionX[i] = Math.cos(angle);
      this.sparkleDirectionY[i] = Math.sin(angle);
      this.sparkleSpeed[i] = COMET_SPARKLE_SPEED_MIN_PX_S + speedRange * ((i + 0.5) / COMET_SPARKLE_COUNT);
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.resize();
    this.resizeObserver ??= new ResizeObserver(this.resize);
    this.resizeObserver.observe(this.canvas);
    window.addEventListener("resize", this.resize);
    window.addEventListener("orientationchange", this.resize);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.frameId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.frameId);
    this.frameId = 0;
    this.previousGameTimeMs = null;
  }

  resize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, CANVAS_MAX_DPR);
    const pixelWidth = Math.round(rect.width * dpr);
    const pixelHeight = Math.round(rect.height * dpr);
    if (this.canvas.width !== pixelWidth) this.canvas.width = pixelWidth;
    if (this.canvas.height !== pixelHeight) this.canvas.height = pixelHeight;
    this.width = rect.width;
    this.height = rect.height;
    this.nowX = this.width * NOW_X_FRAC;
    this.applySingerBounds();
    // The next frame must restore the melody's exercise-specific range after
    // this default reset (for example after a device rotation).
    this.usingMelodyBounds = false;
    this.melodyRangeToken = -1;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  setSingerRange(minMidi: number, maxMidi: number): void {
    this.singerMinMidi = minMidi;
    this.singerMaxMidi = maxMidi;
    if (!this.usingMelodyBounds) this.applySingerBounds();
  }

  setNoteStyle(noteStyle: NoteStyle): void {
    if (this.noteStyle === noteStyle) return;
    this.noteStyle = noteStyle;
    this.applyBounds(this.bounds.minMidi, this.bounds.maxMidi);
  }

  destroy(): void {
    this.stop();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("orientationchange", this.resize);
    document.removeEventListener("visibilitychange", this.onVisibility);
  }

  private onVisibility = (): void => {
    this.previousGameTimeMs = null;
  };

  private frame = (): void => {
    if (!this.running) return;
    const gameTimeMs = getGameTimeMs();
    const dtMs = this.previousGameTimeMs == null ? 0 : Math.max(0, gameTimeMs - this.previousGameTimeMs);
    this.previousGameTimeMs = gameTimeMs;
    const snapshot = this.readRuntime();
    this.updateBoundsForRuntime(snapshot.melody);
    this.recordTrace(gameTimeMs, snapshot);
    this.draw(gameTimeMs, dtMs, snapshot);
    this.frameId = requestAnimationFrame(this.frame);
  };

  private recordTrace(nowMs: number, snapshot: Readonly<RuntimeSnapshot>): void {
    if (nowMs - this.lastTraceSampleMs < HIGHWAY_TRACE_SAMPLE_MS) return;
    this.lastTraceSampleMs = nowMs;
    const midi = this.traceMidi(snapshot);
    const voiced = snapshot.raw != null && midi != null;
    appendTrace(this.trace, nowMs, midi ?? 0, voiced);
  }

  private draw(nowMs: number, dtMs: number, snapshot: Readonly<RuntimeSnapshot>): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, this.width, this.height);
    this.drawGrid();
    if (snapshot.melody.active) this.drawMelodyBars(snapshot.melody);
    else this.drawTargetBar(snapshot.echo);
    this.drawTrace(nowMs);
    this.drawNowMarker();
    this.updateHold(nowMs, snapshot);
    this.drawComet(snapshot);
    this.updateAndDrawSparkles(nowMs, dtMs);
    this.drawRawNoteIndicator(snapshot);
  }

  private drawGrid(): void {
    const ctx = this.ctx;
    ctx.lineWidth = HIGHWAY_GRID_LINE_WIDTH_PX;
    ctx.font = HIGHWAY_GRID_FONT;
    ctx.textBaseline = "middle";
    for (let midi = this.bounds.minMidi; midi <= this.bounds.maxMidi; midi++) {
      const y = midiToHighwayY(midi, this.bounds);
      const isC = midi % 12 === 0;
      ctx.strokeStyle = isC ? COLORS.gridC : COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
      const label = this.labels[midi];
      if (label) {
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(label, HIGHWAY_VERTICAL_PADDING_PX, y);
      }
    }
  }

  private drawNowMarker(): void {
    const ctx = this.ctx;
    ctx.strokeStyle = COLORS.accent;
    ctx.beginPath();
    ctx.moveTo(this.nowX, 0);
    ctx.lineTo(this.nowX, this.height);
    ctx.stroke();
  }

  private drawTargetBar(echo: Readonly<EchoRuntimeSnapshot>): void {
    if (!echo.targetVisible || echo.targetMidi == null) return;
    const ctx = this.ctx;
    const width = ECHO_TARGET_BAR_WIDTH_PX;
    const laneHeight = Math.abs(midiToHighwayY(echo.targetMidi + 1, this.bounds) - midiToHighwayY(echo.targetMidi, this.bounds));
    const height = laneHeight * ECHO_TARGET_BAR_HEIGHT_RATIO;
    const x = this.nowX - width / 2;
    const y = midiToHighwayY(echo.targetMidi, this.bounds) - height / 2;
    ctx.fillStyle = COLORS.target;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, ECHO_TARGET_BAR_RADIUS_PX);
    ctx.fill();
    if (echo.holdProgress01 > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, ECHO_TARGET_BAR_RADIUS_PX);
      ctx.clip();
      ctx.fillStyle = COLORS.targetHit;
      ctx.fillRect(x, y, width * echo.holdProgress01, height);
      ctx.restore();
    }
    ctx.fillStyle = COLORS.text;
    ctx.font = HIGHWAY_GRID_FONT;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(echo.targetLabel, this.nowX, y + height / 2);
    ctx.textAlign = "start";
  }

  private drawTrace(nowMs: number): void {
    const ctx = this.ctx;
    const earliestMs = nowMs - TRACE_SECONDS * 1000;
    let index = oldestTraceIndex(this.trace);
    let previousIndex = -1;
    let hasPath = false;
    ctx.beginPath();
    for (let count = 0; count < this.trace.size; count++) {
      const timestamp = this.trace.timestamps[index];
      const midi = this.trace.midi[index];
      const voiced = this.trace.voiced[index] === 1 && timestamp >= earliestMs;
      const x = timeToHighwayX(this.nowX, nowMs, timestamp, PX_PER_SEC);
      const y = midiToHighwayY(midi, this.bounds);
      const connected =
        previousIndex >= 0 &&
        isTraceSegment(
          this.trace.timestamps[previousIndex],
          this.trace.midi[previousIndex],
          this.trace.voiced[previousIndex] === 1 && this.trace.timestamps[previousIndex] >= earliestMs,
          timestamp,
          midi,
          voiced,
          this.bounds,
          HIGHWAY_PEN_UP_GAP_MS,
        );
      if (!voiced || midi < this.bounds.minMidi || midi > this.bounds.maxMidi) {
        previousIndex = index;
        hasPath = false;
      } else if (connected && hasPath) {
        ctx.lineTo(x, y);
      } else {
        ctx.moveTo(x, y);
        hasPath = true;
      }
      previousIndex = index;
      index = (index + 1) % this.trace.timestamps.length;
    }
    ctx.strokeStyle = COLORS.trace;
    ctx.lineWidth = HIGHWAY_TRACE_WIDTH_PX;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  private updateHold(nowMs: number, snapshot: Readonly<RuntimeSnapshot>): void {
    const midi = snapshot.raw != null ? this.traceMidi(snapshot) : null;
    if (midi == null) {
      this.holdAnchor = null;
      this.sparkledThisHold = false;
      return;
    }
    if (this.holdAnchor == null || Math.abs(midi - this.holdAnchor) * 100 > COMET_HOLD_TOLERANCE_CENTS) {
      this.holdAnchor = midi;
      this.holdStartedMs = nowMs;
      this.sparkledThisHold = false;
      return;
    }
    if (!this.sparkledThisHold && nowMs - this.holdStartedMs >= COMET_HOLD_MS) {
      this.spawnSparkles(midiToHighwayY(midi, this.bounds, true), nowMs);
      this.sparkledThisHold = true;
    }
  }

  private drawComet(snapshot: Readonly<RuntimeSnapshot>): void {
    const midi = snapshot.raw != null ? this.traceMidi(snapshot) : null;
    if (midi == null) return;
    const y = midiToHighwayY(midi, this.bounds, true);
    const ctx = this.ctx;
    ctx.fillStyle = COLORS.trace;
    ctx.globalAlpha = COMET_GLOW_ALPHA;
    ctx.beginPath();
    ctx.arc(this.nowX, y, COMET_GLOW_RADIUS_PX, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLORS.glow;
    ctx.beginPath();
    ctx.arc(this.nowX, y, COMET_RADIUS_PX, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.text;
    ctx.beginPath();
    ctx.arc(
      this.nowX - COMET_RADIUS_PX * COMET_HIGHLIGHT_OFFSET_RATIO,
      y - COMET_RADIUS_PX * COMET_HIGHLIGHT_OFFSET_RATIO,
      COMET_RADIUS_PX * COMET_HIGHLIGHT_RADIUS_RATIO,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    if (midi > this.bounds.maxMidi || midi < this.bounds.minMidi) {
      ctx.fillStyle = COLORS.muted;
      ctx.font = HIGHWAY_DIRECTION_FONT;
      ctx.textAlign = "center";
      ctx.fillText(midi > this.bounds.maxMidi ? "⌃" : "⌄", this.nowX, y);
      ctx.textAlign = "start";
    }
  }

  private traceMidi(snapshot: Readonly<RuntimeSnapshot>): number | null {
    return snapshot.melody.active ? snapshot.melody.sungDisplayMidi : snapshot.echo.active ? snapshot.echo.sungDisplayMidi : snapshot.midi;
  }

  private applyBounds(minMidi: number, maxMidi: number): void {
    this.bounds = { minMidi, maxMidi, top: HIGHWAY_VERTICAL_PADDING_PX, bottom: this.height - HIGHWAY_VERTICAL_PADDING_PX };
    this.labels = [];
    for (let midi = minMidi; midi <= maxMidi; midi++) {
      if (midi % 12 === 0) this.labels[midi] = noteName(midi, this.noteStyle);
    }
  }

  private applySingerBounds(): void {
    const bounds = highwayBoundsForRange({ minMidi: this.singerMinMidi, maxMidi: this.singerMaxMidi });
    this.applyBounds(bounds.minMidi, bounds.maxMidi);
  }

  private updateBoundsForRuntime(melody: Readonly<MelodyRuntimeSnapshot>): void {
    if (melody.active) {
      if (!this.usingMelodyBounds || this.melodyRangeToken !== melody.rangeToken) {
        this.usingMelodyBounds = true;
        this.melodyRangeToken = melody.rangeToken;
        this.applyBounds(melody.minMidi, melody.maxMidi);
        this.measureMelodyLyrics(melody);
      }
    } else if (this.usingMelodyBounds) {
      this.usingMelodyBounds = false;
      this.applySingerBounds();
    }
  }

  private drawMelodyBars(melody: Readonly<MelodyRuntimeSnapshot>): void {
    const ctx = this.ctx;
    for (let i = 0; i < melody.barCount; i++) {
      const bar = melody.bars[i];
      const x = this.nowX + bar.startOffsetPx + melody.scrollOffsetPx;
      const width = bar.widthPx;
      const laneHeight = Math.abs(midiToHighwayY(bar.midi + 1, this.bounds) - midiToHighwayY(bar.midi, this.bounds));
      const height = laneHeight * MELODY_BAR_HEIGHT_RATIO;
      const y = midiToHighwayY(bar.midi, this.bounds) - height / 2;
      const barVisible = x + width >= 0 && x <= this.width;
      const lyricActive = bar.listenLit || bar.active;
      const lyricWidth = lyricActive ? this.lyricActiveWidth[i] : this.lyricWidth[i];
      const lyricCenter = x + width / 2;
      const lyricVisible = bar.lyric !== "" && lyricCenter + lyricWidth / 2 >= 0 && lyricCenter - lyricWidth / 2 <= this.width;
      if (!barVisible && !lyricVisible) continue;
      if (barVisible) {
        ctx.globalAlpha = bar.passed ? MELODY_BAR_PASSED_ALPHA : MELODY_BAR_UPCOMING_ALPHA;
        ctx.fillStyle = COLORS.target;
        ctx.beginPath();
        ctx.roundRect(x, y, width, height, MELODY_BAR_RADIUS_PX);
        ctx.fill();
        const fullListen = bar.listenLit ? 1 : 0;
        const fill = Math.min(1, Math.max(0, Math.max(bar.fill01, fullListen)));
        if (fill > 0) {
          if (bar.active) {
            ctx.shadowColor = COLORS.targetHit;
            ctx.shadowBlur = MELODY_BAR_ACTIVE_GLOW_PX;
          }
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(x, y, width, height, MELODY_BAR_RADIUS_PX);
          ctx.clip();
          ctx.fillStyle = bar.listenLit || bar.active || bar.medal === "gold" ? COLORS.targetHit : bar.medal === "silver" ? COLORS.targetSilver : COLORS.targetNeutralFill;
          ctx.fillRect(x, y, width * fill, height);
          ctx.restore();
          ctx.shadowBlur = 0;
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = COLORS.text;
        ctx.font = HIGHWAY_GRID_FONT;
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        ctx.fillText(bar.label, x + width / 2, y + height / 2);
        ctx.textAlign = "start";
      }
      if (!lyricVisible) continue;
      ctx.save();
      ctx.globalAlpha = lyricActive ? MELODY_LYRIC_ACTIVE_ALPHA : bar.lyricPassed ? MELODY_LYRIC_PASSED_ALPHA : MELODY_LYRIC_UPCOMING_ALPHA;
      ctx.fillStyle = lyricActive ? COLORS.glow : COLORS.muted;
      ctx.font = lyricActive ? MELODY_LYRIC_ACTIVE_FONT : MELODY_LYRIC_FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.shadowBlur = 0;
      ctx.fillText(bar.lyric, lyricCenter, y + height / 2 + MELODY_LYRIC_OFFSET_PX);
      ctx.restore();
    }
  }

  /** Text metrics only change when the runtime's exercise/style/speed token changes. */
  private measureMelodyLyrics(melody: Readonly<MelodyRuntimeSnapshot>): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = MELODY_LYRIC_FONT;
    for (let i = 0; i < melody.barCount; i++) this.lyricWidth[i] = melody.bars[i].lyric === "" ? 0 : ctx.measureText(melody.bars[i].lyric).width;
    ctx.font = MELODY_LYRIC_ACTIVE_FONT;
    for (let i = 0; i < melody.barCount; i++) this.lyricActiveWidth[i] = melody.bars[i].lyric === "" ? 0 : ctx.measureText(melody.bars[i].lyric).width;
    ctx.restore();
  }

  private drawRawNoteIndicator(snapshot: Readonly<RuntimeSnapshot>): void {
    const projection = snapshot.melody.active ? snapshot.melody : snapshot.echo.active ? snapshot.echo : null;
    if (projection == null || !projection.rawNoteVisible) return;
    const ctx = this.ctx;
    const x = this.width - OCTAVE_INDICATOR_RIGHT_PX - OCTAVE_INDICATOR_WIDTH_PX;
    const y = snapshot.melody.active ? OCTAVE_INDICATOR_TOP_PX : OCTAVE_INDICATOR_ECHO_TOP_PX;
    ctx.fillStyle = COLORS.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, OCTAVE_INDICATOR_WIDTH_PX, OCTAVE_INDICATOR_HEIGHT_PX, OCTAVE_INDICATOR_RADIUS_PX);
    ctx.fill();
    ctx.strokeStyle = COLORS.gridC;
    ctx.lineWidth = OCTAVE_INDICATOR_BORDER_PX;
    ctx.stroke();
    ctx.fillStyle = COLORS.muted;
    ctx.font = OCTAVE_INDICATOR_FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(projection.rawNoteLabel, x + OCTAVE_INDICATOR_WIDTH_PX / 2, y + OCTAVE_INDICATOR_HEIGHT_PX / 2);
    ctx.textAlign = "start";
  }

  private spawnSparkles(y: number, nowMs: number): void {
    for (let i = 0; i < COMET_SPARKLE_COUNT; i++) {
      this.sparkleX[i] = this.nowX;
      this.sparkleY[i] = y;
      this.sparkleVX[i] = this.sparkleDirectionX[i] * this.sparkleSpeed[i];
      this.sparkleVY[i] = this.sparkleDirectionY[i] * this.sparkleSpeed[i];
      this.sparkleBorn[i] = nowMs;
      this.sparkleActive[i] = 1;
    }
  }

  private updateAndDrawSparkles(nowMs: number, dtMs: number): void {
    const ctx = this.ctx;
    const dtSeconds = dtMs / 1000;
    for (let i = 0; i < COMET_SPARKLE_COUNT; i++) {
      if (this.sparkleActive[i] === 0) continue;
      const age = nowMs - this.sparkleBorn[i];
      if (age >= COMET_SPARKLE_LIFETIME_MS) {
        this.sparkleActive[i] = 0;
        continue;
      }
      this.sparkleX[i] += this.sparkleVX[i] * dtSeconds;
      this.sparkleY[i] += this.sparkleVY[i] * dtSeconds;
      ctx.globalAlpha = 1 - age / COMET_SPARKLE_LIFETIME_MS;
      ctx.fillStyle = COLORS.glow;
      ctx.beginPath();
      ctx.arc(this.sparkleX[i], this.sparkleY[i], COMET_RADIUS_PX * COMET_SPARKLE_RADIUS_RATIO, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
