import {
  derivePlayerPhysicsProfile,
  stepCharacterLocomotion,
  type LocomotionState,
  type PlayerBiomechanicalProfile,
} from '../movementPhysics';
import type { MatchTempo } from '../../types/game';
import {
  SIMULATION_PIPELINE_ORDER,
  type ISimulationContext,
  type ISimulationSystem,
  type PlayerSimulationState,
  type SimulationSystemId,
} from './types';

const TEMPO_SPEED_MULT: Record<MatchTempo, number> = {
  SLOW: 0.90,
  BALANCED: 1.0,
  FAST: 1.09,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export interface MovementArchetypeTuning {
  turnRateMult: number;
  dribbleCarryMult: number;
  staminaEfficiency: number;
  jockeyStabilityMult: number;
  burstAccelMult: number;
}

/**
 * Differentiates physical movement feel by role & playing style so dribblers,
 * defenders, strikers, midfielders, and goalkeepers genuinely handle differently
 * beyond raw top speed.
 */
export function getMovementArchetypeTuning(player: PlayerSimulationState): MovementArchetypeTuning {
  const { style, position } = player.profile;
  if (player.isGK || position === 'GK') {
    return {
      turnRateMult: 0.94,
      dribbleCarryMult: 0.88,
      staminaEfficiency: 1.25,
      jockeyStabilityMult: 1.18,
      burstAccelMult: 0.96,
    };
  }
  if (style === 'PROLIFIC_WINGER' || style === 'PLAYMAKER' || style === 'HOLE_PLAYER') {
    return {
      turnRateMult: 1.12,
      dribbleCarryMult: 1.05,
      staminaEfficiency: 1.0,
      jockeyStabilityMult: 0.95,
      burstAccelMult: 1.08,
    };
  }
  if (style === 'DESTROYER' || style === 'BUILD_UP' || position === 'CB') {
    return {
      turnRateMult: 0.90,
      dribbleCarryMult: 0.92,
      staminaEfficiency: 1.02,
      jockeyStabilityMult: 1.14,
      burstAccelMult: 0.94,
    };
  }
  if (style === 'BOX_TO_BOX' || style === 'ANCHOR_MAN' || position === 'CDM' || position === 'CM') {
    return {
      turnRateMult: 1.02,
      dribbleCarryMult: 0.99,
      staminaEfficiency: 1.16,
      jockeyStabilityMult: 1.04,
      burstAccelMult: 1.0,
    };
  }
  if (style === 'GOAL_POACHER' || style === 'FOX_IN_BOX' || style === 'TARGET_MAN' || position === 'ST') {
    return {
      turnRateMult: 0.98,
      dribbleCarryMult: 0.97,
      staminaEfficiency: 0.98,
      jockeyStabilityMult: 0.98,
      burstAccelMult: style === 'TARGET_MAN' ? 0.93 : 1.07,
    };
  }
  return {
    turnRateMult: 1.0,
    dribbleCarryMult: 1.0,
    staminaEfficiency: 1.0,
    jockeyStabilityMult: 1.0,
    burstAccelMult: 1.0,
  };
}

/**
 * Applies archetype tuning on top of attribute-driven biomechanical profile.
 */
export function buildTunedPhysicsProfile(player: PlayerSimulationState): PlayerBiomechanicalProfile {
  const base = derivePlayerPhysicsProfile(player.profile, player.stamina);
  const arch = getMovementArchetypeTuning(player);
  const driNorm = clamp((player.profile.attrs.dri - 50) / 49, 0, 1);

  return {
    ...base,
    accelRate: base.accelRate * arch.burstAccelMult,
    turnRateLowSpeed: base.turnRateLowSpeed * arch.turnRateMult,
    turnRateHighSpeed: base.turnRateHighSpeed * arch.turnRateMult,
    touchTightness: clamp(base.touchTightness * arch.dribbleCarryMult, 0.35, 0.99),
    balanceStability: clamp(
      base.balanceStability * (0.94 + driNorm * 0.08) * (player.gait === 'JOCKEY' ? arch.jockeyStabilityMult : 1.0),
      0.3,
      0.99,
    ),
  };
}

export interface PlayerLeanSnapshot {
  pitch: number;
  bank: number;
}

/**
 * Phase 2 — PlayerMovementSystem
 * Executes attribute-driven acceleration, deceleration, 360° angular turning,
 * momentum/inertia, stamina drain & recovery, balance recovery, pitch boundary
 * clamping, and non-skating stride phase updates completely decoupled from Three.js.
 */
export class PlayerMovementSystem implements ISimulationSystem {
  public readonly id: SimulationSystemId = 'player_movement';
  public readonly order: number = SIMULATION_PIPELINE_ORDER.indexOf('player_movement');
  public readonly phaseTag = 'PHASE_2';
  public readonly implemented = true;

  private readonly locomotionStates = new Map<string, LocomotionState>();

  public getLocomotionState(playerId: string): LocomotionState | undefined {
    return this.locomotionStates.get(playerId);
  }

  public getLean(playerId: string): PlayerLeanSnapshot {
    const s = this.locomotionStates.get(playerId);
    return s ? { pitch: s.leanPitch, bank: s.leanBank } : { pitch: 0, bank: 0 };
  }

  public update(context: ISimulationContext, dt: number): void {
    const tempoMult = TEMPO_SPEED_MULT[context.tempo] ?? 1.0;
    const maxX = context.pitch.halfL + Math.min(2.8, context.pitch.runoffX * 0.5);
    const maxZ = context.pitch.halfW + Math.min(2.8, context.pitch.runoffZ * 0.5);

    for (const player of context.players) {
      if (player.sentOff) continue;

      // Tick down action / contact / recovery timers cleanly on fixed dt
      if (player.touchCooldown > 0) player.touchCooldown = Math.max(0, player.touchCooldown - dt);
      if (player.kickTimer > 0) player.kickTimer = Math.max(0, player.kickTimer - dt);
      if (player.slideTimer > 0) player.slideTimer = Math.max(0, player.slideTimer - dt);
      if (player.standingTackleTimer > 0) player.standingTackleTimer = Math.max(0, player.standingTackleTimer - dt);
      if (player.skillTimer > 0) {
        player.skillTimer = Math.max(0, player.skillTimer - dt);
        if (player.skillTimer === 0) player.activeSkill = 'NONE';
      }
      if (player.headerTimer > 0) player.headerTimer = Math.max(0, player.headerTimer - dt);
      if (player.gkActionTimer > 0) {
        player.gkActionTimer = Math.max(0, player.gkActionTimer - dt);
        if (player.gkActionTimer === 0 && player.gkState !== 'READY') player.gkState = 'NONE';
      }
      if (player.stunTimer > 0) player.stunTimer = Math.max(0, player.stunTimer - dt);
      if (player.staggerTimer > 0) player.staggerTimer = Math.max(0, player.staggerTimer - dt);
      if (player.fallTimer > 0) player.fallTimer = Math.max(0, player.fallTimer - dt);
      if (player.recoveryTimer > 0) player.recoveryTimer = Math.max(0, player.recoveryTimer - dt);

      const loco = this.ensureLocomotionState(player);
      const phys = buildTunedPhysicsProfile(player);
      const arch = getMovementArchetypeTuning(player);

      // Keep internal locomotion synced if another system adjusted velocity directly
      loco.vx = player.velocity.x;
      loco.vz = player.velocity.z;
      loco.yaw = player.yaw;

      const cmd = context.getCommand(player.id);
      const hasBall = context.ball.ownerId === player.id;
      const isImpaired = player.stunTimer > 0 || player.fallTimer > 0 || player.slideTimer > 0;
      const moveScale = player.staggerTimer > 0 ? 0.58 : player.recoveryTimer > 0 ? 0.88 : 1.0;

      let faceTargetYaw: number | null = null;
      if (cmd?.jockey) {
        const dx = context.ball.position.x - player.position.x;
        const dz = context.ball.position.z - player.position.z;
        if (Math.hypot(dx, dz) > 0.2) {
          faceTargetYaw = Math.atan2(dx, dz);
        }
      }

      const step = stepCharacterLocomotion(
        loco,
        {
          moveX: isImpaired ? 0 : (cmd?.moveX ?? 0),
          moveZ: isImpaired ? 0 : (cmd?.moveZ ?? 0),
          mag: isImpaired ? 0 : (cmd?.moveMag ?? 0),
          sprint: !isImpaired && Boolean(cmd?.sprint) && player.stamina > 6,
          closeControl: Boolean(cmd?.closeControl),
          jockey: Boolean(cmd?.jockey),
          hasBall,
          isShielding: Boolean(cmd?.shield) && hasBall,
          isRecovering: player.recoveryTimer > 0,
          faceTargetYaw,
          tempoMult,
          speedBonusMult: moveScale,
        },
        phys,
        dt,
      );

      // Update locomotion scratch state
      loco.vx = step.vx;
      loco.vz = step.vz;
      loco.yaw = step.yaw;
      loco.targetYaw = step.targetYaw;
      loco.stridePhase += step.strideDelta;
      loco.leanPitch = step.leanPitch;
      loco.leanBank = step.leanBank;
      if (step.isSuddenStop) {
        loco.stopTimer = 0.22;
      } else if (loco.stopTimer > 0) {
        loco.stopTimer = Math.max(0, loco.stopTimer - dt);
      }

      // Apply results back to authoritative PlayerSimulationState
      player.velocity.x = step.vx;
      player.velocity.z = step.vz;
      player.speed = step.speed;
      player.yaw = step.yaw;
      player.targetYaw = step.targetYaw;
      player.gait = step.gait;
      player.turnType = step.turnType;
      player.balance = phys.balanceStability;
      player.shielding = Boolean(cmd?.shield) && hasBall;
      player.animationPhase = loco.stridePhase;

      // Dribble mode reflects current input/pace intent cleanly for Phase 3/5
      if (hasBall) {
        if (player.shielding) player.dribbleMode = 'PROTECTIVE_SHIELD';
        else if (cmd?.closeControl) player.dribbleMode = 'CLOSE_CONTROL';
        else if (step.gait === 'SPRINT') player.dribbleMode = 'SPRINT_DRIBBLE';
        else player.dribbleMode = 'NORMAL_RUN';
      }

      // Integrate horizontal position with clamped smooth pitch boundaries (no teleports)
      player.position.x = clamp(player.position.x + step.vx * dt, -maxX, maxX);
      player.position.z = clamp(player.position.z + step.vz * dt, -maxZ, maxZ);

      // Kill outward velocity component on boundary contact so players never jitter into walls
      if (Math.abs(player.position.x) >= maxX && Math.sign(player.velocity.x) === Math.sign(player.position.x)) {
        player.velocity.x = 0;
        loco.vx = 0;
      }
      if (Math.abs(player.position.z) >= maxZ && Math.sign(player.velocity.z) === Math.sign(player.position.z)) {
        player.velocity.z = 0;
        loco.vz = 0;
      }
      player.speed = Math.hypot(player.velocity.x, player.velocity.z);

      // Stamina drain & recovery driven by STA attribute + archetype efficiency
      const staNorm = clamp((player.profile.attrs.sta - 50) / 49, 0, 1);
      const drainScale = (1.18 - staNorm * 0.42) / arch.staminaEfficiency;
      if (step.gait === 'SPRINT' || step.gait === 'EXPLOSIVE_ACCEL') {
        player.stamina = Math.max(0, player.stamina - 3.6 * drainScale * dt);
      } else if (step.gait === 'SHARP_TURN' || step.gait === 'RECOVERY_RUN') {
        player.stamina = Math.max(0, player.stamina - 1.8 * drainScale * dt);
      } else if (step.gait === 'IDLE' || step.gait === 'WALK') {
        const recoverRate = (step.gait === 'IDLE' ? 4.4 : 2.1) * (0.85 + staNorm * 0.35);
        player.stamina = Math.min(100, player.stamina + recoverRate * dt);
      }

      // Publish coherent animation state hint without mutating Three.js
      if (player.fallTimer > 0) player.animationState = 'FALL';
      else if (player.stunTimer > 0 || player.staggerTimer > 0) player.animationState = 'STUMBLE';
      else if (player.slideTimer > 0) player.animationState = 'SLIDE_TACKLE';
      else if (player.recoveryTimer > 0) player.animationState = 'RECOVERY';
      else player.animationState = step.gait;
    }
  }

  public reset(): void {
    this.locomotionStates.clear();
  }

  private ensureLocomotionState(player: PlayerSimulationState): LocomotionState {
    let state = this.locomotionStates.get(player.id);
    if (!state) {
      state = {
        vx: player.velocity.x,
        vz: player.velocity.z,
        yaw: player.yaw,
        targetYaw: player.targetYaw,
        stridePhase: player.animationPhase,
        turnAccumDeg: 0,
        turnSign: 0,
        stopTimer: 0,
        leanPitch: 0,
        leanBank: 0,
      };
      this.locomotionStates.set(player.id, state);
    }
    return state;
  }
}
