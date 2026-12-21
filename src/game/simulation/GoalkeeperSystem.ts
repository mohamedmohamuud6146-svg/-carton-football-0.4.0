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
 * Phase 7 — GoalkeeperSystem
 * Manages GK arc positioning, incoming shot prediction, dive direction,
 * and reflex-weighted catches vs punches.
 */
export class GoalkeeperSystem implements ISimulationSystem {
  public readonly id: SimulationSystemId = 'goalkeeper';
  public readonly order: number = SIMULATION_PIPELINE_ORDER.indexOf('goalkeeper');
  public readonly phaseTag = 'PHASE_7';
  public readonly implemented = true;

  public update(context: ISimulationContext, dt: number): void {
    const ball = context.ball;
    for (const gk of context.players) {
      if (!gk.isGK || gk.sentOff) continue;
      if (gk.gkActionTimer > 0) gk.gkActionTimer = Math.max(0, gk.gkActionTimer - dt);

      const ownGoalSign = gk.team === 'home' ? -1 : 1;
      const goalLineX = ownGoalSign * context.pitch.halfL;
      const depthOut = clamp(1.6 + Math.abs(ball.position.x - goalLineX) * 0.08, 1.4, 5.2);
      let targetX = goalLineX - ownGoalSign * depthOut;
      let targetZ = clamp(ball.position.z * 0.42, -context.pitch.goalWidth * 0.42, context.pitch.goalWidth * 0.42);
      let state = 'READY' as typeof gk.gkState;

      const shotIncoming =
        ball.possessionState === 'IN_FLIGHT_SHOT' &&
        ((ownGoalSign > 0 && ball.velocity.x > 6) || (ownGoalSign < 0 && ball.velocity.x < -6));

      if (shotIncoming) {
        const timeToLine = (goalLineX - ball.position.x) / (Math.abs(ball.velocity.x) > 1e-3 ? ball.velocity.x : 1);
        if (timeToLine > 0 && timeToLine < 1.25) {
          const predZ = ball.position.z + ball.velocity.z * timeToLine;
          const predY = ball.position.y + ball.velocity.y * timeToLine - 0.5 * 18.5 * timeToLine * timeToLine;
          targetZ = clamp(predZ, -context.pitch.goalWidth * 0.48, context.pitch.goalWidth * 0.48);
          state = predY > 1.45 ? 'DIVE_HIGH' : 'DIVE_LOW';

          const distToBall = Math.hypot(ball.position.x - gk.position.x, ball.position.z - gk.position.z);
          const reflex = clamp(0.45 + (gk.profile.attrs.pos / 100) * 0.35 + (gk.profile.attrs.acc / 100) * 0.2, 0.35, 0.96);
          if (distToBall <= 2.35 && ball.position.y <= 2.85 && gk.gkActionTimer <= 0 && context.rng.chance(reflex)) {
            gk.gkActionTimer = 0.45;
            if (Math.hypot(ball.velocity.x, ball.velocity.y, ball.velocity.z) > 24 || predY > 1.8) {
              state = 'PUNCH';
              ball.velocity.x = -ownGoalSign * (9.5 + context.rng.range(0, 4));
              ball.velocity.z = context.rng.signed() * 8;
              ball.velocity.y = 4.2;
              context.transitionPossession(null, 'FREE', 'GK_SAVE');
            } else {
              state = 'CATCH';
              context.transitionPossession(gk.id, 'CONTROLLED', 'GK_CLAIM');
            }
            context.emitEvent({
              type: 'BALL_TOUCHED',
              tick: context.tick,
              simTime: context.simTime,
              playerId: gk.id,
              team: gk.team,
              touchKind: 'GK_SAVE',
              foot: 'HAND',
              position: { ...ball.position },
            });
          }
        }
      }

      const dx = targetX - gk.position.x;
      const dz = targetZ - gk.position.z;
      const d = Math.hypot(dx, dz);
      const speed = state === 'DIVE_HIGH' || state === 'DIVE_LOW' ? 9.2 : 5.4;
      if (d > 0.08) {
        const step = Math.min(d, speed * dt);
        gk.position.x += (dx / d) * step;
        gk.position.z += (dz / d) * step;
      }
      gk.gkState = state;
    }
  }

  public reset(): void {
    // Stateless per-tick keeper evaluator
  }
}
