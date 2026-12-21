import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  ALL_ANIMATION_STATES,
  computeTargetPoseForState,
  createNeutralPose,
  type AnimationContext,
  type AnimationStateId,
} from './animationSystem';

export type AnimationCategory =
  | 'IDLE'
  | 'LOCOMOTION'
  | 'TURNING'
  | 'BALL_CONTROL'
  | 'DRIBBLING'
  | 'PASSING'
  | 'SHOOTING'
  | 'DEFENDING'
  | 'FALLING_RECOVERY'
  | 'AERIAL'
  | 'GOALKEEPER'
  | 'REFEREE'
  | 'CELEBRATIONS_REACTIONS'
  | 'OTHER';

export type ExternalSkeletonFormat = 'MIXAMO' | 'BLENDER_RIGIFY' | 'GLTF_HUMANOID' | 'PROPITCH_RIG';

export interface AnimationClipMeta {
  id: AnimationStateId;
  category: AnimationCategory;
  durationSec: number;
  looping: boolean;
  supportsLeftRightFoot: boolean;
  usesUpperBodyMask: boolean;
  usesRootMotion: boolean;
  source: 'PROCEDURAL' | 'EXTERNAL_GLTF';
}

export interface SkeletonBoneMapping {
  format: ExternalSkeletonFormat;
  label: string;
  bones: Record<string, keyof InternalRigBoneMap>;
}

export interface InternalRigBoneMap {
  body: string;
  torso: string;
  head: string;
  leftArm: string;
  rightArm: string;
  leftForearm: string;
  rightForearm: string;
  leftLeg: string;
  rightLeg: string;
  leftShin: string;
  rightShin: string;
}

export const INTERNAL_RIG_BONES: InternalRigBoneMap = {
  body: 'body',
  torso: 'torso',
  head: 'head',
  leftArm: 'leftArm',
  rightArm: 'rightArm',
  leftForearm: 'leftForearm',
  rightForearm: 'rightForearm',
  leftLeg: 'leftLeg',
  rightLeg: 'rightLeg',
  leftShin: 'leftShin',
  rightShin: 'rightShin',
};

/**
 * Bone retargeting tables for importing Blender Rigify, Mixamo, and standard glTF/GLB humanoid animations.
 */
export const SKELETON_PRESETS: Record<ExternalSkeletonFormat, SkeletonBoneMapping> = {
  PROPITCH_RIG: {
    format: 'PROPITCH_RIG',
    label: 'ProPitch Procedural Rig',
    bones: {
      body: 'body',
      torso: 'torso',
      head: 'head',
      leftArm: 'leftArm',
      rightArm: 'rightArm',
      leftForearm: 'leftForearm',
      rightForearm: 'rightForearm',
      leftLeg: 'leftLeg',
      rightLeg: 'rightLeg',
      leftShin: 'leftShin',
      rightShin: 'rightShin',
    },
  },
  MIXAMO: {
    format: 'MIXAMO',
    label: 'Mixamo Standard Humanoid',
    bones: {
      'mixamorig:Hips': 'body',
      'mixamorig:Spine1': 'torso',
      'mixamorig:Head': 'head',
      'mixamorig:LeftArm': 'leftArm',
      'mixamorig:RightArm': 'rightArm',
      'mixamorig:LeftForeArm': 'leftForearm',
      'mixamorig:RightForeArm': 'rightForearm',
      'mixamorig:LeftUpLeg': 'leftLeg',
      'mixamorig:RightUpLeg': 'rightLeg',
      'mixamorig:LeftLeg': 'leftShin',
      'mixamorig:RightLeg': 'rightShin',
    },
  },
  BLENDER_RIGIFY: {
    format: 'BLENDER_RIGIFY',
    label: 'Blender Rigify DEF Humanoid',
    bones: {
      'DEF-pelvis': 'body',
      'DEF-spine.002': 'torso',
      'DEF-head': 'head',
      'DEF-upper_arm.L': 'leftArm',
      'DEF-upper_arm.R': 'rightArm',
      'DEF-forearm.L': 'leftForearm',
      'DEF-forearm.R': 'rightForearm',
      'DEF-thigh.L': 'leftLeg',
      'DEF-thigh.R': 'rightLeg',
      'DEF-shin.L': 'leftShin',
      'DEF-shin.R': 'rightShin',
    },
  },
  GLTF_HUMANOID: {
    format: 'GLTF_HUMANOID',
    label: 'glTF 2.0 / GLB Humanoid',
    bones: {
      Hips: 'body',
      Spine: 'torso',
      Head: 'head',
      LeftUpperArm: 'leftArm',
      RightUpperArm: 'rightArm',
      LeftLowerArm: 'leftForearm',
      RightLowerArm: 'rightForearm',
      LeftUpperLeg: 'leftLeg',
      RightUpperLeg: 'rightLeg',
      LeftLowerLeg: 'leftShin',
      RightLowerLeg: 'rightShin',
    },
  },
};

export function inferAnimationCategory(id: AnimationStateId): AnimationCategory {
  if (id.startsWith('IDLE_')) return 'IDLE';
  if (id.startsWith('LOCO_')) return 'LOCOMOTION';
  if (id.startsWith('TURN_') || id === 'PIVOT_SHARP') return 'TURNING';
  if (id.startsWith('CTRL_')) return 'BALL_CONTROL';
  if (id.startsWith('DRIB_')) return 'DRIBBLING';
  if (id.startsWith('PASS_')) return 'PASSING';
  if (id.startsWith('SHOOT_')) return 'SHOOTING';
  if (id.startsWith('DEF_')) return 'DEFENDING';
  if (id.startsWith('FALL_')) return 'FALLING_RECOVERY';
  if (id.startsWith('AIR_')) return 'AERIAL';
  if (id.startsWith('GK_')) return 'GOALKEEPER';
  if (id.startsWith('REF_')) return 'REFEREE';
  if (id.startsWith('CELEB_') || id.startsWith('REACT_')) return 'CELEBRATIONS_REACTIONS';
  return 'OTHER';
}

export function getAnimationClipMeta(id: AnimationStateId): AnimationClipMeta {
  const category = inferAnimationCategory(id);
  const looping =
    category === 'IDLE' ||
    category === 'LOCOMOTION' ||
    id === 'DRIB_NORMAL' ||
    id === 'DRIB_CLOSE' ||
    id === 'DRIB_SPRINT' ||
    id === 'DRIB_AGILE' ||
    id === 'DEF_STANCE' ||
    id === 'DEF_JOCKEY' ||
    id === 'DEF_SIDE_SHUFFLE' ||
    id === 'DEF_BACKPEDAL' ||
    id === 'GK_IDLE' ||
    id === 'GK_READY' ||
    id === 'GK_STEP_SHUFFLE' ||
    id === 'REF_RUN' ||
    id === 'REF_WALK';

  const durationSec =
    id === 'SHOOT_BICYCLE'
      ? 0.62
      : id === 'GK_DIVE_HIGH' || id === 'GK_DIVE_LOW' || id === 'GK_DIVE_LEFT' || id === 'GK_DIVE_RIGHT'
      ? 0.58
      : category === 'SHOOTING'
      ? 0.40
      : category === 'PASSING'
      ? 0.30
      : category === 'BALL_CONTROL'
      ? 0.28
      : looping
      ? 1.0
      : 0.44;

  return {
    id,
    category,
    durationSec,
    looping,
    supportsLeftRightFoot:
      category === 'PASSING' || category === 'SHOOTING' || category === 'BALL_CONTROL' || category === 'DRIBBLING',
    usesUpperBodyMask:
      category === 'REFEREE' ||
      id === 'OTHER_TACTICAL_GESTURE' ||
      id === 'CTRL_SHIELD_BALL' ||
      id === 'IDLE_FATIGUED' ||
      id === 'REACT_ENCOURAGE',
    usesRootMotion:
      id === 'DEF_SLIDE_TACKLE' ||
      id === 'SHOOT_SLIDING' ||
      id === 'SHOOT_DIVING_HEADER' ||
      id === 'LOCO_EXPLOSIVE_START',
    source: 'PROCEDURAL',
  };
}

export function getAnimationLibraryCatalog(): AnimationClipMeta[] {
  return ALL_ANIMATION_STATES.map((id) => getAnimationClipMeta(id));
}

export function auditAnimationCoverage(): {
  totalStates: number;
  byCategory: Record<AnimationCategory, number>;
  uniqueCount: number;
  hasDuplicates: boolean;
} {
  const unique = new Set(ALL_ANIMATION_STATES);
  const byCategory: Record<AnimationCategory, number> = {
    IDLE: 0,
    LOCOMOTION: 0,
    TURNING: 0,
    BALL_CONTROL: 0,
    DRIBBLING: 0,
    PASSING: 0,
    SHOOTING: 0,
    DEFENDING: 0,
    FALLING_RECOVERY: 0,
    AERIAL: 0,
    GOALKEEPER: 0,
    REFEREE: 0,
    CELEBRATIONS_REACTIONS: 0,
    OTHER: 0,
  };
  for (const id of ALL_ANIMATION_STATES) {
    byCategory[inferAnimationCategory(id)]++;
  }
  return {
    totalStates: ALL_ANIMATION_STATES.length,
    uniqueCount: unique.size,
    hasDuplicates: unique.size !== ALL_ANIMATION_STATES.length,
    byCategory,
  };
}

export interface RetargetValidationResult {
  valid: boolean;
  detectedFormat: ExternalSkeletonFormat | null;
  mappedBones: string[];
  missingCoreBones: string[];
  errors: string[];
}

const CORE_REQUIRED_BONES: Array<keyof InternalRigBoneMap> = [
  'body',
  'torso',
  'leftLeg',
  'rightLeg',
  'leftShin',
  'rightShin',
];

/**
 * Validates whether an imported GLB/glTF/FBX bone list can be cleanly retargeted onto ProPitch PlayerRig.
 * Never allows mismatched or incomplete skeletons to corrupt live gameplay animations.
 */
export function validateImportedSkeleton(boneNames: string[]): RetargetValidationResult {
  const nameSet = new Set(boneNames);
  let bestFormat: ExternalSkeletonFormat | null = null;
  let bestMatches = 0;

  for (const fmt of Object.keys(SKELETON_PRESETS) as ExternalSkeletonFormat[]) {
    const preset = SKELETON_PRESETS[fmt];
    let count = 0;
    for (const srcBone of Object.keys(preset.bones)) {
      if (nameSet.has(srcBone)) count++;
    }
    if (count > bestMatches) {
      bestMatches = count;
      bestFormat = fmt;
    }
  }

  if (!bestFormat || bestMatches === 0) {
    return {
      valid: false,
      detectedFormat: null,
      mappedBones: [],
      missingCoreBones: [...CORE_REQUIRED_BONES],
      errors: ['No compatible humanoid skeleton mapping detected (expected ProPitch, Mixamo, Blender Rigify, or glTF Humanoid).'],
    };
  }

  const preset = SKELETON_PRESETS[bestFormat];
  const mappedTargets = new Set<keyof InternalRigBoneMap>();
  const mappedBones: string[] = [];
  for (const [src, dst] of Object.entries(preset.bones)) {
    if (nameSet.has(src)) {
      mappedTargets.add(dst);
      mappedBones.push(`${src} -> ${dst}`);
    }
  }

  const missingCoreBones = CORE_REQUIRED_BONES.filter((b) => !mappedTargets.has(b));
  const errors =
    missingCoreBones.length > 0
      ? [`Incompatible skeleton (${preset.label}): missing core bones [${missingCoreBones.join(', ')}].`]
      : [];

  return {
    valid: missingCoreBones.length === 0,
    detectedFormat: bestFormat,
    mappedBones,
    missingCoreBones,
    errors,
  };
}

/**
 * Remaps a Three.js track name (e.g. `mixamorig:LeftUpLeg.quaternion`) to the internal rig joint name.
 */
export function retargetTrackName(trackName: string, format: ExternalSkeletonFormat): string | null {
  const dotIdx = trackName.indexOf('.');
  if (dotIdx <= 0) return null;
  const boneName = trackName.slice(0, dotIdx);
  const prop = trackName.slice(dotIdx);
  const mapped = SKELETON_PRESETS[format].bones[boneName];
  if (!mapped) return null;
  return `${INTERNAL_RIG_BONES[mapped]}${prop}`;
}

export function validateImportedAnimationClip(
  clip: Pick<THREE.AnimationClip, 'name' | 'duration' | 'tracks'>,
  format: ExternalSkeletonFormat,
): { ok: boolean; retargetedTrackCount: number; errors: string[] } {
  const errors: string[] = [];
  if (!clip.name || clip.duration <= 0 || !Number.isFinite(clip.duration)) {
    errors.push('Animation clip has invalid name or duration.');
  }
  let retargetedTrackCount = 0;
  for (const tr of clip.tracks) {
    if (retargetTrackName(tr.name, format)) retargetedTrackCount++;
  }
  if (retargetedTrackCount === 0) {
    errors.push(`No compatible tracks found for skeleton format ${format}.`);
  }
  return { ok: errors.length === 0, retargetedTrackCount, errors };
}

/**
 * Batch-validates an array of external clip descriptors and returns accepted vs rejected entries.
 */
export function batchValidateAnimationClips(
  clips: Array<Pick<THREE.AnimationClip, 'name' | 'duration' | 'tracks'>>,
  format: ExternalSkeletonFormat,
): { accepted: string[]; rejected: Array<{ name: string; errors: string[] }> } {
  const accepted: string[] = [];
  const rejected: Array<{ name: string; errors: string[] }> = [];
  for (const c of clips) {
    const res = validateImportedAnimationClip(c, format);
    if (res.ok) accepted.push(c.name);
    else rejected.push({ name: c.name, errors: res.errors });
  }
  return { accepted, rejected };
}

function createSampleAnimContext(stridePhase: number, clockSec: number): AnimationContext {
  return {
    isGK: false,
    gkAnim: 'NONE',
    gkAnimTimer: 0.25,
    diveTimer: 0.25,
    diveDir: 1,
    isThrowing: false,
    isCelebrating: false,
    acrobaticKind: 'NONE',
    bicycleTimer: 0.25,
    headerTimer: 0.22,
    slideTimer: 0.22,
    standingTackleTimer: 0.16,
    fallTimer: 0.25,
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
    skillTimer: 0.22,
    skillType: 'NONE',
    skillPhase: 'NONE',
    isChargingShot: false,
    chargePower: 0.65,
    hasBall: false,
    dribbleMode: 'DIRECTIONAL_DRIBBLE',
    gait: 'RUN',
    turnType: 'NONE',
    speed: 5.8,
    sprintSpeed: 8.6,
    stamina: 85,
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

/**
 * Generates a real playable Three.js AnimationClip from any procedural AnimationStateId
 * so it can be previewed in an AnimationMixer or exported via glTF workflows.
 */
export function buildThreeAnimationClip(
  state: AnimationStateId,
  durationSec?: number,
): THREE.AnimationClip {
  const meta = getAnimationClipMeta(state);
  const dur = durationSec && durationSec > 0 ? durationSec : meta.durationSec;
  const sampleCount = 5;
  const times: number[] = [];
  const pose = createNeutralPose();
  const euler = new THREE.Euler(0, 0, 0, 'XYZ');
  const quat = new THREE.Quaternion();

  const bodyPosValues: number[] = [];
  const boneRotTracks: Record<
    'body' | 'torso' | 'head' | 'leftArm' | 'rightArm' | 'leftForearm' | 'rightForearm' | 'leftLeg' | 'rightLeg' | 'leftShin' | 'rightShin',
    number[]
  > = {
    body: [],
    torso: [],
    head: [],
    leftArm: [],
    rightArm: [],
    leftForearm: [],
    rightForearm: [],
    leftLeg: [],
    rightLeg: [],
    leftShin: [],
    rightShin: [],
  };

  const pushQuat = (key: keyof typeof boneRotTracks, rx: number, ry: number, rz: number) => {
    euler.set(rx, ry, rz, 'XYZ');
    quat.setFromEuler(euler);
    boneRotTracks[key].push(quat.x, quat.y, quat.z, quat.w);
  };

  for (let i = 0; i < sampleCount; i++) {
    const tNorm = i / (sampleCount - 1);
    const t = tNorm * dur;
    times.push(t);
    const ctx = createSampleAnimContext(tNorm * Math.PI * 2, t);
    computeTargetPoseForState(state, ctx, pose);

    bodyPosValues.push(0, 0.89 + pose.bodyY, 0);
    pushQuat('body', pose.bodyRotX, pose.bodyRotY, pose.bodyRotZ);
    pushQuat('torso', pose.torsoRotX, pose.torsoRotY, pose.torsoRotZ);
    pushQuat('head', pose.headRotX, pose.headRotY, 0);
    pushQuat('leftArm', pose.leftArmRotX, 0, pose.leftArmRotZ);
    pushQuat('rightArm', pose.rightArmRotX, 0, pose.rightArmRotZ);
    pushQuat('leftForearm', pose.leftForearmRotX, 0, 0);
    pushQuat('rightForearm', pose.rightForearmRotX, 0, 0);
    pushQuat('leftLeg', pose.leftLegRotX, 0, pose.leftLegRotZ);
    pushQuat('rightLeg', pose.rightLegRotX, 0, pose.rightLegRotZ);
    pushQuat('leftShin', pose.leftShinRotX, 0, 0);
    pushQuat('rightShin', pose.rightShinRotX, 0, 0);
  }

  const tracks: THREE.KeyframeTrack[] = [
    new THREE.VectorKeyframeTrack('body.position', times, bodyPosValues),
    ...(Object.keys(boneRotTracks) as Array<keyof typeof boneRotTracks>).map(
      (bone) => new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, boneRotTracks[bone]),
    ),
  ];
  return new THREE.AnimationClip(state, dur, tracks);
}

export interface GltfAnimationImportResult {
  ok: boolean;
  validation: RetargetValidationResult;
  retargetedClips: THREE.AnimationClip[];
  rejected: Array<{ name: string; errors: string[] }>;
  error?: string;
}

/**
 * Loads an external .glb / .gltf humanoid asset via GLTFLoader, verifies skeleton compatibility,
 * and retargets valid AnimationClips safely onto ProPitch PlayerRig bone names.
 * Incompatible skeletons or failed loads are rejected cleanly without mutating live match rigs.
 */
export async function importAndRetargetGLTFAnimations(
  url: string,
  expectedFormat?: ExternalSkeletonFormat,
): Promise<GltfAnimationImportResult> {
  const loader = new GLTFLoader();
  try {
    const gltf = await loader.loadAsync(url);
    const boneNameSet = new Set<string>();
    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Bone).isBone || obj.type === 'Bone') {
        if (obj.name) boneNameSet.add(obj.name);
      }
      const skinned = obj as THREE.SkinnedMesh;
      if (skinned.isSkinnedMesh && skinned.skeleton) {
        for (const b of skinned.skeleton.bones) {
          if (b.name) boneNameSet.add(b.name);
        }
      }
    });

    const validation = validateImportedSkeleton(Array.from(boneNameSet));
    const targetFormat = expectedFormat ?? validation.detectedFormat;
    if (!validation.valid || !targetFormat) {
      return {
        ok: false,
        validation,
        retargetedClips: [],
        rejected: [],
        error: validation.errors[0] ?? 'Incompatible external skeleton.',
      };
    }

    const batchRes = batchValidateAnimationClips(gltf.animations, targetFormat);
    const acceptedSet = new Set(batchRes.accepted);
    const retargetedClips: THREE.AnimationClip[] = [];

    for (const srcClip of gltf.animations) {
      if (!acceptedSet.has(srcClip.name)) continue;
      const mappedTracks: THREE.KeyframeTrack[] = [];
      for (const tr of srcClip.tracks) {
        const mappedName = retargetTrackName(tr.name, targetFormat);
        if (!mappedName) continue;
        const cloned = tr.clone();
        cloned.name = mappedName;
        mappedTracks.push(cloned);
      }
      if (mappedTracks.length > 0) {
        retargetedClips.push(new THREE.AnimationClip(srcClip.name, srcClip.duration, mappedTracks));
      }
    }

    return {
      ok: retargetedClips.length > 0,
      validation,
      retargetedClips,
      rejected: batchRes.rejected,
      error: retargetedClips.length === 0 ? 'No retargetable animation clips found in asset.' : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      validation: {
        valid: false,
        detectedFormat: null,
        mappedBones: [],
        missingCoreBones: [...CORE_REQUIRED_BONES],
        errors: [err instanceof Error ? err.message : 'Failed to load glTF animation asset.'],
      },
      retargetedClips: [],
      rejected: [],
      error: err instanceof Error ? err.message : 'Failed to load glTF animation asset.',
    };
  }
}

