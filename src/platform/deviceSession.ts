export type ContextRole = "source" | "tone";

type ContextLike = Pick<AudioContext, "state" | "resume" | "addEventListener" | "removeEventListener">;

interface WakeLockSentinelLike {
  released?: boolean;
  release(): Promise<void>;
  addEventListener(type: "release", listener: () => void): void;
  removeEventListener?(type: "release", listener: () => void): void;
}

interface DeviceSessionDocument {
  visibilityState?: string;
  addEventListener(type: "visibilitychange", listener: () => void): void;
  removeEventListener(type: "visibilitychange", listener: () => void): void;
}

interface DeviceSessionNavigator {
  wakeLock?: { request(type: "screen"): Promise<WakeLockSentinelLike> };
}

export interface DeviceSessionSnapshot {
  readonly active: boolean;
  readonly interrupted: boolean;
}

interface ContextEntry {
  role: ContextRole;
  hasRun: boolean;
  onStateChange: () => void;
}

/**
 * Owns device-level behavior for a live pitch source. It deliberately does
 * not use document.hidden to decide whether singing was interrupted: embedded
 * browsers can report it while still rendering. AudioContext state is the
 * authoritative signal for the resume prompt.
 */
export class DeviceSession {
  private readonly contexts = new Map<ContextLike, ContextEntry>();
  private readonly listeners = new Set<() => void>();
  private active = false;
  private interrupted = false;
  private wakeLock: WakeLockSentinelLike | null = null;
  private wakeRequestPending = false;
  private generation = 0;

  constructor(
    private readonly documentRef: DeviceSessionDocument | undefined = typeof document === "undefined" ? undefined : document,
    private readonly navigatorRef: DeviceSessionNavigator | undefined = typeof navigator === "undefined" ? undefined : navigator,
  ) {
    this.documentRef?.addEventListener("visibilitychange", this.onVisibilityChange);
  }

  get snapshot(): DeviceSessionSnapshot {
    return { active: this.active, interrupted: this.interrupted };
  }

  start(): void {
    this.active = true;
    this.requestWakeLock();
    this.notify();
  }

  stop(): void {
    this.generation++;
    this.active = false;
    this.interrupted = false;
    this.releaseWakeLock();
    this.notify();
  }

  registerContext(context: ContextLike, role: ContextRole): () => void {
    const existing = this.contexts.get(context);
    if (existing) return () => this.unregisterContext(context, existing);
    const entry: ContextEntry = {
      role,
      hasRun: context.state === "running",
      onStateChange: () => this.onContextStateChange(context),
    };
    this.contexts.set(context, entry);
    context.addEventListener("statechange", entry.onStateChange);
    return () => this.unregisterContext(context, entry);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Call only from a tap/click handler. Tone contexts are best-effort. */
  async resume(): Promise<boolean> {
    const entries = [...this.contexts.entries()];
    await Promise.all(entries.map(async ([context]) => {
      if (context.state === "closed") return;
      try {
        await context.resume();
      } catch {
        // A closed/denied optional context must not cause console noise.
      }
    }));
    if (!this.active) return false;
    for (const [context, entry] of this.contexts) {
      if (context.state === "running") entry.hasRun = true;
    }
    const sourcesRunning = this.sourcesRunning();
    if (!sourcesRunning) return false;
    this.interrupted = false;
    this.requestWakeLock();
    this.notify();
    return true;
  }

  dispose(): void {
    this.stop();
    this.documentRef?.removeEventListener("visibilitychange", this.onVisibilityChange);
    for (const [context, entry] of this.contexts) context.removeEventListener("statechange", entry.onStateChange);
    this.contexts.clear();
    this.listeners.clear();
  }

  private unregisterContext(context: ContextLike, entry: ContextEntry): void {
    if (this.contexts.get(context) !== entry) return;
    context.removeEventListener("statechange", entry.onStateChange);
    this.contexts.delete(context);
  }

  private onContextStateChange(context: ContextLike): void {
    const entry = this.contexts.get(context);
    if (!entry) return;
    if (context.state === "running") {
      entry.hasRun = true;
      return;
    }
    if (this.active && entry.role === "source" && entry.hasRun) this.markInterrupted();
  }

  private onVisibilityChange = (): void => {
    // Visibility only governs Wake Lock eligibility. It never opens the
    // singing overlay; AudioContext statechange is the reliable interruption
    // signal (see engine/clock.ts for the same embedded-webview concern).
    if (!this.isVisible()) {
      this.releaseWakeLock();
      return;
    }
    this.requestWakeLock();
  };

  private markInterrupted(): void {
    if (!this.interrupted) {
      this.interrupted = true;
      this.notify();
    }
    this.releaseWakeLock();
  }

  private isVisible(): boolean {
    return this.documentRef?.visibilityState !== "hidden";
  }

  private requestWakeLock(): void {
    if (!this.active || this.interrupted || !this.isVisible() || !this.sourcesRunning() || this.wakeLock || this.wakeRequestPending) return;
    const request = this.navigatorRef?.wakeLock?.request;
    if (!request) return;
    const generation = this.generation;
    this.wakeRequestPending = true;
    void request.call(this.navigatorRef?.wakeLock, "screen").then((sentinel) => {
      if (generation !== this.generation || !this.active || this.interrupted || !this.isVisible()) {
        void sentinel.release().catch(() => {});
        return;
      }
      this.wakeLock = sentinel;
      sentinel.addEventListener("release", this.onWakeLockRelease);
    }).catch(() => {
      // Wake Lock is an optional enhancement.
    }).finally(() => {
      // A stopped request may settle after a replacement source starts. Clear
      // the guard for that newer session and let it request exactly once.
      this.wakeRequestPending = false;
      if (generation !== this.generation) this.requestWakeLock();
    });
  }

  private onWakeLockRelease = (): void => {
    this.wakeLock = null;
    this.requestWakeLock();
  };

  private sourcesRunning(): boolean {
    return [...this.contexts].every(([context, entry]) => entry.role !== "source" || context.state === "running");
  }

  private releaseWakeLock(): void {
    const sentinel = this.wakeLock;
    this.wakeLock = null;
    if (!sentinel) return;
    sentinel.removeEventListener?.("release", this.onWakeLockRelease);
    void sentinel.release().catch(() => {});
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}

export const deviceSession = new DeviceSession();
