import { computeKickQualityFactors } from '../dribblingEngine';
import { derivePlayerPhysicsProfile } from '../movementPhysics';
import { computeMagnusCurlLaunchOffset, solveBallisticVerticalVelocity } from '../physicsAdapter';
import {
  SIMULATION_PIPELINE_ORDER,
  type ISimulationContext,
  type ISimulationSystem,
  type PlayerSimulationState,
  type SimulationSystemId,
  type Vec3State,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export interface PassTargetCandidate {
  player: PlayerSimulationState;
  score: number;
  distance: number;
  laneClearance: number;
}

/**
 * Evaluates all active teammates to choose the best pass target based on
 * analog/aim direction, lane obstruction by opponents, distance band, and space ahead.
 */
export function selectBestPassTarget(
  context: ISimulationContext,
  passer: PlayerSimulationState,
  aimDirX: number,
  aimDirZ: number,
  kind: 'GROUND' | 'THROUGH' | 'CROSS',
): PassTargetCandidate | null {
  const mates = context.getPlayersByTeam(passer.team, false);
  const opponents = context.getPlayersByTeam(passer.team === 'home' ? 'away' : 'home', false);
  const attackDir = passer.team === 'home' ? 1 : -1;

  const aimLen = Math.hypot(aimDirX, aimDirZ);
  const dirX = aimLen > 0.05 ? aimDirX / aimLen : Math.sin(passer.yaw);
  const dirZ = aimLen > 0.05 ? aimDirZ / aimLen : Math.cos(passer.yaw);

  let best: PassTargetCandidate | null = null;

  for (const mate of mates) {
    if (mate.id === passer.id || mate.sentOff) continue;

    const dx = mate.position.x - passer.position.x;
    const dz = mate.position.z - passer.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.5 || dist > (kind === 'CROSS' ? 62 : kind === 'THROUGH' ? 54 : 46)) continue;

    const ndx = dx / dist;
    const ndz = dz / dist;
    const dot = ndx * dirX + ndz * dirZ;

    // Require reasonable alignment with input direction (wider cone for crosses)
    const minDot = kind === 'CROSS' ? -0.15 : 0.15;
    if (dot < minDot) continue;

    // Measure minimum perpendicular distance of any opponent to the passing segment
    let minLaneDist = 12;
    for (const opp of opponents) {
      const ox = opp.position.x - passer.position.x;
      const oz = opp.position.z - passer.position.z;
      const proj = ox * ndx + oz * ndz;
      if (proj < 0.8 || proj > dist + 0.6) continue;
      const perp = Math.abs(ox * -ndz + oz * ndx);
      if (perp < minLaneDist) minLaneDist = perp;
    }

    const dirScore = (dot + 1) * 0.5 * 45;
    const laneScore = clamp(minLaneDist / 4.5, 0, 1) * 28;
    const idealDist = kind === 'CROSS' ? 24 : kind === 'THROUGH' ? 20 : 14;
    const distScore = (1 - clamp(Math.abs(dist - idealDist) / 36, 0, 1)) * 18;

    let roleBonus = 0;
    if (kind === 'THROUGH') {
      const forwardProgress = (mate.position.x - passer.position.x) * attackDir;
      roleBonus = forwardProgress > 2 ? clamp(forwardProgress / 16, 0, 1) * 18 : -10;
    } else if (kind === 'CROSS') {
      const inBoxZone = mate.position.x * attackDir > context.pitch.halfL - 22 && Math.abs(mate.position.z) < 16;
      roleBonus = inBoxZone ? 22 : -8;
    }

    const total = dirScore + laneScore + distScore + roleBonus;
    if (!best || total > best.score) {
      best = { player: mate, score: total, distance: dist, laneClearance: minLaneDist };
    }
  }

  return best;
}

/**
 * Phase 4 — PassingSystem
 * Executes ground, driven, through, lofted through, long, and cross passes with
 * attribute-driven accuracy, weak-foot scaling, defender pressure dispersion,
 * lead targeting into space, and ballistic/Magnus flight curves.
 */
export class PassingSystem implements ISimulationSystem {
  public readonly id: SimulationSystemId = 'passing';
  public readonly order: number = SIMULATION_PIPELINE_ORDER.indexOf('passing');
  public readonly phaseTag = 'PHASE_4';
  public readonly implemented = true;

  public update(context: ISimulationContext, _dt: number): void {
    const ball = context.ball;
    if (!ball.ownerId || ball.possessionState !== 'CONTROLLED') {
      return;
    }

    const passer = context.getPlayerById(ball.ownerId);
    if (!passer || passer.sentOff) return;

    const cmd = context.getCommand(passer.id);
    if (!cmd) return;
    if (cmd.action !== 'PASS' && cmd.action !== 'THROUGH' && cmd.action !== 'CROSS') {
      return;
    }

    const charge = clamp(cmd.actionCharge, 0, 1);
    const kindGroup: 'GROUND' | 'THROUGH' | 'CROSS' = cmd.action === 'CROSS' ? 'CROSS' : cmd.action === 'THROUGH' ? 'THROUGH' : 'GROUND';
    const aimX = Math.abs(cmd.aimX) + Math.abs(cmd.aimZ) > 0.05 ? cmd.aimX : cmd.moveMag > 0.08 ? cmd.moveX : Math.sin(passer.yaw);
    const aimZ = Math.abs(cmd.aimX) + Math.abs(cmd.aimZ) > 0.05 ? cmd.aimZ : cmd.moveMag > 0.08 ? cmd.moveZ : Math.cos(passer.yaw);

    const candidate = selectBestPassTarget(context, passer, aimX, aimZ, kindGroup);
    const attackDir = passer.team === 'home' ? 1 : -1;

    // Resolve target point (lead runner for through balls / box zone for fallback crosses)
    let target: Vec3State;
    if (candidate) {
      const mate = candidate.player;
      const leadSec = kindGroup === 'THROUGH' ? 0.58 + charge * 0.35 : kindGroup === 'CROSS' ? 0.45 : 0.16;
      target = {
        x: mate.position.x + mate.velocity.x * leadSec + (kindGroup === 'THROUGH' ? attackDir * (2.6 + charge * 3.8) : 0),
        y: kindGroup === 'CROSS' ? 1.75 : ball.radius,
        z: mate.position.z + mate.velocity.z * leadSec,
      };
    } else {
      const len = Math.max(1e-4, Math.hypot(aimX, aimZ));
      const fallbackDist = kindGroup === 'CROSS' ? 24 : 12 + charge * 18;
      target = {
        x: passer.position.x + (aimX / len) * fallbackDist,
        y: kindGroup === 'CROSS' ? 1.65 : ball.radius,
        z: passer.position.z + (aimZ / len) * fallbackDist,
      };
    }

    target.x = clamp(target.x, -context.pitch.halfL + 1.5, context.pitch.halfL - 1.5);
    target.z = clamp(target.z, -context.pitch.halfW + 1.5, context.pitch.halfW - 1.5);

    const dx = target.x - ball.position.x;
    const dz = target.z - ball.position.z;
    const dist = Math.max(2.0, Math.hypot(dx, dz));
    const baseDirX = dx / dist;
    const baseDirZ = dz / dist;

    // Classify final pass variant
    let passKind: 'GROUND' | 'DRIVEN' | 'THROUGH' | 'LOFTED_THROUGH' | 'LONG' | 'CROSS';
    if (kindGroup === 'CROSS') {
      passKind = 'CROSS';
    } else if (kindGroup === 'THROUGH') {
      passKind = charge > 0.62 ? 'LOFTED_THROUGH' : 'THROUGH';
    } else if (dist > 28 && charge > 0.55) {
      passKind = 'LONG';
    } else if (charge > 0.68) {
      passKind = 'DRIVEN';
    } else {
      passKind = 'GROUND';
    }

    const phys = derivePlayerPhysicsProfile(passer.profile, passer.stamina / 100);
    const nearestOpp = context.findNearestOpponent(passer);
    const ballDist = Math.hypot(ball.position.x - passer.position.x, ball.position.z - passer.position.z);

    // Local right offset for natural foot selection
    const rightX = Math.cos(passer.yaw);
    const rightZ = -Math.sin(passer.yaw);
    const localRight = (ball.position.x - passer.position.x) * rightX + (ball.position.z - passer.position.z) * rightZ;

    const quality = computeKickQualityFactors({
      profile: passer.profile,
      phys,
      playerVx: passer.velocity.x,
      playerVz: passer.velocity.z,
      playerYaw: passer.yaw,
      kickDirX: baseDirX,
      kickDirZ: baseDirZ,
      ballDistFromPlayer: ballDist,
      ballHeight: ball.position.y,
      nearestDefenderDist: nearestOpp.distance,
      chargePower: charge,
      windupRatio: 0.45 + charge * 0.4,
      ballLocalRightOffset: localRight,
    });

    const pasSkill = passer.profile.attrs.pas / 100;
    const baseSpeed =
      passKind === 'CROSS'
        ? 18.5 + clamp(dist / 32, 0, 1) * 7.5
        : passKind === 'LONG' || passKind === 'LOFTED_THROUGH'
          ? 16.5 + clamp(dist / 42, 0, 1) * 11.5
          : passKind === 'DRIVEN'
            ? 21.0 + charge * 5.0
            : passKind === 'THROUGH'
              ? 13.5 + clamp(dist / 30, 0, 1) * 9.0
              : 11.5 + clamp(dist / 26, 0, 1) * 7.5 + charge * 3.0;

    const speed = clamp(baseSpeed * quality.powerMult * (0.94 + pasSkill * 0.12), 9.0, 32.0);
    const dispAngle = context.rng.signed() * quality.dispersionRad * (1.15 - pasSkill * 0.45) * 0.65;

    let spinY = 0;
    let topspin = 0;
    if (passKind === 'CROSS') {
      spinY = -Math.sign(passer.position.z || 1) * (3.2 + (passer.profile.attrs.cur / 100) * 3.4);
      topspin = -1.2;
    } else if (passKind === 'LOFTED_THROUGH' || passKind === 'LONG') {
      spinY = cmd.shotCurve * 2.5;
      topspin = -1.8;
    } else {
      topspin = 1.4;
    }

    const isAerial = passKind === 'CROSS' || passKind === 'LOFTED_THROUGH' || passKind === 'LONG';
    let vy = 0;
    if (isAerial) {
      const targetHeight = passKind === 'CROSS' ? 1.55 : passKind === 'LOFTED_THROUGH' ? 0.65 : 0.45;
      const ballistic = solveBallisticVerticalVelocity({
        dist,
        speed,
        targetY: targetHeight,
        startY: ball.position.y,
        topspin,
        weather: context.weather,
        minVy: passKind === 'CROSS' ? 5.2 : 4.2,
        maxVy: 14.5,
      });
      vy = ballistic.vy;
    }

    const curlOffset = Math.abs(spinY) > 0.2 ? computeMagnusCurlLaunchOffset(dist, speed, spinY, context.weather) : 0;
    const launchAngle = Math.atan2(baseDirX, baseDirZ) + dispAngle + curlOffset;

    ball.velocity.x = Math.sin(launchAngle) * speed;
    ball.velocity.y = vy;
    ball.velocity.z = Math.cos(launchAngle) * speed;
    ball.angularVelocity.x = topspin;
    ball.angularVelocity.y = spinY;
    ball.angularVelocity.z = 0;
    ball.lastTouchTeam = passer.team;
    ball.lastTouchPlayerId = passer.id;
    ball.intendedReceiverId = candidate ? candidate.player.id : null;
    ball.passLockTimer = passKind === 'GROUND' || passKind === 'DRIVEN' ? 0.35 : 0.22;
    ball.contactCooldown = 0.16;

    const foot: 'R' | 'L' = quality.usedFoot === -1 ? 'L' : 'R';
    passer.lastTouchFoot = foot;
    passer.kickTimer = 0.24;
    passer.touchCooldown = 0.22;

    context.transitionPossession(null, 'IN_FLIGHT_PASS', 'PASS_RELEASE');

    context.emitEvent({
      type: 'BALL_TOUCHED',
      tick: context.tick,
      simTime: context.simTime,
      playerId: passer.id,
      team: passer.team,
      touchKind: passKind === 'CROSS' ? 'CROSS' : 'PASS',
      foot,
      position: { ...ball.position },
    });

    context.emitEvent({
      type: 'PASS_EXECUTED',
      tick: context.tick,
      simTime: context.simTime,
      passerId: passer.id,
      receiverId: ball.intendedReceiverId,
      passKind,
      power: charge,
    });
  }

  public reset(): void {
    // Stateless per-tick executor
  }
}
