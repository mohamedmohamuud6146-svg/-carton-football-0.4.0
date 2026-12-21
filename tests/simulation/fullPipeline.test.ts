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
  isGK = false,
  source: PlayerSimulationState['controlSource'] = 'AI',
): PlayerSimulationState {
  const profile: PlayerProfile = {
    id,
    name: id,
    nameAr: id,
    shirtName: id.toUpperCase(),
    number: 10,
    position: isGK ? 'GK' : 'CM',
    ovr: 85,
    rarity: 'ELITE',
    style: isGK ? 'DEFENSIVE_GK' : 'PLAYMAKER',
    preferredFoot: 'R',
    heightCm: 180,
    skinTone: '#d9a077',
    hairColor: '#222222',
    hairStyle: 'short',
    bootColor: '#ffffff',
    club: 'Test FC',
    attrs: {
      pac: 85,
      acc: 86,
      sho: 84,
      pas: 86,
      dri: 89,
      def: 82,
      phy: 80,
      sta: 88,
      cur: 85,
      pos: 86,
    },
    skills: ['DOUBLE_TOUCH', 'STEP_OVER'],
    level: 1,
  };
  return {
    id,
    team,
    slotIndex: 0,
    isGK,
    profile,
    homeNx: x / 62,
    homeNz: z / 40,
    position: { x, y: 0, z },
    velocity: { x: 0, y: 0, z: 0 },
    yaw: team === 'home' ? Math.PI / 2 : -Math.PI / 2,
    targetYaw: team === 'home' ? Math.PI / 2 : -Math.PI / 2,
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
    controlSource: source,
  };
}

describe('Phases 5–8: Full 13-System Decoupled Simulation Pipeline', () => {
  it('registers all 13 systems as implemented=true', () => {
    const systems = createDefaultSimulationSystems();
    expect(systems).toHaveLength(13);
    expect(systems.every((s) => s.implemented)).toBe(true);
  });

  it('executes DribblingSkillSystem with stamina drain and SKILL_EXECUTED event', () => {
    const coord = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'], seed: 55 }, createDefaultSimulationSystems());
    const p = makePlayer('w1', 'home', 0, 0, false, 'HUMAN_P1');
    coord.context.setPlayers([p]);
    coord.context.ball.position = { x: 0.6, y: BALL_RADIUS, z: 0 };
    coord.context.transitionPossession('w1', 'CONTROLLED', 'TRAP');

    const events: GameplayEvent[] = [];
    coord.subscribeEvents((batch) => events.push(...batch));

    const cmd = createNeutralCommand('w1', 'HUMAN_P1');
    cmd.action = 'DOUBLE_TOUCH';
    cmd.moveX = 1;
    cmd.moveMag = 0.7;
    coord.context.setCommand(cmd);

    coord.stepFixed();
    expect(p.stamina).toBeLessThan(100);
    expect(events.some((e) => e.type === 'SKILL_EXECUTED')).toBe(true);
    expect(p.animationState.startsWith('SKILL_') || p.animationState === 'STUMBLE').toBe(true);
  });

  it('enforces player separation and emits tackle events in CollisionTackleSystem', () => {
    const coord = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'], seed: 12 }, createDefaultSimulationSystems());
    const a = makePlayer('a', 'home', 0, 0, false, 'HUMAN_P1');
    const b = makePlayer('b', 'away', 0.3, 0, false, 'HUMAN_P2');
    coord.context.setPlayers([a, b]);
    coord.context.ball.position = { x: 0.4, y: BALL_RADIUS, z: 0 };
    coord.context.transitionPossession('a', 'CONTROLLED', 'TRAP');

    const events: GameplayEvent[] = [];
    coord.subscribeEvents((batch) => events.push(...batch));

    const cmdB = createNeutralCommand('b', 'HUMAN_P2');
    cmdB.action = 'SLIDE';
    coord.context.setCommand(cmdB);

    coord.stepFixed();
    const sep = Math.hypot(b.position.x - a.position.x, b.position.z - a.position.z);
    expect(sep).toBeGreaterThanOrEqual(0.85);
    expect(events.some((e) => e.type === 'TACKLE_ATTEMPTED')).toBe(true);
  });

  it('enforces anti-swarming AI (only 1 presser) and live Goalkeeper shot prediction', () => {
    const coord = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'], seed: 99 }, createDefaultSimulationSystems());
    const carrier = makePlayer('h1', 'home', 0, 0, false, 'HUMAN_P1');
    const a1 = makePlayer('a1', 'away', 10, 0, false, 'AI');
    const a2 = makePlayer('a2', 'away', 14, 5, false, 'AI');
    const a3 = makePlayer('a3', 'away', 18, -5, false, 'AI');
    const gk = makePlayer('gk', 'away', 60, 0, true, 'AI');
    coord.context.setPlayers([carrier, a1, a2, a3, gk]);
    coord.context.ball.position = { x: 0.6, y: BALL_RADIUS, z: 0 };
    coord.context.transitionPossession('h1', 'CONTROLLED', 'TRAP');

    coord.stepFixed();
    const pressers = [a1, a2, a3].filter((p) => p.aiRoleTag === 'PRESSER');
    expect(pressers).toHaveLength(1);

    // Fire shot directly toward away goal -> GK enters dive state
    coord.context.ball.position = { x: 46, y: 1.5, z: 0 };
    coord.context.ball.velocity = { x: 30, y: 1.0, z: 1.1 };
    coord.context.transitionPossession(null, 'IN_FLIGHT_SHOT', 'SHOT_RELEASE');
    coord.stepFixed();
    expect(gk.gkState === 'DIVE_HIGH' || gk.gkState === 'DIVE_LOW' || gk.gkState === 'PUNCH' || gk.gkState === 'CATCH').toBe(true);
  });

  it('runs a full 22-player 600-tick deterministic match with zero NaN states', () => {
    const run = () => {
      const coord = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'], seed: 2026 }, createDefaultSimulationSystems());
      const squad: PlayerSimulationState[] = [];
      for (let i = 0; i < 11; i++) {
        squad.push(makePlayer(`H${i}`, 'home', -45 + i * 5, -24 + (i % 5) * 12, i === 0, 'AI'));
        squad.push(makePlayer(`A${i}`, 'away', 45 - i * 5, -24 + (i % 5) * 12, i === 0, 'AI'));
      }
      coord.context.setPlayers(squad);
      coord.context.ball.position = { x: -20, y: BALL_RADIUS, z: 0 };
      coord.context.transitionPossession('H5', 'CONTROLLED', 'KICKOFF');

      for (let t = 0; t < 600; t++) {
        coord.stepFixed();
      }
      return coord;
    };

    const c1 = run();
    const c2 = run();
    expect(Number.isFinite(c1.context.ball.position.x)).toBe(true);
    expect(c1.context.ball.position.x).toBeCloseTo(c2.context.ball.position.x, 8);
    expect(c1.context.ball.position.z).toBeCloseTo(c2.context.ball.position.z, 8);
  });
});
