import { describe, expect, it } from 'vitest';
import { BALL_RADIUS, PITCH_PRESETS, type PlayerProfile } from '../../src/types/game';
import { EngineBridge, createNeutralCommand, type PlayerSimulationState } from '../../src/game/simulation';

function makePlayer(id: string, team: 'home' | 'away', x: number, z: number): PlayerSimulationState {
  const profile: PlayerProfile = {
    id,
    name: id,
    nameAr: id,
    shirtName: id.toUpperCase(),
    number: 9,
    position: 'ST',
    ovr: 86,
    rarity: 'ELITE',
    style: 'GOAL_POACHER',
    preferredFoot: 'R',
    heightCm: 182,
    skinTone: '#d9a077',
    hairColor: '#222222',
    hairStyle: 'short',
    bootColor: '#ffffff',
    club: 'Bridge FC',
    attrs: { pac: 87, acc: 88, sho: 87, pas: 80, dri: 86, def: 45, phy: 82, sta: 86, cur: 82, pos: 88 },
    skills: [],
    level: 1,
  };
  return {
    id,
    team,
    slotIndex: 0,
    isGK: false,
    profile,
    homeNx: x / 62,
    homeNz: z / 40,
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
    aiRoleTag: 'NONE',
    controlSource: 'HUMAN_P1',
  };
}

describe('Phase 9: EngineBridge Safe Facade', () => {
  it('advances fixed-step simulation and emits clean interpolated render snapshots', () => {
    const p1 = makePlayer('st', 'home', 0, 0);
    const bridge = new EngineBridge({ pitch: PITCH_PRESETS['11v11'], seed: 42 }, [p1]);
    bridge.coordinator.context.ball.position = { x: 0.6, y: BALL_RADIUS, z: 0 };
    bridge.coordinator.context.transitionPossession('st', 'CONTROLLED', 'TRAP');

    const cmd = createNeutralCommand('st', 'HUMAN_P1');
    cmd.moveX = 1;
    cmd.moveMag = 0.9;
    cmd.sprint = true;
    bridge.submitCommand(cmd);

    let snap = bridge.advanceFrame(1 / 60);
    for (let i = 0; i < 30; i++) {
      snap = bridge.advanceFrame(1 / 60);
    }

    expect(snap.players).toHaveLength(1);
    expect(snap.players[0].position.x).toBeGreaterThan(1.5);
    expect(snap.players[0].stamina).toBeLessThan(100);
    expect(snap.metrics?.activeSystemCount).toBe(13);
  });

  it('supports runtime system toggling without breaking snapshot integrity', () => {
    const bridge = new EngineBridge({ pitch: PITCH_PRESETS['11v11'], seed: 7 }, [makePlayer('p1', 'home', 0, 0)]);
    expect(bridge.setSystemEnabled('player_animation', false)).toBe(true);
    const snap = bridge.stepFixed();
    expect(snap.metrics?.activeSystemCount).toBe(12);
  });
});
