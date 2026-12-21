import type { TeamSide } from '../../types/game';
import {
  SIMULATION_PIPELINE_ORDER,
  type ISimulationContext,
  type ISimulationSystem,
  type NormalizedPlayerCommand,
  type SimulationSystemId,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pickSinglePresserId(context: ISimulationContext, team: TeamSide): string | null {
  let bestId: string | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const p of context.players) {
    if (p.sentOff || p.isGK || p.team !== team) continue;
    const d = Math.hypot(context.ball.position.x - p.position.x, context.ball.position.z - p.position.z);
    if (d < bestDist) {
      bestDist = d;
      bestId = p.id;
    }
  }
  return bestId;
}

/**
 * Phase 7 — FootballAISystem
 * Role-based tactical AI for non-human outfield players:
 * - Fixes legacy GB-001 (enforces real aiDecisionCooldown cadence)
 * - Fixes legacy GB-002 (uses real context.findNearestTeammate instead of hardcoded 10m)
 * - Strictly enforces anti-swarming (only ONE designated presser sprints toward ball)
 */
export class FootballAISystem implements ISimulationSystem {
  public readonly id: SimulationSystemId = 'football_ai';
  public readonly order: number = SIMULATION_PIPELINE_ORDER.indexOf('football_ai');
  public readonly phaseTag = 'PHASE_7';
  public readonly implemented = true;

  public update(context: ISimulationContext, dt: number): void {
    const ball = context.ball;
    const owner = ball.ownerId ? context.getPlayerById(ball.ownerId) : undefined;
    const homeHasBall = owner?.team === 'home';
    const awayHasBall = owner?.team === 'away';

    const homePresser = !homeHasBall ? pickSinglePresserId(context, 'home') : null;
    const awayPresser = !awayHasBall ? pickSinglePresserId(context, 'away') : null;

    for (const p of context.players) {
      if (p.sentOff || p.isGK || p.controlSource !== 'AI') continue;

      if (p.aiDecisionCooldown > 0) {
        p.aiDecisionCooldown = Math.max(0, p.aiDecisionCooldown - dt);
        continue;
      }
      // Genuine per-difficulty decision cadence (fixes GB-001)
      p.aiDecisionCooldown =
        context.difficulty === 'LEGEND'
          ? 0.08
          : context.difficulty === 'HARD'
            ? 0.14
            : context.difficulty === 'EASY'
              ? 0.30
              : 0.20;

      const tac = p.team === 'home' ? context.homeTactics : context.awayTactics;
      const inPossession = p.team === 'home' ? homeHasBall : awayHasBall;
      const attackDir = p.team === 'home' ? 1 : -1;
      const presserId = p.team === 'home' ? homePresser : awayPresser;

      const cmd: NormalizedPlayerCommand = {
        playerId: p.id,
        source: 'AI',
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
        shotElevation: 0,
        shotCurve: 0,
        aimX: 0,
        aimZ: 0,
        timestamp: context.simTime,
      };

      if (owner && owner.id === p.id) {
        // Real nearest teammate spacing check (fixes GB-002)
        const nearestMate = context.findNearestTeammate(p);
        const nearestOpp = context.findNearestOpponent(p);
        const distToGoal = Math.hypot(attackDir * context.pitch.halfL - p.position.x, p.position.z);

        p.aiRoleTag = 'CARRIER';
        if (distToGoal < 24) {
          cmd.action = 'SHOT';
          cmd.actionCharge = 0.68;
          cmd.aimZ = p.position.z > 0 ? -0.55 : 0.55;
        } else if (nearestOpp.distance < 3.2 && nearestMate.player && nearestMate.distance < 28) {
          cmd.action = 'PASS';
          cmd.actionCharge = 0.45;
          cmd.aimX = nearestMate.player.position.x - p.position.x;
          cmd.aimZ = nearestMate.player.position.z - p.position.z;
        } else {
          cmd.moveX = attackDir;
          cmd.moveZ = clamp(-p.position.z * 0.04, -0.4, 0.4);
          cmd.moveMag = 0.85;
        }
        context.setCommand(cmd);
        continue;
      }

      let targetX = p.homeNx * context.pitch.halfL * 0.82 * attackDir;
      let targetZ = p.homeNz * context.pitch.halfW * tac.widthFactor;

      if (inPossession) {
        targetX += ball.position.x * 0.25 + attackDir * 8.0;
        p.aiRoleTag = Math.abs(p.homeNz) > 0.55 ? 'OVERLAP' : 'SUPPORT';
      } else if (p.id === presserId) {
        targetX = ball.position.x;
        targetZ = ball.position.z;
        cmd.sprint = tac.pressingIntensity > 0.62;
        p.aiRoleTag = 'PRESSER';
      } else {
        targetX = p.homeNx * context.pitch.halfL * 0.65 * attackDir + ball.position.x * 0.28;
        targetZ = p.homeNz * context.pitch.halfW * (0.85 - tac.compactnessFactor * 0.22) + ball.position.z * 0.25;
        cmd.jockey = Math.hypot(ball.position.x - p.position.x, ball.position.z - p.position.z) < 8.5;
        p.aiRoleTag = 'COVER';
      }

      targetX = clamp(targetX, -context.pitch.halfL + 3, context.pitch.halfL - 3);
      targetZ = clamp(targetZ, -context.pitch.halfW + 3, context.pitch.halfW - 3);
      const dx = targetX - p.position.x;
      const dz = targetZ - p.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.0) {
        cmd.moveX = dx / d;
        cmd.moveZ = dz / d;
        cmd.moveMag = clamp(d / 6, 0.25, 1);
      }

      context.setCommand(cmd);
    }
  }

  public reset(): void {
    // Stateless per-tick AI coordinator
  }
}
