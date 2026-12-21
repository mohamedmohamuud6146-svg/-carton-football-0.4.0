import {
  BALL_MASS,
  BALL_RADIUS,
  type DifficultyLevel,
  type MatchContextType,
  type MatchMode,
  type MatchPhase,
  type MatchStats,
  type MatchTempo,
  type PitchSpec,
  type TeamSide,
  type WeatherMode,
} from '../../types/game';
import { DeterministicRng } from './SimulationRng';
import type {
  BallPossessionState,
  BallSimulationState,
  GameplayEvent,
  ISimulationContext,
  NormalizedPlayerCommand,
  PlayerSimulationState,
  PossessionTransitionReason,
  PossessionTransitionRecord,
  SimulationConfig,
  SimulationRng,
  TeamTacticalState,
} from './types';

export function createEmptyMatchStats(): MatchStats {
  return {
    homeScore: 0,
    awayScore: 0,
    homeShots: 0,
    awayShots: 0,
    homeOnTarget: 0,
    awayOnTarget: 0,
    homePasses: 0,
    awayPasses: 0,
    homePossessionTicks: 0,
    awayPossessionTicks: 0,
    homeSaves: 0,
    awaySaves: 0,
    homeTackles: 0,
    awayTackles: 0,
    homeCorners: 0,
    awayCorners: 0,
    homeThrowIns: 0,
    awayThrowIns: 0,
    homeFouls: 0,
    awayFouls: 0,
    homeOffsides: 0,
    awayOffsides: 0,
    homeYellowCards: 0,
    awayYellowCards: 0,
    homeRedCards: 0,
    awayRedCards: 0,
  };
}

export function createInitialBallState(): BallSimulationState {
  return {
    position: { x: 0, y: BALL_RADIUS, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    angularVelocity: { x: 0, y: 0, z: 0 },
    visualSpin: { x: 0, y: 0, z: 0 },
    radius: BALL_RADIUS,
    mass: BALL_MASS,
    possessionState: 'FREE',
    ownerId: null,
    lastTouchTeam: null,
    lastTouchPlayerId: null,
    intendedReceiverId: null,
    lastShooterId: null,
    passLockTimer: 0,
    contactCooldown: 0,
    isSetPieceLive: true,
    isInGoalNet: false,
  };
}

export function createDefaultTeamTactics(team: TeamSide, pitch: PitchSpec): TeamTacticalState {
  const ownSide = team === 'home' ? -1 : 1;
  return {
    team,
    style: 'BALANCED',
    mentality: 'BALANCED',
    defensiveLineX: ownSide * pitch.halfL * 0.42,
    pressingIntensity: 0.55,
    widthFactor: 0.72,
    compactnessFactor: 0.65,
    offsideTrapActive: false,
    counterAttackTimer: 0,
  };
}

export function createNeutralCommand(
  playerId: string,
  source: NormalizedPlayerCommand['source'] = 'AI',
  timestamp = 0,
): NormalizedPlayerCommand {
  return {
    playerId,
    source,
    moveX: 0,
    moveZ: 0,
    moveMag: 0,
    sprint: false,
    closeControl: false,
    jockey: false,
    shield: false,
    callRun: false,
    gkRush: false,
    action: 'NONE',
    actionCharge: 0,
    shotElevation: 0,
    shotCurve: 0,
    aimX: 0,
    aimZ: 0,
    timestamp,
  };
}

const MAX_POSSESSION_HISTORY = 128;

/**
 * Pure simulation context holding match state decoupled from Three.js rendering.
 * Enforces explicit possession transitions, event buffering, and accurate spatial queries.
 */
export class GameplayContext implements ISimulationContext {
  public readonly pitch: PitchSpec;
  public readonly rng: SimulationRng;

  public mode: MatchMode;
  public contextType: MatchContextType;
  public difficulty: DifficultyLevel;
  public weather: WeatherMode;
  public tempo: MatchTempo;
  public matchMinutes: number;

  public phase: MatchPhase = 'KICKOFF';
  public half: 1 | 2 = 1;
  public paused = false;
  public tick = 0;
  public simTime = 0;
  public matchClockSeconds = 0;
  public addedMinutes = 0;
  public stoppageAccumSec = 0;

  public players: PlayerSimulationState[] = [];
  public ball: BallSimulationState;
  public commands = new Map<string, NormalizedPlayerCommand>();
  public homeTactics: TeamTacticalState;
  public awayTactics: TeamTacticalState;
  public stats: MatchStats;

  private readonly eventBuffer: GameplayEvent[] = [];
  private readonly _possessionHistory: PossessionTransitionRecord[] = [];
  private readonly playerMap = new Map<string, PlayerSimulationState>();

  constructor(config: SimulationConfig) {
    this.pitch = config.pitch;
    this.mode = config.mode ?? '11v11';
    this.contextType = config.contextType ?? 'FRIENDLY';
    this.difficulty = config.difficulty ?? 'NORMAL';
    this.weather = config.weather ?? 'NIGHT';
    this.tempo = config.tempo ?? 'BALANCED';
    this.matchMinutes = config.matchMinutes ?? 3;
    this.rng = new DeterministicRng(config.seed ?? 20260401);

    this.ball = createInitialBallState();
    this.homeTactics = createDefaultTeamTactics('home', this.pitch);
    this.awayTactics = createDefaultTeamTactics('away', this.pitch);
    this.stats = createEmptyMatchStats();
  }

  public get possessionHistory(): readonly PossessionTransitionRecord[] {
    return this._possessionHistory;
  }

  public setPlayers(players: PlayerSimulationState[]): void {
    this.players = players;
    this.playerMap.clear();
    for (const p of players) {
      this.playerMap.set(p.id, p);
    }
  }

  public addPlayer(player: PlayerSimulationState): void {
    const existingIdx = this.players.findIndex((p) => p.id === player.id);
    if (existingIdx >= 0) {
      this.players[existingIdx] = player;
    } else {
      this.players.push(player);
    }
    this.playerMap.set(player.id, player);
  }

  public getPlayerById(id: string): PlayerSimulationState | undefined {
    return this.playerMap.get(id);
  }

  public getPlayersByTeam(team: TeamSide, includeSentOff = false): PlayerSimulationState[] {
    const out: PlayerSimulationState[] = [];
    for (const p of this.players) {
      if (p.team !== team) continue;
      if (!includeSentOff && p.sentOff) continue;
      out.push(p);
    }
    return out;
  }

  /**
   * Computes actual nearest active teammate distance from live positions.
   * Replaces legacy hardcoded `distNearestMate: 10` in engine.ts.
   */
  public findNearestTeammate(
    player: PlayerSimulationState,
  ): { player: PlayerSimulationState | null; distance: number } {
    let best: PlayerSimulationState | null = null;
    let bestDistSq = Number.POSITIVE_INFINITY;
    for (const other of this.players) {
      if (other.id === player.id || other.team !== player.team || other.sentOff) continue;
      const dx = other.position.x - player.position.x;
      const dz = other.position.z - player.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = other;
      }
    }
    return {
      player: best,
      distance: best ? Math.sqrt(bestDistSq) : Number.POSITIVE_INFINITY,
    };
  }

  /**
   * Computes actual nearest active opponent distance from live positions.
   */
  public findNearestOpponent(
    player: PlayerSimulationState,
  ): { player: PlayerSimulationState | null; distance: number } {
    let best: PlayerSimulationState | null = null;
    let bestDistSq = Number.POSITIVE_INFINITY;
    for (const other of this.players) {
      if (other.team === player.team || other.sentOff) continue;
      const dx = other.position.x - player.position.x;
      const dz = other.position.z - player.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = other;
      }
    }
    return {
      player: best,
      distance: best ? Math.sqrt(bestDistSq) : Number.POSITIVE_INFINITY,
    };
  }

  public setCommand(command: NormalizedPlayerCommand): void {
    this.commands.set(command.playerId, command);
  }

  public getCommand(playerId: string): NormalizedPlayerCommand | undefined {
    return this.commands.get(playerId);
  }

  public clearCommands(): void {
    this.commands.clear();
  }

  public emitEvent(event: GameplayEvent): void {
    this.eventBuffer.push(event);
  }

  public drainEvents(): GameplayEvent[] {
    if (this.eventBuffer.length === 0) return [];
    const copy = this.eventBuffer.slice();
    this.eventBuffer.length = 0;
    return copy;
  }

  public peekEvents(): readonly GameplayEvent[] {
    return this.eventBuffer;
  }

  public setPhase(nextPhase: MatchPhase): void {
    if (this.phase === nextPhase) return;
    const previousPhase = this.phase;
    this.phase = nextPhase;
    this.emitEvent({
      type: 'PHASE_CHANGED',
      tick: this.tick,
      simTime: this.simTime,
      previousPhase,
      nextPhase,
    });
  }

  /**
   * Atomically updates ball ownership and possession state, recording history and
   * emitting a typed POSSESSION_CHANGED event when a real transition occurs.
   */
  public transitionPossession(
    nextOwnerId: string | null,
    nextState: BallPossessionState,
    reason: PossessionTransitionReason,
  ): PossessionTransitionRecord | null {
    const validatedOwnerId = nextOwnerId && this.playerMap.has(nextOwnerId) ? nextOwnerId : null;
    const resolvedState: BallPossessionState =
      validatedOwnerId === null && nextState === 'CONTROLLED' ? 'FREE' : nextState;

    const prevOwner = this.ball.ownerId;
    const prevState = this.ball.possessionState;
    if (prevOwner === validatedOwnerId && prevState === resolvedState) {
      return null;
    }

    this.ball.ownerId = validatedOwnerId;
    this.ball.possessionState = resolvedState;
    if (validatedOwnerId) {
      const owner = this.playerMap.get(validatedOwnerId);
      if (owner) {
        this.ball.lastTouchPlayerId = owner.id;
        this.ball.lastTouchTeam = owner.team;
      }
      if (resolvedState === 'CONTROLLED') {
        this.ball.intendedReceiverId = null;
        this.ball.passLockTimer = 0;
      }
    }

    const record: PossessionTransitionRecord = {
      tick: this.tick,
      simTime: this.simTime,
      previousOwnerId: prevOwner,
      nextOwnerId: validatedOwnerId,
      previousState: prevState,
      nextState: resolvedState,
      reason,
    };
    this._possessionHistory.push(record);
    if (this._possessionHistory.length > MAX_POSSESSION_HISTORY) {
      this._possessionHistory.shift();
    }

    this.emitEvent({
      type: 'POSSESSION_CHANGED',
      ...record,
    });
    return record;
  }

  public resetMatchState(): void {
    this.tick = 0;
    this.simTime = 0;
    this.matchClockSeconds = 0;
    this.addedMinutes = 0;
    this.stoppageAccumSec = 0;
    this.half = 1;
    this.paused = false;
    this.phase = 'KICKOFF';
    this.ball = createInitialBallState();
    this.homeTactics = createDefaultTeamTactics('home', this.pitch);
    this.awayTactics = createDefaultTeamTactics('away', this.pitch);
    this.stats = createEmptyMatchStats();
    this.commands.clear();
    this.eventBuffer.length = 0;
    this._possessionHistory.length = 0;
    this.rng.reset();
  }
}
