import { SimulationCoordinator } from './SimulationCoordinator';
import { createDefaultSimulationSystems } from './systems';
import type {
  GameplayEvent,
  NormalizedPlayerCommand,
  PlayerSimulationState,
  SimulationConfig,
  SimulationStepMetrics,
  Vec3State,
} from './types';

export interface PlayerRenderSnapshot {
  id: string;
  team: 'home' | 'away';
  position: Vec3State;
  velocity: Vec3State;
  yaw: number;
  speed: number;
  stamina: number;
  balance: number;
  gait: string;
  animationState: string;
  animationPhase: number;
  activeSkill: string;
  sentOff: boolean;
}

export interface MatchFrameSnapshot {
  tick: number;
  simTime: number;
  interpolationAlpha: number;
  ballPosition: Vec3State;
  ballVelocity: Vec3State;
  ballSpin: Vec3State;
  possessionState: string;
  ownerId: string | null;
  players: PlayerRenderSnapshot[];
  events: GameplayEvent[];
  metrics: SimulationStepMetrics | null;
}

/**
 * Phase 9 — EngineBridge
 * Safe, non-invasive adapter exposing the 13-system decoupled SimulationCoordinator
 * as read-only interpolated snapshots for rendering (Three.js / native clients) and HUD,
 * while accepting normalized commands without coupling simulation logic to UI or scene graphs.
 */
export class EngineBridge {
  public readonly coordinator: SimulationCoordinator;
  private capturedEvents: GameplayEvent[] = [];

  constructor(config: SimulationConfig, initialPlayers: PlayerSimulationState[] = []) {
    this.coordinator = new SimulationCoordinator(config, createDefaultSimulationSystems());
    if (initialPlayers.length > 0) {
      this.coordinator.context.setPlayers(initialPlayers);
    }
    this.coordinator.subscribeEvents((batch) => {
      this.capturedEvents.push(...batch);
    });
  }

  public submitCommand(command: NormalizedPlayerCommand): void {
    this.coordinator.context.setCommand(command);
  }

  public advanceFrame(rawDtSeconds: number): MatchFrameSnapshot {
    const res = this.coordinator.advanceFrame(rawDtSeconds);
    return this.buildSnapshot(res.alpha);
  }

  public stepFixed(): MatchFrameSnapshot {
    this.coordinator.stepFixed();
    return this.buildSnapshot(0);
  }

  public setSystemEnabled(id: Parameters<SimulationCoordinator['setSystemEnabled']>[0], enabled: boolean): boolean {
    return this.coordinator.setSystemEnabled(id, enabled);
  }

  private buildSnapshot(alpha: number): MatchFrameSnapshot {
    const ctx = this.coordinator.context;
    const events = this.capturedEvents.splice(0, this.capturedEvents.length);
    return {
      tick: ctx.tick,
      simTime: ctx.simTime,
      interpolationAlpha: alpha,
      ballPosition: { ...ctx.ball.position },
      ballVelocity: { ...ctx.ball.velocity },
      ballSpin: { ...ctx.ball.visualSpin },
      possessionState: ctx.ball.possessionState,
      ownerId: ctx.ball.ownerId,
      players: ctx.players.map((p) => ({
        id: p.id,
        team: p.team,
        position: { ...p.position },
        velocity: { ...p.velocity },
        yaw: p.yaw,
        speed: p.speed,
        stamina: p.stamina,
        balance: p.balance,
        gait: p.gait,
        animationState: p.animationState,
        animationPhase: p.animationPhase,
        activeSkill: p.activeSkill,
        sentOff: p.sentOff,
      })),
      events,
      metrics: this.coordinator.getLastMetrics(),
    };
  }
}
