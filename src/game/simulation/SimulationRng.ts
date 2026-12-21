import type { SimulationRng } from './types';

/**
 * Deterministic Mulberry32 PRNG for reproducible football simulations and unit tests.
 * Replaces ad-hoc Math.random() calls inside the new simulation pipeline.
 */
export class DeterministicRng implements SimulationRng {
  private readonly initialSeed: number;
  private state: number;

  constructor(seed = 20260401) {
    this.initialSeed = seed >>> 0;
    this.state = this.initialSeed;
  }

  public next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  public int(minInclusive: number, maxInclusive: number): number {
    const lo = Math.ceil(Math.min(minInclusive, maxInclusive));
    const hi = Math.floor(Math.max(minInclusive, maxInclusive));
    if (hi <= lo) return lo;
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  public chance(probability: number): boolean {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return this.next() < probability;
  }

  public signed(): number {
    return this.next() * 2 - 1;
  }

  public getSeed(): number {
    return this.initialSeed;
  }

  public getState(): number {
    return this.state >>> 0;
  }

  public reset(seed?: number): void {
    this.state = (seed === undefined ? this.initialSeed : seed) >>> 0;
  }
}
