import { DEFAULT_MAX_FRAME_DT, FIXED_SIM_DT } from './types';

export interface ClockAdvanceResult {
  stepsExecuted: number;
  clampedRawDt: number;
  alpha: number;
  simTime: number;
  tickCount: number;
}

export interface SimulationClockOptions {
  fixedDt?: number;
  maxFrameDt?: number;
  timeScale?: number;
  maxStepsPerFrame?: number;
}

/**
 * Stable fixed-timestep accumulator preserving the 1/60s simulation cadence
 * across arbitrary display refresh rates (30Hz, 60Hz, 120Hz, 144Hz).
 */
export class SimulationClock {
  public readonly fixedDt: number;
  public readonly maxFrameDt: number;
  public readonly maxStepsPerFrame: number;

  private accumulator = 0;
  private timeScale: number;
  private tickCount = 0;
  private simTime = 0;

  constructor(options: SimulationClockOptions = {}) {
    this.fixedDt = options.fixedDt ?? FIXED_SIM_DT;
    this.maxFrameDt = options.maxFrameDt ?? DEFAULT_MAX_FRAME_DT;
    this.maxStepsPerFrame = options.maxStepsPerFrame ?? 8;
    this.timeScale = options.timeScale ?? 1.0;

    if (!Number.isFinite(this.fixedDt) || this.fixedDt <= 0) {
      throw new Error(`Invalid fixedDt: ${String(this.fixedDt)}`);
    }
    if (!Number.isFinite(this.maxFrameDt) || this.maxFrameDt < this.fixedDt) {
      throw new Error(`Invalid maxFrameDt: ${String(this.maxFrameDt)}`);
    }
  }

  public getTimeScale(): number {
    return this.timeScale;
  }

  public setTimeScale(scale: number): void {
    if (!Number.isFinite(scale) || scale < 0) return;
    this.timeScale = Math.min(4, scale);
  }

  public getTickCount(): number {
    return this.tickCount;
  }

  public getSimTime(): number {
    return this.simTime;
  }

  public getAccumulator(): number {
    return this.accumulator;
  }

  public getInterpolationAlpha(): number {
    return Math.max(0, Math.min(1, this.accumulator / this.fixedDt));
  }

  /**
   * Advances the accumulator with raw frame elapsed seconds and executes
   * deterministic fixed-step updates via stepCallback.
   */
  public advance(rawDtSeconds: number, stepCallback: (dt: number, tick: number) => void): ClockAdvanceResult {
    const safeRawDt = Number.isFinite(rawDtSeconds) && rawDtSeconds > 0 ? rawDtSeconds : 0;
    const clampedRawDt = Math.min(safeRawDt, this.maxFrameDt);
    this.accumulator += clampedRawDt * this.timeScale;

    let stepsExecuted = 0;
    while (this.accumulator >= this.fixedDt - 1e-9 && stepsExecuted < this.maxStepsPerFrame) {
      this.accumulator = Math.max(0, this.accumulator - this.fixedDt);
      this.tickCount += 1;
      this.simTime += this.fixedDt;
      stepCallback(this.fixedDt, this.tickCount);
      stepsExecuted += 1;
    }

    // Prevent runaway backlog if a frame exceeds maxStepsPerFrame
    if (stepsExecuted >= this.maxStepsPerFrame && this.accumulator >= this.fixedDt) {
      this.accumulator = this.accumulator % this.fixedDt;
    }

    return {
      stepsExecuted,
      clampedRawDt,
      alpha: this.getInterpolationAlpha(),
      simTime: this.simTime,
      tickCount: this.tickCount,
    };
  }

  /** Executes exactly one fixed timestep (ideal for deterministic unit tests). */
  public stepOnce(stepCallback: (dt: number, tick: number) => void): number {
    this.tickCount += 1;
    this.simTime += this.fixedDt;
    stepCallback(this.fixedDt, this.tickCount);
    return this.tickCount;
  }

  public reset(): void {
    this.accumulator = 0;
    this.tickCount = 0;
    this.simTime = 0;
  }
}
