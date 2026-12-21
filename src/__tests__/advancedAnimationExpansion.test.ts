import { describe, expect, it } from 'vitest';
import {
  ALL_ANIMATION_STATES,
  applyAdditiveAnimationLayer,
  blendUpperBodyLayer,
  computeDynamicBlendSpeed,
  computeRootMotionDelta,
  computeTargetPoseForState,
  createFootLockState,
  createNeutralPose,
  derivePlayerAnimStyle,
  evaluateAnimationState,
  matchBestMotionState,
  pollAnimationEvents,
  sampleLocomotionBlendSpace,
  solveTwoBoneLegIK,
  updateFootLock,
  type AnimationContext,
} from '../game/animationSystem';
import {
  auditAnimationCoverage,
  batchValidateAnimationClips,
  buildThreeAnimationClip,
  retargetTrackName,
  validateImportedAnimationClip,
  validateImportedSkeleton,
} from '../game/animationLibrary';
import {
  evaluateFirstTouchControl,
  executeProSkillMove,
  SKILL_MOVE_SPECS,
} from '../game/dribblingEngine';
import { derivePlayerPhysicsProfile } from '../game/movementPhysics';
import type { PlayerProfile } from '../types/game';

function makePlayer(overrides: Partial<PlayerProfile> = {}): PlayerProfile {
  return {
    id: 'anim_p',
    name: 'Anim Star',
    nameAr: 'نجم الحركة',
    shirtName: 'STAR',
    number: 7,
    position: 'RW',
    ovr: 89,
    club: 'Pro FC',
    style: 'PROLIFIC_WINGER',
    preferredFoot: 'R',
    heightCm: 176,
    rarity: 'ELITE',
    attrs: {
      pac: 93,
      acc: 94,
      sho: 86,
      pas: 85,
      dri: 94,
      def: 48,
      phy: 68,
      sta: 90,
      cur: 87,
      pos: 88,
    },
    skills: ['DOUBLE_TOUCH'],
    skinTone: '#c68642',
    hairStyle: 'fade',
    hairColor: '#1a1a1a',
    bootColor: '#facc15',
    level: 1,
    ...overrides,
  };
}

function makeCtx(overrides: Partial<AnimationContext> = {}): AnimationContext {
  return {
    isGK: false,
    gkAnim: 'NONE',
    gkAnimTimer: 0,
    diveTimer: 0,
    diveDir: 1,
    isThrowing: false,
    isCelebrating: false,
    acrobaticKind: 'NONE',
    bicycleTimer: 0,
    headerTimer: 0,
    slideTimer: 0,
    standingTackleTimer: 0,
    fallTimer: 0,
    fallKind: 'NONE',
    recoveryTimer: 0,
    staggerTimer: 0,
    contactLeanTimer: 0,
    contactLeanDir: 1,
    blitzAnimTimer: 0,
    crossAnimTimer: 0,
    doubleTouchTimer: 0,
    kickAnimTimer: 0,
    kickFoot: 1,
    actionAnimState: null,
    actionAnimTimer: 0,
    controlTouchAnim: null,
    controlTouchTimer: 0,
    skillTimer: 0,
    skillType: 'NONE',
    isChargingShot: false,
    chargePower: 0,
    hasBall: false,
    dribbleMode: 'NORMAL_RUN',
    gait: 'IDLE',
    turnType: 'NONE',
    speed: 0,
    sprintSpeed: 9.8,
    stamina: 95,
    leanPitch: 0,
    leanBank: 0,
    stridePhase: 0.9,
    raiseHand: false,
    nearOppThreat: false,
    clockSec: 5.5,
    slotIndex: 2,
    ...overrides,
  };
}

describe('CARTOON FOOTBALL — Advanced Animation Expansion Suite', () => {
  it('1. Full catalog has 160+ unique animation states across all 14 categories with zero NaN poses', () => {
    const audit = auditAnimationCoverage();
    expect(audit.totalStates).toBeGreaterThanOrEqual(160);
    expect(audit.hasDuplicates).toBe(false);
    expect(audit.byCategory.REFEREE).toBe(12);
    expect(audit.byCategory.GOALKEEPER).toBeGreaterThanOrEqual(20);
    expect(audit.byCategory.SHOOTING).toBeGreaterThanOrEqual(16);
    expect(audit.byCategory.PASSING).toBeGreaterThanOrEqual(16);

    const out = createNeutralPose();
    for (const state of ALL_ANIMATION_STATES) {
      computeTargetPoseForState(
        state,
        makeCtx({
          actionAnimState: state,
          actionAnimTimer: 0.18,
          controlTouchTimer: 0.14,
          kickAnimTimer: 0.18,
          diveTimer: 0.25,
          gkAnimTimer: 0.25,
          bicycleTimer: 0.25,
          headerTimer: 0.22,
          standingTackleTimer: 0.16,
          slideTimer: 0.2,
          contactLeanTimer: 0.15,
          staggerTimer: 0.2,
          recoveryTimer: 0.2,
          skillTimer: 0.2,
          skillType: 'MCGEADY_SPIN',
          proSkillId: 'MCGEADY_SPIN',
          speed: 6.8,
        }),
        out,
      );
      for (const v of Object.values(out)) {
        expect(Number.isFinite(v)).toBe(true);
      }
    }
  });

  it('2. McGeady Spin, Scoop Turn, and Cruyff Turn have real specs, impulses, and distinct animations', () => {
    const profile = makePlayer();
    const phys = derivePlayerPhysicsProfile(profile, 95);
    const ids = ['MCGEADY_SPIN', 'SCOOP_TURN', 'CRUYFF_TURN'] as const;
    const poses = ids.map((id) => {
      const outcome = executeProSkillMove({
        skillId: id,
        profile,
        phys,
        playerYaw: 0,
        desireDirX: 0,
        desireDirZ: 1,
        sideSign: 1,
        staminaPct: 95,
        nearestDefenderDist: 1.8,
        randomRoll: 0.2,
      });
      expect(outcome.success).toBe(true);
      expect(Math.hypot(outcome.ballVx, outcome.ballVz)).toBeGreaterThan(2);

      const pose = createNeutralPose();
      computeTargetPoseForState(
        'DRIB_SKILL_EXEC',
        makeCtx({
          skillTimer: SKILL_MOVE_SPECS[id].duration * 0.5,
          skillType: id,
          proSkillId: id,
          skillPhase: 'EXECUTION',
        }),
        pose,
      );
      return pose;
    });

    expect(poses[0].bodyRotY).not.toBeCloseTo(poses[1].bodyRotY, 2);
    expect(poses[1].bodyY).not.toBeCloseTo(poses[2].bodyY, 2);
  });

  it('3. Contextual First Touch chooses head, chest, thigh, bounce, and ground reception accurately', () => {
    const phys = derivePlayerPhysicsProfile(makePlayer(), 95);
    const base = {
      incomingVx: 10,
      incomingVz: 0,
      playerYaw: Math.PI / 2,
      desireDirX: 1,
      desireDirZ: 0,
      hasMoveInput: true,
      phys,
      isIntendedReceiver: true,
      nearestDefenderDist: 5,
      preferredFoot: 'R' as const,
    };
    expect(evaluateFirstTouchControl({ ...base, incomingY: 1.9 }).recommendedAnim).toBe('CTRL_HEAD_CONTROL');
    expect(evaluateFirstTouchControl({ ...base, incomingY: 1.4 }).recommendedAnim).toBe('CTRL_CHEST');
    expect(evaluateFirstTouchControl({ ...base, incomingY: 1.0 }).recommendedAnim).toBe('CTRL_THIGH');
    expect(evaluateFirstTouchControl({ ...base, incomingY: 0.7 }).recommendedAnim).toBe('CTRL_TRAP_HIGH');
    expect(evaluateFirstTouchControl({ ...base, incomingY: 0.45 }).recommendedAnim).toBe('CTRL_TRAP_BOUNCE');
  });

  it('4. Player biomechanical styles visibly differentiate speedsters, powerhouses, and technical players', () => {
    const speedster = derivePlayerAnimStyle({ heightCm: 175, pac: 96, acc: 97, phy: 66, dri: 82, stamina: 95 });
    const tank = derivePlayerAnimStyle({ heightCm: 193, pac: 68, acc: 64, phy: 95, dri: 62, stamina: 95 });
    const maestro = derivePlayerAnimStyle({ heightCm: 172, pac: 80, acc: 82, phy: 62, dri: 96, stamina: 95 });

    expect(speedster.archetype).toBe('SPEEDSTER');
    expect(tank.archetype).toBe('POWERHOUSE');
    expect(maestro.archetype).toBe('TECHNICAL');
    expect(speedster.leanScale).toBeGreaterThan(tank.leanScale);
    expect(tank.armFlare).toBeGreaterThan(speedster.armFlare);
    expect(maestro.skillTempoScale).toBeGreaterThan(tank.skillTempoScale);
  });

  it('5. IK, Foot Locking, Blend Space, Additive Layer, Upper-Body Mask, Events, Motion Matching & Root Motion work', () => {
    const ik = solveTwoBoneLegIK(0.22, 0.78);
    expect(ik.reachable).toBe(true);
    expect(ik.kneeRotX).toBeGreaterThan(0);

    const lock = createFootLockState();
    updateFootLock(lock, 10, 4, 0, Math.PI * 0.5, 5.2);
    expect(lock.rightLocked).toBe(true);

    const bs = sampleLocomotionBlendSpace(0.92, 0.0, 0.0, true);
    expect(bs.sprintWeight).toBeGreaterThan(0.5);
    expect(bs.dribbleWeight).toBeGreaterThan(0.8);

    const basePose = createNeutralPose();
    const prevTorso = basePose.torsoRotX;
    applyAdditiveAnimationLayer(basePose, 1.2, 0, 25, 0.8);
    expect(basePose.torsoRotX).not.toBe(prevTorso);

    const upper = createNeutralPose();
    upper.rightArmRotX = -2.8;
    blendUpperBodyLayer(basePose, upper, 1);
    expect(basePose.rightArmRotX).toBeCloseTo(-2.8, 3);

    expect(computeDynamicBlendSpeed('IDLE_BREATHE', 'GK_DIVE_LEFT', 0)).toBeGreaterThan(
      computeDynamicBlendSpeed('LOCO_JOG', 'IDLE_BREATHE', 2),
    );

    const events = pollAnimationEvents(0.8, 3.25, 'LOCO_RUN', 'LOCO_RUN');
    expect(events.some((e) => e.type === 'FOOT_PLANT_L' || e.type === 'FOOT_PLANT_R')).toBe(true);

    expect(matchBestMotionState({ speedNorm: 0.9, turnAngleRad: 0, hasBall: false, isDefending: false, ballHeight: 0.18 })).toBe('LOCO_SPRINT');
    expect(matchBestMotionState({ speedNorm: 0.3, turnAngleRad: 0, hasBall: true, isDefending: false, ballHeight: 1.4 })).toBe('CTRL_CHEST');

    const rootDelta = computeRootMotionDelta('DEF_SLIDE_TACKLE', Math.PI / 2, 0.1);
    expect(rootDelta.dx).toBeGreaterThan(0.2);

    expect(evaluateAnimationState(makeCtx({ isGK: true, diveTimer: 0.3, gkAnim: 'SAVE_ONE_HAND' }))).toBe('GK_SAVE_ONE_HAND');
    expect(evaluateAnimationState(makeCtx({ isGK: true, diveTimer: 0.3, gkAnim: 'DIVE_LEFT' }))).toBe('GK_DIVE_LEFT');
  });

  it('6. External GLB/glTF/Mixamo/Blender skeleton validation & retargeting reject incompatible rigs', () => {
    const mixamoCheck = validateImportedSkeleton([
      'mixamorig:Hips',
      'mixamorig:Spine1',
      'mixamorig:LeftUpLeg',
      'mixamorig:RightUpLeg',
      'mixamorig:LeftLeg',
      'mixamorig:RightLeg',
    ]);
    expect(mixamoCheck.valid).toBe(true);
    expect(mixamoCheck.detectedFormat).toBe('MIXAMO');
    expect(retargetTrackName('mixamorig:LeftUpLeg.quaternion', 'MIXAMO')).toBe('leftLeg.quaternion');

    const rigifyCheck = validateImportedSkeleton([
      'DEF-pelvis',
      'DEF-spine.002',
      'DEF-thigh.L',
      'DEF-thigh.R',
      'DEF-shin.L',
      'DEF-shin.R',
    ]);
    expect(rigifyCheck.valid).toBe(true);
    expect(rigifyCheck.detectedFormat).toBe('BLENDER_RIGIFY');

    const badCheck = validateImportedSkeleton(['RandomCube', 'Wheel_FL', 'Camera']);
    expect(badCheck.valid).toBe(false);

    const batch = batchValidateAnimationClips(
      [
        { name: 'Sprint_Clip', duration: 0.8, tracks: [{ name: 'mixamorig:LeftUpLeg.quaternion' } as any] },
        { name: 'Broken_Clip', duration: 0, tracks: [] },
      ],
      'MIXAMO',
    );
    expect(batch.accepted).toEqual(['Sprint_Clip']);
    expect(batch.rejected.length).toBe(1);
  });

  it('7. buildThreeAnimationClip constructs valid playable Three.js AnimationClips compatible with ProPitch rig', () => {
    const sampleStates = ['LOCO_SPRINT', 'SHOOT_CURLED', 'GK_SAVE_ONE_HAND', 'REF_YELLOW_CARD'] as const;
    for (const st of sampleStates) {
      const clip = buildThreeAnimationClip(st);
      expect(clip.name).toBe(st);
      expect(clip.duration).toBeGreaterThan(0);
      expect(clip.tracks.length).toBe(12); // body.position + 11 bone quaternions
      const check = validateImportedAnimationClip(clip, 'PROPITCH_RIG');
      expect(check.ok).toBe(true);
      expect(check.retargetedTrackCount).toBe(12);
    }
  });

  it('8. evaluateAnimationState actively routes dribble surfaces, locomotion transitions, defense, aerial, and GK states', () => {
    expect(
      evaluateAnimationState(
        makeCtx({ hasBall: true, dribbleMode: 'AGILE_DRIBBLE', dribbleSurface: 'OUTSIDE', speed: 4.2 }),
      ),
    ).toBe('DRIB_OUTSIDE_TOUCH');
    expect(
      evaluateAnimationState(
        makeCtx({ hasBall: true, dribbleMode: 'AGILE_DRIBBLE', dribbleSurface: 'INSIDE', speed: 4.2 }),
      ),
    ).toBe('DRIB_INSIDE_TOUCH');
    expect(
      evaluateAnimationState(makeCtx({ hasBall: true, dribbleMode: 'CLOSE_CONTROL', speed: 2.4 })),
    ).toBe('DRIB_SLOW_CONTROL');
    expect(
      evaluateAnimationState(makeCtx({ hasBall: true, dribbleMode: 'SPRINT_DRIBBLE', speed: 9.1, sprintSpeed: 9.8 })),
    ).toBe('DRIB_LONG_TOUCH');

    expect(evaluateAnimationState(makeCtx({ gait: 'STOPPING', speed: 5.0 }))).toBe('LOCO_DECEL_BRAKE');
    expect(evaluateAnimationState(makeCtx({ gait: 'EXPLOSIVE_ACCEL', speed: 2.1 }))).toBe('LOCO_START_STEP');
    expect(evaluateAnimationState(makeCtx({ gait: 'STRAFE_LEFT', nearOppThreat: false, speed: 1.5 }))).toBe('LOCO_SIDE_STEP_LEFT');
    expect(evaluateAnimationState(makeCtx({ gait: 'WALK', speed: 0.7 }))).toBe('LOCO_STOP_START_TRANS');

    expect(evaluateAnimationState(makeCtx({ gait: 'JOCKEY', speed: 0.2 }))).toBe('DEF_STANCE');
    expect(evaluateAnimationState(makeCtx({ gait: 'JOCKEY', speed: 4.2 }))).toBe('DEF_TRACK_ATTACKER');
    expect(evaluateAnimationState(makeCtx({ gait: 'STRAFE_RIGHT', nearOppThreat: true, speed: 2.0 }))).toBe('DEF_SIDE_SHUFFLE');
    expect(evaluateAnimationState(makeCtx({ gait: 'BACKWARD', nearOppThreat: true, speed: 3.1 }))).toBe('DEF_BACKPEDAL');

    expect(
      evaluateAnimationState(
        makeCtx({ bicycleTimer: 0.2, acrobaticKind: 'VOLLEY', actionAnimState: 'SHOOT_SCISSOR', actionAnimTimer: 0.3 }),
      ),
    ).toBe('SHOOT_SCISSOR');
    expect(
      evaluateAnimationState(makeCtx({ headerTimer: 0.2, actionAnimState: 'DEF_HEADER', actionAnimTimer: 0.3 })),
    ).toBe('DEF_HEADER');
    expect(evaluateAnimationState(makeCtx({ isGK: true, gkAnim: 'CROSS_CLAIM', gkAnimTimer: 0.3 }))).toBe('GK_CROSS_CLAIM');
    expect(evaluateAnimationState(makeCtx({ isGK: true, gkAnim: 'GET_UP', gkAnimTimer: 0.3 }))).toBe('GK_GET_UP');
  });
});

