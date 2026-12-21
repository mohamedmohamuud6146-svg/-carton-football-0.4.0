import type {
  CustomAnimationClip,
  CustomEnginePresetId,
  CustomEngineProfile,
  RigPoseSnapshot,
} from '../types/game';
import type { AnimationStateId, RigPose } from './animationSystem';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const CUSTOM_ENGINE_PRESETS: Record<
  Exclude<CustomEnginePresetId, 'CUSTOM'>,
  Omit<CustomEngineProfile, 'updatedAt'>
> = {
  PRO_HYBRID: {
    id: 'PRO_HYBRID',
    name: 'ProPitch Hybrid (PES + FC)',
    nameAr: 'محرك برو الهجين (الافتراضي)',
    ballGravityScale: 1.0,
    ballAirDragScale: 1.0,
    shotPowerScale: 1.0,
    passSpeedScale: 1.0,
    dribbleAgilityScale: 1.0,
    sprintSpeedScale: 1.0,
    gkReflexScale: 1.0,
    aiTempoScale: 1.0,
    animBlendSpeedScale: 1.0,
    strideFrequencyScale: 1.0,
  },
  ARCADE_BLITZ: {
    id: 'ARCADE_BLITZ',
    name: 'Arcade Blitz Engine',
    nameAr: 'محرك الأركيد السريع',
    ballGravityScale: 0.94,
    ballAirDragScale: 0.85,
    shotPowerScale: 1.18,
    passSpeedScale: 1.14,
    dribbleAgilityScale: 1.24,
    sprintSpeedScale: 1.12,
    gkReflexScale: 0.95,
    aiTempoScale: 1.18,
    animBlendSpeedScale: 1.32,
    strideFrequencyScale: 1.14,
  },
  TACTICAL_REALISM: {
    id: 'TACTICAL_REALISM',
    name: 'Tactical Realism Sim',
    nameAr: 'محرك الواقعية التكتيكية',
    ballGravityScale: 1.08,
    ballAirDragScale: 1.12,
    shotPowerScale: 0.96,
    passSpeedScale: 0.94,
    dribbleAgilityScale: 0.92,
    sprintSpeedScale: 0.95,
    gkReflexScale: 1.12,
    aiTempoScale: 0.92,
    animBlendSpeedScale: 0.92,
    strideFrequencyScale: 0.96,
  },
  CARTOON_ULTRA: {
    id: 'CARTOON_ULTRA',
    name: 'Cartoon Football Ultra',
    nameAr: 'محرك كارتون فوتبول ألترا',
    ballGravityScale: 0.90,
    ballAirDragScale: 0.88,
    shotPowerScale: 1.24,
    passSpeedScale: 1.10,
    dribbleAgilityScale: 1.28,
    sprintSpeedScale: 1.15,
    gkReflexScale: 1.08,
    aiTempoScale: 1.14,
    animBlendSpeedScale: 1.38,
    strideFrequencyScale: 1.16,
  },
};

export function createDefaultEngineProfile(): CustomEngineProfile {
  return {
    ...CUSTOM_ENGINE_PRESETS.PRO_HYBRID,
    updatedAt: Date.now(),
  };
}

export function normalizeEngineProfile(raw?: Partial<CustomEngineProfile> | null): CustomEngineProfile {
  const base = CUSTOM_ENGINE_PRESETS.PRO_HYBRID;
  const presetId: CustomEnginePresetId =
    raw?.id && (raw.id === 'CUSTOM' || raw.id in CUSTOM_ENGINE_PRESETS) ? raw.id : base.id;
  const fallback = presetId === 'CUSTOM' ? base : CUSTOM_ENGINE_PRESETS[presetId];
  const n = (v: unknown, def: number, lo: number, hi: number) =>
    typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : def;

  return {
    id: presetId,
    name: typeof raw?.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 48) : fallback.name,
    nameAr: typeof raw?.nameAr === 'string' && raw.nameAr.trim() ? raw.nameAr.trim().slice(0, 48) : fallback.nameAr,
    ballGravityScale: n(raw?.ballGravityScale, fallback.ballGravityScale, 0.8, 1.35),
    ballAirDragScale: n(raw?.ballAirDragScale, fallback.ballAirDragScale, 0.7, 1.4),
    shotPowerScale: n(raw?.shotPowerScale, fallback.shotPowerScale, 0.75, 1.35),
    passSpeedScale: n(raw?.passSpeedScale, fallback.passSpeedScale, 0.75, 1.35),
    dribbleAgilityScale: n(raw?.dribbleAgilityScale, fallback.dribbleAgilityScale, 0.75, 1.4),
    sprintSpeedScale: n(raw?.sprintSpeedScale, fallback.sprintSpeedScale, 0.8, 1.25),
    gkReflexScale: n(raw?.gkReflexScale, fallback.gkReflexScale, 0.7, 1.3),
    aiTempoScale: n(raw?.aiTempoScale, fallback.aiTempoScale, 0.75, 1.35),
    animBlendSpeedScale: n(raw?.animBlendSpeedScale, fallback.animBlendSpeedScale, 0.7, 1.6),
    strideFrequencyScale: n(raw?.strideFrequencyScale, fallback.strideFrequencyScale, 0.8, 1.3),
    updatedAt: typeof raw?.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now(),
  };
}

export function createNeutralPoseSnapshot(): RigPoseSnapshot {
  return {
    bodyY: 0,
    bodyRotX: 0,
    bodyRotY: 0,
    bodyRotZ: 0,
    torsoRotX: 0,
    torsoRotY: 0,
    torsoRotZ: 0,
    headRotX: 0,
    headRotY: 0,
    leftArmRotX: 0,
    leftArmRotZ: 0.14,
    rightArmRotX: 0,
    rightArmRotZ: -0.14,
    leftForearmRotX: -0.18,
    rightForearmRotX: -0.18,
    leftLegRotX: 0,
    leftLegRotZ: 0,
    rightLegRotX: 0,
    rightLegRotZ: 0,
    leftShinRotX: 0.04,
    rightShinRotX: 0.04,
  };
}

export function sampleCustomClipPose(
  clip: CustomAnimationClip,
  phaseNorm: number,
  outPose: RigPose,
): boolean {
  const frames = clip.keyframes;
  if (!frames || frames.length === 0) return false;
  const sorted = frames.length === 1 ? frames : [...frames].sort((a, b) => a.timeNorm - b.timeNorm);
  const t = clip.looping ? ((phaseNorm % 1) + 1) % 1 : clamp(phaseNorm, 0, 1);

  if (sorted.length === 1 || t <= sorted[0].timeNorm) {
    Object.assign(outPose, sorted[0].pose);
    return true;
  }
  const last = sorted[sorted.length - 1];
  if (t >= last.timeNorm) {
    Object.assign(outPose, last.pose);
    return true;
  }

  let k0 = sorted[0];
  let k1 = last;
  for (let i = 0; i < sorted.length - 1; i++) {
    if (t >= sorted[i].timeNorm && t <= sorted[i + 1].timeNorm) {
      k0 = sorted[i];
      k1 = sorted[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, k1.timeNorm - k0.timeNorm);
  const rawAlpha = clamp((t - k0.timeNorm) / span, 0, 1);
  // Smooth Hermite ease-in-out curve for fluid animation interpolation
  const alpha = rawAlpha * rawAlpha * (3 - 2 * rawAlpha);
  const p0 = k0.pose;
  const p1 = k1.pose;

  outPose.bodyY = lerp(p0.bodyY, p1.bodyY, alpha);
  outPose.bodyRotX = lerp(p0.bodyRotX, p1.bodyRotX, alpha);
  outPose.bodyRotY = lerp(p0.bodyRotY, p1.bodyRotY, alpha);
  outPose.bodyRotZ = lerp(p0.bodyRotZ, p1.bodyRotZ, alpha);
  outPose.torsoRotX = lerp(p0.torsoRotX, p1.torsoRotX, alpha);
  outPose.torsoRotY = lerp(p0.torsoRotY, p1.torsoRotY, alpha);
  outPose.torsoRotZ = lerp(p0.torsoRotZ, p1.torsoRotZ, alpha);
  outPose.headRotX = lerp(p0.headRotX, p1.headRotX, alpha);
  outPose.headRotY = lerp(p0.headRotY, p1.headRotY, alpha);
  outPose.leftArmRotX = lerp(p0.leftArmRotX, p1.leftArmRotX, alpha);
  outPose.leftArmRotZ = lerp(p0.leftArmRotZ, p1.leftArmRotZ, alpha);
  outPose.rightArmRotX = lerp(p0.rightArmRotX, p1.rightArmRotX, alpha);
  outPose.rightArmRotZ = lerp(p0.rightArmRotZ, p1.rightArmRotZ, alpha);
  outPose.leftForearmRotX = lerp(p0.leftForearmRotX, p1.leftForearmRotX, alpha);
  outPose.rightForearmRotX = lerp(p0.rightForearmRotX, p1.rightForearmRotX, alpha);
  outPose.leftLegRotX = lerp(p0.leftLegRotX, p1.leftLegRotX, alpha);
  outPose.leftLegRotZ = lerp(p0.leftLegRotZ, p1.leftLegRotZ, alpha);
  outPose.rightLegRotX = lerp(p0.rightLegRotX, p1.rightLegRotX, alpha);
  outPose.rightLegRotZ = lerp(p0.rightLegRotZ, p1.rightLegRotZ, alpha);
  outPose.leftShinRotX = lerp(p0.leftShinRotX, p1.leftShinRotX, alpha);
  outPose.rightShinRotX = lerp(p0.rightShinRotX, p1.rightShinRotX, alpha);
  return true;
}

/**
 * Dedicated ProPitch Custom Football Engine runtime layer.
 * Connects saved game-data engine tuning & user-authored animation clips directly to FootballEngine.
 */
export class ProPitchCustomEngine {
  private profile: CustomEngineProfile;
  private clipByState = new Map<string, CustomAnimationClip>();
  private allClips: CustomAnimationClip[] = [];

  constructor(
    initialProfile?: Partial<CustomEngineProfile> | null,
    customClips: CustomAnimationClip[] = [],
  ) {
    this.profile = normalizeEngineProfile(initialProfile);
    this.setCustomAnimations(customClips);
  }

  public setProfile(next?: Partial<CustomEngineProfile> | null): CustomEngineProfile {
    this.profile = normalizeEngineProfile(next);
    return this.profile;
  }

  public getProfile(): CustomEngineProfile {
    return this.profile;
  }

  public setCustomAnimations(clips: CustomAnimationClip[] = []): void {
    this.allClips = Array.isArray(clips) ? clips.slice(0, 24) : [];
    this.clipByState.clear();
    for (const c of this.allClips) {
      if (c.boundState && c.keyframes.length > 0) {
        this.clipByState.set(c.boundState, c);
      }
    }
  }

  public getCustomAnimations(): CustomAnimationClip[] {
    return this.allClips;
  }

  public hasBindingForState(state: AnimationStateId | string): boolean {
    return this.clipByState.has(state);
  }

  public sampleCustomPoseForState(
    state: AnimationStateId | string,
    clockSec: number,
    outPose: RigPose,
  ): boolean {
    const clip = this.clipByState.get(state);
    if (!clip) return false;
    const dur = Math.max(0.2, clip.durationSec || 0.8);
    const phaseNorm = (clockSec / dur) % 1;
    return sampleCustomClipPose(clip, phaseNorm, outPose);
  }

  public getRuntimeDiagnostics(): {
    presetId: CustomEnginePresetId;
    customClipCount: number;
    boundStates: string[];
    physicsScore: number;
  } {
    const p = this.profile;
    const physicsScore = Math.round(
      ((p.shotPowerScale + p.passSpeedScale + p.dribbleAgilityScale + p.gkReflexScale) / 4) * 100,
    );
    return {
      presetId: p.id,
      customClipCount: this.allClips.length,
      boundStates: Array.from(this.clipByState.keys()),
      physicsScore,
    };
  }
}
