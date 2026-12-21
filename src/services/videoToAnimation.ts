import { createNeutralPoseSnapshot } from '../game/customEngine';
import type { CustomAnimationClip, CustomAnimationKeyframe, RigPoseSnapshot } from '../types/game';

export type VideoMotionPreset = 'AUTO' | 'DRIBBLE_SKILL' | 'SHOT_KICK' | 'CELEBRATION' | 'GK_DIVE';

export interface VideoLumaFrame {
  width: number;
  height: number;
  luma: Uint8Array;
  timeSec: number;
  thumbnailUrl?: string;
}

export interface VideoConvertOptions {
  name?: string;
  nameAr?: string;
  startSec?: number;
  endSec?: number;
  sampleCount?: number;
  smoothing?: number;
  motionPreset?: VideoMotionPreset;
  boundState?: string;
  looping?: boolean;
}

export interface VideoFrameAnalysis {
  timeNorm: number;
  timeSec: number;
  motionEnergy: number;
  torsoLean: number;
  leftLegAngle: number;
  rightLegAngle: number;
  thumbnailUrl?: string;
}

export interface VideoConversionResult {
  clip: CustomAnimationClip;
  detectedPreset: Exclude<VideoMotionPreset, 'AUTO'>;
  frameAnalyses: VideoFrameAnalysis[];
  warnings: string[];
}

interface RegionMoments {
  mass: number;
  cx: number;
  cy: number;
}

interface ExtractedFrameFeatures {
  timeSec: number;
  motionEnergy: number;
  bodyCx: number;
  bodyCy: number;
  head: RegionMoments;
  torso: RegionMoments;
  leftArm: RegionMoments;
  rightArm: RegionMoments;
  leftLeg: RegionMoments;
  rightLeg: RegionMoments;
  thumbnailUrl?: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function estimatePerimeterLuma(luma: Uint8Array, w: number, h: number): number {
  let sum = 0;
  let count = 0;
  for (let x = 0; x < w; x++) {
    sum += luma[x];
    sum += luma[(h - 1) * w + x];
    count += 2;
  }
  for (let y = 1; y < h - 1; y++) {
    sum += luma[y * w];
    sum += luma[y * w + (w - 1)];
    count += 2;
  }
  return count > 0 ? sum / count : 128;
}

function extractFrameFeatures(
  frame: VideoLumaFrame,
  prevFrame: VideoLumaFrame | null,
): ExtractedFrameFeatures {
  const { width: w, height: h, luma, timeSec, thumbnailUrl } = frame;
  const bgLuma = estimatePerimeterLuma(luma, w, h);

  let totalMass = 0;
  let totalDiff = 0;
  let sumBx = 0;
  let sumBy = 0;

  const accum = {
    head: { m: 0, sx: 0, sy: 0 },
    torso: { m: 0, sx: 0, sy: 0 },
    leftArm: { m: 0, sx: 0, sy: 0 },
    rightArm: { m: 0, sx: 0, sy: 0 },
    leftLeg: { m: 0, sx: 0, sy: 0 },
    rightLeg: { m: 0, sx: 0, sy: 0 },
  };

  for (let y = 0; y < h; y++) {
    const ny = h > 1 ? y / (h - 1) : 0.5;
    const rowOffset = y * w;
    for (let x = 0; x < w; x++) {
      const nx = w > 1 ? x / (w - 1) : 0.5;
      const idx = rowOffset + x;
      const val = luma[idx];
      const fgDelta = Math.abs(val - bgLuma);
      const fg = fgDelta > 16 ? fgDelta / 255 : 0;

      let diff = 0;
      if (prevFrame && prevFrame.luma.length === luma.length) {
        const d = Math.abs(val - prevFrame.luma[idx]);
        if (d > 10) diff = d / 255;
      }
      totalDiff += diff;

      const weight = fg * 0.45 + diff * 1.25;
      if (weight <= 0.015) continue;

      totalMass += weight;
      sumBx += nx * weight;
      sumBy += ny * weight;

      if (ny < 0.25 && nx >= 0.24 && nx <= 0.76) {
        accum.head.m += weight;
        accum.head.sx += nx * weight;
        accum.head.sy += ny * weight;
      } else if (ny < 0.56) {
        if (nx < 0.36) {
          accum.leftArm.m += weight;
          accum.leftArm.sx += nx * weight;
          accum.leftArm.sy += ny * weight;
        } else if (nx > 0.64) {
          accum.rightArm.m += weight;
          accum.rightArm.sx += nx * weight;
          accum.rightArm.sy += ny * weight;
        } else {
          accum.torso.m += weight;
          accum.torso.sx += nx * weight;
          accum.torso.sy += ny * weight;
        }
      } else {
        if (nx <= 0.5) {
          accum.leftLeg.m += weight;
          accum.leftLeg.sx += nx * weight;
          accum.leftLeg.sy += ny * weight;
        } else {
          accum.rightLeg.m += weight;
          accum.rightLeg.sx += nx * weight;
          accum.rightLeg.sy += ny * weight;
        }
      }
    }
  }

  const pixelCount = Math.max(1, w * h);
  const finalize = (b: { m: number; sx: number; sy: number }, defX: number, defY: number): RegionMoments => ({
    mass: b.m / pixelCount,
    cx: b.m > 0.001 ? b.sx / b.m : defX,
    cy: b.m > 0.001 ? b.sy / b.m : defY,
  });

  return {
    timeSec,
    motionEnergy: clamp((totalDiff / pixelCount) * 4.5, 0, 1),
    bodyCx: totalMass > 0.001 ? sumBx / totalMass : 0.5,
    bodyCy: totalMass > 0.001 ? sumBy / totalMass : 0.5,
    head: finalize(accum.head, 0.5, 0.16),
    torso: finalize(accum.torso, 0.5, 0.4),
    leftArm: finalize(accum.leftArm, 0.25, 0.38),
    rightArm: finalize(accum.rightArm, 0.75, 0.38),
    leftLeg: finalize(accum.leftLeg, 0.4, 0.75),
    rightLeg: finalize(accum.rightLeg, 0.6, 0.75),
    thumbnailUrl,
  };
}

function detectMotionPreset(features: ExtractedFrameFeatures[]): Exclude<VideoMotionPreset, 'AUTO'> {
  if (features.length === 0) return 'DRIBBLE_SKILL';

  let minCx = 1;
  let maxCx = 0;
  let minCy = 1;
  let maxCy = 0;
  let highArmScore = 0;
  let legAsymScore = 0;

  for (const f of features) {
    minCx = Math.min(minCx, f.bodyCx);
    maxCx = Math.max(maxCx, f.bodyCx);
    minCy = Math.min(minCy, f.bodyCy);
    maxCy = Math.max(maxCy, f.bodyCy);

    const armsUp = (0.42 - f.leftArm.cy) * f.leftArm.mass + (0.42 - f.rightArm.cy) * f.rightArm.mass;
    highArmScore += Math.max(0, armsUp * 40);
    legAsymScore += Math.abs(f.rightLeg.mass - f.leftLeg.mass) * 18 + Math.abs(f.rightLeg.cy - f.leftLeg.cy) * 0.45;
  }

  const lateralTravel = maxCx - minCx;
  const verticalDrop = maxCy - minCy;

  if (lateralTravel > 0.26 && verticalDrop > 0.16) return 'GK_DIVE';
  if (highArmScore / features.length > 0.32) return 'CELEBRATION';
  if (legAsymScore / features.length > 0.48) return 'SHOT_KICK';
  return 'DRIBBLE_SKILL';
}

function smoothPoseSequence(frames: CustomAnimationKeyframe[], strength: number): CustomAnimationKeyframe[] {
  if (frames.length < 3 || strength <= 0.01) return frames;
  const s = clamp(strength, 0, 0.95);
  const keys = Object.keys(frames[0].pose) as Array<keyof RigPoseSnapshot>;

  return frames.map((kf, idx) => {
    if (idx === 0 || idx === frames.length - 1) return kf;
    const prev = frames[idx - 1].pose;
    const next = frames[idx + 1].pose;
    const blended = { ...kf.pose };
    for (const k of keys) {
      const avgNeighbor = (prev[k] + next[k]) * 0.5;
      blended[k] = Number((kf.pose[k] * (1 - s) + avgNeighbor * s).toFixed(3));
    }
    return { ...kf, pose: blended };
  });
}

/**
 * Pure deterministic converter from sampled video luma frames into a 3D Football Rig CustomAnimationClip.
 * Runs fully offline in TypeScript and is unit-testable in Node without WebGL/DOM dependencies.
 */
export function analyzeLumaFramesToClip(
  frames: VideoLumaFrame[],
  options: VideoConvertOptions = {},
): VideoConversionResult {
  const warnings: string[] = [];
  if (frames.length === 0) {
    const neutral = createNeutralPoseSnapshot();
    return {
      clip: {
        id: `vid_${Date.now()}`,
        name: options.name?.trim() || 'Video Motion',
        nameAr: options.nameAr?.trim() || 'حركة مستخرجة من فيديو',
        durationSec: 0.8,
        looping: options.looping !== false,
        boundState: options.boundState || undefined,
        keyframes: [
          { timeNorm: 0, pose: { ...neutral } },
          { timeNorm: 1, pose: { ...neutral } },
        ],
        updatedAt: Date.now(),
      },
      detectedPreset: 'DRIBBLE_SKILL',
      frameAnalyses: [],
      warnings: ['No video frames were supplied; created a neutral fallback clip.'],
    };
  }

  const features: ExtractedFrameFeatures[] = frames.map((frame, i) =>
    extractFrameFeatures(frame, i > 0 ? frames[i - 1] : null),
  );

  // Baseline centroid across first frame / average
  const baseBodyCx = features[0].bodyCx;
  const baseBodyCy = features[0].bodyCy;
  const baseLeftLegCx = features[0].leftLeg.cx;
  const baseRightLegCx = features[0].rightLeg.cx;
  const baseLeftLegCy = features[0].leftLeg.cy;
  const baseRightLegCy = features[0].rightLeg.cy;

  const detectedPreset: Exclude<VideoMotionPreset, 'AUTO'> =
    !options.motionPreset || options.motionPreset === 'AUTO'
      ? detectMotionPreset(features)
      : options.motionPreset;

  const avgMotion = features.reduce((sum, f) => sum + f.motionEnergy, 0) / features.length;
  if (avgMotion < 0.035 && frames.length > 2) {
    warnings.push('Low motion contrast detected in video clip; try a higher-contrast action segment.');
  }

  const t0 = frames[0].timeSec;
  const rawSpan = frames[frames.length - 1].timeSec - t0;
  const durationSec = Number(clamp(rawSpan > 0.15 ? rawSpan : 0.85, 0.35, 4.0).toFixed(2));
  const neutral = createNeutralPoseSnapshot();

  const keyframes: CustomAnimationKeyframe[] = [];
  const frameAnalyses: VideoFrameAnalysis[] = [];

  for (let i = 0; i < features.length; i++) {
    const f = features[i];
    const timeNorm = features.length > 1 ? Number((i / (features.length - 1)).toFixed(3)) : 0;

    const dxBody = f.bodyCx - baseBodyCx;
    const dyBody = f.bodyCy - baseBodyCy;
    const legBias = f.rightLeg.mass - f.leftLeg.mass;
    const armAsym = f.rightArm.mass - f.leftArm.mass;
    const dxLeftLeg = f.leftLeg.cx - baseLeftLegCx;
    const dxRightLeg = f.rightLeg.cx - baseRightLegCx;
    const liftLeftLeg = Math.max(0, baseLeftLegCy - f.leftLeg.cy);
    const liftRightLeg = Math.max(0, baseRightLegCy - f.rightLeg.cy);

    const pose: RigPoseSnapshot = { ...neutral };

    // Root & Torso orientation
    const yawGain = detectedPreset === 'DRIBBLE_SKILL' ? 3.2 : 2.1;
    pose.bodyRotY = clamp(dxBody * yawGain + (f.torso.cx - f.bodyCx) * 2.4, -1.75, 1.75);
    pose.bodyRotZ = clamp(
      -(f.torso.cx - f.bodyCx) * (detectedPreset === 'GK_DIVE' ? 5.2 : 2.6) - dxBody * 0.9,
      detectedPreset === 'GK_DIVE' ? -1.35 : -0.75,
      detectedPreset === 'GK_DIVE' ? 1.35 : 0.75,
    );
    pose.bodyY = clamp(-dyBody * 1.15 + f.motionEnergy * 0.12, -0.4, 0.65);

    pose.torsoRotX = clamp(
      0.08 + f.motionEnergy * 0.35 + (detectedPreset === 'SHOT_KICK' ? 0.18 : 0),
      -0.6,
      0.85,
    );
    pose.torsoRotY = clamp(armAsym * 3.8 + legBias * 2.4, -0.95, 0.95);
    pose.torsoRotZ = clamp((f.head.cx - f.torso.cx) * 1.8, -0.45, 0.45);

    pose.headRotX = clamp(-pose.torsoRotX * 0.45, -0.45, 0.45);
    pose.headRotY = clamp((f.head.cx - 0.5) * 1.3, -0.75, 0.75);

    // Arms tracking elevation + dynamic counter-swing
    const leftArmLift = clamp((0.44 - f.leftArm.cy) * 4.5 + f.leftArm.mass * 4.0, -0.2, 2.3);
    const rightArmLift = clamp((0.44 - f.rightArm.cy) * 4.5 + f.rightArm.mass * 4.0, -0.2, 2.3);

    if (detectedPreset === 'CELEBRATION') {
      pose.leftArmRotZ = clamp(0.45 + leftArmLift * 0.85, 0.1, 2.45);
      pose.rightArmRotZ = clamp(-0.45 - rightArmLift * 0.85, -2.45, -0.1);
      pose.leftArmRotX = clamp(-0.55 - f.motionEnergy * 0.7, -2.2, 0.4);
      pose.rightArmRotX = clamp(-0.55 - f.motionEnergy * 0.7, -2.2, 0.4);
    } else if (detectedPreset === 'GK_DIVE') {
      const diveSign = dxBody >= 0 ? 1 : -1;
      pose.leftArmRotX = clamp(-1.3 - f.motionEnergy * 0.6, -2.4, 0.4);
      pose.rightArmRotX = clamp(-1.3 - f.motionEnergy * 0.6, -2.4, 0.4);
      pose.leftArmRotZ = clamp(0.55 + leftArmLift * 0.5, 0.1, 2.2);
      pose.rightArmRotZ = clamp(-0.55 - rightArmLift * 0.5, -2.2, -0.1);
      pose.bodyRotZ = clamp(-diveSign * (0.45 + Math.abs(dxBody) * 2.4), -1.4, 1.4);
    } else {
      pose.leftArmRotZ = clamp(0.18 + leftArmLift * 0.42, -0.2, 1.75);
      pose.rightArmRotZ = clamp(-0.18 - rightArmLift * 0.42, -1.75, 0.2);
      pose.leftArmRotX = clamp((f.rightLeg.mass - 0.04) * 5.2 - f.motionEnergy * 0.45, -1.9, 1.4);
      pose.rightArmRotX = clamp((f.leftLeg.mass - 0.04) * 5.2 - f.motionEnergy * 0.45, -1.9, 1.4);
    }
    pose.leftForearmRotX = clamp(-0.45 - f.motionEnergy * 0.75, -1.8, -0.1);
    pose.rightForearmRotX = clamp(-0.45 - f.motionEnergy * 0.75, -1.8, -0.1);

    // Legs tracking horizontal swing, vertical lift, and mass asymmetry
    const kickBoost = detectedPreset === 'SHOT_KICK' ? 1.45 : 1.0;
    const rawLeftThigh =
      (-dxLeftLeg * 3.8 - liftLeftLeg * 4.4 - (f.leftLeg.mass - f.rightLeg.mass) * 3.4) * kickBoost;
    const rawRightThigh =
      (dxRightLeg * 3.8 - liftRightLeg * 4.4 - (f.rightLeg.mass - f.leftLeg.mass) * 3.4) * kickBoost;

    pose.leftLegRotX = clamp(rawLeftThigh, -1.65, 1.55);
    pose.rightLegRotX = clamp(rawRightThigh, -1.65, 1.55);
    pose.leftLegRotZ = clamp(dxLeftLeg * 1.4, -0.55, 0.55);
    pose.rightLegRotZ = clamp(dxRightLeg * 1.4, -0.55, 0.55);

    pose.leftShinRotX = clamp(0.18 + Math.max(0, -pose.leftLegRotX) * 0.68 + liftLeftLeg * 2.6, 0.05, 1.95);
    pose.rightShinRotX = clamp(0.18 + Math.max(0, -pose.rightLegRotX) * 0.68 + liftRightLeg * 2.6, 0.05, 1.95);

    // Round neatly for JSON ergonomics
    const roundedPose = { ...pose };
    for (const k of Object.keys(roundedPose) as Array<keyof RigPoseSnapshot>) {
      roundedPose[k] = Number(roundedPose[k].toFixed(3));
    }

    keyframes.push({ timeNorm, pose: roundedPose });
    frameAnalyses.push({
      timeNorm,
      timeSec: Number(f.timeSec.toFixed(2)),
      motionEnergy: Number(f.motionEnergy.toFixed(3)),
      torsoLean: Number(roundedPose.torsoRotX.toFixed(2)),
      leftLegAngle: Number(roundedPose.leftLegRotX.toFixed(2)),
      rightLegAngle: Number(roundedPose.rightLegRotX.toFixed(2)),
      thumbnailUrl: f.thumbnailUrl,
    });
  }

  const smoothing = options.smoothing ?? 0.35;
  const smoothedFrames = smoothPoseSequence(keyframes, smoothing);

  const defaultBound =
    options.boundState !== undefined
      ? options.boundState || undefined
      : detectedPreset === 'CELEBRATION'
      ? 'CELEB_ARMS_RAISED'
      : detectedPreset === 'SHOT_KICK'
      ? 'SHOOT_FINESSE'
      : detectedPreset === 'GK_DIVE'
      ? 'GK_SAVE_ONE_HAND'
      : 'DRIB_SKILL_EXEC';

  const cleanName = options.name?.trim() || 'Video Motion Clip';
  const cleanNameAr = options.nameAr?.trim() || 'حركة مستخرجة من الفيديو';

  return {
    clip: {
      id: `vid_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName.slice(0, 48),
      nameAr: cleanNameAr.slice(0, 48),
      durationSec,
      looping: options.looping !== false,
      boundState: defaultBound,
      keyframes: smoothedFrames,
      updatedAt: Date.now(),
    },
    detectedPreset,
    frameAnalyses,
    warnings,
  };
}

/**
 * Extracts luminance grids + preview thumbnails from a browser File/Blob video.
 */
export async function extractFramesFromVideoFile(
  file: File,
  options: {
    startSec?: number;
    endSec?: number;
    sampleCount?: number;
    onProgress?: (pct: number) => void;
  } = {},
): Promise<{ frames: VideoLumaFrame[]; durationSec: number }> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    throw new Error('Video decoding requires a browser environment');
  }

  const sampleCount = Math.round(clamp(options.sampleCount ?? 9, 4, 16));
  const objectUrl = URL.createObjectURL(file);

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objectUrl;

  const sampleW = 96;
  const sampleH = 96;
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    URL.revokeObjectURL(objectUrl);
    throw new Error('Could not acquire 2D canvas context for video frame analysis');
  }

  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = 96;
  thumbCanvas.height = 54;
  const thumbCtx = thumbCanvas.getContext('2d');

  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Timed out loading video metadata')), 8000);
      video.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error('Unsupported or corrupted video file'));
      };
    });

    const totalDuration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 2.0;
    const startSec = clamp(options.startSec ?? 0, 0, Math.max(0, totalDuration - 0.15));
    const endSec = clamp(options.endSec ?? Math.min(totalDuration, startSec + 3.0), startSec + 0.15, totalDuration);

    const frames: VideoLumaFrame[] = [];
    for (let i = 0; i < sampleCount; i++) {
      const frac = sampleCount > 1 ? i / (sampleCount - 1) : 0;
      const targetTime = clamp(startSec + frac * (endSec - startSec), 0, Math.max(0, totalDuration - 0.02));

      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve();
        };
        const t = window.setTimeout(finish, 900);
        video.onseeked = () => {
          window.clearTimeout(t);
          finish();
        };
        video.currentTime = targetTime;
      });

      ctx.drawImage(video, 0, 0, sampleW, sampleH);
      const imgData = ctx.getImageData(0, 0, sampleW, sampleH).data;
      const luma = new Uint8Array(sampleW * sampleH);
      for (let p = 0; p < luma.length; p++) {
        const off = p * 4;
        luma[p] = Math.round(0.299 * imgData[off] + 0.587 * imgData[off + 1] + 0.114 * imgData[off + 2]);
      }

      let thumbnailUrl: string | undefined;
      if (thumbCtx) {
        thumbCtx.drawImage(video, 0, 0, thumbCanvas.width, thumbCanvas.height);
        thumbnailUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);
      }

      frames.push({
        width: sampleW,
        height: sampleH,
        luma,
        timeSec: targetTime,
        thumbnailUrl,
      });

      options.onProgress?.(Math.round(((i + 1) / sampleCount) * 100));
    }

    return { frames, durationSec: totalDuration };
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

export async function convertVideoFileToAnimation(
  file: File,
  options: VideoConvertOptions & { onProgress?: (pct: number) => void } = {},
): Promise<VideoConversionResult> {
  const { frames } = await extractFramesFromVideoFile(file, {
    startSec: options.startSec,
    endSec: options.endSec,
    sampleCount: options.sampleCount,
    onProgress: options.onProgress,
  });

  const baseTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return analyzeLumaFramesToClip(frames, {
    ...options,
    name: options.name?.trim() || (baseTitle ? `${baseTitle} Motion` : 'Video Motion'),
    nameAr: options.nameAr?.trim() || (baseTitle ? `حركة: ${baseTitle}` : 'حركة من الفيديو'),
  });
}
