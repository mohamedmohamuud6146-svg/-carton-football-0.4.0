import { describe, expect, it, vi } from 'vitest';
import { BALL_MASS, BALL_RADIUS, PITCH_PRESETS, type PlayerProfile } from '../../src/types/game';
import {
  DeterministicRng,
  FIXED_SIM_DT,
  GameplayContext,
  SIMULATION_PIPELINE_ORDER,
  SimulationClock,
  SimulationCoordinator,
  createDefaultSimulationSystems,
  createNeutralCommand,
  type ISimulationSystem,
  type PlayerSimulationState,
  type SimulationSystemId,
} from '../../src/game/simulation';

function makeTestProfile(id: string, position: PlayerProfile['position'] = 'CM', ovr = 85): PlayerProfile {
  return {
    id,
    name: id,
    nameAr: id,
    shirtName: id.toUpperCase(),
    number: 10,
    position,
    ovr,
    rarity: 'ELITE',
    style: position === 'GK' ? 'OFFENSIVE_GK' : 'BOX_TO_BOX',
    preferredFoot: 'R',
    heightCm: 182,
    skinTone: '#d9a077',
    hairColor: '#222222',
    hairStyle: 'short',
    bootColor: '#ffffff',
    club: 'Test FC',
    attrs: {
      pac: 84,
      acc: 85,
      sho: 80,
      pas: 86,
      dri: 85,
      def: 76,
      phy: 79,
      sta: 88,
      cur: 80,
      pos: 84,
    },
    skills: [],
    level: 1,
  };
}

function makeTestPlayer(
  id: string,
  team: 'home' | 'away',
  x: number,
  z: number,
  isGK = false,
): PlayerSimulationState {
  return {
    id,
    team,
    slotIndex: 0,
    isGK,
    profile: makeTestProfile(id, isGK ? 'GK' : 'CM'),
    homeNx: x / PITCH_PRESETS['11v11'].halfL,
    homeNz: z / PITCH_PRESETS['11v11'].halfW,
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
    aiRoleTag: isGK ? 'GK' : 'MID',
    controlSource: 'AI',
  };
}

describe('Phase 1 — Simulation Foundations', () => {
  it('DeterministicRng produces identical sequences for identical seeds and resets cleanly', () => {
    const rngA = new DeterministicRng(1337);
    const rngB = new DeterministicRng(1337);

    const seqA = Array.from({ length: 12 }, () => rngA.next());
    const seqB = Array.from({ length: 12 }, () => rngB.next());
    expect(seqA).toEqual(seqB);

    rngA.reset();
    expect(rngA.next()).toBe(seqA[0]);

    for (let i = 0; i < 200; i++) {
      const n = rngA.range(-5, 10);
      expect(n).toBeGreaterThanOrEqual(-5);
      expect(n).toBeLessThan(10);
      const k = rngA.int(1, 6);
      expect(k).toBeGreaterThanOrEqual(1);
      expect(k).toBeLessThanOrEqual(6);
      const s = rngA.signed();
      expect(s).toBeGreaterThanOrEqual(-1);
      expect(s).toBeLessThanOrEqual(1);
    }
    expect(rngA.chance(0)).toBe(false);
    expect(rngA.chance(1)).toBe(true);
  });

  it('SimulationClock preserves 1/60s fixed step across varied frame rates and clamps spikes', () => {
    const clock = new SimulationClock();
    expect(clock.fixedDt).toBeCloseTo(1 / 60, 8);

    const dts: number[] = [];
    // Simulate 120Hz frames (12 frames of 1/120s == 0.1s == 6 fixed steps)
    for (let i = 0; i < 12; i++) {
      clock.advance(1 / 120, (dt) => dts.push(dt));
    }
    expect(dts.length).toBe(6);
    expect(clock.getTickCount()).toBe(6);
    expect(clock.getSimTime()).toBeCloseTo(0.1, 6);
    for (const dt of dts) {
      expect(dt).toBeCloseTo(FIXED_SIM_DT, 8);
    }

    // Spike clamping: huge 2.0s stall clamps to maxFrameDt (0.05s = 3 steps at 60Hz)
    const spikeResult = clock.advance(2.0, () => {});
    expect(spikeResult.clampedRawDt).toBeCloseTo(0.05, 6);
    expect(spikeResult.stepsExecuted).toBe(3);

    // Slow motion scaling (0.5x)
    clock.reset();
    clock.setTimeScale(0.5);
    const slowRes = clock.advance(0.05, () => {});
    expect(slowRes.stepsExecuted).toBe(1);
    expect(slowRes.alpha).toBeGreaterThanOrEqual(0);
    expect(slowRes.alpha).toBeLessThanOrEqual(1);
  });

  it('GameplayContext tracks atomic possession transitions and computes real teammate/opponent distances', () => {
    const ctx = new GameplayContext({
      pitch: PITCH_PRESETS['11v11'],
      seed: 42,
    });
    expect(ctx.ball.radius).toBe(BALL_RADIUS);
    expect(ctx.ball.mass).toBe(BALL_MASS);
    expect(ctx.ball.possessionState).toBe('FREE');
    expect(ctx.ball.ownerId).toBeNull();

    const h1 = makeTestPlayer('h1', 'home', 0, 0);
    const h2 = makeTestPlayer('h2', 'home', 3, 4); // distance = 5.0m (NOT hardcoded 10!)
    const h3 = makeTestPlayer('h3', 'home', 20, 0);
    const a1 = makeTestPlayer('a1', 'away', 6, 8); // distance from h1 = 10.0m
    const aSentOff = makeTestPlayer('a2', 'away', 0.5, 0);
    aSentOff.sentOff = true;
    ctx.setPlayers([h1, h2, h3, a1, aSentOff]);

    const nearestMate = ctx.findNearestTeammate(h1);
    expect(nearestMate.player?.id).toBe('h2');
    expect(nearestMate.distance).toBeCloseTo(5, 6);

    const nearestOpp = ctx.findNearestOpponent(h1);
    expect(nearestOpp.player?.id).toBe('a1'); // ignores sent-off player
    expect(nearestOpp.distance).toBeCloseTo(10, 6);

    // Possession transitions emit events and enforce invariants
    const rec1 = ctx.transitionPossession('h1', 'CONTROLLED', 'TRAP');
    expect(rec1).not.toBeNull();
    expect(ctx.ball.ownerId).toBe('h1');
    expect(ctx.ball.lastTouchTeam).toBe('home');

    // Duplicate transition is a no-op
    expect(ctx.transitionPossession('h1', 'CONTROLLED', 'TRAP')).toBeNull();

    // Unknown owner cannot hold CONTROLLED state
    const rec2 = ctx.transitionPossession('ghost', 'CONTROLLED', 'DISPOSSESSION');
    expect(rec2?.nextOwnerId).toBeNull();
    expect(rec2?.nextState).toBe('FREE');
    expect(ctx.ball.possessionState).toBe('FREE');

    expect(ctx.possessionHistory.length).toBe(2);
    const events = ctx.drainEvents();
    expect(events.length).toBe(2);
    expect(events[0].type).toBe('POSSESSION_CHANGED');
    expect(ctx.drainEvents().length).toBe(0);

    // Command storage
    const cmd = createNeutralCommand('h1', 'HUMAN_P1', 1);
    ctx.setCommand(cmd);
    expect(ctx.getCommand('h1')?.source).toBe('HUMAN_P1');
  });

  it('SimulationCoordinator executes systems in canonical pipeline order and supports toggling/metrics', () => {
    const executionOrder: SimulationSystemId[] = [];
    const makeSpySystem = (id: SimulationSystemId, order: number): ISimulationSystem => ({
      id,
      order,
      phaseTag: 'TEST',
      implemented: true,
      update: () => {
        executionOrder.push(id);
      },
      reset: vi.fn(),
    });

    // Register intentionally out of order
    const sysAnim = makeSpySystem('player_animation', 99);
    const sysInput = makeSpySystem('player_input', 1);
    const sysBall = makeSpySystem('ball_physics', 50);
    const sysAi = makeSpySystem('football_ai', 20);

    const coordinator = new SimulationCoordinator(
      { pitch: PITCH_PRESETS['11v11'], seed: 99 },
      [sysAnim, sysInput, sysBall, sysAi],
    );

    const listener = vi.fn();
    const unsub = coordinator.subscribeEvents(listener);
    coordinator.context.setPhase('PLAYING');

    const metrics = coordinator.stepFixed();
    expect(executionOrder).toEqual(['player_input', 'football_ai', 'ball_physics', 'player_animation']);
    expect(metrics.tick).toBe(1);
    expect(metrics.activeSystemCount).toBe(4);
    expect(metrics.emittedEventCount).toBe(1);
    expect(listener).toHaveBeenCalledTimes(1);

    // Disable one system safely for phased cutover
    executionOrder.length = 0;
    coordinator.setSystemEnabled('football_ai', false);
    const metrics2 = coordinator.stepFixed();
    expect(executionOrder).toEqual(['player_input', 'ball_physics', 'player_animation']);
    expect(metrics2.activeSystemCount).toBe(3);

    // Pause stops advanceFrame execution
    executionOrder.length = 0;
    coordinator.context.paused = true;
    const pausedRes = coordinator.advanceFrame(0.05);
    expect(pausedRes.stepsExecuted).toBe(0);
    expect(executionOrder.length).toBe(0);

    coordinator.reset();
    expect(coordinator.clock.getTickCount()).toBe(0);
    expect(sysInput.reset).toHaveBeenCalledTimes(1);
    unsub();
  });

  it('registers all 13 scaffolded target systems matching SIMULATION_PIPELINE_ORDER', () => {
    const systems = createDefaultSimulationSystems();
    const coordinator = new SimulationCoordinator({ pitch: PITCH_PRESETS['11v11'] }, systems);
    expect(coordinator.getRegisteredSystemIds()).toEqual([...SIMULATION_PIPELINE_ORDER]);
    expect(systems.length).toBe(13);

    // Ensure 60 consecutive ticks execute cleanly in headless mode
    for (let i = 0; i < 60; i++) {
      coordinator.stepFixed();
    }
    expect(coordinator.clock.getTickCount()).toBe(60);
    expect(coordinator.clock.getSimTime()).toBeCloseTo(1.0, 6);
  });
});
