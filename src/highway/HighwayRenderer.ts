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
  NOW_X_FRAC,
  PX_PER_SEC,
  TRACE_SECONDS,
} from "../config";
import { getGameTimeMs } from "../engine/clock";
import { getRuntimeSnapshot, type EchoRuntimeSnapshot, type RuntimeSnapshot } from "../engine/runtime";
import {
  appendTrace,
  createTraceRing,
  isTraceSegment,
  midiToHighwayY,
  oldestTraceIndex,
  timeToHighwayX,
  type HighwayBounds,
} from "./geometry";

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
    this.bounds = {
      minMidi: HIGHWAY_MIN_MIDI,
      maxMidi: HIGHWAY_MAX_MIDI,
      top: HIGHWAY_VERTICAL_PADDING_PX,
      bottom: this.height - HIGHWAY_VERTICAL_PADDING_PX,
    };
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.labels = [];
    for (let midi = HIGHWAY_MIN_MIDI; midi <= HIGHWAY_MAX_MIDI; midi++) {
      if (midi % 12 === 0) this.labels[midi] = `C${Math.floor(midi / 12) - 1}`;
    }
  };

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
    this.drawTargetBar(snapshot.echo);
    this.drawTrace(nowMs);
    this.drawNowMarker();
    this.updateHold(nowMs, snapshot);
    this.drawComet(snapshot);
    this.updateAndDrawSparkles(nowMs, dtMs);
  }

  private drawGrid(): void {
    const ctx = this.ctx;
    ctx.lineWidth = HIGHWAY_GRID_LINE_WIDTH_PX;
    ctx.font = HIGHWAY_GRID_FONT;
    ctx.textBaseline = "middle";
    for (let midi = HIGHWAY_MIN_MIDI; midi <= HIGHWAY_MAX_MIDI; midi++) {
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
      if (!voiced || midi < HIGHWAY_MIN_MIDI || midi > HIGHWAY_MAX_MIDI) {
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
    if (midi > HIGHWAY_MAX_MIDI || midi < HIGHWAY_MIN_MIDI) {
      ctx.fillStyle = COLORS.muted;
      ctx.font = HIGHWAY_DIRECTION_FONT;
      ctx.textAlign = "center";
      ctx.fillText(midi > HIGHWAY_MAX_MIDI ? "⌃" : "⌄", this.nowX, y);
      ctx.textAlign = "start";
    }
  }

  private traceMidi(snapshot: Readonly<RuntimeSnapshot>): number | null {
    return snapshot.echo.active ? snapshot.echo.sungDisplayMidi : snapshot.midi;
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
