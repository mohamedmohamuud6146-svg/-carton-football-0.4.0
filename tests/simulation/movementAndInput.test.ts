import { describe, expect, it } from 'vitest';
import { PITCH_PRESETS, type PlayerProfile } from '../../src/types/game';
import {
  SimulationCoordinator,
  buildTunedPhysicsProfile,
  createDefaultSimulationSystems,
  createNeutralCommand,
  normalizePlayerCommand,
  type PlayerSimulationState,
} from '../../src/game/simulation';

function makePlayer(
  id: string,
  team: 'home' | 'away',
  overrides: Partial<PlayerProfile> = {},
  attrOverrides: Partial<PlayerProfile['attrs']> = {},
): PlayerSimulationState {
  const profile: PlayerProfile = {
    id,
    name: id,
    nameAr: id,
    shirtName: id.toUpperCase(),
    number: 10,
    position: 'CM',
    ovr: 82,
    rarity: 'ELITE',
    style: 'BOX_TO_BOX',
    preferredFoot: 'R',
    heightCm: 180,
    skinTone: '#d9a077',
    hairColor: '#222222',
    hairStyle: 'short',
    bootColor: '#ffffff',
    club: 'Test FC',
    attrs: {
      pac: 78,
      acc: 78,
      sho: 75,
      pas: 78,
      dri: 78,
      def: 70,
      phy: 75,
      sta: 80,
      cur: 74,
      pos: 78,
      ...attrOverrides,
    },
    skills: [],
    level: 1,
    ...overrides,
  };
  return {
    id,
    team,
    slotIndex: 0,
    isGK: profile.position === 'GK',
    profile,
    homeNx: 0,
    homeNz: 0,
    position: { x: 0, y: 0, z: 0 },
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
    preferredFoot: profile.preferredFoot,
    lastTouchFoot: profile.preferredFoot,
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
    aiRoleTag: profile.position,
    controlSource: 'HUMAN_P1',
  };
}

describe('Phase 2 — PlayerInputSystem & PlayerMovementSystem', () => {
  it('normalizes analog stick diagonals, dead-zones, NaN values, and resolves sprint conflicts', () => {
    const dead = normalizePlayerCommand({
      ...createNeutralCommand('p1', 'HUMAN_P1'),
      moveX: 0.05,
      moveZ: 0.04,
      sprint: true,
    });
    expect(dead.moveMag).toBe(0);
    expect(dead.sprint).toBe(false);

    const diag = normalizePlayerCommand({
      ...createNeutralCommand('p1', 'HUMAN_P1'),
      moveX: 1,
      moveZ: 1,
      sprint: true,
    });
    expect(Math.hypot(diag.moveX, diag.moveZ)).toBeCloseTo(1.0, 6);
    expect(diag.moveMag).toBeCloseTo(1.0, 6);
    expect(diag.sprint).toBe(true);

    // Close control / shield must override sprint
    const conflict = normalizePlayerCommand({
      ...createNeutralCommand('p1', 'HUMAN_P1'),
      moveX: 1,
      moveZ: 0,
      sprint: true,
      shield: true,
      actionCharge: 4.5,
      shotElevation: Number.NaN,
    });
    expect(conflict.closeControl).toBe(true);
    expect(conflict.sprint).toBe(false);
    expect(conflict.actionCharge).toBe(1);
    expect(conflict.shotElevation).toBe(0);
  });

  it('differentiates fast sprinters, elite dribblers, and heavy defenders distinctly', () => {
    const winger = makePlayer(
      'winger',
      'home',
      { position: 'RW', style: 'PROLIFIC_WINGER', heightCm: 174 },
      { pac: 94, acc: 95, dri: 94, phy: 66 },
    );
    const cb = makePlayer(
      'cb',
      'away',
      { position: 'CB', style: 'DESTROYER', heightCm: 193 },
      { pac: 71, acc: 68, dri: 62, def: 90, phy: 92 },
    );

    const wingerPhys = buildTunedPhysicsProfile(winger);
    const cbPhys = buildTunedPhysicsProfile(cb);

    expect(wingerPhys.sprintSpeed).toBeGreaterThan(cbPhys.sprintSpeed);
    expect(wingerPhys.accelRate).toBeGreaterThan(cbPhys.accelRate);
    // Dribbler has noticeably sharper turning AND tighter ball control, not just speed!
    expect(wingerPhys.turnRateHighSpeed).toBeGreaterThan(cbPhys.turnRateHighSpeed);
    expect(wingerPhys.touchTightness).toBeGreaterThan(cbPhys.touchTightness);
    expect(cbPhys.shieldStrength).toBeGreaterThan(wingerPhys.shieldStrength);
  });

  it('accelerates, smoothly rotates 360° without teleporting, and stops cleanly with zero sliding jitter', () => {
    const coord = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'] }, createDefaultSimulationSystems());
    const p = makePlayer('h1', 'home', { position: 'ST', style: 'GOAL_POACHER' }, { pac: 89, acc: 91, dri: 84 });
    coord.context.setPlayers([p]);

    // Sprint right (+X) for 1 second (60 ticks)
    for (let i = 0; i < 60; i++) {
      coord.context.setCommand({
        ...createNeutralCommand('h1', 'HUMAN_P1'),
        moveX: 1,
        moveZ: 0,
        sprint: true,
      });
      coord.stepFixed();
    }
    expect(p.speed).toBeGreaterThan(7.5);
    expect(p.position.x).toBeGreaterThan(5);
    expect(p.stamina).toBeLessThan(100);
    expect(p.animationPhase).toBeGreaterThan(0);

    // Command instant 180° reversal (-X): yaw must turn smoothly (not snap instantaneously in 1 tick!)
    const yawBefore = p.yaw;
    coord.context.setCommand({
      ...createNeutralCommand('h1', 'HUMAN_P1'),
      moveX: -1,
      moveZ: 0,
      sprint: true,
    });
    coord.stepFixed();
    const yawStep = Math.abs(p.yaw - yawBefore);
    expect(yawStep).toBeGreaterThan(0);
    expect(yawStep).toBeLessThan(0.5);

    // Release input and let player stop smoothly without lingering sliding drift
    for (let i = 0; i < 90; i++) {
      coord.context.setCommand(createNeutralCommand('h1', 'HUMAN_P1'));
      coord.stepFixed();
    }
    expect(p.speed).toBe(0);
    expect(p.gait).toBe('IDLE');
  });

  it('drains stamina under sprint, recovers while idle, and degrades top speed when fatigued', () => {
    const coord = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'] }, createDefaultSimulationSystems());
    const fresh = makePlayer('fresh', 'home', {}, { pac: 86, acc: 86, sta: 75 });
    const tired = makePlayer('tired', 'home', {}, { pac: 86, acc: 86, sta: 75 });
    tired.stamina = 15;
    coord.context.setPlayers([fresh, tired]);

    for (let i = 0; i < 90; i++) {
      coord.context.setCommand({ ...createNeutralCommand('fresh', 'HUMAN_P1'), moveX: 1, sprint: true });
      coord.context.setCommand({ ...createNeutralCommand('tired', 'HUMAN_P1'), moveX: 1, sprint: true });
      coord.stepFixed();
    }
    expect(fresh.speed).toBeGreaterThan(tired.speed + 0.8);

    const lowSta = tired.stamina;
    for (let i = 0; i < 120; i++) {
      coord.context.setCommand(createNeutralCommand('tired', 'HUMAN_P1'));
      coord.stepFixed();
    }
    expect(tired.stamina).toBeGreaterThan(lowSta);
  });

  it('remains consistent across 30Hz, 60Hz, and 120Hz render frame rates', () => {
    const runAtFps = (fps: number) => {
      const coord = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'] }, createDefaultSimulationSystems());
      const p = makePlayer('runner', 'home');
      coord.context.setPlayers([p]);
      const frameDt = 1 / fps;
      const totalFrames = fps; // 1.0 second simulated
      for (let i = 0; i < totalFrames; i++) {
        coord.context.setCommand({ ...createNeutralCommand('runner', 'HUMAN_P1'), moveX: 1, sprint: true });
        coord.advanceFrame(frameDt);
      }
      return { x: p.position.x, speed: p.speed, ticks: coord.clock.getTickCount() };
    };

    const r30 = runAtFps(30);
    const r60 = runAtFps(60);
    const r120 = runAtFps(120);

    expect(r60.ticks).toBe(60);
    expect(Math.abs(r30.x - r60.x)).toBeLessThan(0.25);
    expect(Math.abs(r120.x - r60.x)).toBeLessThan(0.25);
  });
});
