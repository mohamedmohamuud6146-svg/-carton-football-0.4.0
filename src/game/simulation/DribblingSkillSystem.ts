import { SKILL_MOVE_SPECS, executeProSkillMove, type ProSkillMoveId } from '../dribblingEngine';
import { buildTunedPhysicsProfile } from './PlayerMovementSystem';
import {
  SIMULATION_PIPELINE_ORDER,
  type ISimulationContext,
  type ISimulationSystem,
  type SimulationSystemId,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Phase 5 — DribblingSkillSystem
 * Executes skill moves via `dribblingEngine.ts` with cooldowns, stamina cost,
 * deterministic RNG failure/heavy-touch checks, and defender counterplay impulses.
 */
export class DribblingSkillSystem implements ISimulationSystem {
  public readonly id: SimulationSystemId = 'dribbling_skill';
  public readonly order: number = SIMULATION_PIPELINE_ORDER.indexOf('dribbling_skill');
  public readonly phaseTag = 'PHASE_5';
  public readonly implemented = true;

  public update(context: ISimulationContext, dt: number): void {
    for (const p of context.players) {
      if (p.skillTimer > 0) {
        p.skillTimer = Math.max(0, p.skillTimer - dt);
        if (p.skillTimer <= 0) {
          p.activeSkill = 'NONE';
        }
      }
      if (p.sentOff || p.stunTimer > 0 || p.fallTimer > 0) continue;
    }

    const ball = context.ball;
    if (!ball.ownerId || ball.possessionState !== 'CONTROLLED') return;

    const carrier = context.getPlayerById(ball.ownerId);
    if (!carrier || carrier.sentOff || carrier.skillTimer > 0 || carrier.stamina < 6) return;

    const cmd = context.getCommand(carrier.id);
    if (!cmd) return;

    let skillId: ProSkillMoveId | null = null;
    if (cmd.action === 'DOUBLE_TOUCH') skillId = 'DOUBLE_TOUCH';
    else if (cmd.action === 'RAINBOW') skillId = 'RAINBOW_FLICK';
    else if (cmd.action === 'FAKE_SHOT') skillId = 'FAKE_SHOT';
    else if (cmd.action === 'SKILL') skillId = 'STEP_OVER';
    if (!skillId) return;

    const phys = buildTunedPhysicsProfile(carrier);
    const nearestOpp = context.findNearestOpponent(carrier);
    const spec = SKILL_MOVE_SPECS[skillId];
    const desireX = cmd.moveMag > 0.08 ? cmd.moveX : Math.sin(carrier.yaw);
    const desireZ = cmd.moveMag > 0.08 ? cmd.moveZ : Math.cos(carrier.yaw);
    const sideSign: 1 | -1 = carrier.lastTouchFoot === 'L' ? 1 : -1;

    const outcome = executeProSkillMove({
      skillId,
      profile: carrier.profile,
      phys,
      playerYaw: carrier.yaw,
      desireDirX: desireX,
      desireDirZ: desireZ,
      sideSign,
      staminaPct: carrier.stamina,
      nearestDefenderDist: nearestOpp.distance,
      randomRoll: context.rng.next(),
    });

    const staminaCost = 2.0 + spec.skillThreshold * 0.03;
    carrier.stamina = clamp(carrier.stamina - staminaCost, 0, 100);
    carrier.activeSkill = skillId;
    carrier.skillTimer = Math.max(0.22, spec.duration);
    carrier.lastTouchFoot = outcome.usedFoot === -1 ? 'L' : 'R';
    carrier.targetYaw = outcome.targetYaw;

    ball.velocity.x = outcome.ballVx;
    ball.velocity.y = Math.max(0, outcome.ballVy);
    ball.velocity.z = outcome.ballVz;
    ball.angularVelocity.y = outcome.ballSpinY;
    ball.angularVelocity.x = outcome.ballTopspin;

    if (outcome.fumbled || outcome.detachesBall) {
      carrier.animationState = outcome.fumbled ? 'STUMBLE' : 'SKILL';
      context.transitionPossession(null, 'FREE', 'DISPOSSESSION');
    } else {
      carrier.velocity.x = outcome.playerVx;
      carrier.velocity.z = outcome.playerVz;
      carrier.animationState = 'SKILL';
    }

    context.emitEvent({
      type: 'SKILL_EXECUTED',
      tick: context.tick,
      simTime: context.simTime,
      playerId: carrier.id,
      skillId,
    });
  }

  public reset(): void {
    // Stateless per-tick executor
  }
}
