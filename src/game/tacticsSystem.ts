import type { CoachProfile } from '../data/coaches';
import {
  FORMATIONS_11,
  type FormationSlot,
  type GameSettings,
  type IndividualInstructionId,
  type PitchSpec,
  type Position,
  type TacticMentality,
  type TacticStyle,
} from '../types/game';

export type TacticalBuildUp = 'POSSESSION' | 'BALANCED' | 'LONG_DIRECT';
export type TacticalPressingMode = 'DROP_BACK' | 'BALANCED' | 'PRESS_HEAVY_TOUCH' | 'CONSTANT_PRESS';
export type TacticalChanceCreation = 'PATIENT' | 'DIRECT_PASSES' | 'FORWARD_RUNS';

export interface CustomTacticalInstructions {
  defensiveLineHeight: number; // 15 (very deep) .. 90 (high offside trap)
  teamWidth: number; // 25 (compact) .. 90 (wide wing stretch)
  compactness?: number; // 20 (loose) .. 90 (tight block)
  aggression?: number; // 20 (contain) .. 90 (relentless press)
  pressingMode: TacticalPressingMode;
  buildUp: TacticalBuildUp;
  chanceCreation: TacticalChanceCreation;
  fullbackJoinAttack: boolean;
  cdmDropBetweenCBs: boolean;
  autoOffsideTrap: boolean;
}

export const TACTIC_STYLE_DEFAULTS: Record<TacticStyle, CustomTacticalInstructions> = {
  BALANCED: {
    defensiveLineHeight: 52,
    teamWidth: 56,
    compactness: 55,
    aggression: 52,
    pressingMode: 'BALANCED',
    buildUp: 'BALANCED',
    chanceCreation: 'DIRECT_PASSES',
    fullbackJoinAttack: true,
    cdmDropBetweenCBs: false,
    autoOffsideTrap: false,
  },
  HIGH_PRESS: {
    defensiveLineHeight: 80,
    teamWidth: 60,
    compactness: 68,
    aggression: 82,
    pressingMode: 'CONSTANT_PRESS',
    buildUp: 'BALANCED',
    chanceCreation: 'FORWARD_RUNS',
    fullbackJoinAttack: true,
    cdmDropBetweenCBs: false,
    autoOffsideTrap: true,
  },
  COUNTER: {
    defensiveLineHeight: 34,
    teamWidth: 52,
    compactness: 74,
    aggression: 58,
    pressingMode: 'PRESS_HEAVY_TOUCH',
    buildUp: 'LONG_DIRECT',
    chanceCreation: 'FORWARD_RUNS',
    fullbackJoinAttack: false,
    cdmDropBetweenCBs: true,
    autoOffsideTrap: false,
  },
  TIKI_TAKA: {
    defensiveLineHeight: 68,
    teamWidth: 46,
    compactness: 70,
    aggression: 64,
    pressingMode: 'PRESS_HEAVY_TOUCH',
    buildUp: 'POSSESSION',
    chanceCreation: 'PATIENT',
    fullbackJoinAttack: true,
    cdmDropBetweenCBs: true,
    autoOffsideTrap: true,
  },
};

export interface EffectiveTeamTactics extends CustomTacticalInstructions {
  style: TacticStyle;
  mentality: TacticMentality;
  lineShiftMeters: number;
  widthScale: number;
  pressRadiusMeters: number;
  triangleSupportRadius: number;
  passTempoBoost: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Merge base formation preset with manager's custom drag-and-drop pitch overrides. */
export function getEffectiveFormationSlots(settings: Pick<GameSettings, 'formation11' | 'customFormationPositions'>): FormationSlot[] {
  const base = FORMATIONS_11[settings.formation11] ?? FORMATIONS_11['4-3-3'];
  const overrides = settings.customFormationPositions?.[settings.formation11];
  if (!overrides || overrides.length === 0) return base;
  return base.map((slot, idx) => {
    const ov = overrides[idx];
    if (!ov) return slot;
    if (idx === 0 && slot.role === 'GK') return slot; // GK stays anchored inside goal area
    return {
      role: ov.role ?? slot.role,
      nx: clamp(ov.nx, -0.84, -0.02),
      nz: clamp(ov.nz, -0.86, 0.86),
    };
  });
}

/** Infer the most natural tactical Position when a manager drops a player at (nx, nz). */
export function inferPositionFromPitchCoords(nx: number, nz: number, isGkSlot = false): Position {
  if (isGkSlot) return 'GK';
  const absZ = Math.abs(nz);
  if (nx <= -0.60) {
    if (absZ > 0.48) return nz < 0 ? 'LB' : 'RB';
    return 'CB';
  }
  if (nx <= -0.45) {
    if (absZ > 0.56) return nz < 0 ? 'LB' : 'RB';
    return 'CDM';
  }
  if (nx <= -0.31) {
    if (absZ > 0.54) return nz < 0 ? 'LW' : 'RW';
    return 'CM';
  }
  if (nx <= -0.19) {
    if (absZ > 0.48) return nz < 0 ? 'LW' : 'RW';
    return 'CAM';
  }
  if (absZ > 0.46) return nz < 0 ? 'LW' : 'RW';
  return 'ST';
}

export function resolveEffectiveTeamTactics(
  settings: GameSettings,
  mentality: TacticMentality,
  coach: CoachProfile,
  override?: Partial<CustomTacticalInstructions>,
): EffectiveTeamTactics {
  const style: TacticStyle = settings.tacticStyle ?? 'BALANCED';
  const base = TACTIC_STYLE_DEFAULTS[style] ?? TACTIC_STYLE_DEFAULTS.BALANCED;
  const merged: CustomTacticalInstructions = {
    ...base,
    ...override,
  };

  if (settings.tacticRunsBehind && merged.chanceCreation === 'PATIENT') {
    merged.chanceCreation = 'FORWARD_RUNS';
  }
  if (settings.tacticQuickCounter && merged.buildUp === 'BALANCED') {
    merged.buildUp = 'LONG_DIRECT';
  }
  if (settings.tacticLongShotDefense && merged.pressingMode === 'DROP_BACK') {
    merged.pressingMode = 'PRESS_HEAVY_TOUCH';
  }

  const mentalityLineDelta = mentality === 'ATTACKING' ? 7.5 : mentality === 'DEFENSIVE' ? -6.5 : 0;
  const lineShiftMeters = ((merged.defensiveLineHeight - 50) / 50) * 9.5 + coach.defensiveLineShift * 0.55 + mentalityLineDelta;
  const widthScale = clamp(0.72 + (merged.teamWidth / 100) * 0.52, 0.72, 1.24);
  const aggBonus = (((merged.aggression ?? 50) - 50) / 50) * 3.8;

  const pressRadiusMeters = clamp(
    (merged.pressingMode === 'CONSTANT_PRESS'
      ? 26
      : merged.pressingMode === 'PRESS_HEAVY_TOUCH'
      ? 20
      : merged.pressingMode === 'BALANCED'
      ? 15
      : 10) + aggBonus,
    8,
    30,
  );

  const triangleSupportRadius =
    merged.buildUp === 'POSSESSION' ? 9.5 : merged.buildUp === 'LONG_DIRECT' ? 15.5 : 12.2;

  const passTempoBoost =
    merged.buildUp === 'POSSESSION' ? 1.06 : merged.buildUp === 'LONG_DIRECT' ? 1.12 : 1.0;

  return {
    ...merged,
    style,
    mentality,
    lineShiftMeters,
    widthScale,
    pressRadiusMeters,
    triangleSupportRadius,
    passTempoBoost,
  };
}

/**
 * Compute dynamic phase-shifted tactical coordinates (Attack Build-Up vs Defending Compact Block).
 * Respects custom drag-and-drop anchors, team instructions, compactness, and individual player instructions.
 */
export function computeTacticalAnchorTarget(params: {
  role: Position;
  homeNx: number;
  homeNz: number;
  attackDir: 1 | -1;
  hasTeamPossession: boolean;
  ballX: number;
  ballZ: number;
  spec: PitchSpec;
  tactics: EffectiveTeamTactics;
  individualInstruction?: IndividualInstructionId;
}): { targetX: number; targetZ: number } {
  const { role, homeNx, homeNz, attackDir, hasTeamPossession, ballX, ballZ, spec, tactics, individualInstruction } = params;

  const ballShiftX = clamp(ballX * 0.44, -spec.halfL * 0.40, spec.halfL * 0.40);
  const ballShiftZ = clamp(ballZ * (hasTeamPossession ? 0.18 : 0.34), -12, 12);
  const compactScale = hasTeamPossession ? tactics.widthScale : clamp(0.98 - ((tactics.compactness ?? 55) / 100) * 0.28, 0.68, 0.96);

  let ax = homeNx * attackDir * spec.halfL + ballShiftX + attackDir * tactics.lineShiftMeters;
  let az = homeNz * spec.halfW * compactScale + ballShiftZ;

  const inst = individualInstruction && individualInstruction !== 'DEFAULT' ? individualInstruction : undefined;

  if (hasTeamPossession) {
    // 1. Overlapping Fullbacks when wing is clear & tactic permits (unless DEFENSIVE_FB overrides)
    if ((role === 'LB' || role === 'RB') && inst !== 'DEFENSIVE_FB' && (tactics.fullbackJoinAttack || inst === 'ATTACKING_FB')) {
      const sameFlank = Math.sign(homeNz) === Math.sign(ballZ) || Math.abs(ballZ) < 10;
      const forwardPush =
        inst === 'ATTACKING_FB'
          ? 18
          : tactics.buildUp === 'POSSESSION' || tactics.chanceCreation === 'FORWARD_RUNS'
          ? 15
          : 10;
      if (sameFlank || inst === 'ATTACKING_FB') {
        ax += attackDir * forwardPush;
        az += Math.sign(homeNz || 1) * 3.8;
      }
    }

    // 2. La Salida Lavolpiana: CDM drops between Center Backs when building from own half
    const ballInOwnHalf = ballX * attackDir < 0;
    if ((role === 'CDM' && tactics.cdmDropBetweenCBs && ballInOwnHalf) || (inst === 'DEEP_PLAYMAKER' && ballInOwnHalf)) {
      ax -= attackDir * 7.5;
      az *= 0.45;
    }

    // 3. Inverted Wingers vs Touchline Stretch in attacking third
    if ((role === 'LW' || role === 'RW') && ballX * attackDir > 12) {
      if (tactics.teamWidth < 52 || inst === 'ROAMING_FLANK') {
        az *= inst === 'ROAMING_FLANK' ? 0.56 : 0.68;
        ax += attackDir * 5.2;
      } else if (tactics.teamWidth > 68) {
        az += Math.sign(homeNz || 1) * 3.2;
      }
    }

    // 4. Striker / CAM forward penetration on FORWARD_RUNS
    if ((role === 'ST' || role === 'CAM') && tactics.chanceCreation === 'FORWARD_RUNS' && inst !== 'FALSE_NINE') {
      ax += attackDir * 7.0;
    }

    // 5. Explicit Individual Instructions (real in-match spatial shifts)
    if (inst === 'DEFENSIVE_FB') {
      ax -= attackDir * 8.5;
      az *= 0.78;
    } else if (inst === 'ANCHOR_MAN') {
      ax = Math.min(ax * attackDir, ballX * attackDir - 7.5) * attackDir;
      az *= 0.62;
    } else if (inst === 'BOX_TO_BOX') {
      ax += attackDir * 6.5;
    } else if (inst === 'HOLE_PLAYER') {
      ax += attackDir * 10.5;
    } else if (inst === 'FALSE_NINE') {
      ax -= attackDir * 11.0;
      az = az * 0.65 + ballShiftZ * 0.35;
    } else if (inst === 'TARGET_MAN') {
      ax += attackDir * 6.5;
      az *= 0.35;
    } else if (inst === 'POACHER') {
      ax += attackDir * 10.0;
      az *= 0.55;
    } else if (inst === 'CREATIVE_PLAYMAKER') {
      ax = ax * 0.6 + (ballX + attackDir * 6) * 0.4;
      az = az * 0.55 + ballZ * 0.45;
    }
  } else {
    // Out of Possession: Compact defensive block (squeezing central lanes by compactness)
    if (role === 'CB' || role === 'CDM' || role === 'CM') {
      const squeeze = clamp(0.88 - ((tactics.compactness ?? 55) / 100) * 0.22, 0.64, 0.86);
      az = az * squeeze + ballShiftZ * 0.35;
    }
    if ((role === 'LW' || role === 'RW') && tactics.pressingMode === 'DROP_BACK') {
      ax -= attackDir * 11.5;
    }
    if (tactics.pressingMode === 'CONSTANT_PRESS' && (role === 'ST' || role === 'LW' || role === 'RW' || role === 'CAM')) {
      ax = ax * 0.6 + ballX * 0.4;
    }
    if (inst === 'DEFENSIVE_FB' || inst === 'ANCHOR_MAN') {
      ax -= attackDir * 5.5;
    } else if (inst === 'DESTROYER') {
      // Steps up aggressively toward the ball carrier to break up attacks
      const distToBall = Math.hypot(ballX - ax, ballZ - az);
      if (distToBall < 22) {
        ax = ax * 0.62 + ballX * 0.38;
        az = az * 0.62 + ballZ * 0.38;
      }
    } else if (inst === 'POACHER') {
      // Stays higher up the pitch poised for transitions
      ax += attackDir * 8.5;
    }
  }

  return {
    targetX: clamp(ax, -spec.halfL + 4, spec.halfL - 4),
    targetZ: clamp(az, -spec.halfW + 2.5, spec.halfW - 2.5),
  };
}

/**
 * Determine whether AI should trigger an aggressive counter-press / trap on opponent heavy touch.
 */
export function shouldTriggerHeavyTouchPress(
  ballDistFromCarrier: number,
  carrierSpeed: number,
  pressingMode: TacticalPressingMode,
  distToBall: number,
): boolean {
  if (pressingMode === 'DROP_BACK') return distToBall < 9.5;
  if (pressingMode === 'CONSTANT_PRESS') return distToBall < 24;
  if (pressingMode === 'PRESS_HEAVY_TOUCH') {
    const isHeavyTouch = ballDistFromCarrier > 0.72 || carrierSpeed > 8.2;
    return isHeavyTouch ? distToBall < 22 : distToBall < 14;
  }
  return distToBall < 15.5;
}
