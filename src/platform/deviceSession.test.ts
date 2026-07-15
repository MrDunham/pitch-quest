import { describe, expect, it } from "vitest";
import { DeviceSession } from "./deviceSession";

type State = "running" | "suspended" | "closed";

class FakeContext {
  state: State;
  resumes = 0;
  rejectResume = false;
  private readonly listeners = new Set<() => void>();

  constructor(state: State = "running") { this.state = state; }

  addEventListener(_type: string, listener: EventListenerOrEventListenerObject): void {
    this.listeners.add(listener as unknown as () => void);
  }
  removeEventListener(_type: string, listener: EventListenerOrEventListenerObject): void {
    this.listeners.delete(listener as unknown as () => void);
  }
  async resume(): Promise<void> {
    this.resumes++;
    if (this.rejectResume) throw new Error("denied");
    this.setState("running");
  }
  setState(state: State): void {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
  get listenerCount(): number { return this.listeners.size; }
}

class FakeDocument {
  visibilityState = "visible";
  private readonly listeners = new Set<() => void>();

  addEventListener(_type: "visibilitychange", listener: () => void): void { this.listeners.add(listener); }
  removeEventListener(_type: "visibilitychange", listener: () => void): void { this.listeners.delete(listener); }
  changeVisibility(visibilityState: string): void {
    this.visibilityState = visibilityState;
    for (const listener of this.listeners) listener();
  }
  get listenerCount(): number { return this.listeners.size; }
}

class FakeSentinel {
  released = false;
  releaseCalls = 0;
  private readonly listeners = new Set<() => void>();

  async release(): Promise<void> { this.released = true; this.releaseCalls++; }
  addEventListener(_type: "release", listener: () => void): void { this.listeners.add(listener); }
  removeEventListener(_type: "release", listener: () => void): void { this.listeners.delete(listener); }
  releaseExternally(): void { for (const listener of this.listeners) listener(); }
  get listenerCount(): number { return this.listeners.size; }
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((nextResolve, nextReject) => { resolve = nextResolve; reject = nextReject; });
  return { promise, resolve, reject };
}

async function settled(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

function setup() {
  const documentRef = new FakeDocument();
  const requests: Array<ReturnType<typeof deferred<FakeSentinel>>> = [];
  const session = new DeviceSession(documentRef, {
    wakeLock: { request: () => {
      const next = deferred<FakeSentinel>();
      requests.push(next);
      return next.promise;
    } },
  });
  return { documentRef, requests, session };
}

describe("DeviceSession", () => {
  it("marks an already-running source suspension interrupted and resumes it", async () => {
    const { session } = setup();
    const source = new FakeContext();
    session.registerContext(source, "source");
    session.start();
    source.setState("suspended");
    expect(session.snapshot).toEqual({ active: true, interrupted: true });

    expect(await session.resume()).toBe(true);
    expect(source.resumes).toBe(1);
    expect(session.snapshot).toEqual({ active: true, interrupted: false });
  });

  it("continues when an optional tone context rejects resuming", async () => {
    const { session } = setup();
    const source = new FakeContext("suspended");
    const tone = new FakeContext("suspended");
    tone.rejectResume = true;
    session.registerContext(source, "source");
    session.registerContext(tone, "tone");
    session.start();

    expect(await session.resume()).toBe(true);
    expect(source.state).toBe("running");
    expect(tone.resumes).toBe(1);
  });

  it("releases Wake Lock when hidden without opening the interruption overlay", async () => {
    const { documentRef, requests, session } = setup();
    session.registerContext(new FakeContext(), "source");
    session.start();
    const sentinel = new FakeSentinel();
    requests[0].resolve(sentinel);
    await settled();

    documentRef.changeVisibility("hidden");
    await settled();
    expect(sentinel.releaseCalls).toBe(1);
    expect(session.snapshot).toEqual({ active: true, interrupted: false });
  });

  it("releases stale Wake Lock requests and replaces them for the current generation", async () => {
    const { requests, session } = setup();
    session.registerContext(new FakeContext(), "source");
    session.start();
    const oldRequest = requests[0];
    session.stop();
    session.start();
    const stale = new FakeSentinel();
    oldRequest.resolve(stale);
    await settled();

    expect(stale.releaseCalls).toBe(1);
    expect(requests).toHaveLength(2);
    const current = new FakeSentinel();
    requests[1].resolve(current);
    await settled();
    expect(current.listenerCount).toBe(1);
  });

  it("reacquires Wake Lock after its sentinel is released", async () => {
    const { requests, session } = setup();
    session.registerContext(new FakeContext(), "source");
    session.start();
    const first = new FakeSentinel();
    requests[0].resolve(first);
    await settled();
    first.releaseExternally();
    expect(requests).toHaveLength(2);
  });

  it("handles repeated suspension and resume cycles", async () => {
    const { session } = setup();
    const source = new FakeContext();
    session.registerContext(source, "source");
    session.start();
    for (let cycle = 0; cycle < 2; cycle++) {
      source.setState("suspended");
      expect(session.snapshot.interrupted).toBe(true);
      expect(await session.resume()).toBe(true);
      expect(session.snapshot.interrupted).toBe(false);
    }
  });

  it("makes stop and dispose safe to repeat and cleans up listeners and subscribers", () => {
    const { documentRef, session } = setup();
    const source = new FakeContext();
    const unsubscribeContext = session.registerContext(source, "source");
    let notifications = 0;
    const unsubscribe = session.subscribe(() => { notifications++; });
    session.start();
    unsubscribe();
    session.stop();
    session.stop();
    expect(notifications).toBe(1);

    unsubscribeContext();
    expect(source.listenerCount).toBe(0);
    session.dispose();
    session.dispose();
    expect(documentRef.listenerCount).toBe(0);
    expect(source.listenerCount).toBe(0);
  });
});
