import { evaluateFirstTouchControl } from '../dribblingEngine';
import { resolveBallPlayerImpact } from '../physicsAdapter';
import { buildTunedPhysicsProfile } from './PlayerMovementSystem';
import {
  SIMULATION_PIPELINE_ORDER,
  type ISimulationContext,
  type ISimulationSystem,
  type PlayerSimulationState,
  type SimulationSystemId,
} from './types';

/**
 * Phase 3 — BallContactSystem
 * Resolves physical ball-to-player contact for free/in-flight balls:
 * - High-speed shot body deflections (no unrealistic magnet catching)
 * - Directional first touch & trapping weighted by DRI, body orientation, ball speed & pressure
 * - Loose ball recovery & interceptions with deterministic RNG rolls
 * - Automatic release of heavy/bobbled touches back into independent physics
 */
export class BallContactSystem implements ISimulationSystem {
  public readonly id: SimulationSystemId = 'ball_contact';
  public readonly order: number = SIMULATION_PIPELINE_ORDER.indexOf('ball_contact');
  public readonly phaseTag = 'PHASE_3';
  public readonly implemented = true;

  public update(context: ISimulationContext, dt: number): void {
    const ball = context.ball;
    if (ball.contactCooldown > 0) ball.contactCooldown = Math.max(0, ball.contactCooldown - dt);
    if (ball.passLockTimer > 0) ball.passLockTimer = Math.max(0, ball.passLockTimer - dt);

    // If ball is already stably controlled or resting inside net, BallControlSystem owns touches
    if (ball.possessionState === 'CONTROLLED' || ball.isInGoalNet || ball.contactCooldown > 0) {
      return;
    }

    const ballSpeed = Math.hypot(ball.velocity.x, ball.velocity.z);
    const totalSpeed = Math.hypot(ball.velocity.x, ball.velocity.y, ball.velocity.z);

    // Find closest eligible player inside contact envelope
    let closest: PlayerSimulationState | null = null;
    let closestDist = Number.POSITIVE_INFINITY;

    for (const p of context.players) {
      if (p.sentOff || p.stunTimer > 0 || p.fallTimer > 0 || p.touchCooldown > 0) continue;
      // Avoid immediate self-re-grab right after releasing a pass/shot
      if (ball.passLockTimer > 0 && p.id === ball.lastTouchPlayerId) continue;

      const dx = ball.position.x - p.position.x;
      const dz = ball.position.z - p.position.z;
      const dist = Math.hypot(dx, dz);
      const maxReach = p.isGK ? 1.55 : ball.intendedReceiverId === p.id ? 1.25 : 0.96;
      const maxHeight = p.isGK ? 2.55 : p.headerTimer > 0 ? 2.45 : 1.78;

      if (dist <= maxReach && ball.position.y <= maxHeight && dist < closestDist) {
        closestDist = dist;
        closest = p;
      }
    }

    if (!closest) return;

    // 1. High-speed shot hitting an outfield body deflects physically instead of sticking to feet
    if (ball.possessionState === 'IN_FLIGHT_SHOT' && !closest.isGK && totalSpeed > 15.5) {
      const impact = resolveBallPlayerImpact(
        {
          x: ball.position.x,
          y: ball.position.y,
          z: ball.position.z,
          vx: ball.velocity.x,
          vy: ball.velocity.y,
          vz: ball.velocity.z,
        },
        closest.position.x,
        closest.position.z,
        closest.velocity.x,
        closest.velocity.z,
        closest.profile.heightCm / 100,
        0.54,
      );
      if (impact.hit) {
        ball.velocity.x = impact.vx;
        ball.velocity.y = impact.vy;
        ball.velocity.z = impact.vz;
        ball.lastTouchPlayerId = closest.id;
        ball.lastTouchTeam = closest.team;
        ball.contactCooldown = 0.14;
        closest.touchCooldown = 0.18;
        context.transitionPossession(null, 'FREE', 'DISPOSSESSION');
        context.emitEvent({
          type: 'BALL_TOUCHED',
          tick: context.tick,
          simTime: context.simTime,
          playerId: closest.id,
          team: closest.team,
          touchKind: 'CLEAR',
          foot: ball.position.y > 1.35 ? 'HEAD' : closest.preferredFoot,
          position: { ...ball.position },
        });
        return;
      }
    }

    // 2. Evaluate contextual first-touch / trap quality
    const cmd = context.getCommand(closest.id);
    const phys = buildTunedPhysicsProfile(closest);
    const oppInfo = context.findNearestOpponent(closest);
    const isIntended = ball.intendedReceiverId === closest.id;

    const rightX = Math.cos(closest.yaw);
    const rightZ = -Math.sin(closest.yaw);
    const localRightOffset =
      (ball.position.x - closest.position.x) * rightX + (ball.position.z - closest.position.z) * rightZ;

    const hasMoveInput = Boolean(cmd && cmd.moveMag > 0.12);
    const firstTouch = evaluateFirstTouchControl({
      incomingVx: ball.velocity.x,
      incomingVz: ball.velocity.z,
      incomingY: ball.position.y,
      playerYaw: closest.yaw,
      desireDirX: hasMoveInput && cmd ? cmd.moveX : Math.sin(closest.yaw),
      desireDirZ: hasMoveInput && cmd ? cmd.moveZ : Math.cos(closest.yaw),
      hasMoveInput,
      phys,
      isIntendedReceiver: isIntended,
      nearestDefenderDist: oppInfo.distance,
      preferredFoot: closest.preferredFoot,
      sprintHeld: Boolean(cmd?.sprint),
      closeControlHeld: Boolean(cmd?.closeControl),
      ballLocalRightOffset: localRightOffset,
      randomRoll: context.rng.next(),
    });

    const usedFoot: 'R' | 'L' | 'HEAD' | 'HAND' =
      closest.isGK && ball.position.y > 0.9
        ? 'HAND'
        : ball.position.y > 1.42
        ? 'HEAD'
        : firstTouch.usedFoot > 0
        ? 'R'
        : 'L';

    closest.lastTouchFoot = usedFoot === 'L' ? 'L' : usedFoot === 'R' ? 'R' : closest.preferredFoot;
    closest.touchCooldown = Math.max(0.08, firstTouch.touchCooldown);
    closest.animationState = firstTouch.recommendedAnim;

    context.emitEvent({
      type: 'BALL_TOUCHED',
      tick: context.tick,
      simTime: context.simTime,
      playerId: closest.id,
      team: closest.team,
      touchKind: ball.position.y > 1.42 ? 'HEADER' : 'TRAP',
      foot: usedFoot,
      position: { ...ball.position },
    });

    // Heavy touch or bobble keeps ball physically FREE with residual directional momentum
    if ((firstTouch.bobble || (firstTouch.heavyTouch && ballSpeed > 13)) && !closest.isGK) {
      ball.velocity.x = firstTouch.residualVx;
      ball.velocity.z = firstTouch.residualVz;
      ball.velocity.y = Math.max(0, Math.min(2.2, ball.velocity.y * 0.25 + (firstTouch.bobble ? 1.15 : 0.35)));
      ball.lastTouchPlayerId = closest.id;
      ball.lastTouchTeam = closest.team;
      ball.contactCooldown = 0.16;
      context.transitionPossession(null, 'FREE', 'DISPOSSESSION');
      return;
    }

    // Clean trap takes controlled possession while preserving residual velocity (no dead teleport stop!)
    ball.velocity.x = firstTouch.residualVx * 0.65 + closest.velocity.x * 0.35;
    ball.velocity.z = firstTouch.residualVz * 0.65 + closest.velocity.z * 0.35;
    ball.velocity.y = ball.position.y > ball.radius + 0.12 ? -0.4 : 0;
    ball.angularVelocity.y *= 0.25;
    ball.angularVelocity.x *= 0.35;
    context.transitionPossession(closest.id, 'CONTROLLED', isIntended ? 'TRAP' : 'INTERCEPTION');
  }

  public reset(): void {
    // Stateless per-tick evaluator
  }
}
