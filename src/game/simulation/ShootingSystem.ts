import { computeKickQualityFactors } from '../dribblingEngine';
import { derivePlayerPhysicsProfile } from '../movementPhysics';
import {
  computeBodyTurnShotPenalty,
  computeMagnusCurlLaunchOffset,
  solveBallisticVerticalVelocity,
} from '../physicsAdapter';
import {
  SIMULATION_PIPELINE_ORDER,
  type CommandActionType,
  type ISimulationContext,
  type ISimulationSystem,
  type SimulationSystemId,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const SHOT_ACTIONS = new Set<CommandActionType>(['SHOT', 'FINESSE', 'CHIP', 'DRIVEN', 'STUNNING', 'BLITZ']);

/**
 * Phase 4 — ShootingSystem
 * Resolves normal, power, driven, finesse/curled, chip, blitz, volley, and header shots:
 * - Prevents 180° back-turned lasers via `computeBodyTurnShotPenalty`
 * - Computes foot selection, weak-foot penalty, balance, fatigue, and defender pressure
 * - Uses `solveBallisticVerticalVelocity` and `computeMagnusCurlLaunchOffset` matching
 *   `BallPhysicsSystem` aerodynamics so finesse/dipping shots bend accurately toward corners
 */
export class ShootingSystem implements ISimulationSystem {
  public readonly id: SimulationSystemId = 'shooting';
  public readonly order: number = SIMULATION_PIPELINE_ORDER.indexOf('shooting');
  public readonly phaseTag = 'PHASE_4';
  public readonly implemented = true;

  public update(context: ISimulationContext, _dt: number): void {
    const ball = context.ball;
    if (!ball.ownerId || ball.possessionState !== 'CONTROLLED') {
      return;
    }

    const shooter = context.getPlayerById(ball.ownerId);
    if (!shooter || shooter.sentOff) return;

    const cmd = context.getCommand(shooter.id);
    if (!cmd || !SHOT_ACTIONS.has(cmd.action)) {
      return;
    }

    const charge = clamp(cmd.actionCharge, 0, 1);
    const attackDir = shooter.team === 'home' ? 1 : -1;
    const goalX = attackDir * context.pitch.halfL;
    const halfGoalW = context.pitch.goalWidth * 0.5;
    const goalH = context.pitch.goalHeight;

    // Resolve aimed spot across the goal mouth (clamped inside posts unless dispersion pushes wide)
    const aimBiasZ = clamp(Math.abs(cmd.aimZ) > 0.05 ? cmd.aimZ : cmd.moveZ, -1, 1);
    const targetZ = aimBiasZ * (halfGoalW * 0.82);

    const dx = goalX - ball.position.x;
    const dz = targetZ - ball.position.z;
    const dist = Math.max(2.5, Math.hypot(dx, dz));
    const baseDirX = dx / dist;
    const baseDirZ = dz / dist;

    // Determine shot type
    let shotKind: 'NORMAL' | 'POWER' | 'DRIVEN' | 'FINESSE' | 'CHIP' | 'VOLLEY' | 'HEADER';
    if (ball.position.y > 1.25) {
      shotKind = 'HEADER';
    } else if (ball.position.y > 0.45 && cmd.action !== 'CHIP') {
      shotKind = 'VOLLEY';
    } else if (cmd.action === 'CHIP') {
      shotKind = 'CHIP';
    } else if (cmd.action === 'FINESSE' || cmd.action === 'BLITZ') {
      shotKind = 'FINESSE';
    } else if (cmd.action === 'DRIVEN') {
      shotKind = 'DRIVEN';
    } else if (cmd.action === 'STUNNING' || charge > 0.72) {
      shotKind = 'POWER';
    } else {
      shotKind = 'NORMAL';
    }

    const phys = derivePlayerPhysicsProfile(shooter.profile, shooter.stamina / 100);
    const nearestOpp = context.findNearestOpponent(shooter);
    const ballDist = Math.hypot(ball.position.x - shooter.position.x, ball.position.z - shooter.position.z);

    // Body alignment relative to shot direction (stops back-turned laser exploits)
    const faceX = Math.sin(shooter.yaw);
    const faceZ = Math.cos(shooter.yaw);
    const bodyAlign = faceX * baseDirX + faceZ * baseDirZ;

    const shoStat = shooter.profile.attrs.sho / 100;
    const curStat = shooter.profile.attrs.cur / 100;
    const turnPenalty = computeBodyTurnShotPenalty({
      bodyAlign,
      shoStat,
      balanceStat: phys.balanceStability,
      isAcrobatic: shotKind === 'VOLLEY' && ball.position.y > 1.0,
    });

    const rightX = Math.cos(shooter.yaw);
    const rightZ = -Math.sin(shooter.yaw);
    const localRight = (ball.position.x - shooter.position.x) * rightX + (ball.position.z - shooter.position.z) * rightZ;

    const quality = computeKickQualityFactors({
      profile: shooter.profile,
      phys,
      playerVx: shooter.velocity.x,
      playerVz: shooter.velocity.z,
      playerYaw: shooter.yaw,
      kickDirX: baseDirX,
      kickDirZ: baseDirZ,
      ballDistFromPlayer: ballDist,
      ballHeight: ball.position.y,
      nearestDefenderDist: nearestOpp.distance,
      chargePower: charge,
      windupRatio: 0.35 + charge * 0.65,
      ballLocalRightOffset: localRight,
    });

    // Target height & base speed by shot type
    let baseSpeed: number;
    let targetY: number;
    let spinY = 0;
    let topspin = 0;

    if (shotKind === 'CHIP') {
      baseSpeed = 14.5 + charge * 5.0;
      targetY = clamp(goalH * (0.48 + charge * 0.25), 1.4, goalH - 0.35);
      topspin = -2.2;
    } else if (shotKind === 'FINESSE') {
      baseSpeed = 21.5 + charge * 7.5 + shoStat * 2.5;
      targetY = clamp(goalH * (0.46 + clamp(cmd.shotElevation, -0.5, 1) * 0.28 + charge * 0.16), 0.75, goalH - 0.32);
      const curveSign = cmd.shotCurve !== 0 ? Math.sign(cmd.shotCurve) : -(aimBiasZ || 1) * attackDir;
      spinY = curveSign * ((cmd.action === 'BLITZ' ? 7.8 : 5.4) + curStat * 3.8);
      topspin = cmd.action === 'BLITZ' ? 4.4 : 2.1;
    } else if (shotKind === 'DRIVEN') {
      baseSpeed = 27.5 + charge * 6.5 + shoStat * 3.0;
      targetY = clamp(0.45 + charge * 0.48, 0.35, 1.1);
      topspin = 1.6;
    } else if (shotKind === 'POWER') {
      baseSpeed = 29.0 + charge * 8.5 + shoStat * 3.5;
      targetY = clamp(goalH * (0.35 + charge * 0.42 + cmd.shotElevation * 0.22), 0.55, goalH - 0.28);
      topspin = cmd.action === 'STUNNING' ? 3.8 : 2.6;
      spinY = cmd.shotCurve * (2.8 + curStat * 2.2);
    } else if (shotKind === 'HEADER') {
      baseSpeed = 16.5 + charge * 6.5 + (shooter.profile.attrs.phy / 100) * 3.0;
      targetY = clamp(0.45 + charge * 1.15, 0.35, goalH - 0.55);
      topspin = 2.8;
    } else if (shotKind === 'VOLLEY') {
      baseSpeed = 25.0 + charge * 8.5 + shoStat * 3.2;
      targetY = clamp(0.85 + charge * 1.45, 0.5, goalH - 0.3);
      topspin = 3.2;
      spinY = cmd.shotCurve * 3.2;
    } else {
      baseSpeed = 22.0 + charge * 8.0 + shoStat * 2.8;
      targetY = clamp(0.55 + charge * 1.35 + cmd.shotElevation * 0.45, 0.4, goalH - 0.35);
      topspin = 1.8;
      spinY = cmd.shotCurve * 2.4;
    }

    const speed = clamp(baseSpeed * quality.powerMult * turnPenalty.powerMult, 11.0, 42.0);
    const totalDispersion = quality.dispersionRad * (1.15 - shoStat * 0.42) + turnPenalty.dispersionRad;
    const dispAngle = context.rng.signed() * totalDispersion;
    const elevScatter = context.rng.signed() * turnPenalty.elevationError * 0.45;

    const ballistic = solveBallisticVerticalVelocity({
      dist,
      speed,
      targetY: clamp(targetY + elevScatter, 0.25, goalH + 1.2),
      startY: ball.position.y,
      topspin,
      weather: context.weather,
      minVy: shotKind === 'CHIP' ? 6.5 : 0.4,
      maxVy: 18.5,
    });

    const curlOffset =
      Math.abs(spinY) > 0.25
        ? computeMagnusCurlLaunchOffset(dist, speed, spinY, context.weather) * turnPenalty.aimAssistMult
        : 0;

    const launchAngle = Math.atan2(baseDirX, baseDirZ) + dispAngle + curlOffset;

    ball.velocity.x = Math.sin(launchAngle) * speed;
    ball.velocity.y = ballistic.vy;
    ball.velocity.z = Math.cos(launchAngle) * speed;
    ball.angularVelocity.x = topspin;
    ball.angularVelocity.y = spinY;
    ball.angularVelocity.z = 0;
    ball.lastTouchTeam = shooter.team;
    ball.lastTouchPlayerId = shooter.id;
    ball.lastShooterId = shooter.id;
    ball.intendedReceiverId = null;
    ball.contactCooldown = 0.2;

    const foot: 'R' | 'L' | 'HEAD' = shotKind === 'HEADER' ? 'HEAD' : quality.usedFoot === -1 ? 'L' : 'R';
    if (foot !== 'HEAD') {
      shooter.lastTouchFoot = foot;
    }
    shooter.kickTimer = 0.30;
    shooter.touchCooldown = 0.25;

    context.transitionPossession(null, 'IN_FLIGHT_SHOT', 'SHOT_RELEASE');

    context.emitEvent({
      type: 'BALL_TOUCHED',
      tick: context.tick,
      simTime: context.simTime,
      playerId: shooter.id,
      team: shooter.team,
      touchKind: shotKind === 'HEADER' ? 'HEADER' : 'SHOT',
      foot,
      position: { ...ball.position },
    });

    context.emitEvent({
      type: 'SHOT_EXECUTED',
      tick: context.tick,
      simTime: context.simTime,
      shooterId: shooter.id,
      shotKind,
      power: charge,
    });
  }

  public reset(): void {
    // Stateless per-tick executor
  }
}
