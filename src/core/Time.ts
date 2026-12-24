type TickListener = (delta: number, elapsed: number) => void;

export class Time {
  elapsed = 0;
  delta = 0;
  paused = false;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private readonly listeners = new Set<TickListener>();
  private readonly tickBound: (timestamp: number) => void;

  constructor() {
    this.tickBound = this.tick.bind(this);
  }

  start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.tickBound);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  onTick(listener: TickListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private tick(timestamp: number): void {
    this.rafId = requestAnimationFrame(this.tickBound);

    // Clamp delta to prevent large jumps when returning to a backgrounded tab
    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    this.delta = Math.min(Math.max(rawDelta, 0), 0.05);

    if (!this.paused) {
      this.elapsed += this.delta;
    }

    for (const listener of this.listeners) {
      listener(this.paused ? 0 : this.delta, this.elapsed);
    }
  }

  dispose(): void {
    this.stop();
    this.listeners.clear();
  }
}
