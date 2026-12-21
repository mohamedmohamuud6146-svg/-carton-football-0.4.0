import { describe, expect, it } from 'vitest';
import { BALL_RADIUS, PITCH_PRESETS, type PlayerProfile } from '../../src/types/game';
import {
  SimulationCoordinator,
  createDefaultSimulationSystems,
  createNeutralCommand,
  selectBestPassTarget,
  type GameplayEvent,
  type PlayerSimulationState,
} from '../../src/game/simulation';

function makePlayer(
  id: string,
  team: 'home' | 'away',
  x: number,
  z: number,
  yaw = Math.PI / 2,
  attrOverrides: Partial<PlayerProfile['attrs']> = {},
): PlayerSimulationState {
  const profile: PlayerProfile = {
    id,
    name: id,
    nameAr: id,
    shirtName: id.toUpperCase(),
    number: 10,
    position: 'CM',
    ovr: 85,
    rarity: 'ELITE',
    style: 'PLAYMAKER',
    preferredFoot: 'R',
    heightCm: 180,
    skinTone: '#d9a077',
    hairColor: '#222222',
    hairStyle: 'short',
    bootColor: '#ffffff',
    club: 'Test FC',
    attrs: {
      pac: 84,
      acc: 85,
      sho: 86,
      pas: 88,
      dri: 88,
      def: 70,
      phy: 78,
      sta: 88,
      cur: 88,
      pos: 85,
      ...attrOverrides,
    },
    skills: [],
    level: 1,
  };
  return {
    id,
    team,
    slotIndex: 0,
    isGK: false,
    profile,
    homeNx: 0,
    homeNz: 0,
    position: { x, y: 0, z },
    velocity: { x: 0, y: 0, z: 0 },
    yaw,
    targetYaw: yaw,
    speed: 0,
    stamina: 100,
    balance: 1,
    gait: 'IDLE',
    turnType: 'NONE',
    dribbleMode: 'CLOSE_CONTROL',
    grounded: true,
    touchCooldown: 0,
    preferredFoot: 'R',
    lastTouchFoot: 'R',
    shielding: false,
    kickTimer: 0,
    slideTimer: 0,
    standingTackleTimer: 0,
    skillTimer: 0,
    activeSkill: 'NONE',
    diveTimer: 0,
    diveDir: 0,
    gkState: 'NONE',
    gkActionTimer: 0,
    headerTimer: 0,
    stunTimer: 0,
    staggerTimer: 0,
    fallTimer: 0,
    recoveryTimer: 0,
    yellowCards: 0,
    sentOff: false,
    animationState: 'IDLE',
    animationPhase: 0,
    aiDecisionCooldown: 0,
    aiRoleTag: 'NONE',
    controlSource: 'HUMAN_P1',
  };
}

function setupCoordinator(players: PlayerSimulationState[], seed = 42) {
  const coord = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'], seed });
  for (const sys of createDefaultSimulationSystems()) {
    coord.registerSystem(sys);
  }
  coord.context.setPlayers(players);
  return coord;
}

describe('Phase 4: PassingSystem & ShootingSystem', () => {
  it('selects open teammate over defender-blocked lane when passing', () => {
    const passer = makePlayer('p1', 'home', 0, 0, Math.PI / 2);
    const blockedMate = makePlayer('m_blocked', 'home', 16, 0.5);
    const openMate = makePlayer('m_open', 'home', 15, 5);
    const defender = makePlayer('opp1', 'away', 8, 0.25);

    const coord = setupCoordinator([passer, blockedMate, openMate, defender]);
    const pick = selectBestPassTarget(coord.context, passer, 1, 0.1, 'GROUND');

    expect(pick).not.toBeNull();
    expect(pick?.player.id).toBe('m_open');
    expect(pick!.laneClearance).toBeGreaterThan(2);
  });

  it('executes ground, through, and curved cross passes with IN_FLIGHT_PASS transition and events', () => {
    const passer = makePlayer('p1', 'home', 10, 18, Math.PI / 2);
    const runner = makePlayer('st', 'home', 36, 0, Math.PI / 2);
    runner.velocity = { x: 6, y: 0, z: 0 };

    const coord = setupCoordinator([passer, runner]);
    const ctx = coord.context;
    ctx.ball.position = { x: 10.6, y: BALL_RADIUS, z: 18 };
    ctx.transitionPossession('p1', 'CONTROLLED', 'TRAP');

    const events: GameplayEvent[] = [];
    coord.subscribeEvents((batch) => events.push(...batch));

    const cmd = createNeutralCommand('p1', 'HUMAN_P1');
    cmd.action = 'CROSS';
    cmd.actionCharge = 0.7;
    cmd.aimX = 1;
    cmd.aimZ = -0.8;
    ctx.setCommand(cmd);

    coord.stepFixed();

    expect(ctx.ball.possessionState).toBe('IN_FLIGHT_PASS');
    expect(ctx.ball.ownerId).toBeNull();
    expect(ctx.ball.intendedReceiverId).toBe('st');
    expect(ctx.ball.velocity.y).toBeGreaterThan(3.5);
    expect(Math.abs(ctx.ball.angularVelocity.y)).toBeGreaterThan(2);
    expect(events.some((e) => e.type === 'PASS_EXECUTED' && e.passKind === 'CROSS')).toBe(true);
    expect(events.some((e) => e.type === 'BALL_TOUCHED' && e.touchKind === 'CROSS')).toBe(true);
  });

  it('fires a lofted through ball that leads ahead of a sprinting striker', () => {
    const mid = makePlayer('cm', 'home', 0, 0, Math.PI / 2);
    const striker = makePlayer('st', 'home', 22, 2, Math.PI / 2);
    striker.velocity = { x: 8, y: 0, z: 0 };

    const coord = setupCoordinator([mid, striker]);
    const ctx = coord.context;
    ctx.ball.position = { x: 0.7, y: BALL_RADIUS, z: 0 };
    ctx.transitionPossession('cm', 'CONTROLLED', 'TRAP');

    const events: GameplayEvent[] = [];
    coord.subscribeEvents((batch) => events.push(...batch));

    const cmd = createNeutralCommand('cm', 'HUMAN_P1');
    cmd.action = 'THROUGH';
    cmd.actionCharge = 0.85;
    cmd.aimX = 1;
    cmd.aimZ = 0.08;
    ctx.setCommand(cmd);

    coord.stepFixed();

    expect(ctx.ball.possessionState).toBe('IN_FLIGHT_PASS');
    expect(ctx.ball.intendedReceiverId).toBe('st');
    expect(ctx.ball.velocity.y).toBeGreaterThan(3.0);
    expect(events.some((e) => e.type === 'PASS_EXECUTED' && e.passKind === 'LOFTED_THROUGH')).toBe(true);
  });

  it('penalizes 180-degree back-turned shots compared to squared-up shots', () => {
    const squared = makePlayer('st_sq', 'home', 40, 0, Math.PI / 2, { sho: 90, cur: 88 });
    const turned = makePlayer('st_bk', 'home', 40, 0, -Math.PI / 2, { sho: 90, cur: 88 });

    const c1 = setupCoordinator([squared], 123);
    c1.context.ball.position = { x: 40.6, y: BALL_RADIUS, z: 0 };
    c1.context.transitionPossession('st_sq', 'CONTROLLED', 'TRAP');
    const cmd1 = createNeutralCommand('st_sq', 'HUMAN_P1');
    cmd1.action = 'SHOT';
    cmd1.actionCharge = 0.8;
    c1.context.setCommand(cmd1);
    c1.stepFixed();

    const c2 = setupCoordinator([turned], 123);
    c2.context.ball.position = { x: 39.4, y: BALL_RADIUS, z: 0 };
    c2.context.transitionPossession('st_bk', 'CONTROLLED', 'TRAP');
    const cmd2 = createNeutralCommand('st_bk', 'HUMAN_P1');
    cmd2.action = 'SHOT';
    cmd2.actionCharge = 0.8;
    c2.context.setCommand(cmd2);
    c2.stepFixed();

    const speedSquared = Math.hypot(c1.context.ball.velocity.x, c1.context.ball.velocity.z);
    const speedTurned = Math.hypot(c2.context.ball.velocity.x, c2.context.ball.velocity.z);

    expect(c1.context.ball.possessionState).toBe('IN_FLIGHT_SHOT');
    expect(c2.context.ball.possessionState).toBe('IN_FLIGHT_SHOT');
    expect(speedSquared).toBeGreaterThan(speedTurned + 3.0);
  });

  it('executes finesse shots with strong Magnus spin that reach goal and trigger GOAL_SCORED', () => {
    const shooter = makePlayer('rw', 'home', 44, -6, Math.atan2(18, 6), { sho: 92, cur: 95 });
    const coord = setupCoordinator([shooter], 77);
    const ctx = coord.context;
    ctx.ball.position = { x: 44.5, y: BALL_RADIUS, z: -5.8 };
    ctx.transitionPossession('rw', 'CONTROLLED', 'TRAP');

    const events: GameplayEvent[] = [];
    coord.subscribeEvents((batch) => events.push(...batch));

    const cmd = createNeutralCommand('rw', 'HUMAN_P1');
    cmd.action = 'FINESSE';
    cmd.actionCharge = 0.65;
    cmd.aimZ = 0.5;
    ctx.setCommand(cmd);

    coord.stepFixed();
    ctx.clearCommands();
    for (let i = 0; i < 120; i++) {
      coord.stepFixed();
    }

    const shotEvt = events.find((e) => e.type === 'SHOT_EXECUTED');
    expect(shotEvt).toBeDefined();
    expect(shotEvt?.type === 'SHOT_EXECUTED' && shotEvt.shotKind).toBe('FINESSE');
    expect(ctx.ball.lastShooterId).toBe('rw');
    expect(events.some((e) => e.type === 'GOAL_SCORED' && e.scoringTeam === 'home')).toBe(true);
  });
});
