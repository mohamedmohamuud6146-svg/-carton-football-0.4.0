import { calibrateAnalogInput } from '../movementPhysics';
import {
  SIMULATION_PIPELINE_ORDER,
  type ISimulationContext,
  type ISimulationSystem,
  type NormalizedPlayerCommand,
  type SimulationSystemId,
} from './types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(min, Math.min(max, v));
}

/**
 * Pure input normalization helper usable by PlayerInputSystem, tests, and future engine adapters.
 * - Circular dead-zone + diagonal √2 exploit prevention
 * - Safe clamping of charge/aim/modifier scalars
 * - Input conflict resolution (closeControl/jockey override sprint, shield enforces close posture)
 */
export function normalizePlayerCommand(
  cmd: NormalizedPlayerCommand,
  options?: { deadZone?: number; lockedOut?: boolean },
): NormalizedPlayerCommand {
  const deadZone = options?.deadZone ?? 0.12;
  if (options?.lockedOut) {
    return {
      ...cmd,
      moveX: 0,
      moveZ: 0,
      moveMag: 0,
      sprint: false,
      closeControl: false,
      jockey: false,
      shield: false,
      callRun: false,
      gkRush: false,
      action: 'NONE',
      actionCharge: 0,
    };
  }

  const rawX = Number.isFinite(cmd.moveX) ? cmd.moveX : 0;
  const rawZ = Number.isFinite(cmd.moveZ) ? cmd.moveZ : 0;
  const stick = calibrateAnalogInput(rawX, rawZ, deadZone);

  const shield = Boolean(cmd.shield);
  const closeControl = Boolean(cmd.closeControl) || shield;
  const jockey = Boolean(cmd.jockey) && !shield;
  // Conflict rule: close control / jockey / shield always suppress full sprint
  const sprint = Boolean(cmd.sprint) && !closeControl && !jockey && stick.mag > 0.35;

  const aimRawX = Number.isFinite(cmd.aimX) ? cmd.aimX : stick.x;
  const aimRawZ = Number.isFinite(cmd.aimZ) ? cmd.aimZ : stick.z;
  const aimMag = Math.hypot(aimRawX, aimRawZ);
  const aimX = aimMag > 0.05 ? aimRawX / Math.max(1, aimMag) : 0;
  const aimZ = aimMag > 0.05 ? aimRawZ / Math.max(1, aimMag) : 0;

  return {
    ...cmd,
    moveX: stick.x,
    moveZ: stick.z,
    moveMag: stick.mag,
    sprint,
    closeControl,
    jockey,
    shield,
    callRun: Boolean(cmd.callRun),
    gkRush: Boolean(cmd.gkRush),
    actionCharge: clamp(cmd.actionCharge, 0, 1),
    shotElevation: clamp(cmd.shotElevation, -1, 1),
    shotCurve: clamp(cmd.shotCurve, -1, 1),
    aimX,
    aimZ,
  };
}

/**
 * Phase 2 — PlayerInputSystem
 * Sanitizes, normalizes, and resolves conflicts across all queued player commands
 * (human P1/P2, remote LAN, and AI) before tactics, AI, and movement run.
 */
export class PlayerInputSystem implements ISimulationSystem {
  public readonly id: SimulationSystemId = 'player_input';
  public readonly order: number = SIMULATION_PIPELINE_ORDER.indexOf('player_input');
  public readonly phaseTag = 'PHASE_2';
  public readonly implemented = true;

  public update(context: ISimulationContext, _dt: number): void {
    for (const player of context.players) {
      const raw = context.getCommand(player.id);
      if (!raw) continue;
      const lockedOut = player.sentOff || player.stunTimer > 0 || player.fallTimer > 0;
      const normalized = normalizePlayerCommand(raw, { lockedOut });
      context.setCommand(normalized);
    }
  }

  public reset(context: ISimulationContext): void {
    context.clearCommands();
  }
}
