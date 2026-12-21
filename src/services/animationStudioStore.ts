import {
  computeTargetPoseForState,
  createNeutralPose,
  type AnimationContext,
  type AnimationStateId,
} from '../game/animationSystem';
import { getAnimationClipMeta } from '../game/animationLibrary';
import { createNeutralPoseSnapshot } from '../game/customEngine';
import type { CustomAnimationClip, CustomAnimationKeyframe, RigPoseSnapshot } from '../types/game';

export const BINDABLE_MATCH_STATES: Array<{ id: AnimationStateId; ar: string; en: string }> = [
  { id: 'CELEB_ARMS_RAISED', ar: 'احتفال الهدف (رفع اليدين)', en: 'Goal Celebration (Arms Raised)' },
  { id: 'CELEB_KNEE_SLIDE', ar: 'احتفال الانزلاق على الركبة', en: 'Goal Celebration (Knee Slide)' },
  { id: 'SHOOT_FINESSE', ar: 'تسديدة مقوسة (Finesse)', en: 'Finesse Shot' },
  { id: 'SHOOT_POWER', ar: 'تسديدة صاروخية (Power Shot)', en: 'Power Shot' },
  { id: 'DRIB_SKILL_EXEC', ar: 'تنفيذ مهارة المراوغة', en: 'Skill Move Execution' },
  { id: 'PASS_THROUGH', ar: 'تمريرة بينية (Through)', en: 'Through Pass' },
  { id: 'GK_SAVE_ONE_HAND', ar: 'تصدي الحارس بيد واحدة', en: 'GK One-Hand Save' },
  { id: 'IDLE_READY', ar: 'وقفة الاستعداد', en: 'Ready Stance' },
];

export function createSamplePreviewContext(stridePhase: number, clockSec: number): AnimationContext {
  return {
    isGK: false,
    gkAnim: 'NONE',
    gkAnimTimer: 0.28,
    diveTimer: 0.28,
    diveDir: 1,
    isThrowing: false,
    isCelebrating: false,
    acrobaticKind: 'NONE',
    bicycleTimer: 0.26,
    headerTimer: 0.22,
    slideTimer: 0.24,
    standingTackleTimer: 0.16,
    fallTimer: 0.26,
    fallKind: 'NONE',
    recoveryTimer: 0.22,
    staggerTimer: 0.18,
    contactLeanTimer: 0.18,
    contactLeanDir: 1,
    blitzAnimTimer: 0,
    crossAnimTimer: 0,
    doubleTouchTimer: 0,
    kickAnimTimer: 0.18,
    kickFoot: 1,
    actionAnimState: null,
    actionAnimTimer: 0.18,
    controlTouchAnim: null,
    controlTouchTimer: 0.16,
    skillTimer: 0.24,
    skillType: 'STEP_OVER',
    skillPhase: 'EXECUTION',
    isChargingShot: false,
    chargePower: 0.72,
    hasBall: true,
    dribbleMode: 'DIRECTIONAL_DRIBBLE',
    gait: 'RUN',
    turnType: 'NONE',
    speed: 5.6,
    sprintSpeed: 8.6,
    stamina: 88,
    leanPitch: 0.08,
    leanBank: 0,
    stridePhase,
    raiseHand: false,
    nearOppThreat: false,
    clockSec,
    slotIndex: 0,
    dribbleFoot: 1,
  };
}

export function sampleEngineStateToCustomClip(
  stateId: AnimationStateId,
  customName?: string,
  customNameAr?: string,
  boundState?: string,
): CustomAnimationClip {
  const meta = getAnimationClipMeta(stateId);
  const sampleCount = 5;
  const pose = createNeutralPose();
  const keyframes: CustomAnimationKeyframe[] = [];

  for (let i = 0; i < sampleCount; i++) {
    const timeNorm = Number((i / (sampleCount - 1)).toFixed(2));
    const ctx = createSamplePreviewContext(timeNorm * Math.PI * 2, timeNorm * meta.durationSec);
    if (stateId.startsWith('GK_')) ctx.isGK = true;
    if (stateId.startsWith('CELEB_')) ctx.isCelebrating = true;
    computeTargetPoseForState(stateId, ctx, pose);
    keyframes.push({
      timeNorm,
      pose: { ...pose },
    });
  }

  return {
    id: `anim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: customName?.trim() || `${stateId} Custom`,
    nameAr: customNameAr?.trim() || `حركة مخصصة (${stateId})`,
    durationSec: Number(Math.max(0.25, Math.min(4.0, meta.durationSec)).toFixed(2)),
    looping: meta.looping,
    boundState: boundState || undefined,
    keyframes,
    updatedAt: Date.now(),
  };
}

export function createBlankCustomClip(name = 'New Football Motion', nameAr = 'حركة كرة جديدة'): CustomAnimationClip {
  const neutral = createNeutralPoseSnapshot();
  return {
    id: `anim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    nameAr,
    durationSec: 0.8,
    looping: true,
    keyframes: [
      { timeNorm: 0, pose: { ...neutral } },
      { timeNorm: 0.5, pose: { ...neutral, torsoRotX: 0.16, rightArmRotX: -0.65, leftLegRotX: 0.35 } },
      { timeNorm: 1, pose: { ...neutral } },
    ],
    updatedAt: Date.now(),
  };
}

export function addKeyframeToClip(
  clip: CustomAnimationClip,
  timeNorm: number,
  pose: RigPoseSnapshot,
): CustomAnimationClip {
  const clampedT = Number(Math.max(0, Math.min(1, timeNorm)).toFixed(2));
  const filtered = clip.keyframes.filter((k) => Math.abs(k.timeNorm - clampedT) > 0.02);
  const nextFrames = [...filtered, { timeNorm: clampedT, pose: { ...pose } }].sort(
    (a, b) => a.timeNorm - b.timeNorm,
  );
  return {
    ...clip,
    keyframes: nextFrames,
    updatedAt: Date.now(),
  };
}

export function removeKeyframeFromClip(
  clip: CustomAnimationClip,
  index: number,
): CustomAnimationClip {
  if (clip.keyframes.length <= 1) return clip;
  const nextFrames = clip.keyframes.filter((_, i) => i !== index);
  return {
    ...clip,
    keyframes: nextFrames,
    updatedAt: Date.now(),
  };
}

export function mirrorPoseLeftRight(pose: RigPoseSnapshot): RigPoseSnapshot {
  return {
    ...pose,
    bodyRotY: -pose.bodyRotY,
    bodyRotZ: -pose.bodyRotZ,
    torsoRotY: -pose.torsoRotY,
    torsoRotZ: -pose.torsoRotZ,
    headRotY: -pose.headRotY,
    leftArmRotX: pose.rightArmRotX,
    leftArmRotZ: -pose.rightArmRotZ,
    rightArmRotX: pose.leftArmRotX,
    rightArmRotZ: -pose.leftArmRotZ,
    leftForearmRotX: pose.rightForearmRotX,
    rightForearmRotX: pose.leftForearmRotX,
    leftLegRotX: pose.rightLegRotX,
    leftLegRotZ: -pose.rightLegRotZ,
    rightLegRotX: pose.leftLegRotX,
    rightLegRotZ: -pose.leftLegRotZ,
    leftShinRotX: pose.rightShinRotX,
    rightShinRotX: pose.leftShinRotX,
  };
}

export function parseCustomClipJson(rawText: string): { ok: boolean; clip?: CustomAnimationClip; error?: string } {
  try {
    const parsed = JSON.parse(rawText) as Partial<CustomAnimationClip>;
    if (!parsed || !Array.isArray(parsed.keyframes) || parsed.keyframes.length === 0) {
      return { ok: false, error: 'Missing keyframes array' };
    }
    const neutral = createNeutralPoseSnapshot();
    const cleanFrames: CustomAnimationKeyframe[] = parsed.keyframes
      .slice(0, 32)
      .map((kf) => ({
        timeNorm:
          typeof kf.timeNorm === 'number' && Number.isFinite(kf.timeNorm)
            ? Math.max(0, Math.min(1, kf.timeNorm))
            : 0,
        pose: { ...neutral, ...(kf.pose ?? {}) },
      }))
      .sort((a, b) => a.timeNorm - b.timeNorm);

    return {
      ok: true,
      clip: {
        id: typeof parsed.id === 'string' && parsed.id.trim() ? parsed.id.slice(0, 48) : `anim_${Date.now()}`,
        name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.slice(0, 48) : 'Imported Motion',
        nameAr: typeof parsed.nameAr === 'string' && parsed.nameAr.trim() ? parsed.nameAr.slice(0, 48) : 'حركة مستوردة',
        durationSec:
          typeof parsed.durationSec === 'number' && Number.isFinite(parsed.durationSec)
            ? Math.max(0.2, Math.min(4.0, parsed.durationSec))
            : 0.8,
        looping: parsed.looping !== false,
        boundState: typeof parsed.boundState === 'string' ? parsed.boundState : undefined,
        keyframes: cleanFrames,
        updatedAt: Date.now(),
      },
    };
  } catch {
    return { ok: false, error: 'Invalid JSON syntax' };
  }
}
