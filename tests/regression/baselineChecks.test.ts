import { describe, expect, it } from 'vitest';
import { BALL_MASS, BALL_RADIUS, PITCH_PRESETS, PLAYER_BASE_HEIGHT } from '../../src/types/game';
import { FIXED_SIM_DT, SIMULATION_PIPELINE_ORDER } from '../../src/game/simulation';
import { evaluateRoleOnBallDecision, buildPlayerAIBrain, getPlayerRoleGroup } from '../../src/game/playerAI';
import { buildPlayerPersonality } from '../../src/game/rules';

describe('Regression — Baseline Invariants Preserved in Phase 1', () => {
  it('preserves canonical pitch, ball, and player physical constants', () => {
    expect(BALL_RADIUS).toBe(0.18);
    expect(BALL_MASS).toBe(0.43);
    expect(PLAYER_BASE_HEIGHT).toBe(1.85);
    expect(PITCH_PRESETS['11v11'].halfL).toBe(62);
    expect(PITCH_PRESETS['11v11'].halfW).toBe(40);
    expect(FIXED_SIM_DT).toBeCloseTo(1 / 60, 8);
  });

  it('preserves explicit deterministic 13-system pipeline order', () => {
    expect(SIMULATION_PIPELINE_ORDER).toHaveLength(13);
    expect(SIMULATION_PIPELINE_ORDER[0]).toBe('player_input');
    expect(SIMULATION_PIPELINE_ORDER[SIMULATION_PIPELINE_ORDER.length - 1]).toBe('player_animation');
  });

  it('preserves existing playerAI brain and role decision exports', () => {
    const profile = {
      id: 'p_st_1',
      name: 'Erling Haaland',
      nameAr: 'إيرلينغ هالاند',
      shirtName: 'HAALAND',
      number: 9,
      position: 'ST' as const,
      ovr: 91,
      rarity: 'EPIC' as const,
      style: 'GOAL_POACHER' as const,
      preferredFoot: 'L' as const,
      heightCm: 194,
      skinTone: '#f1c27d',
      hairColor: '#e5c158',
      hairStyle: 'swept' as const,
      bootColor: '#00ff88',
      club: 'Manchester City',
      attrs: { pac: 89, acc: 82, sho: 93, pas: 66, dri: 80, def: 45, phy: 88, sta: 78, cur: 74, pos: 95 },
      skills: ['FIRST_TIME_SHOT' as const, 'AERIAL_SUPERIORITY' as const],
      level: 1,
    };
    const personality = buildPlayerPersonality(profile);
    const brain = buildPlayerAIBrain(profile, personality);
    const decision = evaluateRoleOnBallDecision(brain, {
      roleGroup: getPlayerRoleGroup('ST'),
      position: 'ST',
      gkOffLineDist: 2.0,
      ownGoalDist: 90,
      distToGoal: 14,
      distNearestOpp: 6,
      distNearestMate: 8,
      isPressured: false,
      isInOwnHalf: false,
      isCounterAttack: true,
      isWideZone: false,
      staminaPct: 90,
      scoreDiff: 0,
      difficulty: 'NORMAL',
      hasClearShotLane: true,
    });
    expect(decision).not.toBeNull();
    expect(decision?.action).toBeTypeOf('string');
  });
});
