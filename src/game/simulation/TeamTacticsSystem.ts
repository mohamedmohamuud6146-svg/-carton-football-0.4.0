import {
  SIMULATION_PIPELINE_ORDER,
  type ISimulationContext,
  type ISimulationSystem,
  type SimulationSystemId,
  type TeamTacticalState,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function updateSide(tactics: TeamTacticalState, context: ISimulationContext, scoreDiff: number): void {
  const attackDir = tactics.team === 'home' ? 1 : -1;
  const totalSec = Math.max(60, context.matchMinutes * 60);
  const progress = clamp(context.matchClockSeconds / totalSec, 0, 1);

  let basePress = 0.52;
  let baseWidth = 0.72;
  let baseCompact = 0.6;
  let lineOffset = 0;

  switch (tactics.style) {
    case 'HIGH_PRESS':
      basePress = 0.88;
      baseCompact = 0.76;
      lineOffset = 10;
      break;
    case 'TIKI_TAKA':
      basePress = 0.56;
      baseWidth = 0.84;
      lineOffset = 4;
      break;
    case 'COUNTER':
      basePress = 0.42;
      baseCompact = 0.72;
      lineOffset = -4;
      break;
    case 'BALANCED':
    default:
      break;
  }

  let mentalityBias = 0;
  if (tactics.mentality === 'ATTACKING') mentalityBias += 0.16;
  else if (tactics.mentality === 'DEFENSIVE') mentalityBias -= 0.18;

  if (progress > 0.72 && scoreDiff < 0) mentalityBias += 0.25;
  else if (progress > 0.78 && scoreDiff > 0) mentalityBias -= 0.22;

  tactics.pressingIntensity = clamp(basePress + mentalityBias * 0.25, 0.15, 0.98);
  tactics.widthFactor = clamp(baseWidth, 0.4, 1);
  tactics.compactnessFactor = clamp(baseCompact, 0.35, 0.95);
  tactics.defensiveLineX = clamp(
    context.ball.position.x * 0.35 + attackDir * (lineOffset + mentalityBias * 8),
    -context.pitch.halfL + 16,
    context.pitch.halfL - 16,
  );
  tactics.offsideTrapActive = tactics.pressingIntensity > 0.78 && context.ball.position.x * attackDir < 12;
}

/**
 * Phase 7 — TeamTacticsSystem
 * Dynamically adapts team defensive line, pressing intensity, width, compactness,
 * and offside trap activation from tactical style, mentality, scoreline, and match clock.
 */
export class TeamTacticsSystem implements ISimulationSystem {
  public readonly id: SimulationSystemId = 'team_tactics';
  public readonly order: number = SIMULATION_PIPELINE_ORDER.indexOf('team_tactics');
  public readonly phaseTag = 'PHASE_7';
  public readonly implemented = true;

  public update(context: ISimulationContext, _dt: number): void {
    const scoreDiff = context.stats.homeScore - context.stats.awayScore;
    updateSide(context.homeTactics, context, scoreDiff);
    updateSide(context.awayTactics, context, -scoreDiff);
  }

  public reset(): void {
    // Tactics re-evaluated cleanly from context every tick
  }
}
