import type { PcGraphicsProfile, PcRuntimeTelemetry } from '../types/game';

interface PerformanceWithMemory extends Performance {
  memory?: {
    usedJSHeapSize: number;
    jsHeapSizeLimit: number;
  };
}

/**
 * Real-time PC Performance, Frame-Time & Hardware Telemetry Monitor.
 * Computes rolling p50/p95 frame times, dropped frame counts, heap MB,
 * and adaptive downgrade checks so "ULTRA" never locks weak GPUs at low FPS.
 */
export class PcPerformanceMonitor {
  private readonly frameTimes: number[] = [];
  private readonly maxWindow = 120;
  private droppedFrames = 0;
  private lastPixelRatio = 1;
  private activeProfile: PcGraphicsProfile = 'HIGH';

  public setState(profile: PcGraphicsProfile, pixelRatio: number): void {
    this.activeProfile = profile;
    this.lastPixelRatio = pixelRatio;
  }

  public recordFrame(dtSeconds: number): void {
    const ms = Math.max(1, Math.min(250, dtSeconds * 1000));
    this.frameTimes.push(ms);
    if (this.frameTimes.length > this.maxWindow) {
      this.frameTimes.shift();
    }
    if (ms > 33.5) {
      this.droppedFrames++;
    }
  }

  public getTelemetry(): PcRuntimeTelemetry {
    const n = this.frameTimes.length;
    if (n === 0) {
      return {
        fps: 60,
        avgFrameTimeMs: 16.7,
        p95FrameTimeMs: 16.7,
        droppedFrames: 0,
        heapMb: this.readHeapMb(),
        pixelRatio: this.lastPixelRatio,
        profile: this.activeProfile,
      };
    }

    let sum = 0;
    for (let i = 0; i < n; i++) sum += this.frameTimes[i];
    const avg = sum / n;
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    const p95Idx = Math.min(n - 1, Math.floor(n * 0.95));
    const p95 = sorted[p95Idx];
    const fps = Math.max(1, Math.min(240, Math.round(1000 / Math.max(4, avg))));

    return {
      fps,
      avgFrameTimeMs: Number(avg.toFixed(1)),
      p95FrameTimeMs: Number(p95.toFixed(1)),
      droppedFrames: this.droppedFrames,
      heapMb: this.readHeapMb(),
      pixelRatio: Number(this.lastPixelRatio.toFixed(2)),
      profile: this.activeProfile,
    };
  }

  /**
   * Returns a safer lower profile when sustained p95 frame time exceeds budget.
   */
  public recommendAdaptiveProfile(targetFps: number): PcGraphicsProfile | null {
    if (this.frameTimes.length < 45) return null;
    const t = this.getTelemetry();
    const budgetMs = targetFps >= 120 ? 12.5 : 24.5;
    if (t.p95FrameTimeMs <= budgetMs) return null;
    if (this.activeProfile === 'ULTRA') return 'HIGH';
    if (this.activeProfile === 'HIGH') return 'MEDIUM';
    if (this.activeProfile === 'MEDIUM') return 'LOW';
    return null;
  }

  public reset(): void {
    this.frameTimes.length = 0;
    this.droppedFrames = 0;
  }

  private readHeapMb(): number {
    if (typeof performance === 'undefined') return 0;
    const mem = (performance as PerformanceWithMemory).memory;
    if (!mem || !mem.usedJSHeapSize) return 0;
    return Math.round(mem.usedJSHeapSize / (1024 * 1024));
  }
}
