import { describe, expect, it } from 'vitest';
import { BALL_RADIUS, PITCH_PRESETS, type PlayerProfile } from '../../src/types/game';
import {
  SimulationCoordinator,
  createDefaultSimulationSystems,
  createNeutralCommand,
  type GameplayEvent,
  type PlayerSimulationState,
} from '../../src/game/simulation';

function makePlayer(
  id: string,
  team: 'home' | 'away',
  x: number,
  z: number,
  attrOverrides: Partial<PlayerProfile['attrs']> = {},
): PlayerSimulationState {
  const profile: PlayerProfile = {
    id,
    name: id,
    nameAr: id,
    shirtName: id.toUpperCase(),
    number: 10,
    position: 'CM',
    ovr: 84,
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
      sho: 82,
      pas: 86,
      dri: 88,
      def: 70,
      phy: 76,
      sta: 86,
      cur: 85,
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
    yaw: Math.PI / 2,
    targetYaw: Math.PI / 2,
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
    aiRoleTag: 'MID',
    controlSource: 'HUMAN_P1',
  };
}

describe('Phase 3 — BallPhysicsSystem, BallControlSystem & BallContactSystem', () => {
  it('applies gravity, air drag, Magnus lateral curve, bounce, and rolling friction', () => {
    const coord = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'] }, createDefaultSimulationSystems());
    const b = coord.context.ball;
    b.position = { x: 0, y: 1.2, z: 0 };
    b.velocity = { x: 24, y: 6.0, z: 0 };
    b.angularVelocity = { x: 3.0, y: 6.0, z: 0 }; // sidespin + topspin
    b.possessionState = 'IN_FLIGHT_SHOT';

    let maxY = b.position.y;
    for (let i = 0; i < 60; i++) {
      coord.stepFixed();
      if (b.position.y > maxY) maxY = b.position.y;
    }

    expect(maxY).toBeGreaterThan(1.4);
    expect(b.position.x).toBeGreaterThan(12);
    // Lateral Magnus curve must bend ball noticeably off z = 0
    expect(Math.abs(b.position.z)).toBeGreaterThan(0.5);
    // Drag must reduce initial velocity magnitude
    expect(Math.hypot(b.velocity.x, b.velocity.y, b.velocity.z)).toBeLessThan(24);
  });

  it('detects swept high-speed goal crossings without tunneling and damps ball inside net', () => {
    const coord = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'] }, createDefaultSimulationSystems());
    const events: GameplayEvent[] = [];
    coord.subscribeEvents((evts) => events.push(...evts));

    const { halfL, goalDepth } = coord.context.pitch;
    const b = coord.context.ball;
    b.position = { x: halfL - 1.5, y: 1.2, z: 0.5 };
    b.velocity = { x: 42, y: 0.5, z: 0 }; // 151 km/h rocket
    b.lastShooterId = 'striker_1';
    b.possessionState = 'IN_FLIGHT_SHOT';

    for (let i = 0; i < 45; i++) {
      coord.stepFixed();
    }

    const goalEvt = events.find((e) => e.type === 'GOAL_SCORED');
    expect(goalEvt).toBeDefined();
    if (goalEvt && goalEvt.type === 'GOAL_SCORED') {
      expect(goalEvt.scoringTeam).toBe('home');
      expect(goalEvt.scorerId).toBe('striker_1');
    }
    expect(b.isInGoalNet).toBe(true);
    // Ball must remain contained inside the goal net depth
    expect(b.position.x).toBeLessThanOrEqual(halfL + goalDepth);
    expect(Math.abs(b.velocity.x)).toBeLessThan(12);
  });

  it('rebounds elastically off upright goalposts instead of passing through', () => {
    const coord = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'] }, createDefaultSimulationSystems());
    const { halfL, goalWidth } = coord.context.pitch;
    const b = coord.context.ball;
    b.position = { x: halfL - 0.8, y: 1.1, z: goalWidth * 0.5 };
    b.velocity = { x: 18, y: 0, z: 0 };
    b.possessionState = 'IN_FLIGHT_SHOT';

    for (let i = 0; i < 12; i++) {
      coord.stepFixed();
    }
    expect(b.isInGoalNet).toBe(false);
    expect(b.velocity.x).toBeLessThan(0); // bounced back onto the pitch
  });

  it('handles contextual first-touch trapping cleanly for skilled players and deflects rockets off bodies', () => {
    const coord = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'] }, createDefaultSimulationSystems());
    const events: GameplayEvent[] = [];
    coord.subscribeEvents((evts) => events.push(...evts));

    const receiver = makePlayer('r1', 'home', 0, 0, { dri: 94, pas: 92, pos: 90 });
    coord.context.setPlayers([receiver]);

    const b = coord.context.ball;
    b.position = { x: -0.6, y: BALL_RADIUS, z: 0 };
    b.velocity = { x: 9.0, y: 0, z: 0 };
    b.intendedReceiverId = 'r1';
    b.possessionState = 'IN_FLIGHT_PASS';

    coord.stepFixed();
    expect(b.ownerId).toBe('r1');
    expect(b.possessionState).toBe('CONTROLLED');
    expect(events.some((e) => e.type === 'BALL_TOUCHED' && e.touchKind === 'TRAP')).toBe(true);

    // Now test high-speed shot body deflection (outfield player cannot magnet-trap a 26 m/s shot!)
    const coord2 = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'] }, createDefaultSimulationSystems());
    const blocker = makePlayer('blk', 'away', 0, 0, { def: 88, phy: 86 });
    coord2.context.setPlayers([blocker]);
    coord2.context.ball.position = { x: -0.35, y: 1.0, z: 0 };
    coord2.context.ball.velocity = { x: 26, y: 0, z: 0 };
    coord2.context.ball.possessionState = 'IN_FLIGHT_SHOT';

    coord2.stepFixed();
    expect(coord2.context.ball.ownerId).toBeNull();
    expect(coord2.context.ball.velocity.x).toBeLessThan(10); // physically deflected!
  });

  it('keeps controlled dribbling unattached with alternating foot touches and releases if out of reach', () => {
    const coord = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'], seed: 77 }, createDefaultSimulationSystems());
    const events: GameplayEvent[] = [];
    coord.subscribeEvents((evts) => events.push(...evts));

    const dribbler = makePlayer('drib', 'home', 0, 0, { pac: 86, dri: 92 });
    coord.context.setPlayers([dribbler]);
    coord.context.ball.position = { x: 0.55, y: BALL_RADIUS, z: 0 };
    coord.context.transitionPossession('drib', 'CONTROLLED', 'TRAP');

    for (let i = 0; i < 60; i++) {
      coord.context.setCommand({
        ...createNeutralCommand('drib', 'HUMAN_P1'),
        moveX: 1,
        moveZ: 0,
        closeControl: true,
      });
      coord.stepFixed();
    }

    const sep = Math.hypot(
      coord.context.ball.position.x - dribbler.position.x,
      coord.context.ball.position.z - dribbler.position.z,
    );
    expect(sep).toBeGreaterThan(0.25); // never rigidly glued to player center!
    expect(sep).toBeLessThan(1.8);

    const dribbleTouches = events.filter((e) => e.type === 'BALL_TOUCHED' && e.touchKind === 'DRIBBLE');
    expect(dribbleTouches.length).toBeGreaterThan(0);

    // Push ball far out of control reach -> must release cleanly to FREE state
    coord.context.ball.position.x = dribbler.position.x + 6.0;
    coord.stepFixed();
    expect(coord.context.ball.ownerId).toBeNull();
    expect(coord.context.ball.possessionState).toBe('FREE');
  });
});
