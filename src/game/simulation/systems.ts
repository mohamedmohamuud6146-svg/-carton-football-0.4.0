import { BallContactSystem } from './BallContactSystem';
import { BallControlSystem } from './BallControlSystem';
import { BallPhysicsSystem } from './BallPhysicsSystem';
import { CollisionTackleSystem } from './CollisionTackleSystem';
import { DribblingSkillSystem } from './DribblingSkillSystem';
import { FootballAISystem } from './FootballAISystem';
import { GoalkeeperSystem } from './GoalkeeperSystem';
import { PassingSystem } from './PassingSystem';
import { PlayerAnimationSystem } from './PlayerAnimationSystem';
import { PlayerInputSystem } from './PlayerInputSystem';
import { PlayerMovementSystem } from './PlayerMovementSystem';
import { ShootingSystem } from './ShootingSystem';
import { TeamTacticsSystem } from './TeamTacticsSystem';
import type { ISimulationSystem } from './types';

export {
  BallContactSystem,
  BallControlSystem,
  BallPhysicsSystem,
  CollisionTackleSystem,
  DribblingSkillSystem,
  FootballAISystem,
  GoalkeeperSystem,
  PassingSystem,
  PlayerAnimationSystem,
  PlayerInputSystem,
  PlayerMovementSystem,
  ShootingSystem,
  TeamTacticsSystem,
};

/** Instantiates all 13 implemented gameplay simulation systems in canonical pipeline order. */
export function createDefaultSimulationSystems(): ISimulationSystem[] {
  return [
    new PlayerInputSystem(),
    new TeamTacticsSystem(),
    new FootballAISystem(),
    new GoalkeeperSystem(),
    new PlayerMovementSystem(),
    new DribblingSkillSystem(),
    new PassingSystem(),
    new ShootingSystem(),
    new CollisionTackleSystem(),
    new BallContactSystem(),
    new BallControlSystem(),
    new BallPhysicsSystem(),
    new PlayerAnimationSystem(),
  ];
}
