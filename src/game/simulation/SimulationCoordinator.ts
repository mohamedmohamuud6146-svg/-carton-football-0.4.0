import type { ClockAdvanceResult, SimulationClockOptions } from './SimulationClock';
import { SimulationClock } from './SimulationClock';
import { GameplayContext } from './GameplayContext';
import {
  SIMULATION_PIPELINE_ORDER,
  type GameplayEvent,
  type ISimulationSystem,
  type SimulationConfig,
  type SimulationStepMetrics,
  type SimulationSystemId,
  type SystemTimingMetric,
} from './types';

export type GameplayEventListener = (events: readonly GameplayEvent[]) => void;

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

/**
 * Orchestrates the modular football simulation pipeline in explicit deterministic order.
 * Allows individual systems to be enabled/toggled safely during phased cutover from
 * the legacy FootballEngine monolith.
 */
export class SimulationCoordinator {
  public readonly context: GameplayContext;
  public readonly clock: SimulationClock;

  private readonly systemsById = new Map<SimulationSystemId, ISimulationSystem>();
  private readonly enabledIds = new Set<SimulationSystemId>();
  private readonly listeners = new Set<GameplayEventListener>();
  private orderedSystems: ISimulationSystem[] = [];
  private lastMetrics: SimulationStepMetrics | null = null;

  constructor(
    config: SimulationConfig,
    systems: ISimulationSystem[] = [],
    clockOptions?: SimulationClockOptions,
  ) {
    this.context = new GameplayContext(config);
    this.clock = new SimulationClock(clockOptions);
    for (const sys of systems) {
      this.registerSystem(sys, true);
    }
  }

  public registerSystem(system: ISimulationSystem, enabled = true): void {
    this.systemsById.set(system.id, system);
    if (enabled) {
      this.enabledIds.add(system.id);
    } else {
      this.enabledIds.delete(system.id);
    }
    this.rebuildOrder();
  }

  public setSystemEnabled(id: SimulationSystemId, enabled: boolean): boolean {
    if (!this.systemsById.has(id)) return false;
    if (enabled) {
      this.enabledIds.add(id);
    } else {
      this.enabledIds.delete(id);
    }
    return true;
  }

  public isSystemEnabled(id: SimulationSystemId): boolean {
    return this.systemsById.has(id) && this.enabledIds.has(id);
  }

  public getRegisteredSystemIds(): SimulationSystemId[] {
    return this.orderedSystems.map((s) => s.id);
  }

  public getSystem(id: SimulationSystemId): ISimulationSystem | undefined {
    return this.systemsById.get(id);
  }

  public subscribeEvents(listener: GameplayEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getLastMetrics(): SimulationStepMetrics | null {
    return this.lastMetrics;
  }

  /**
   * Advances the simulation via fixed-timestep accumulation for render loops.
   */
  public advanceFrame(rawDtSeconds: number): ClockAdvanceResult {
    if (this.context.paused) {
      return {
        stepsExecuted: 0,
        clampedRawDt: 0,
        alpha: this.clock.getInterpolationAlpha(),
        simTime: this.clock.getSimTime(),
        tickCount: this.clock.getTickCount(),
      };
    }
    return this.clock.advance(rawDtSeconds, (dt, tick) => {
      this.executeTick(dt, tick);
    });
  }

  /**
   * Executes exactly one deterministic fixed-timestep simulation tick (for tests & headless runs).
   */
  public stepFixed(): SimulationStepMetrics {
    const tick = this.clock.stepOnce((dt, currentTick) => {
      this.executeTick(dt, currentTick);
    });
    if (!this.lastMetrics) {
      return {
        tick,
        fixedDt: this.clock.fixedDt,
        totalDurationMs: 0,
        activeSystemCount: 0,
        systems: [],
        emittedEventCount: 0,
      };
    }
    return this.lastMetrics;
  }

  public reset(): void {
    this.clock.reset();
    this.context.resetMatchState();
    for (const sys of this.orderedSystems) {
      sys.reset?.(this.context);
    }
    this.lastMetrics = null;
  }

  private rebuildOrder(): void {
    const rankMap = new Map<SimulationSystemId, number>();
    SIMULATION_PIPELINE_ORDER.forEach((id, idx) => {
      rankMap.set(id, idx);
    });
    this.orderedSystems = Array.from(this.systemsById.values()).sort((a, b) => {
      const rankA = rankMap.get(a.id) ?? a.order;
      const rankB = rankMap.get(b.id) ?? b.order;
      if (rankA !== rankB) return rankA - rankB;
      return a.order - b.order;
    });
  }

  private executeTick(dt: number, tick: number): void {
    const stepStart = nowMs();
    this.context.tick = tick;
    this.context.simTime = this.clock.getSimTime();

    const systemMetrics: SystemTimingMetric[] = [];
    let activeCount = 0;

    for (const sys of this.orderedSystems) {
      const enabled = this.enabledIds.has(sys.id);
      if (!enabled) {
        systemMetrics.push({ systemId: sys.id, durationMs: 0, enabled: false });
        continue;
      }
      activeCount += 1;
      const t0 = nowMs();
      sys.update(this.context, dt);
      const t1 = nowMs();
      systemMetrics.push({
        systemId: sys.id,
        durationMs: Math.max(0, t1 - t0),
        enabled: true,
      });
    }

    const events = this.context.drainEvents();
    if (events.length > 0) {
      for (const listener of this.listeners) {
        listener(events);
      }
    }

    const stepEnd = nowMs();
    this.lastMetrics = {
      tick,
      fixedDt: dt,
      totalDurationMs: Math.max(0, stepEnd - stepStart),
      activeSystemCount: activeCount,
      systems: systemMetrics,
      emittedEventCount: events.length,
    };
  }
}
