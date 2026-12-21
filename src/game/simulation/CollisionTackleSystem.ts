import { solveBodyImpulseTransfer } from '../physicsAdapter';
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
 * Phase 6 — CollisionTackleSystem
 * Resolves physical player-to-player separation via momentum transfer and handles
 * standing/sliding tackles with timing, attribute weighting, fouls, cards, and penalties.
 */
export class CollisionTackleSystem implements ISimulationSystem {
  public readonly id: SimulationSystemId = 'collision_tackle';
  public readonly order: number = SIMULATION_PIPELINE_ORDER.indexOf('collision_tackle');
  public readonly phaseTag = 'PHASE_6';
  public readonly implemented = true;

  public update(context: ISimulationContext, dt: number): void {
    const players = context.players;
    const minSep = 0.88;

    // 1. Soft player-to-player separation + momentum transfer (prevents ghosting)
    for (let i = 0; i < players.length; i++) {
      const a = players[i];
      if (a.sentOff) continue;
      for (let j = i + 1; j < players.length; j++) {
        const b = players[j];
        if (b.sentOff) continue;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const d = Math.hypot(dx, dz);
        if (d >= minSep || d < 1e-4) continue;

        const nx = dx / d;
        const nz = dz / d;
        const overlap = (minSep - d) * 0.5;
        a.position.x -= nx * overlap;
        a.position.z -= nz * overlap;
        b.position.x += nx * overlap;
        b.position.z += nz * overlap;

        if (a.team !== b.team) {
          const massA = 62 + a.profile.attrs.phy * 0.28;
          const massB = 62 + b.profile.attrs.phy * 0.28;
          const impulse = solveBodyImpulseTransfer(
            a.position.x,
            a.position.z,
            massA,
            b.position.x,
            b.position.z,
            massB,
            minSep,
          );
          if (impulse.collided) {
            a.position.x += impulse.pushAx;
            a.position.z += impulse.pushAz;
            b.position.x += impulse.pushBx;
            b.position.z += impulse.pushBz;
            a.balance = clamp(a.balance - 0.08 * (massB / (massA + massB)), 0.25, 1);
            b.balance = clamp(b.balance - 0.08 * (massA / (massA + massB)), 0.25, 1);
          }
        }
      }
    }

    // 2. Active tackle attempts (standing & sliding)
    for (const p of players) {
      if (p.slideTimer > 0) p.slideTimer = Math.max(0, p.slideTimer - dt);
      if (p.standingTackleTimer > 0) p.standingTackleTimer = Math.max(0, p.standingTackleTimer - dt);
      if (p.sentOff || p.stunTimer > 0 || p.fallTimer > 0) continue;

      const cmd = context.getCommand(p.id);
      if (!cmd || (cmd.action !== 'STANDING_TACKLE' && cmd.action !== 'SLIDE')) continue;
      if (p.slideTimer > 0 || p.standingTackleTimer > 0) continue;

      const sliding = cmd.action === 'SLIDE';
      const reach = sliding ? 2.45 : 1.75;
      p.slideTimer = sliding ? 0.55 : 0;
      p.standingTackleTimer = sliding ? 0 : 0.32;
      p.animationState = sliding ? 'SLIDE_TACKLE' : 'TACKLE';

      const ballDist = Math.hypot(context.ball.position.x - p.position.x, context.ball.position.z - p.position.z);
      const nearestOpp = context.findNearestOpponent(p);
      const def = p.profile.attrs.def / 100;
      const phy = p.profile.attrs.phy / 100;
      const winChance = clamp(0.32 + def * 0.46 + phy * 0.16, 0.2, 0.92);

      let wonBall = false;
      let foul = false;
      if (ballDist <= reach && context.rng.chance(winChance)) {
        wonBall = true;
        context.transitionPossession(p.id, 'CONTROLLED', 'TACKLE');
      } else if (nearestOpp.player && nearestOpp.distance <= reach) {
        const foulChance = sliding ? 0.65 - def * 0.26 : 0.35 - def * 0.18;
        if (context.rng.chance(foulChance)) {
          foul = true;
          const victim = nearestOpp.player;
          const attackDir = victim.team === 'home' ? 1 : -1;
          const oppGoalX = -attackDir * context.pitch.halfL;
          const penalty =
            Math.abs(victim.position.x - oppGoalX) < 16.5 && Math.abs(victim.position.z) < 20.15;

          let card: 'NONE' | 'YELLOW' | 'RED' = 'NONE';
          if (sliding && context.rng.chance(0.55)) {
            p.yellowCards += 1;
            card = p.yellowCards >= 2 ? 'RED' : 'YELLOW';
            if (card === 'RED') p.sentOff = true;
          }
          victim.fallTimer = sliding ? 0.65 : 0.35;
          context.emitEvent({
            type: 'FOUL_CALLED',
            tick: context.tick,
            simTime: context.simTime,
            offenderId: p.id,
            victimId: victim.id,
            card,
            penalty,
          });
        }
      }

      context.emitEvent({
        type: 'TACKLE_ATTEMPTED',
        tick: context.tick,
        simTime: context.simTime,
        tacklerId: p.id,
        targetId: nearestOpp.player?.id ?? null,
        kind: sliding ? 'SLIDING' : 'STANDING',
        wonBall,
        foul,
      });
    }
  }

  public reset(): void {
    // Stateless per-tick resolver
  }
}
