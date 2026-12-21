import type {
  DifficultyLevel,
  MatchContextType,
  MatchMode,
  MatchPhase,
  MatchStats,
  MatchTempo,
  PitchSpec,
  PlayerProfile,
  TacticMentality,
  TacticStyle,
  TeamSide,
  WeatherMode,
} from '../../types/game';
import type { DribblingMode, ProSkillMoveId } from '../dribblingEngine';
import type { LocomotionGait, TurnManeuverType } from '../movementPhysics';

/** Baseline fixed simulation timestep preserved from FootballEngine (60 Hz). */
export const FIXED_SIM_DT = 1 / 60;

/** Default maximum frame delta accepted by SimulationClock to prevent spiral-of-death. */
export const DEFAULT_MAX_FRAME_DT = 0.05;

export interface Vec3State {
  x: number;
  y: number;
  z: number;
}

export interface AngularVelocityState {
  x: number; // topspin / backspin roll axis (rad/s)
  y: number; // sidespin / Magnus curve axis (rad/s)
  z: number; // lateral roll axis (rad/s)
}

export type BallPossessionState =
  | 'FREE'
  | 'CONTROLLED'
  | 'CONTESTED'
  | 'IN_FLIGHT_PASS'
  | 'IN_FLIGHT_SHOT'
  | 'SET_PIECE';

export type PossessionTransitionReason =
  | 'KICKOFF'
  | 'TRAP'
  | 'INTERCEPTION'
  | 'TACKLE'
  | 'PASS_RELEASE'
  | 'SHOT_RELEASE'
  | 'CLEARANCE'
  | 'GK_SAVE'
  | 'GK_CLAIM'
  | 'OUT_OF_BOUNDS'
  | 'FOUL'
  | 'GOAL'
  | 'DISPOSSESSION'
  | 'SET_PIECE_RESET';

export type GoalkeeperActionState =
  | 'NONE'
  | 'READY'
  | 'DIVE_HIGH'
  | 'DIVE_LOW'
  | 'PUNCH'
  | 'CATCH'
  | 'CATCH_LOW'
  | 'RUSH_SPREAD'
  | 'PUNT';

export type SimulationSystemId =
  | 'player_input'
  | 'team_tactics'
  | 'football_ai'
  | 'goalkeeper'
  | 'player_movement'
  | 'dribbling_skill'
  | 'passing'
  | 'shooting'
  | 'collision_tackle'
  | 'ball_contact'
  | 'ball_control'
  | 'ball_physics'
  | 'player_animation';

/**
 * Explicit deterministic system update order executed every fixed simulation tick.
 * Input & tactics run before AI, AI before movement/actions, physical interactions
 * before ball integration, and animation strictly reads the resulting state last.
 */
export const SIMULATION_PIPELINE_ORDER: readonly SimulationSystemId[] = [
  'player_input',
  'team_tactics',
  'football_ai',
  'goalkeeper',
  'player_movement',
  'dribbling_skill',
  'passing',
  'shooting',
  'collision_tackle',
  'ball_contact',
  'ball_control',
  'ball_physics',
  'player_animation',
] as const;

export interface PlayerSimulationState {
  id: string;
  team: TeamSide;
  slotIndex: number;
  isGK: boolean;
  profile: PlayerProfile;

  // Tactical anchor (normalized pitch coordinates in [-1, 1])
  homeNx: number;
  homeNz: number;

  // Kinematics (independent of Three.js rigs)
  position: Vec3State;
  velocity: Vec3State;
  yaw: number;
  targetYaw: number;
  speed: number;

  // Physical state
  stamina: number; // 0..100
  balance: number; // 0..1
  gait: LocomotionGait;
  turnType: TurnManeuverType;
  dribbleMode: DribblingMode;
  grounded: boolean;

  // Ball interaction & control timers
  touchCooldown: number;
  preferredFoot: 'R' | 'L';
  lastTouchFoot: 'R' | 'L';
  shielding: boolean;

  // Action & recovery states
  kickTimer: number;
  slideTimer: number;
  standingTackleTimer: number;
  skillTimer: number;
  activeSkill: 'NONE' | ProSkillMoveId;
  diveTimer: number;
  diveDir: number;
  gkState: GoalkeeperActionState;
  gkActionTimer: number;
  headerTimer: number;
  stunTimer: number;
  staggerTimer: number;
  fallTimer: number;
  recoveryTimer: number;

  // Disciplinary & availability
  yellowCards: number;
  sentOff: boolean;

  // Read-only animation synchronization phase/tag (written by PlayerAnimationSystem)
  animationState: string;
  animationPhase: number;

  // AI cadence tracking (replaces unused _runDecision parameter)
  aiDecisionCooldown: number;
  aiRoleTag: string;
  controlSource: 'HUMAN_P1' | 'HUMAN_P2' | 'REMOTE' | 'AI';
}

export interface BallSimulationState {
  position: Vec3State;
  velocity: Vec3State;
  angularVelocity: AngularVelocityState;
  visualSpin: Vec3State;

  radius: number;
  mass: number;

  possessionState: BallPossessionState;
  ownerId: string | null;
  lastTouchTeam: TeamSide | null;
  lastTouchPlayerId: string | null;
  intendedReceiverId: string | null;
  lastShooterId: string | null;

  passLockTimer: number;
  contactCooldown: number;
  isSetPieceLive: boolean;
  isInGoalNet: boolean;
}

export type CommandActionType =
  | 'NONE'
  | 'PASS'
  | 'THROUGH'
  | 'CROSS'
  | 'SHOT'
  | 'FINESSE'
  | 'CHIP'
  | 'DRIVEN'
  | 'STUNNING'
  | 'BLITZ'
  | 'SKILL'
  | 'DOUBLE_TOUCH'
  | 'RAINBOW'
  | 'FAKE_SHOT'
  | 'SLIDE'
  | 'STANDING_TACKLE'
  | 'SWITCH_PLAYER';

export interface NormalizedPlayerCommand {
  playerId: string;
  source: 'HUMAN_P1' | 'HUMAN_P2' | 'REMOTE' | 'AI';
  moveX: number; // [-1, 1]
  moveZ: number; // [-1, 1]
  moveMag: number; // [0, 1]
  sprint: boolean;
  closeControl: boolean;
  jockey: boolean;
  shield: boolean;
  callRun: boolean;
  gkRush: boolean;
  action: CommandActionType;
  actionCharge: number; // [0, 1]
  shotElevation: number; // [-1, 1]
  shotCurve: number; // [-1, 1]
  aimX: number; // [-1, 1]
  aimZ: number; // [-1, 1]
  timestamp: number;
}

export interface PossessionTransitionRecord {
  tick: number;
  simTime: number;
  previousOwnerId: string | null;
  nextOwnerId: string | null;
  previousState: BallPossessionState;
  nextState: BallPossessionState;
  reason: PossessionTransitionReason;
}

export type GameplayEvent =
  | {
      type: 'POSSESSION_CHANGED';
      tick: number;
      simTime: number;
      previousOwnerId: string | null;
      nextOwnerId: string | null;
      previousState: BallPossessionState;
      nextState: BallPossessionState;
      reason: PossessionTransitionReason;
    }
  | {
      type: 'BALL_TOUCHED';
      tick: number;
      simTime: number;
      playerId: string;
      team: TeamSide;
      touchKind: 'DRIBBLE' | 'TRAP' | 'PASS' | 'SHOT' | 'CROSS' | 'CLEAR' | 'HEADER' | 'GK_SAVE';
      foot: 'R' | 'L' | 'HEAD' | 'HAND';
      position: Vec3State;
    }
  | {
      type: 'PASS_EXECUTED';
      tick: number;
      simTime: number;
      passerId: string;
      receiverId: string | null;
      passKind: 'GROUND' | 'DRIVEN' | 'THROUGH' | 'LOFTED_THROUGH' | 'LONG' | 'CROSS';
      power: number;
    }
  | {
      type: 'SHOT_EXECUTED';
      tick: number;
      simTime: number;
      shooterId: string;
      shotKind: 'NORMAL' | 'POWER' | 'DRIVEN' | 'FINESSE' | 'CHIP' | 'VOLLEY' | 'HEADER';
      power: number;
    }
  | {
      type: 'SKILL_EXECUTED';
      tick: number;
      simTime: number;
      playerId: string;
      skillId: ProSkillMoveId;
    }
  | {
      type: 'TACKLE_ATTEMPTED';
      tick: number;
      simTime: number;
      tacklerId: string;
      targetId: string | null;
      kind: 'STANDING' | 'SLIDING' | 'SHOULDER';
      wonBall: boolean;
      foul: boolean;
    }
  | {
      type: 'FOUL_CALLED';
      tick: number;
      simTime: number;
      offenderId: string;
      victimId: string | null;
      card: 'NONE' | 'YELLOW' | 'RED';
      penalty: boolean;
    }
  | {
      type: 'GOAL_SCORED';
      tick: number;
      simTime: number;
      scoringTeam: TeamSide;
      scorerId: string | null;
    }
  | {
      type: 'PHASE_CHANGED';
      tick: number;
      simTime: number;
      previousPhase: MatchPhase;
      nextPhase: MatchPhase;
    }
  | {
      type: 'CLOCK_HALF_ENDED';
      tick: number;
      simTime: number;
      half: 1 | 2;
      final: boolean;
    };

export interface TeamTacticalState {
  team: TeamSide;
  style: TacticStyle;
  mentality: TacticMentality;
  defensiveLineX: number;
  pressingIntensity: number; // 0..1
  widthFactor: number; // 0..1
  compactnessFactor: number; // 0..1
  offsideTrapActive: boolean;
  counterAttackTimer: number;
}

export interface SimulationRng {
  next(): number;
  range(min: number, max: number): number;
  int(minInclusive: number, maxInclusive: number): number;
  chance(probability: number): boolean;
  signed(): number;
  getSeed(): number;
  getState(): number;
  reset(seed?: number): void;
}

export interface SimulationConfig {
  pitch: PitchSpec;
  mode?: MatchMode;
  contextType?: MatchContextType;
  difficulty?: DifficultyLevel;
  weather?: WeatherMode;
  tempo?: MatchTempo;
  matchMinutes?: number;
  seed?: number;
}

export interface SystemTimingMetric {
  systemId: SimulationSystemId;
  durationMs: number;
  enabled: boolean;
}

export interface SimulationStepMetrics {
  tick: number;
  fixedDt: number;
  totalDurationMs: number;
  activeSystemCount: number;
  systems: SystemTimingMetric[];
  emittedEventCount: number;
}

export interface ISimulationContext {
  readonly pitch: PitchSpec;
  readonly rng: SimulationRng;
  mode: MatchMode;
  contextType: MatchContextType;
  difficulty: DifficultyLevel;
  weather: WeatherMode;
  tempo: MatchTempo;
  matchMinutes: number;
  phase: MatchPhase;
  half: 1 | 2;
  paused: boolean;
  tick: number;
  simTime: number;
  matchClockSeconds: number;
  addedMinutes: number;
  stoppageAccumSec: number;
  players: PlayerSimulationState[];
  ball: BallSimulationState;
  commands: Map<string, NormalizedPlayerCommand>;
  homeTactics: TeamTacticalState;
  awayTactics: TeamTacticalState;
  stats: MatchStats;
  readonly possessionHistory: readonly PossessionTransitionRecord[];
  getPlayerById(id: string): PlayerSimulationState | undefined;
  getPlayersByTeam(team: TeamSide, includeSentOff?: boolean): PlayerSimulationState[];
  findNearestTeammate(player: PlayerSimulationState): { player: PlayerSimulationState | null; distance: number };
  findNearestOpponent(player: PlayerSimulationState): { player: PlayerSimulationState | null; distance: number };
  setCommand(command: NormalizedPlayerCommand): void;
  getCommand(playerId: string): NormalizedPlayerCommand | undefined;
  clearCommands(): void;
  emitEvent(event: GameplayEvent): void;
  drainEvents(): GameplayEvent[];
  peekEvents(): readonly GameplayEvent[];
  setPhase(nextPhase: MatchPhase): void;
  transitionPossession(
    nextOwnerId: string | null,
    nextState: BallPossessionState,
    reason: PossessionTransitionReason,
  ): PossessionTransitionRecord | null;
}

export interface ISimulationSystem {
  readonly id: SimulationSystemId;
  readonly order: number;
  readonly phaseTag: string;
  readonly implemented: boolean;
  update(context: ISimulationContext, dt: number): void;
  reset?(context: ISimulationContext): void;
}
