import { solveSweptGoalPlaneCrossing, stepFreeBallPhysics } from '../physicsAdapter';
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
 * Phase 3 — BallPhysicsSystem
 * Integrates free/in-flight/loose ball aerodynamics:
 * - Gravity, quadratic drag, 3D Magnus curve, topspin/backspin dip, turf bounce & rolling friction
 * - Swept anti-tunneling goal-line crossing detection
 * - Goalpost & crossbar elastic collisions
 * - Goal-net damping response so scored balls settle convincingly inside the net
 */
export class BallPhysicsSystem implements ISimulationSystem {
  public readonly id: SimulationSystemId = 'ball_physics';
  public readonly order: number = SIMULATION_PIPELINE_ORDER.indexOf('ball_physics');
  public readonly phaseTag = 'PHASE_3';
  public readonly implemented = true;

  public update(context: ISimulationContext, dt: number): void {
    const ball = context.ball;
    if (ball.possessionState === 'CONTROLLED' && ball.ownerId) {
      return;
    }

    const prevX = ball.position.x;
    const prevY = ball.position.y;
    const prevZ = ball.position.z;

    const out = stepFreeBallPhysics(
      {
        x: ball.position.x,
        y: ball.position.y,
        z: ball.position.z,
        vx: ball.velocity.x,
        vy: ball.velocity.y,
        vz: ball.velocity.z,
        spinX: ball.visualSpin.x,
        spinY: ball.angularVelocity.y,
        spinZ: ball.visualSpin.z,
        topspin: ball.angularVelocity.x,
      },
      context.weather,
      dt,
      ball.radius,
    );

    ball.position.x = out.x;
    ball.position.y = out.y;
    ball.position.z = out.z;
    ball.velocity.x = out.vx;
    ball.velocity.y = out.vy;
    ball.velocity.z = out.vz;
    ball.visualSpin.x = out.spinX;
    ball.visualSpin.z = out.spinZ;
    ball.angularVelocity.y = out.spinY;
    ball.angularVelocity.x = out.topspin;

    const { halfL, halfW, goalWidth, goalHeight, goalDepth, runoffX, runoffZ } = context.pitch;
    const halfGoalW = goalWidth * 0.5;
    const postRadius = 0.085;

    // 1. Goalpost & crossbar elastic collisions (prevents balls ghosting through frame)
    if (!ball.isInGoalNet && Math.abs(ball.position.x) > halfL - 0.5 && Math.abs(ball.position.x) < halfL + 0.5) {
      const sideX = Math.sign(ball.position.x) * halfL;
      // Left & right upright posts
      for (const postZ of [-halfGoalW, halfGoalW]) {
        if (ball.position.y <= goalHeight + ball.radius) {
          const dx = ball.position.x - sideX;
          const dz = ball.position.z - postZ;
          const d = Math.hypot(dx, dz);
          const minD = ball.radius + postRadius;
          if (d < minD && d > 1e-4) {
            const nx = dx / d;
            const nz = dz / d;
            ball.position.x = sideX + nx * minD;
            ball.position.z = postZ + nz * minD;
            const vn = ball.velocity.x * nx + ball.velocity.z * nz;
            if (vn < 0) {
              ball.velocity.x -= 1.72 * vn * nx;
              ball.velocity.z -= 1.72 * vn * nz;
              ball.velocity.x *= 0.86;
              ball.velocity.z *= 0.86;
            }
          }
        }
      }
      // Crossbar
      if (Math.abs(ball.position.z) <= halfGoalW + postRadius) {
        const dx = ball.position.x - sideX;
        const dy = ball.position.y - goalHeight;
        const d = Math.hypot(dx, dy);
        const minD = ball.radius + postRadius;
        if (d < minD && d > 1e-4) {
          const nx = dx / d;
          const ny = dy / d;
          ball.position.x = sideX + nx * minD;
          ball.position.y = goalHeight + ny * minD;
          const vn = ball.velocity.x * nx + ball.velocity.y * ny;
          if (vn < 0) {
            ball.velocity.x -= 1.72 * vn * nx;
            ball.velocity.y -= 1.72 * vn * ny;
          }
        }
      }
    }

    // 2. Swept anti-tunneling goal-line detection
    if (!ball.isInGoalNet) {
      const check = solveSweptGoalPlaneCrossing(
        prevX,
        prevY,
        prevZ,
        ball.position.x,
        ball.position.y,
        ball.position.z,
        halfL,
        goalWidth,
        goalHeight,
        ball.radius,
      );
      if (check.crossed && check.side) {
        ball.isInGoalNet = true;
        const scoringTeam = check.side === 'away' ? 'home' : 'away';
        context.emitEvent({
          type: 'GOAL_SCORED',
          tick: context.tick,
          simTime: context.simTime,
          scoringTeam,
          scorerId: ball.lastShooterId ?? ball.lastTouchPlayerId,
        });
      }
    }

    // 3. Goal net interior damping so scored balls ripple & settle inside the goal
    if (ball.isInGoalNet) {
      const backX = halfL + goalDepth - ball.radius;
      if (Math.abs(ball.position.x) > backX) {
        ball.position.x = Math.sign(ball.position.x) * backX;
        ball.velocity.x *= -0.18;
      }
      if (Math.abs(ball.position.z) > halfGoalW - ball.radius) {
        ball.position.z = Math.sign(ball.position.z) * (halfGoalW - ball.radius);
        ball.velocity.z *= -0.22;
      }
      if (ball.position.y > goalHeight - ball.radius) {
        ball.position.y = goalHeight - ball.radius;
        ball.velocity.y *= -0.2;
      }
      const netDrag = Math.exp(-3.8 * dt);
      ball.velocity.x *= netDrag;
      ball.velocity.z *= netDrag;
      return;
    }

    // 4. Keep loose ball inside stadium runoff envelope
    const maxX = halfL + runoffX;
    const maxZ = halfW + runoffZ;
    if (Math.abs(ball.position.x) > maxX) {
      ball.position.x = clamp(ball.position.x, -maxX, maxX);
      ball.velocity.x *= -0.45;
    }
    if (Math.abs(ball.position.z) > maxZ) {
      ball.position.z = clamp(ball.position.z, -maxZ, maxZ);
      ball.velocity.z *= -0.45;
    }

    // Transition settled in-flight ball back to FREE when speed drops low
    if (
      (ball.possessionState === 'IN_FLIGHT_PASS' || ball.possessionState === 'IN_FLIGHT_SHOT') &&
      out.speed < 2.2 &&
      !out.isAirborne
    ) {
      context.transitionPossession(null, 'FREE', 'DISPOSSESSION');
    }
  }

  public reset(): void {
    // Stateless per-tick integrator
  }
}
