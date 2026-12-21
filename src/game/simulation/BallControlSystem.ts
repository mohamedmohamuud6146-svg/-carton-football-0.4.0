import { computeFootContactDribbleTouch, solveUnattachedDribbleStep } from '../dribblingEngine';
import { buildTunedPhysicsProfile } from './PlayerMovementSystem';
import {
  SIMULATION_PIPELINE_ORDER,
  type ISimulationContext,
  type ISimulationSystem,
  type SimulationSystemId,
} from './types';

/**
 * Phase 3 — BallControlSystem
 * Manages independent unattached dribbling pockets, alternating foot touches,
 * protective shielding away from nearby defenders, and automatic release if the
 * ball escapes the player's realistic physical reach.
 */
export class BallControlSystem implements ISimulationSystem {
  public readonly id: SimulationSystemId = 'ball_control';
  public readonly order: number = SIMULATION_PIPELINE_ORDER.indexOf('ball_control');
  public readonly phaseTag = 'PHASE_3';
  public readonly implemented = true;

  private readonly lastFootByPlayer = new Map<string, 1 | -1>();

  public update(context: ISimulationContext, dt: number): void {
    const ball = context.ball;
    if (ball.possessionState !== 'CONTROLLED' || !ball.ownerId) {
      return;
    }

    const owner = context.getPlayerById(ball.ownerId);
    if (!owner || owner.sentOff || owner.stunTimer > 0 || owner.fallTimer > 0) {
      context.transitionPossession(null, 'FREE', 'DISPOSSESSION');
      return;
    }

    // If ball drifts too far away (e.g. overrun or knock-ahead), release it into free physics
    const separation = Math.hypot(ball.position.x - owner.position.x, ball.position.z - owner.position.z);
    const maxControlReach = owner.isGK ? 2.1 : owner.dribbleMode === 'SPRINT_DRIBBLE' ? 2.65 : 1.95;
    if (separation > maxControlReach || ball.position.y > (owner.isGK ? 2.3 : 1.65)) {
      context.transitionPossession(null, 'FREE', 'DISPOSSESSION');
      return;
    }

    const phys = buildTunedPhysicsProfile(owner);
    const oppInfo = context.findNearestOpponent(owner);

    // Solve smooth unattached dribbling pocket (close control vs sprint knock-ahead vs protective shield)
    const stepDrib = solveUnattachedDribbleStep({
      ballX: ball.position.x,
      ballZ: ball.position.z,
      ballVx: ball.velocity.x,
      ballVz: ball.velocity.z,
      ownerX: owner.position.x,
      ownerZ: owner.position.z,
      ownerVx: owner.velocity.x,
      ownerVz: owner.velocity.z,
      ownerYaw: owner.yaw,
      animPhase: owner.animationPhase,
      phys,
      mode: owner.dribbleMode,
      nearestOppX: oppInfo.player ? oppInfo.player.position.x : null,
      nearestOppZ: oppInfo.player ? oppInfo.player.position.z : null,
      dt,
    });

    ball.position.x = stepDrib.x;
    ball.position.z = stepDrib.z;
    ball.velocity.x = stepDrib.vx;
    ball.velocity.z = stepDrib.vz;

    // Gentle vertical settling onto turf without hard teleport snap
    if (ball.position.y > ball.radius + 0.01) {
      const settle = 1 - Math.exp(-16 * dt);
      ball.position.y += (ball.radius - ball.position.y) * settle;
    } else {
      ball.position.y = ball.radius;
      ball.velocity.y = 0;
    }

    // Discrete alternating left/right foot dribble touches when moving
    const ownerSpeed = Math.hypot(owner.velocity.x, owner.velocity.z);
    if (!owner.isGK && ownerSpeed > 1.6 && owner.touchCooldown <= 0) {
      const prevFoot = this.lastFootByPlayer.get(owner.id) ?? (owner.preferredFoot === 'R' ? 1 : -1);
      const fc = computeFootContactDribbleTouch({
        playerSpeed: ownerSpeed,
        sprintSpeed: phys.sprintSpeed,
        moveDirX: owner.velocity.x / ownerSpeed,
        moveDirZ: owner.velocity.z / ownerSpeed,
        playerYaw: owner.yaw,
        lastFoot: prevFoot,
        dribbleControl: Math.max(0.35, Math.min(1.0, owner.profile.attrs.dri / 99)),
        agility: phys.balanceStability,
        nearestDefenderDist: oppInfo.distance,
        isSprinting: ownerSpeed > phys.jogSpeed * 1.15,
        isCloseControl: owner.dribbleMode === 'CLOSE_CONTROL' || owner.dribbleMode === 'PROTECTIVE_SHIELD',
      });

      this.lastFootByPlayer.set(owner.id, fc.foot);
      owner.lastTouchFoot = fc.foot > 0 ? 'R' : 'L';
      owner.touchCooldown = fc.nextTouchCooldown;

      // Apply smooth foot-contact velocity impulse
      ball.velocity.x += (fc.impulseVx - ball.velocity.x) * 0.24;
      ball.velocity.z += (fc.impulseVz - ball.velocity.z) * 0.24;

      context.emitEvent({
        type: 'BALL_TOUCHED',
        tick: context.tick,
        simTime: context.simTime,
        playerId: owner.id,
        team: owner.team,
        touchKind: 'DRIBBLE',
        foot: owner.lastTouchFoot,
        position: { ...ball.position },
      });
    }

    // Keep angular spin synchronized with actual rolling speed
    const rollSpeed = Math.hypot(ball.velocity.x, ball.velocity.z);
    ball.visualSpin.x += (rollSpeed / ball.radius) * dt * Math.cos(owner.yaw);
    ball.visualSpin.z -= (rollSpeed / ball.radius) * dt * Math.sin(owner.yaw);
    ball.angularVelocity.x = rollSpeed / ball.radius;
  }

  public reset(): void {
    this.lastFootByPlayer.clear();
  }
}
