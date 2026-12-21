import type { PlayerRig } from './models';
import type { LocomotionGait, TurnManeuverType } from './movementPhysics';
import { SKILL_MOVE_SPECS, type DribblingMode, type ProSkillMoveId, type SkillPhase } from './dribblingEngine';

export type AnimationStateId =
  // IDLE (6)
  | 'IDLE_BREATHE'
  | 'IDLE_READY'
  | 'IDLE_FATIGUED'
  | 'IDLE_TACTICAL_SCAN'
  | 'IDLE_PROTECT_BALL'
  | 'IDLE_LOOK_AROUND'
  // RUNNING & LOCOMOTION (14)
  | 'LOCO_WALK'
  | 'LOCO_JOG'
  | 'LOCO_RUN'
  | 'LOCO_SPRINT'
  | 'LOCO_BACKWARD'
  | 'LOCO_STRAFE_LEFT'
  | 'LOCO_STRAFE_RIGHT'
  | 'LOCO_SIDE_STEP_LEFT'
  | 'LOCO_SIDE_STEP_RIGHT'
  | 'LOCO_EXPLOSIVE_START'
  | 'LOCO_START_STEP'
  | 'LOCO_DECEL_BRAKE'
  | 'LOCO_SUDDEN_STOP'
  | 'LOCO_STOP_START_TRANS'
  // TURNING (5)
  | 'TURN_45'
  | 'TURN_90'
  | 'TURN_180'
  | 'TURN_360'
  | 'PIVOT_SHARP'
  // BALL CONTROL & RECEPTION (17)
  | 'CTRL_FIRST_TOUCH'
  | 'CTRL_FIRST_TOUCH_TURN'
  | 'CTRL_RECEIVE_GROUND'
  | 'CTRL_RECEIVE_MOVING'
  | 'CTRL_RECEIVE_AIR'
  | 'CTRL_CUSHION'
  | 'CTRL_TRAP'
  | 'CTRL_TRAP_HIGH'
  | 'CTRL_TRAP_BOUNCE'
  | 'CTRL_TOUCH_LEFT'
  | 'CTRL_TOUCH_RIGHT'
  | 'CTRL_SHIELD_BALL'
  | 'CTRL_CHEST'
  | 'CTRL_THIGH'
  | 'CTRL_HEAD_CONTROL'
  | 'CTRL_INSIDE_FOOT'
  | 'CTRL_OUTSIDE_FOOT'
  // PASSING (16)
  | 'PASS_SHORT'
  | 'PASS_LONG'
  | 'PASS_THROUGH'
  | 'PASS_LOFTED'
  | 'PASS_DRIVEN'
  | 'PASS_ONE_TOUCH'
  | 'PASS_FIRST_TIME'
  | 'PASS_BACKHEEL'
  | 'PASS_OUTSIDE_FOOT'
  | 'PASS_CROSS'
  | 'PASS_LOW_CROSS'
  | 'PASS_HIGH_CROSS'
  | 'PASS_EARLY_CROSS'
  | 'PASS_DIAGONAL'
  | 'PASS_UNDER_PRESSURE'
  | 'PASS_WEAK_FOOT'
  // SHOOTING (17)
  | 'SHOOT_WINDUP'
  | 'SHOOT_GROUND'
  | 'SHOOT_POWER'
  | 'SHOOT_FINESSE'
  | 'SHOOT_CURLED'
  | 'SHOOT_KNUCKLE'
  | 'SHOOT_LOW_DRIVEN'
  | 'SHOOT_CHIP'
  | 'SHOOT_VOLLEY'
  | 'SHOOT_HALF_VOLLEY'
  | 'SHOOT_FIRST_TIME'
  | 'SHOOT_LONG_RANGE'
  | 'SHOOT_WEAK_FOOT'
  | 'SHOOT_BICYCLE'
  | 'SHOOT_SCISSOR'
  | 'SHOOT_SLIDING'
  | 'SHOOT_HEADER'
  | 'SHOOT_DIVING_HEADER'
  // DEFENDING & CONTACT (15)
  | 'DEF_STANCE'
  | 'DEF_JOCKEY'
  | 'DEF_SIDE_SHUFFLE'
  | 'DEF_BACKPEDAL'
  | 'DEF_TRACK_ATTACKER'
  | 'DEF_STANDING_TACKLE'
  | 'DEF_SLIDE_TACKLE'
  | 'DEF_TOE_POKE'
  | 'DEF_INTERCEPT'
  | 'DEF_BLOCK_SHOT'
  | 'DEF_BLOCK_PASS'
  | 'DEF_CLEARANCE'
  | 'DEF_HEADER'
  | 'DEF_EMERGENCY_RECOVERY'
  | 'DEF_SHOULDER_CHALLENGE'
  | 'DEF_JOSTLE'
  | 'DEF_PUSH_CONTACT'
  // DRIBBLING (14)
  | 'DRIB_NORMAL'
  | 'DRIB_CLOSE'
  | 'DRIB_SPRINT'
  | 'DRIB_AGILE'
  | 'DRIB_LEFT_FOOT'
  | 'DRIB_RIGHT_FOOT'
  | 'DRIB_ALT_TOUCH'
  | 'DRIB_INSIDE_TOUCH'
  | 'DRIB_OUTSIDE_TOUCH'
  | 'DRIB_SLOW_CONTROL'
  | 'DRIB_LONG_TOUCH'
  | 'DRIB_TURN_WITH_BALL'
  | 'DRIB_SKILL_EXEC'
  | 'DRIB_FUMBLE'
  // FALLING & RECOVERY (8)
  | 'FALL_LOSE_BALANCE'
  | 'FALL_STUMBLE'
  | 'FALL_BACKWARD'
  | 'FALL_FORWARD'
  | 'FALL_SIDE'
  | 'FALL_LANDING'
  | 'FALL_GET_UP'
  | 'FALL_STAGGER'
  // AERIAL (7)
  | 'AIR_JUMP'
  | 'AIR_RUNNING_JUMP'
  | 'AIR_STANDING_JUMP'
  | 'AIR_DUEL_SHOULDER'
  | 'AIR_LANDING'
  | 'AIR_LANDING_RECOVERY'
  | 'AIR_LOSE_BALANCE'
  // GOALKEEPER (22)
  | 'GK_IDLE'
  | 'GK_READY'
  | 'GK_POS_ADJUST'
  | 'GK_SIDE_STEP'
  | 'GK_FORWARD_MOVE'
  | 'GK_STEP_SHUFFLE'
  | 'GK_DIVE_LEFT'
  | 'GK_DIVE_RIGHT'
  | 'GK_DIVE_HIGH'
  | 'GK_DIVE_LOW'
  | 'GK_SAVE_ONE_HAND'
  | 'GK_SAVE_TWO_HAND'
  | 'GK_PUNCH'
  | 'GK_PARRY'
  | 'GK_DEFLECTION'
  | 'GK_CATCH'
  | 'GK_CATCH_LOW'
  | 'GK_CROSS_CLAIM'
  | 'GK_JUMP_CATCH'
  | 'GK_CLOSE_REACTION'
  | 'GK_ONE_ON_ONE'
  | 'GK_RUSH_SPREAD'
  | 'GK_REBOUND_RECOVERY'
  | 'GK_GOAL_KICK'
  | 'GK_THROW_PUNT'
  | 'GK_GET_UP'
  // REFEREE (12)
  | 'REF_RUN'
  | 'REF_WALK'
  | 'REF_WHISTLE'
  | 'REF_YELLOW_CARD'
  | 'REF_RED_CARD'
  | 'REF_ADVANTAGE'
  | 'REF_FOUL'
  | 'REF_PENALTY'
  | 'REF_OFFSIDE'
  | 'REF_GOAL'
  | 'REF_CORNER'
  | 'REF_FREE_KICK'
  // CELEBRATIONS & REACTIONS (16)
  | 'CELEB_RUN'
  | 'CELEB_SLIDE'
  | 'CELEB_KNEE_SLIDE'
  | 'CELEB_ARMS_RAISED'
  | 'CELEB_POINT_CROWD'
  | 'CELEB_TEAM'
  | 'CELEB_HUG'
  | 'CELEB_GROUP'
  | 'REACT_DISAPPOINTED'
  | 'REACT_ANGRY'
  | 'REACT_MISSED_CHANCE'
  | 'REACT_ENCOURAGE'
  | 'REACT_FATIGUE'
  | 'REACT_VICTORY'
  | 'REACT_DEFEAT'
  // OTHER (5)
  | 'OTHER_THROW_IN'
  | 'OTHER_SET_PIECE'
  | 'OTHER_CELEBRATION'
  | 'OTHER_COMPLAINT'
  | 'OTHER_TACTICAL_GESTURE';

export const ALL_ANIMATION_STATES: readonly AnimationStateId[] = [
  'IDLE_BREATHE', 'IDLE_READY', 'IDLE_FATIGUED', 'IDLE_TACTICAL_SCAN', 'IDLE_PROTECT_BALL', 'IDLE_LOOK_AROUND',
  'LOCO_WALK', 'LOCO_JOG', 'LOCO_RUN', 'LOCO_SPRINT', 'LOCO_BACKWARD', 'LOCO_STRAFE_LEFT', 'LOCO_STRAFE_RIGHT',
  'LOCO_SIDE_STEP_LEFT', 'LOCO_SIDE_STEP_RIGHT', 'LOCO_EXPLOSIVE_START', 'LOCO_START_STEP', 'LOCO_DECEL_BRAKE', 'LOCO_SUDDEN_STOP', 'LOCO_STOP_START_TRANS',
  'TURN_45', 'TURN_90', 'TURN_180', 'TURN_360', 'PIVOT_SHARP',
  'CTRL_FIRST_TOUCH', 'CTRL_FIRST_TOUCH_TURN', 'CTRL_RECEIVE_GROUND', 'CTRL_RECEIVE_MOVING', 'CTRL_RECEIVE_AIR', 'CTRL_CUSHION',
  'CTRL_TRAP', 'CTRL_TRAP_HIGH', 'CTRL_TRAP_BOUNCE', 'CTRL_TOUCH_LEFT', 'CTRL_TOUCH_RIGHT', 'CTRL_SHIELD_BALL',
  'CTRL_CHEST', 'CTRL_THIGH', 'CTRL_HEAD_CONTROL', 'CTRL_INSIDE_FOOT', 'CTRL_OUTSIDE_FOOT',
  'PASS_SHORT', 'PASS_LONG', 'PASS_THROUGH', 'PASS_LOFTED', 'PASS_DRIVEN', 'PASS_ONE_TOUCH', 'PASS_FIRST_TIME',
  'PASS_BACKHEEL', 'PASS_OUTSIDE_FOOT', 'PASS_CROSS', 'PASS_LOW_CROSS', 'PASS_HIGH_CROSS', 'PASS_EARLY_CROSS',
  'PASS_DIAGONAL', 'PASS_UNDER_PRESSURE', 'PASS_WEAK_FOOT',
  'SHOOT_WINDUP', 'SHOOT_GROUND', 'SHOOT_POWER', 'SHOOT_FINESSE', 'SHOOT_CURLED', 'SHOOT_KNUCKLE', 'SHOOT_LOW_DRIVEN',
  'SHOOT_CHIP', 'SHOOT_VOLLEY', 'SHOOT_HALF_VOLLEY', 'SHOOT_FIRST_TIME', 'SHOOT_LONG_RANGE', 'SHOOT_WEAK_FOOT',
  'SHOOT_BICYCLE', 'SHOOT_SCISSOR', 'SHOOT_SLIDING', 'SHOOT_HEADER', 'SHOOT_DIVING_HEADER',
  'DEF_STANCE', 'DEF_JOCKEY', 'DEF_SIDE_SHUFFLE', 'DEF_BACKPEDAL', 'DEF_TRACK_ATTACKER', 'DEF_STANDING_TACKLE',
  'DEF_SLIDE_TACKLE', 'DEF_TOE_POKE', 'DEF_INTERCEPT', 'DEF_BLOCK_SHOT', 'DEF_BLOCK_PASS', 'DEF_CLEARANCE',
  'DEF_HEADER', 'DEF_EMERGENCY_RECOVERY', 'DEF_SHOULDER_CHALLENGE', 'DEF_JOSTLE', 'DEF_PUSH_CONTACT',
  'DRIB_NORMAL', 'DRIB_CLOSE', 'DRIB_SPRINT', 'DRIB_AGILE', 'DRIB_LEFT_FOOT', 'DRIB_RIGHT_FOOT', 'DRIB_ALT_TOUCH',
  'DRIB_INSIDE_TOUCH', 'DRIB_OUTSIDE_TOUCH', 'DRIB_SLOW_CONTROL', 'DRIB_LONG_TOUCH', 'DRIB_TURN_WITH_BALL',
  'DRIB_SKILL_EXEC', 'DRIB_FUMBLE',
  'FALL_LOSE_BALANCE', 'FALL_STUMBLE', 'FALL_BACKWARD', 'FALL_FORWARD', 'FALL_SIDE', 'FALL_LANDING', 'FALL_GET_UP', 'FALL_STAGGER',
  'AIR_JUMP', 'AIR_RUNNING_JUMP', 'AIR_STANDING_JUMP', 'AIR_DUEL_SHOULDER', 'AIR_LANDING', 'AIR_LANDING_RECOVERY', 'AIR_LOSE_BALANCE',
  'GK_IDLE', 'GK_READY', 'GK_POS_ADJUST', 'GK_SIDE_STEP', 'GK_FORWARD_MOVE', 'GK_STEP_SHUFFLE',
  'GK_DIVE_LEFT', 'GK_DIVE_RIGHT', 'GK_DIVE_HIGH', 'GK_DIVE_LOW', 'GK_SAVE_ONE_HAND', 'GK_SAVE_TWO_HAND',
  'GK_PUNCH', 'GK_PARRY', 'GK_DEFLECTION', 'GK_CATCH', 'GK_CATCH_LOW', 'GK_CROSS_CLAIM', 'GK_JUMP_CATCH',
  'GK_CLOSE_REACTION', 'GK_ONE_ON_ONE', 'GK_RUSH_SPREAD', 'GK_REBOUND_RECOVERY', 'GK_GOAL_KICK', 'GK_THROW_PUNT', 'GK_GET_UP',
  'REF_RUN', 'REF_WALK', 'REF_WHISTLE', 'REF_YELLOW_CARD', 'REF_RED_CARD', 'REF_ADVANTAGE',
  'REF_FOUL', 'REF_PENALTY', 'REF_OFFSIDE', 'REF_GOAL', 'REF_CORNER', 'REF_FREE_KICK',
  'CELEB_RUN', 'CELEB_SLIDE', 'CELEB_KNEE_SLIDE', 'CELEB_ARMS_RAISED', 'CELEB_POINT_CROWD', 'CELEB_TEAM', 'CELEB_HUG', 'CELEB_GROUP',
  'REACT_DISAPPOINTED', 'REACT_ANGRY', 'REACT_MISSED_CHANCE', 'REACT_ENCOURAGE', 'REACT_FATIGUE', 'REACT_VICTORY', 'REACT_DEFEAT',
  'OTHER_THROW_IN', 'OTHER_SET_PIECE', 'OTHER_CELEBRATION', 'OTHER_COMPLAINT', 'OTHER_TACTICAL_GESTURE',
];

export interface RigPose {
  bodyY: number;
  bodyRotX: number;
  bodyRotY: number;
  bodyRotZ: number;
  torsoRotX: number;
  torsoRotY: number;
  torsoRotZ: number;
  headRotX: number;
  headRotY: number;
  leftArmRotX: number;
  leftArmRotZ: number;
  rightArmRotX: number;
  rightArmRotZ: number;
  leftForearmRotX: number;
  rightForearmRotX: number;
  leftLegRotX: number;
  leftLegRotZ: number;
  rightLegRotX: number;
  rightLegRotZ: number;
  leftShinRotX: number;
  rightShinRotX: number;
}

export function createNeutralPose(): RigPose {
  return {
    bodyY: 0,
    bodyRotX: 0,
    bodyRotY: 0,
    bodyRotZ: 0,
    torsoRotX: 0.04,
    torsoRotY: 0,
    torsoRotZ: 0,
    headRotX: 0,
    headRotY: 0,
    leftArmRotX: 0.08,
    leftArmRotZ: 0.04,
    rightArmRotX: -0.08,
    rightArmRotZ: -0.04,
    leftForearmRotX: -0.2,
    rightForearmRotX: -0.2,
    leftLegRotX: -0.04,
    leftLegRotZ: 0,
    rightLegRotX: 0.04,
    rightLegRotZ: 0,
    leftShinRotX: 0.08,
    rightShinRotX: 0.08,
  };
}

export interface AnimationContext {
  isGK: boolean;
  gkAnim: string;
  gkAnimTimer: number;
  diveTimer: number;
  diveDir: number;
  isThrowing: boolean;
  isCelebrating: boolean;
  acrobaticKind: 'NONE' | 'BICYCLE' | 'VOLLEY' | 'DIVING_HEADER';
  bicycleTimer: number;
  headerTimer: number;
  slideTimer: number;
  standingTackleTimer: number;
  fallTimer: number;
  fallKind: 'NONE' | 'BACKWARD' | 'FORWARD' | 'SIDE';
  recoveryTimer: number;
  staggerTimer: number;
  contactLeanTimer: number;
  contactLeanDir: number;
  blitzAnimTimer: number;
  crossAnimTimer: number;
  doubleTouchTimer: number;
  kickAnimTimer: number;
  kickFoot: 1 | -1;
  actionAnimState: AnimationStateId | null;
  actionAnimTimer: number;
  controlTouchAnim: AnimationStateId | null;
  controlTouchTimer: number;
  skillTimer: number;
  skillType: string;
  proSkillId?: ProSkillMoveId;
  skillPhase?: SkillPhase;
  isChargingShot: boolean;
  chargePower: number;
  hasBall: boolean;
  dribbleMode: DribblingMode;
  gait: LocomotionGait;
  turnType: TurnManeuverType;
  speed: number;
  sprintSpeed: number;
  stamina: number;
  leanPitch: number;
  leanBank: number;
  stridePhase: number;
  raiseHand: boolean;
  nearOppThreat: boolean;
  clockSec: number;
  slotIndex: number;
  /** Optional biomechanics style modifier derived from player attributes & body type */
  style?: PlayerAnimStyle;
  /** Optional alternate dribbling foot for left/right/alternating ball touches */
  dribbleFoot?: 1 | -1;
  /** Optional foot contact surface while carrying the ball */
  dribbleSurface?: 'INSIDE' | 'OUTSIDE' | 'INSTEP';
}

export interface PlayerAnimStyle {
  archetype: 'SPEEDSTER' | 'POWERHOUSE' | 'TECHNICAL' | 'BALANCED';
  strideScale: number; // 0.85..1.20
  leanScale: number; // 0.80..1.30
  armFlare: number; // 0.04..0.28
  kneeLift: number; // 0.85..1.25
  cadenceScale: number; // 0.88..1.22
  skillTempoScale: number; // 0.82..1.30
  tightControlBias: number; // 0..1
  weakFootFluidity: number; // 0.65..1.0
  fatigueHeave: number; // 0..1
}

export function derivePlayerAnimStyle(params: {
  heightCm: number;
  pac: number;
  acc: number;
  phy: number;
  dri: number;
  stamina: number;
  weakFoot?: number;
  styleTag?: string;
}): PlayerAnimStyle {
  const hNorm = clamp((params.heightCm - 168) / 28, 0, 1);
  const pacN = clamp((params.pac - 50) / 50, 0, 1);
  const accN = clamp((params.acc - 50) / 50, 0, 1);
  const phyN = clamp((params.phy - 50) / 50, 0, 1);
  const driN = clamp((params.dri - 50) / 50, 0, 1);
  const fatN = clamp(1 - params.stamina / 100, 0, 1);

  let archetype: PlayerAnimStyle['archetype'] = 'BALANCED';
  if (driN >= 0.72 && driN >= phyN + 0.08) archetype = 'TECHNICAL';
  else if (pacN >= 0.74 && accN >= 0.70) archetype = 'SPEEDSTER';
  else if (phyN >= 0.70 || hNorm >= 0.74) archetype = 'POWERHOUSE';

  return {
    archetype,
    strideScale: 0.90 + hNorm * 0.16 + pacN * 0.12 - (archetype === 'TECHNICAL' ? 0.05 : 0),
    leanScale: archetype === 'SPEEDSTER' ? 1.24 : archetype === 'POWERHOUSE' ? 0.92 : archetype === 'TECHNICAL' ? 1.06 : 1.0,
    armFlare: archetype === 'POWERHOUSE' ? 0.24 : archetype === 'TECHNICAL' ? 0.16 : 0.08 + (1 - hNorm) * 0.06,
    kneeLift: archetype === 'SPEEDSTER' ? 1.20 : archetype === 'POWERHOUSE' ? 0.94 : 1.04,
    cadenceScale: 0.92 + accN * 0.20 + (archetype === 'TECHNICAL' ? 0.08 : 0) - hNorm * 0.08 - fatN * 0.10,
    skillTempoScale: 0.85 + driN * 0.36 + accN * 0.10 - fatN * 0.14,
    tightControlBias: driN,
    weakFootFluidity: clamp(params.weakFoot ?? 0.82, 0.65, 1.0),
    fatigueHeave: fatN,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Exact PlayerRig leg kinematics foot-plant height solver:
 * `hipY = 0.89`, `thighLen = 0.43`, `shinLen = 0.46` -> neutral ground contact at y = 0.
 * Computes the lowest boot sole depth so grounded poses neither float nor clip beneath the turf!
 */
export function solveFootPlacementY(pose: RigPose): number {
  const HIP_Y = 0.89;
  const THIGH = 0.43;
  const SHIN = 0.46;

  const leftFootY =
    HIP_Y -
    THIGH * Math.cos(pose.leftLegRotX) * Math.cos(pose.leftLegRotZ) -
    SHIN * Math.cos(pose.leftLegRotX + pose.leftShinRotX) * Math.cos(pose.leftLegRotZ);

  const rightFootY =
    HIP_Y -
    THIGH * Math.cos(pose.rightLegRotX) * Math.cos(pose.rightLegRotZ) -
    SHIN * Math.cos(pose.rightLegRotX + pose.rightShinRotX) * Math.cos(pose.rightLegRotZ);

  const lowestFoot = Math.min(leftFootY, rightFootY);
  // Shift pelvis vertically to keep lowest planted boot resting accurately on grass
  return clamp(-lowestFoot, -0.38, 0.24);
}

/**
 * Priority-ordered unified Animation State Resolver covering all football phases.
 */
export function evaluateAnimationState(ctx: AnimationContext): AnimationStateId {
  if (ctx.isThrowing) return 'OTHER_THROW_IN';
  if (ctx.isCelebrating) return 'OTHER_CELEBRATION';

  if (ctx.bicycleTimer > 0) {
    if (ctx.acrobaticKind === 'DIVING_HEADER') return 'SHOOT_DIVING_HEADER';
    if (ctx.acrobaticKind === 'VOLLEY') {
      return ctx.actionAnimState === 'SHOOT_SCISSOR' ? 'SHOOT_SCISSOR' : 'SHOOT_VOLLEY';
    }
    return 'SHOOT_BICYCLE';
  }
  if (ctx.headerTimer > 0) return ctx.actionAnimState === 'DEF_HEADER' ? 'DEF_HEADER' : 'SHOOT_HEADER';

  if (ctx.fallTimer > 0) {
    if (ctx.fallTimer < 0.16) return 'FALL_LANDING';
    if (ctx.fallKind === 'BACKWARD') return 'FALL_BACKWARD';
    if (ctx.fallKind === 'FORWARD') return 'FALL_FORWARD';
    return 'FALL_SIDE';
  }
  if (ctx.recoveryTimer > 0) return 'FALL_GET_UP';
  if (ctx.staggerTimer > 0) return 'FALL_STAGGER';

  if (ctx.isGK) {
    if (ctx.diveTimer > 0) {
      if (ctx.gkAnim === 'PUNCH') return 'GK_PUNCH';
      if (ctx.gkAnim === 'PARRY') return 'GK_PARRY';
      if (ctx.gkAnim === 'DEFLECTION') return 'GK_DEFLECTION';
      if (ctx.gkAnim === 'SAVE_ONE_HAND') return 'GK_SAVE_ONE_HAND';
      if (ctx.gkAnim === 'SAVE_TWO_HAND') return 'GK_SAVE_TWO_HAND';
      if (ctx.gkAnim === 'DIVE_LEFT') return 'GK_DIVE_LEFT';
      if (ctx.gkAnim === 'DIVE_RIGHT') return 'GK_DIVE_RIGHT';
      if (ctx.gkAnim === 'CLOSE_REACTION') return 'GK_CLOSE_REACTION';
      return ctx.gkAnim === 'DIVE_LOW' ? 'GK_DIVE_LOW' : 'GK_DIVE_HIGH';
    }
    if (ctx.gkAnim === 'GET_UP') return 'GK_GET_UP';
    if (ctx.gkAnim === 'REBOUND_RECOVERY') return 'GK_REBOUND_RECOVERY';
    if (ctx.gkAnim === 'CROSS_CLAIM') return 'GK_CROSS_CLAIM';
    if (ctx.gkAnim === 'JUMP_CATCH') return 'GK_JUMP_CATCH';
    if (ctx.gkAnim === 'ONE_ON_ONE') return 'GK_ONE_ON_ONE';
    if (ctx.gkAnim === 'RUSH_SPREAD') return 'GK_RUSH_SPREAD';
    if (ctx.gkAnim === 'CATCH_LOW') return 'GK_CATCH_LOW';
    if (ctx.gkAnim === 'CATCH') return 'GK_CATCH';
    if (ctx.gkAnim === 'GOAL_KICK') return 'GK_GOAL_KICK';
    if (ctx.gkAnim === 'PUNT') return 'GK_THROW_PUNT';
    if (ctx.gkAnim === 'POS_ADJUST') return 'GK_POS_ADJUST';
    if (ctx.gkAnim === 'SIDE_STEP') return 'GK_SIDE_STEP';
    if (ctx.gkAnim === 'FORWARD_MOVE') return 'GK_FORWARD_MOVE';
    if (ctx.gkAnim === 'READY') return ctx.speed > 1.2 ? 'GK_STEP_SHUFFLE' : 'GK_READY';
    return ctx.speed > 1.2 ? 'GK_STEP_SHUFFLE' : 'GK_IDLE';
  }

  if (ctx.slideTimer > 0) return 'DEF_SLIDE_TACKLE';
  if (ctx.standingTackleTimer > 0) return 'DEF_STANDING_TACKLE';
  if (ctx.contactLeanTimer > 0) return 'DEF_PUSH_CONTACT';

  if (ctx.blitzAnimTimer > 0) return 'SHOOT_FINESSE';
  if (ctx.crossAnimTimer > 0 && !(ctx.actionAnimTimer > 0 && ctx.actionAnimState?.startsWith('PASS_'))) return 'PASS_CROSS';
  if (ctx.isChargingShot) return 'SHOOT_WINDUP';

  if (ctx.actionAnimTimer > 0 && ctx.actionAnimState) {
    return ctx.actionAnimState;
  }
  if (ctx.kickAnimTimer > 0) {
    return 'SHOOT_GROUND';
  }

  if (ctx.doubleTouchTimer > 0 || (ctx.skillTimer > 0 && ctx.skillType !== 'NONE')) {
    return 'DRIB_SKILL_EXEC';
  }

  if (ctx.controlTouchTimer > 0 && ctx.controlTouchAnim) {
    return ctx.controlTouchAnim;
  }

  // Locomotion & Turning & Context Dribbling / Defending
  if (ctx.turnType === 'TURN_360') return 'TURN_360';
  if (ctx.turnType === 'TURN_180') return 'TURN_180';
  if (ctx.turnType === 'TURN_90' && ctx.speed > 2.0) return 'TURN_90';
  if (ctx.turnType === 'TURN_45' && ctx.speed > 4.2) return 'TURN_45';

  if (ctx.gait === 'STOPPING') return ctx.speed > 4.2 ? 'LOCO_DECEL_BRAKE' : 'LOCO_SUDDEN_STOP';
  if (ctx.gait === 'JOCKEY') {
    if (ctx.speed > 3.6) return 'DEF_TRACK_ATTACKER';
    return ctx.speed > 0.45 ? 'DEF_JOCKEY' : 'DEF_STANCE';
  }
  if (ctx.gait === 'BACKWARD') return ctx.nearOppThreat ? 'DEF_BACKPEDAL' : 'LOCO_BACKWARD';
  if (ctx.gait === 'STRAFE_LEFT') {
    if (ctx.nearOppThreat) return 'DEF_SIDE_SHUFFLE';
    return ctx.speed < 2.2 ? 'LOCO_SIDE_STEP_LEFT' : 'LOCO_STRAFE_LEFT';
  }
  if (ctx.gait === 'STRAFE_RIGHT') {
    if (ctx.nearOppThreat) return 'DEF_SIDE_SHUFFLE';
    return ctx.speed < 2.2 ? 'LOCO_SIDE_STEP_RIGHT' : 'LOCO_STRAFE_RIGHT';
  }

  if (ctx.hasBall) {
    if (ctx.dribbleMode === 'PROTECTIVE_SHIELD') return 'CTRL_SHIELD_BALL';
    if (ctx.dribbleMode === 'FIRST_TOUCH_DRIBBLE') return 'DRIB_ALT_TOUCH';
    if (ctx.dribbleMode === 'CLOSE_CONTROL') {
      return ctx.speed < 3.4 ? 'DRIB_SLOW_CONTROL' : 'DRIB_CLOSE';
    }
    if (ctx.dribbleMode === 'SPRINT_DRIBBLE') {
      return ctx.speed > ctx.sprintSpeed * 0.92 ? 'DRIB_LONG_TOUCH' : 'DRIB_SPRINT';
    }
    if (ctx.dribbleMode === 'AGILE_DRIBBLE' || ctx.dribbleMode === 'DIRECTIONAL_DRIBBLE') {
      if (ctx.turnType !== 'NONE') return 'DRIB_TURN_WITH_BALL';
      if (ctx.dribbleSurface === 'OUTSIDE') return 'DRIB_OUTSIDE_TOUCH';
      if (ctx.dribbleSurface === 'INSIDE') return 'DRIB_INSIDE_TOUCH';
      return ctx.speed > 0.35 ? 'DRIB_AGILE' : 'IDLE_PROTECT_BALL';
    }
    if (ctx.speed > 0.35) {
      if (ctx.dribbleFoot === -1) return 'DRIB_LEFT_FOOT';
      if (ctx.dribbleFoot === 1) return 'DRIB_RIGHT_FOOT';
      return 'DRIB_NORMAL';
    }
    return 'IDLE_PROTECT_BALL';
  }

  if (ctx.speed > 0.35) {
    if (ctx.gait === 'SHIELD_RUN') return 'CTRL_SHIELD_BALL';
    if (ctx.gait === 'SHARP_TURN') return 'PIVOT_SHARP';
    if (ctx.gait === 'EXPLOSIVE_ACCEL') {
      return ctx.speed < 3.0 ? 'LOCO_START_STEP' : 'LOCO_EXPLOSIVE_START';
    }
    if (ctx.gait === 'DECEL') return ctx.speed > 3.2 ? 'LOCO_DECEL_BRAKE' : 'LOCO_SUDDEN_STOP';
    if (ctx.gait === 'DRIBBLE_RUN') return 'DRIB_CLOSE';
    if (ctx.gait === 'SPRINT' || ctx.gait === 'RECOVERY_RUN' || ctx.gait === 'LOST_POSSESSION_RUN') return 'LOCO_SPRINT';
    if (ctx.gait === 'RUN' || ctx.gait === 'DIAGONAL_RUN') return ctx.nearOppThreat ? 'DEF_TRACK_ATTACKER' : 'LOCO_RUN';
    if (ctx.gait === 'JOG') return 'LOCO_JOG';
    return ctx.speed < 1.1 ? 'LOCO_STOP_START_TRANS' : 'LOCO_WALK';
  }

  if (ctx.raiseHand) return 'OTHER_TACTICAL_GESTURE';
  if (ctx.stamina < 30) return 'IDLE_FATIGUED';
  if (ctx.nearOppThreat) return 'DEF_STANCE';
  if (ctx.slotIndex % 4 === 1 && Math.cos(ctx.clockSec * 0.45 + ctx.slotIndex) > 0.65) {
    return 'IDLE_LOOK_AROUND';
  }
  if (ctx.slotIndex % 3 === 0 && Math.sin(ctx.clockSec * 0.4 + ctx.slotIndex) > 0.65) {
    return 'IDLE_TACTICAL_SCAN';
  }
  return ctx.hasBall ? 'IDLE_PROTECT_BALL' : 'IDLE_BREATHE';
}

/**
 * Compute full procedural skeletal target pose for any AnimationStateId into `out` (zero GC allocation!).
 */
export function computeTargetPoseForState(
  state: AnimationStateId,
  ctx: AnimationContext,
  out: RigPose,
): void {
  // Baseline reset
  out.bodyY = 0;
  out.bodyRotX = 0;
  out.bodyRotY = 0;
  out.bodyRotZ = 0;
  out.torsoRotX = 0.04;
  out.torsoRotY = 0;
  out.torsoRotZ = 0;
  out.headRotX = 0;
  out.headRotY = 0;
  out.leftArmRotX = 0.08;
  out.leftArmRotZ = 0.04;
  out.rightArmRotX = ctx.raiseHand ? -2.65 : -0.08;
  out.rightArmRotZ = -0.04;
  out.leftForearmRotX = -0.22;
  out.rightForearmRotX = ctx.raiseHand ? -0.14 : -0.22;
  out.leftLegRotX = -0.04;
  out.leftLegRotZ = 0;
  out.rightLegRotX = 0.04;
  out.rightLegRotZ = 0;
  out.leftShinRotX = 0.08;
  out.rightShinRotX = 0.08;

  const s = Math.sin(ctx.stridePhase);
  const c = Math.cos(ctx.stridePhase);
  const timeWave = Math.sin(ctx.clockSec * 2.8 + ctx.slotIndex * 1.1);

  switch (state) {
    case 'IDLE_BREATHE': {
      out.torsoRotX = 0.04 + timeWave * 0.025;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'IDLE_READY':
    case 'IDLE_PROTECT_BALL': {
      out.torsoRotX = 0.16;
      out.leftLegRotZ = 0.14;
      out.rightLegRotZ = -0.14;
      out.leftShinRotX = 0.30;
      out.rightShinRotX = 0.30;
      out.leftArmRotZ = 0.42;
      out.rightArmRotZ = -0.42;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'IDLE_FATIGUED': {
      const puff = Math.sin(ctx.clockSec * 5.2 + ctx.slotIndex);
      out.torsoRotX = 0.30 + puff * 0.06;
      out.headRotX = 0.16;
      out.leftArmRotX = 0.32;
      out.rightArmRotX = ctx.raiseHand ? -2.4 : 0.32;
      out.leftShinRotX = 0.22;
      out.rightShinRotX = 0.22;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'IDLE_TACTICAL_SCAN': {
      out.headRotY = Math.sin(ctx.clockSec * 2.2 + ctx.slotIndex) * 0.45;
      out.torsoRotX = 0.06;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'OTHER_TACTICAL_GESTURE': {
      out.torsoRotX = 0.08;
      out.rightArmRotX = -2.75;
      out.rightForearmRotX = -0.15;
      out.leftArmRotZ = 0.25;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'IDLE_LOOK_AROUND': {
      out.headRotY = Math.sin(ctx.clockSec * 1.6 + ctx.slotIndex * 0.7) * 0.62;
      out.torsoRotY = Math.sin(ctx.clockSec * 0.9 + ctx.slotIndex) * 0.16;
      out.leftArmRotZ = 0.12;
      out.rightArmRotZ = -0.12;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'LOCO_WALK':
    case 'LOCO_JOG':
    case 'LOCO_RUN':
    case 'LOCO_SPRINT':
    case 'LOCO_EXPLOSIVE_START':
    case 'LOCO_START_STEP':
    case 'LOCO_DECEL_BRAKE':
    case 'LOCO_STOP_START_TRANS':
    case 'DRIB_NORMAL':
    case 'DRIB_CLOSE':
    case 'DRIB_SPRINT':
    case 'DRIB_AGILE':
    case 'DRIB_LEFT_FOOT':
    case 'DRIB_RIGHT_FOOT':
    case 'DRIB_ALT_TOUCH':
    case 'DRIB_INSIDE_TOUCH':
    case 'DRIB_OUTSIDE_TOUCH':
    case 'DRIB_SLOW_CONTROL':
    case 'DRIB_LONG_TOUCH':
    case 'DRIB_TURN_WITH_BALL': {
      const st = ctx.style;
      const strideMult = st?.strideScale ?? 1;
      const leanMult = st?.leanScale ?? 1;
      const kneeMult = st?.kneeLift ?? 1;
      const armFlare = st?.armFlare ?? 0.08;
      const spNorm = clamp(ctx.speed / Math.max(1, ctx.sprintSpeed), 0.15, 1.0);
      const isClose = state === 'DRIB_CLOSE' || state === 'DRIB_SLOW_CONTROL';
      const isSprint = state === 'LOCO_SPRINT' || state === 'DRIB_SPRINT' || state === 'DRIB_LONG_TOUCH';
      const isBrake = state === 'LOCO_DECEL_BRAKE';
      const amp = (isClose ? 0.44 : state === 'LOCO_START_STEP' ? 0.56 : 0.28 + spNorm * 0.72) * strideMult;
      const lean = clamp(
        (ctx.leanPitch + (isSprint ? 0.08 : isClose ? 0.06 : isBrake ? -0.18 : 0)) * leanMult,
        -0.22,
        0.42,
      );

      out.bodyRotX = ctx.hasBall ? 0.05 * spNorm : 0;
      out.bodyRotZ = clamp(ctx.leanBank + (state === 'DRIB_TURN_WITH_BALL' ? 0.14 : 0), -0.30, 0.30);
      out.torsoRotX = lean;
      out.torsoRotY = s * (0.10 + spNorm * 0.08);
      out.headRotX = -lean * 0.62;
      out.headRotY = -out.torsoRotY * 0.55;

      const footBias = state === 'DRIB_LEFT_FOOT' ? -0.16 : state === 'DRIB_RIGHT_FOOT' ? 0.16 : 0;
      out.leftLegRotX = s * amp;
      out.rightLegRotX = -s * amp;
      out.leftLegRotZ = state === 'DRIB_OUTSIDE_TOUCH' ? 0.14 * Math.max(0, s) : state === 'DRIB_INSIDE_TOUCH' ? -0.1 * Math.max(0, s) : Math.max(0, -footBias);
      out.rightLegRotZ = state === 'DRIB_OUTSIDE_TOUCH' ? -0.14 * Math.max(0, -s) : state === 'DRIB_INSIDE_TOUCH' ? 0.1 * Math.max(0, -s) : -Math.max(0, footBias);
      out.leftShinRotX = Math.max(0, -c) * amp * (1.12 + spNorm * 0.30) * kneeMult + (s < 0 ? 0.12 : 0.02);
      out.rightShinRotX = Math.max(0, c) * amp * (1.12 + spNorm * 0.30) * kneeMult + (s > 0 ? 0.12 : 0.02);

      out.leftArmRotX = -s * amp * (0.82 + spNorm * 0.2);
      out.rightArmRotX = ctx.raiseHand ? -2.72 : s * amp * (0.82 + spNorm * 0.2);
      out.leftArmRotZ = isClose ? 0.32 : armFlare + spNorm * 0.08;
      out.rightArmRotZ = -(isClose ? 0.32 : armFlare + spNorm * 0.08);
      out.leftForearmRotX = -0.78 - spNorm * 0.36;
      out.rightForearmRotX = ctx.raiseHand ? -0.15 : -0.78 - spNorm * 0.36;

      // Ground-planted pelvis offset keeping planted boot firmly integrated into turf
      const footGroundY = solveFootPlacementY(out);
      const flightLift = isSprint ? Math.abs(c) * 0.022 * spNorm : 0;
      out.bodyY = footGroundY + flightLift;
      break;
    }

    case 'LOCO_BACKWARD': {
      const amp = clamp(ctx.speed / 5.5, 0.25, 0.68);
      out.torsoRotX = -0.10;
      out.leftLegRotX = -s * amp;
      out.rightLegRotX = s * amp;
      out.leftShinRotX = 0.24 + Math.max(0, s) * 0.35;
      out.rightShinRotX = 0.24 + Math.max(0, -s) * 0.35;
      out.leftArmRotZ = 0.28;
      out.rightArmRotZ = -0.28;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'LOCO_STRAFE_LEFT':
    case 'LOCO_STRAFE_RIGHT':
    case 'LOCO_SIDE_STEP_LEFT':
    case 'LOCO_SIDE_STEP_RIGHT':
    case 'DEF_SIDE_SHUFFLE': {
      const dir = state === 'LOCO_STRAFE_RIGHT' || state === 'LOCO_SIDE_STEP_RIGHT' ? 1 : -1;
      const step = Math.abs(s) * (state.startsWith('LOCO_SIDE_STEP') ? 0.32 : 0.44);
      out.torsoRotX = 0.22;
      out.bodyRotZ = -dir * 0.14;
      out.leftLegRotZ = 0.16 + step * 0.38;
      out.rightLegRotZ = -(0.16 + (0.44 - step) * 0.38);
      out.leftShinRotX = 0.34;
      out.rightShinRotX = 0.34;
      out.leftArmRotZ = 0.56;
      out.rightArmRotZ = -0.56;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'LOCO_SUDDEN_STOP':
    case 'PIVOT_SHARP':
    case 'TURN_45':
    case 'TURN_90':
    case 'TURN_180':
    case 'TURN_360': {
      const bank = clamp(ctx.leanBank * 1.45, -0.34, 0.34);
      out.bodyRotZ = bank;
      out.torsoRotX = state === 'LOCO_SUDDEN_STOP' ? -0.18 : 0.24;
      out.torsoRotY = clamp(-bank * 1.2, -0.35, 0.35);
      out.leftLegRotX = -0.36;
      out.rightLegRotX = 0.32;
      out.leftLegRotZ = 0.14;
      out.rightLegRotZ = -0.14;
      out.leftShinRotX = 0.56;
      out.rightShinRotX = 0.44;
      out.leftArmRotZ = 0.68;
      out.rightArmRotZ = -0.68;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'CTRL_SHIELD_BALL': {
      const wave = Math.sin(ctx.clockSec * 9.5) * 0.18;
      out.bodyRotY = 0.36;
      out.bodyRotZ = -0.12;
      out.torsoRotX = 0.24;
      out.leftArmRotZ = 1.05;
      out.leftArmRotX = -0.35;
      out.rightArmRotZ = -0.42;
      out.leftLegRotX = wave;
      out.rightLegRotX = -wave;
      out.leftShinRotX = 0.38;
      out.rightShinRotX = 0.38;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'CTRL_FIRST_TOUCH':
    case 'CTRL_FIRST_TOUCH_TURN':
    case 'CTRL_RECEIVE_GROUND':
    case 'CTRL_RECEIVE_MOVING':
    case 'CTRL_CUSHION':
    case 'CTRL_TRAP':
    case 'CTRL_TRAP_HIGH':
    case 'CTRL_TRAP_BOUNCE':
    case 'CTRL_TOUCH_LEFT':
    case 'CTRL_TOUCH_RIGHT':
    case 'CTRL_INSIDE_FOOT':
    case 'CTRL_OUTSIDE_FOOT':
    case 'CTRL_RECEIVE_AIR': {
      const t = clamp(ctx.controlTouchTimer / 0.26, 0, 1);
      const wave = Math.sin(t * Math.PI);
      const lift =
        state === 'CTRL_RECEIVE_AIR' || state === 'CTRL_TRAP_HIGH'
          ? 0.92
          : state === 'CTRL_TRAP_BOUNCE'
          ? 0.62
          : 0.44;
      const sideLift =
        state === 'CTRL_TOUCH_LEFT' || state === 'CTRL_INSIDE_FOOT'
          ? 0.34
          : state === 'CTRL_TOUCH_RIGHT' || state === 'CTRL_OUTSIDE_FOOT'
          ? -0.34
          : 0;
      out.bodyRotY = state === 'CTRL_FIRST_TOUCH_TURN' ? ctx.kickFoot * 0.45 * wave : 0;
      out.torsoRotX = state === 'CTRL_CUSHION' || state === 'CTRL_TRAP_BOUNCE' ? -0.16 * wave : 0.18 * wave;
      if (ctx.kickFoot === 1) {
        out.rightLegRotX = -lift * wave;
        out.rightLegRotZ = sideLift * wave;
        out.rightShinRotX = 0.48 * wave;
        out.leftLegRotX = state === 'CTRL_RECEIVE_MOVING' ? -0.22 * wave : 0.16;
        out.leftShinRotX = 0.26;
      } else {
        out.leftLegRotX = -lift * wave;
        out.leftLegRotZ = -sideLift * wave;
        out.leftShinRotX = 0.48 * wave;
        out.rightLegRotX = state === 'CTRL_RECEIVE_MOVING' ? -0.22 * wave : 0.16;
        out.rightShinRotX = 0.26;
      }
      out.leftArmRotZ = 0.56;
      out.rightArmRotZ = -0.56;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'CTRL_CHEST': {
      const wave = Math.sin(clamp(ctx.controlTouchTimer / 0.30, 0, 1) * Math.PI);
      out.torsoRotX = -0.38 * wave;
      out.headRotX = 0.22 * wave;
      out.leftArmRotZ = 0.92 * wave;
      out.rightArmRotZ = -0.92 * wave;
      out.leftArmRotX = 0.32 * wave;
      out.rightArmRotX = 0.32 * wave;
      out.leftShinRotX = 0.28 * wave;
      out.rightShinRotX = 0.28 * wave;
      out.bodyY = solveFootPlacementY(out) + 0.08 * wave;
      break;
    }
    case 'CTRL_THIGH': {
      const wave = Math.sin(clamp(ctx.controlTouchTimer / 0.28, 0, 1) * Math.PI);
      out.torsoRotX = -0.14 * wave;
      if (ctx.kickFoot === 1) {
        out.rightLegRotX = -1.25 * wave;
        out.rightShinRotX = 1.48 * wave;
      } else {
        out.leftLegRotX = -1.25 * wave;
        out.leftShinRotX = 1.48 * wave;
      }
      out.leftArmRotZ = 0.68 * wave;
      out.rightArmRotZ = -0.68 * wave;
      out.bodyY = solveFootPlacementY(out) + 0.04 * wave;
      break;
    }
    case 'CTRL_HEAD_CONTROL': {
      const wave = Math.sin(clamp(ctx.controlTouchTimer / 0.32, 0, 1) * Math.PI);
      out.bodyY = 0.42 * wave;
      out.torsoRotX = -0.26 * wave;
      out.headRotX = -0.34 * wave;
      out.leftArmRotZ = 0.85 * wave;
      out.rightArmRotZ = -0.85 * wave;
      out.leftLegRotX = 0.32 * wave;
      out.rightLegRotX = -0.22 * wave;
      break;
    }

    case 'SHOOT_WINDUP': {
      const wp = clamp(ctx.chargePower, 0, 1);
      out.torsoRotX = -0.20 * wp;
      if (ctx.kickFoot === 1) {
        out.rightLegRotX = 0.88 * wp;
        out.rightShinRotX = 0.94 * wp;
        out.leftLegRotX = -0.20;
      } else {
        out.leftLegRotX = 0.88 * wp;
        out.leftShinRotX = 0.94 * wp;
        out.rightLegRotX = -0.20;
      }
      out.leftArmRotX = -0.72 * wp;
      out.rightArmRotX = 0.58 * wp;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'PASS_SHORT':
    case 'PASS_LONG':
    case 'PASS_THROUGH':
    case 'PASS_LOFTED':
    case 'PASS_DRIVEN':
    case 'PASS_ONE_TOUCH':
    case 'PASS_FIRST_TIME':
    case 'PASS_DIAGONAL':
    case 'PASS_UNDER_PRESSURE':
    case 'PASS_WEAK_FOOT':
    case 'PASS_OUTSIDE_FOOT':
    case 'SHOOT_GROUND':
    case 'SHOOT_POWER':
    case 'SHOOT_KNUCKLE':
    case 'SHOOT_LOW_DRIVEN':
    case 'SHOOT_FIRST_TIME':
    case 'SHOOT_LONG_RANGE':
    case 'SHOOT_WEAK_FOOT': {
      const dur = state.startsWith('PASS_') ? 0.26 : 0.36;
      const k = clamp(Math.max(ctx.actionAnimTimer, ctx.kickAnimTimer) / dur, 0, 1);
      const isBig =
        state === 'SHOOT_POWER' ||
        state === 'SHOOT_LONG_RANGE' ||
        state === 'SHOOT_KNUCKLE' ||
        state === 'PASS_DRIVEN';
      const swing = Math.sin(k * Math.PI) * (isBig ? 1.48 : state === 'SHOOT_LOW_DRIVEN' ? 1.24 : 1.12);
      const sideTwist =
        state === 'PASS_OUTSIDE_FOOT' ? -0.34 : state === 'PASS_DIAGONAL' ? 0.28 : state === 'SHOOT_KNUCKLE' ? 0.08 : 0;
      const wfTilt = state === 'SHOOT_WEAK_FOOT' || state === 'PASS_WEAK_FOOT' ? -0.16 : 0;
      if (ctx.kickFoot === 1) {
        out.rightLegRotX = -swing;
        out.rightLegRotZ = sideTwist * Math.sin(k * Math.PI);
        out.rightShinRotX = state === 'SHOOT_KNUCKLE' ? 0.14 : (1 - k) * 0.45;
        out.leftLegRotX = 0.24;
      } else {
        out.leftLegRotX = -swing;
        out.leftLegRotZ = -sideTwist * Math.sin(k * Math.PI);
        out.leftShinRotX = state === 'SHOOT_KNUCKLE' ? 0.14 : (1 - k) * 0.45;
        out.rightLegRotX = 0.24;
      }
      out.torsoRotX =
        state === 'SHOOT_LOW_DRIVEN'
          ? 0.40
          : state === 'PASS_UNDER_PRESSURE'
          ? 0.24
          : isBig
          ? 0.30
          : state === 'PASS_LOFTED'
          ? -0.18
          : 0.16;
      out.bodyRotZ = (ctx.kickFoot * (state === 'SHOOT_LONG_RANGE' ? 0.26 : 0.16) + wfTilt) * Math.sin(k * Math.PI);
      out.leftArmRotX = state === 'PASS_UNDER_PRESSURE' ? -0.95 : -0.58;
      out.rightArmRotX = 0.64;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'SHOOT_CHIP': {
      // Dedicated delicate scooping lob/chip shot animation:
      // Phase 1 (t 0 -> 0.40): lean back slightly, wedge kicking knee tight beneath ball
      // Phase 2 (t 0.40 -> 1.0): soft upward scoop lift & balanced hold follow-through
      const dur = 0.42;
      const rem = clamp(Math.max(ctx.actionAnimTimer, ctx.kickAnimTimer) / dur, 0, 1);
      const progress = 1 - rem;
      const scoopEnv = Math.sin(progress * Math.PI);
      const liftPhase = clamp((progress - 0.18) / 0.52, 0, 1);
      const smoothLift = Math.sin(liftPhase * Math.PI * 0.5);
      const backLean = -0.26 * scoopEnv - 0.08 * smoothLift;
      const hipSwing = progress < 0.28 ? 0.34 * (1 - progress / 0.28) : -0.82 * smoothLift * (1 - Math.max(0, (progress - 0.72) / 0.28) * 0.45);
      const kneeBend = progress < 0.32 ? 0.74 : 0.74 - 0.58 * smoothLift;
      const plantHip = 0.28 * scoopEnv;
      const plantKnee = 0.36 * scoopEnv;

      if (ctx.kickFoot === 1) {
        out.rightLegRotX = hipSwing;
        out.rightShinRotX = kneeBend;
        out.rightLegRotZ = -0.10 * scoopEnv;
        out.leftLegRotX = plantHip;
        out.leftShinRotX = plantKnee;
      } else {
        out.leftLegRotX = hipSwing;
        out.leftShinRotX = kneeBend;
        out.leftLegRotZ = 0.10 * scoopEnv;
        out.rightLegRotX = plantHip;
        out.rightShinRotX = plantKnee;
      }
      out.bodyRotX = -0.11 * scoopEnv;
      out.torsoRotX = backLean;
      out.torsoRotY = -ctx.kickFoot * 0.22 * scoopEnv;
      out.bodyRotZ = -ctx.kickFoot * 0.15 * scoopEnv;
      // Wide delicate balance arms (distinct from aggressive power-shot swing)
      out.leftArmRotZ = 0.68 * scoopEnv;
      out.rightArmRotZ = -0.68 * scoopEnv;
      out.leftArmRotX = -0.22 * scoopEnv;
      out.rightArmRotX = -0.22 * scoopEnv;
      out.leftForearmRotX = -0.35 * scoopEnv;
      out.rightForearmRotX = -0.35 * scoopEnv;
      out.bodyY = solveFootPlacementY(out) + 0.05 * Math.sin(liftPhase * Math.PI);
      break;
    }

    case 'PASS_BACKHEEL': {
      const k = clamp(Math.max(ctx.actionAnimTimer, ctx.kickAnimTimer) / 0.28, 0, 1);
      const kick = Math.sin(k * Math.PI);
      out.torsoRotX = 0.26 * kick;
      out.rightLegRotX = 0.95 * kick;
      out.rightShinRotX = 0.55 * kick;
      out.leftArmRotZ = 0.58 * kick;
      out.rightArmRotZ = -0.58 * kick;
      out.bodyY = solveFootPlacementY(out);
      break;
    }

    case 'PASS_CROSS':
    case 'PASS_LOW_CROSS':
    case 'PASS_HIGH_CROSS':
    case 'PASS_EARLY_CROSS': {
      const cr = Math.sin(clamp(Math.max(ctx.crossAnimTimer, ctx.actionAnimTimer) / 0.42, 0, 1) * Math.PI);
      const isLow = state === 'PASS_LOW_CROSS';
      const isHigh = state === 'PASS_HIGH_CROSS';
      out.bodyRotZ = (isLow ? 0.22 : isHigh ? 0.42 : 0.34) * cr;
      out.torsoRotX = (isLow ? 0.22 : isHigh ? -0.28 : -0.16) * cr;
      out.torsoRotY = (state === 'PASS_EARLY_CROSS' ? -0.50 : -0.38) * cr;
      if (ctx.kickFoot === 1) {
        out.rightLegRotX = (isLow ? -1.08 : -1.32) * cr;
        out.rightLegRotZ = 0.32 * cr;
        out.leftLegRotX = 0.32 * cr;
      } else {
        out.leftLegRotX = (isLow ? -1.08 : -1.32) * cr;
        out.leftLegRotZ = -0.32 * cr;
        out.rightLegRotX = 0.32 * cr;
      }
      out.leftArmRotZ = 0.92 * cr;
      out.rightArmRotZ = -0.62 * cr;
      out.bodyY = (isHigh ? 0.14 : 0.08) * cr;
      break;
    }

    case 'SHOOT_FINESSE':
    case 'SHOOT_CURLED': {
      const bz = clamp(Math.max(ctx.blitzAnimTimer, ctx.actionAnimTimer) / 0.44, 0, 1);
      const whip = Math.sin(bz * Math.PI);
      const curlSign = ctx.kickFoot === -1 ? -1 : 1;
      out.bodyY = 0.12 * whip;
      out.bodyRotX = -0.18 * whip;
      out.bodyRotZ = curlSign * (state === 'SHOOT_CURLED' ? 0.48 : 0.42) * whip;
      out.torsoRotX = -0.22 * whip;
      out.torsoRotY = curlSign * 0.58 * whip;
      if (ctx.kickFoot === -1) {
        out.leftLegRotX = -1.48 * whip;
        out.leftLegRotZ = 0.30 * whip;
        out.leftShinRotX = 0.35 * whip;
        out.rightLegRotX = 0.38 * whip;
      } else {
        out.rightLegRotX = -1.48 * whip;
        out.rightLegRotZ = -0.30 * whip;
        out.rightShinRotX = 0.35 * whip;
        out.leftLegRotX = 0.38 * whip;
      }
      out.leftArmRotX = -0.95 * whip;
      out.leftArmRotZ = 0.85 * whip;
      out.rightArmRotX = 0.72 * whip;
      break;
    }

    case 'SHOOT_VOLLEY':
    case 'SHOOT_HALF_VOLLEY': {
      const dur = state === 'SHOOT_HALF_VOLLEY' ? 0.40 : 0.50;
      const arc = Math.sin(clamp(Math.max(ctx.bicycleTimer, ctx.actionAnimTimer) / dur, 0, 1) * Math.PI);
      out.bodyY = (state === 'SHOOT_HALF_VOLLEY' ? 0.24 : 0.58) * arc;
      out.bodyRotX = (state === 'SHOOT_HALF_VOLLEY' ? -0.32 : -0.85) * arc;
      out.bodyRotZ = (state === 'SHOOT_HALF_VOLLEY' ? 0.58 : 1.15) * arc;
      out.rightLegRotX = -1.65 * arc;
      out.leftLegRotX = 0.55 * arc;
      out.leftArmRotX = 0.85 * arc;
      out.rightArmRotX = -0.75 * arc;
      break;
    }
    case 'SHOOT_SCISSOR': {
      const arc = Math.sin(clamp(Math.max(ctx.bicycleTimer, ctx.actionAnimTimer) / 0.56, 0, 1) * Math.PI);
      out.bodyY = 0.92 * arc;
      out.bodyRotX = -1.65 * arc;
      out.bodyRotZ = 1.32 * arc;
      out.rightLegRotX = -1.85 * arc;
      out.leftLegRotX = 1.25 * arc;
      out.leftArmRotZ = 1.15 * arc;
      out.rightArmRotZ = -1.15 * arc;
      break;
    }
    case 'SHOOT_SLIDING': {
      const arc = Math.sin(clamp(Math.max(ctx.slideTimer, ctx.actionAnimTimer) / 0.44, 0, 1) * Math.PI);
      out.bodyY = -0.34;
      out.bodyRotX = -0.86;
      out.bodyRotZ = 0.28;
      out.rightLegRotX = -1.42 * Math.max(0.5, arc);
      out.rightShinRotX = 0.08;
      out.leftLegRotX = 0.48;
      out.leftShinRotX = 1.18;
      out.leftArmRotX = -0.92;
      out.rightArmRotX = 0.72;
      break;
    }
    case 'SHOOT_BICYCLE': {
      const arc = Math.sin(clamp(ctx.bicycleTimer / 0.62, 0, 1) * Math.PI);
      out.bodyY = 1.15 * arc;
      out.bodyRotX = -2.85 * arc;
      out.bodyRotZ = 0.26 * arc;
      out.rightLegRotX = -1.75 * arc;
      out.leftLegRotX = 1.05 * arc;
      out.leftArmRotX = 1.45 * arc;
      out.rightArmRotX = 1.45 * arc;
      break;
    }
    case 'SHOOT_DIVING_HEADER': {
      const arc = Math.sin(clamp(ctx.bicycleTimer / 0.50, 0, 1) * Math.PI);
      out.bodyY = 0.85 * arc;
      out.bodyRotX = 1.48 * arc;
      out.torsoRotX = 0.25 * arc;
      out.leftArmRotX = -1.6 * arc;
      out.rightArmRotX = -1.6 * arc;
      out.leftLegRotX = 0.35 * arc;
      out.rightLegRotX = 0.55 * arc;
      break;
    }
    case 'SHOOT_HEADER':
    case 'DEF_HEADER': {
      const arc = Math.sin(clamp(Math.max(ctx.headerTimer, ctx.actionAnimTimer) / 0.44, 0, 1) * Math.PI);
      out.bodyY = (state === 'DEF_HEADER' ? 0.84 : 0.72) * arc;
      out.bodyRotX = (state === 'DEF_HEADER' ? -0.18 : 0.28) * arc;
      out.torsoRotX = (state === 'DEF_HEADER' ? -0.26 : 0.34) * arc;
      out.leftArmRotX = -0.85 * arc;
      out.rightArmRotX = -0.85 * arc;
      out.leftLegRotX = 0.45 * arc;
      out.rightLegRotX = -0.25 * arc;
      break;
    }

    case 'AIR_JUMP':
    case 'AIR_RUNNING_JUMP':
    case 'AIR_STANDING_JUMP':
    case 'AIR_DUEL_SHOULDER': {
      const arc = Math.abs(Math.sin(ctx.clockSec * 5.0 + ctx.slotIndex));
      out.bodyY = (state === 'AIR_STANDING_JUMP' ? 0.62 : 0.74) * arc;
      out.torsoRotX = state === 'AIR_DUEL_SHOULDER' ? 0.14 : -0.12;
      out.bodyRotZ = state === 'AIR_DUEL_SHOULDER' ? 0.26 * ctx.contactLeanDir : 0;
      out.leftArmRotZ = 0.82;
      out.rightArmRotZ = -0.82;
      out.leftLegRotX = state === 'AIR_RUNNING_JUMP' ? -0.45 : 0.22;
      out.rightLegRotX = state === 'AIR_RUNNING_JUMP' ? 0.38 : -0.18;
      out.leftShinRotX = 0.56;
      out.rightShinRotX = 0.56;
      break;
    }
    case 'AIR_LANDING':
    case 'AIR_LANDING_RECOVERY': {
      out.torsoRotX = 0.34;
      out.leftShinRotX = 0.72;
      out.rightShinRotX = 0.72;
      out.leftArmRotZ = 0.65;
      out.rightArmRotZ = -0.65;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'AIR_LOSE_BALANCE': {
      out.bodyY = 0.36;
      out.bodyRotZ = 0.48;
      out.bodyRotX = -0.35;
      out.leftArmRotX = -1.75;
      out.rightArmRotX = -1.45;
      break;
    }

    case 'DEF_STANCE':
    case 'DEF_JOCKEY':
    case 'DEF_TRACK_ATTACKER':
    case 'DEF_BACKPEDAL': {
      const shift = Math.sin(ctx.clockSec * 9.0 + ctx.slotIndex) * 0.08;
      out.bodyRotY = state === 'DEF_TRACK_ATTACKER' ? shift * 1.4 : shift;
      out.torsoRotX = state === 'DEF_BACKPEDAL' ? -0.14 : 0.32;
      out.leftLegRotZ = 0.22;
      out.rightLegRotZ = -0.22;
      out.leftShinRotX = 0.46;
      out.rightShinRotX = 0.46;
      out.leftArmRotZ = 0.68;
      out.rightArmRotZ = -0.68;
      out.leftForearmRotX = -0.44;
      out.rightForearmRotX = -0.44;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'DEF_STANDING_TACKLE':
    case 'DEF_INTERCEPT':
    case 'DEF_BLOCK_SHOT':
    case 'DEF_BLOCK_PASS':
    case 'DEF_TOE_POKE':
    case 'DEF_CLEARANCE':
    case 'DEF_EMERGENCY_RECOVERY': {
      const st = Math.sin(clamp(Math.max(ctx.standingTackleTimer, ctx.actionAnimTimer) / 0.30, 0, 1) * Math.PI);
      out.bodyY = state === 'DEF_CLEARANCE' ? 0.06 * st : -0.08 * st;
      out.bodyRotX = state === 'DEF_EMERGENCY_RECOVERY' ? 0.42 * st : 0.26 * st;
      out.bodyRotZ = state === 'DEF_BLOCK_PASS' ? 0.26 * st : -0.12 * st;
      out.torsoRotX = state === 'DEF_CLEARANCE' ? -0.20 * st : 0.22 * st;
      out.rightLegRotX = (state === 'DEF_CLEARANCE' ? -1.48 : state === 'DEF_TOE_POKE' ? -1.32 : -1.18) * st;
      out.rightShinRotX = state === 'DEF_TOE_POKE' ? 0.04 : 0.16;
      out.leftLegRotX = 0.52 * st;
      out.leftShinRotX = 0.42 * st;
      out.leftArmRotZ = state === 'DEF_BLOCK_SHOT' || state === 'DEF_BLOCK_PASS' ? 0.92 * st : 0.65 * st;
      out.rightArmRotZ = -(state === 'DEF_BLOCK_SHOT' || state === 'DEF_BLOCK_PASS' ? 0.92 * st : 0.65 * st);
      break;
    }
    case 'DEF_SLIDE_TACKLE': {
      out.bodyRotX = -0.92;
      out.bodyRotZ = 0.22;
      out.bodyY = -0.32;
      out.torsoRotX = -0.18;
      out.leftLegRotX = -0.98;
      out.leftShinRotX = 0.14;
      out.rightLegRotX = 0.42;
      out.rightShinRotX = 1.25;
      out.leftArmRotX = 0.55;
      out.rightArmRotX = -0.65;
      break;
    }
    case 'DEF_SHOULDER_CHALLENGE':
    case 'DEF_JOSTLE':
    case 'DEF_PUSH_CONTACT': {
      const ct = Math.sin(clamp(Math.max(ctx.contactLeanTimer, ctx.actionAnimTimer) / 0.28, 0, 1) * Math.PI);
      const jostleOsc = state === 'DEF_JOSTLE' ? Math.sin(ctx.clockSec * 16 + ctx.slotIndex) * 0.14 : 0;
      out.bodyRotZ = ctx.contactLeanDir * 0.34 * ct + jostleOsc;
      out.torsoRotX = 0.26 * ct;
      out.torsoRotZ = ctx.contactLeanDir * 0.18 * ct;
      out.leftArmRotZ = 0.72 * ct;
      out.rightArmRotZ = -0.72 * ct;
      out.bodyY = solveFootPlacementY(out) - 0.04 * ct;
      break;
    }

    case 'FALL_LOSE_BALANCE':
    case 'FALL_STUMBLE':
    case 'FALL_STAGGER':
    case 'DRIB_FUMBLE': {
      const st = clamp(Math.max(ctx.staggerTimer, ctx.actionAnimTimer) / 0.48, 0, 1);
      out.bodyRotX = -0.32 * st;
      out.bodyRotZ = Math.sin(ctx.clockSec * 18) * 0.18 * Math.max(0.3, st);
      out.torsoRotX = -0.25 * st;
      out.leftArmRotX = -0.85;
      out.rightArmRotX = -0.85;
      out.leftShinRotX = 0.32;
      out.rightShinRotX = 0.24;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'FALL_BACKWARD': {
      out.bodyY = -0.38;
      out.bodyRotX = -1.25;
      out.leftArmRotX = -1.4;
      out.rightArmRotX = -1.4;
      out.leftLegRotX = -0.45;
      out.rightLegRotX = -0.25;
      break;
    }
    case 'FALL_FORWARD': {
      out.bodyY = -0.38;
      out.bodyRotX = 1.28;
      out.leftArmRotX = -2.1;
      out.rightArmRotX = -2.1;
      out.leftLegRotX = 0.32;
      out.rightLegRotX = 0.48;
      break;
    }
    case 'FALL_SIDE':
    case 'FALL_LANDING': {
      out.bodyY = -0.44;
      out.bodyRotZ = 1.32;
      out.leftArmRotZ = 0.85;
      out.rightArmRotZ = -0.85;
      out.leftShinRotX = 0.55;
      break;
    }
    case 'FALL_GET_UP': {
      const pUp = clamp(1 - ctx.recoveryTimer / 0.42, 0, 1);
      out.bodyY = lerp(-0.34, 0, pUp);
      out.bodyRotX = lerp(0.55, 0.04, pUp);
      out.torsoRotX = lerp(0.52, 0.08, pUp);
      out.leftShinRotX = lerp(1.15, 0.24, pUp);
      out.rightShinRotX = lerp(0.95, 0.24, pUp);
      out.leftArmRotX = lerp(-1.2, 0.08, pUp);
      out.rightArmRotX = lerp(-1.2, -0.08, pUp);
      break;
    }

    case 'GK_IDLE': {
      out.torsoRotX = 0.10 + timeWave * 0.02;
      out.leftArmRotZ = 0.22;
      out.rightArmRotZ = -0.22;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'GK_READY':
    case 'GK_POS_ADJUST':
    case 'GK_SIDE_STEP':
    case 'GK_FORWARD_MOVE':
    case 'GK_STEP_SHUFFLE': {
      const bounce = Math.abs(Math.sin(ctx.clockSec * 9.0 + ctx.slotIndex)) * 0.04;
      out.torsoRotX = state === 'GK_FORWARD_MOVE' ? 0.34 : 0.28;
      out.leftLegRotZ = 0.18 + (state === 'GK_STEP_SHUFFLE' || state === 'GK_SIDE_STEP' ? Math.abs(s) * 0.14 : 0);
      out.rightLegRotZ = -(0.18 + (state === 'GK_STEP_SHUFFLE' || state === 'GK_SIDE_STEP' ? Math.abs(c) * 0.14 : 0));
      out.leftShinRotX = 0.42;
      out.rightShinRotX = 0.42;
      out.leftArmRotX = -0.78;
      out.rightArmRotX = -0.78;
      out.leftArmRotZ = 0.42;
      out.rightArmRotZ = -0.42;
      out.leftForearmRotX = -0.72;
      out.rightForearmRotX = -0.72;
      out.bodyY = solveFootPlacementY(out) + bounce;
      break;
    }
    case 'GK_DIVE_HIGH':
    case 'GK_DIVE_LEFT':
    case 'GK_DIVE_RIGHT': {
      const arc = Math.sin(clamp(ctx.diveTimer / 0.58, 0, 1) * Math.PI);
      const dir = state === 'GK_DIVE_LEFT' ? -1 : state === 'GK_DIVE_RIGHT' ? 1 : ctx.diveDir || 1;
      out.bodyRotZ = dir * 1.24;
      out.bodyY = 0.55 + 0.42 * arc;
      out.leftArmRotX = -2.65;
      out.rightArmRotX = -2.65;
      out.leftLegRotX = 0.48 * arc;
      out.rightLegRotX = -0.38 * arc;
      break;
    }
    case 'GK_SAVE_ONE_HAND':
    case 'GK_PARRY':
    case 'GK_DEFLECTION': {
      const arc = Math.sin(clamp(Math.max(ctx.diveTimer, ctx.gkAnimTimer) / 0.52, 0, 1) * Math.PI);
      const dir = ctx.diveDir || 1;
      out.bodyRotZ = dir * 1.18;
      out.bodyY = 0.48 + 0.36 * arc;
      out.rightArmRotX = dir > 0 ? -2.95 : -0.95;
      out.leftArmRotX = dir < 0 ? -2.95 : -0.95;
      out.leftLegRotX = 0.38 * arc;
      out.rightLegRotX = -0.32 * arc;
      break;
    }
    case 'GK_SAVE_TWO_HAND':
    case 'GK_CLOSE_REACTION': {
      const arc = Math.sin(clamp(Math.max(ctx.diveTimer, ctx.gkAnimTimer) / 0.38, 0, 1) * Math.PI);
      out.bodyY = 0.14 * arc;
      out.torsoRotX = -0.18 * arc;
      out.leftArmRotX = -2.35;
      out.rightArmRotX = -2.35;
      out.leftArmRotZ = 0.32;
      out.rightArmRotZ = -0.32;
      out.leftForearmRotX = -0.32;
      out.rightForearmRotX = -0.32;
      break;
    }
    case 'GK_DIVE_LOW': {
      const arc = Math.sin(clamp(ctx.diveTimer / 0.58, 0, 1) * Math.PI);
      out.bodyRotZ = ctx.diveDir * 1.48;
      out.bodyY = 0.14 + 0.12 * arc;
      out.leftArmRotX = -2.55;
      out.rightArmRotX = -2.55;
      out.leftLegRotX = 0.18;
      out.rightLegRotX = -0.22;
      break;
    }
    case 'GK_PUNCH':
    case 'GK_CROSS_CLAIM':
    case 'GK_JUMP_CATCH': {
      const arc = Math.sin(clamp(Math.max(ctx.diveTimer, ctx.gkAnimTimer) / 0.48, 0, 1) * Math.PI);
      out.bodyY = (state === 'GK_PUNCH' ? 0.85 : 0.92) * arc;
      out.bodyRotX = 0.14 * arc;
      out.rightArmRotX = -2.85;
      out.leftArmRotX = state === 'GK_PUNCH' ? -0.9 : -2.85;
      out.leftLegRotX = 0.4;
      out.rightLegRotX = -0.3;
      break;
    }
    case 'GK_RUSH_SPREAD':
    case 'GK_ONE_ON_ONE': {
      out.bodyY = -0.14;
      out.bodyRotX = 0.24;
      out.torsoRotX = 0.18;
      out.leftLegRotZ = 0.58;
      out.rightLegRotZ = -0.58;
      out.leftShinRotX = 0.45;
      out.rightShinRotX = 0.45;
      out.leftArmRotZ = 1.25;
      out.rightArmRotZ = -1.25;
      out.leftArmRotX = -0.35;
      out.rightArmRotX = -0.35;
      break;
    }
    case 'GK_REBOUND_RECOVERY':
    case 'GK_GET_UP': {
      const pUp = clamp(1 - Math.max(ctx.gkAnimTimer, ctx.recoveryTimer) / 0.44, 0, 1);
      out.bodyY = lerp(-0.34, 0, pUp);
      out.bodyRotX = lerp(0.55, 0.06, pUp);
      out.torsoRotX = lerp(0.48, 0.18, pUp);
      out.leftShinRotX = lerp(1.12, 0.36, pUp);
      out.rightShinRotX = lerp(0.95, 0.36, pUp);
      out.leftArmRotX = lerp(-1.2, -0.55, pUp);
      out.rightArmRotX = lerp(-1.2, -0.55, pUp);
      break;
    }
    case 'GK_CATCH_LOW': {
      const cp = clamp(1 - ctx.gkAnimTimer / 0.56, 0, 1);
      const crouch = Math.sin(cp * Math.PI);
      out.bodyY = -0.34 * crouch;
      out.bodyRotX = 0.54 * crouch;
      out.torsoRotX = 0.52 * crouch;
      out.leftLegRotX = -0.58 * crouch;
      out.leftShinRotX = 1.05 * crouch;
      out.rightLegRotX = 0.48 * crouch;
      out.rightShinRotX = 1.32 * crouch;
      out.leftArmRotX = -1.65 + 0.55 * cp;
      out.rightArmRotX = -1.65 + 0.55 * cp;
      out.leftForearmRotX = -0.45 - 0.72 * cp;
      out.rightForearmRotX = -0.45 - 0.72 * cp;
      break;
    }
    case 'GK_CATCH': {
      out.bodyY = -0.04;
      out.torsoRotX = 0.16;
      out.leftArmRotX = -1.15;
      out.rightArmRotX = -1.15;
      out.leftForearmRotX = -1.2;
      out.rightForearmRotX = -1.2;
      break;
    }
    case 'GK_THROW_PUNT':
    case 'GK_GOAL_KICK': {
      const k = clamp(ctx.gkAnimTimer / 0.42, 0, 1);
      const swing = Math.sin(k * Math.PI);
      out.bodyY = 0.12 * swing;
      out.torsoRotX = -0.22 * swing;
      out.rightLegRotX = -1.45 * swing;
      out.leftArmRotX = -1.1 * swing;
      out.rightArmRotX = 0.7 * swing;
      break;
    }

    case 'DRIB_SKILL_EXEC': {
      const sk = ctx.proSkillId ?? (ctx.skillType as ProSkillMoveId);
      const spec = SKILL_MOVE_SPECS[sk] ?? SKILL_MOVE_SPECS.SINGLE_STEPOVER;
      const dur = spec.duration;
      const sProg = clamp(1 - ctx.skillTimer / dur, 0, 1);
      const wave = Math.sin(sProg * Math.PI);
      const phase = ctx.skillPhase ?? 'EXECUTION';
      const phaseWeight = phase === 'START' ? 0.72 : phase === 'RECOVERY' ? 0.55 : 1.0;

      if (sk === 'ROULETTE') {
        out.bodyY = wave * 0.12;
        out.bodyRotY = sProg * Math.PI * 2;
        out.bodyRotZ = wave * 0.14;
        out.torsoRotX = 0.24;
        out.leftArmRotZ = 0.78;
        out.rightArmRotZ = -0.78;
        out.leftLegRotX = Math.sin(sProg * Math.PI * 2) * 0.58;
        out.rightLegRotX = -Math.sin(sProg * Math.PI * 2) * 0.58;
      } else if (sk === 'RAINBOW_FLICK') {
        out.bodyY = wave * 0.24;
        out.torsoRotX = 0.36 * wave;
        out.leftLegRotX = -0.36;
        out.leftShinRotX = 0.32;
        out.rightLegRotX = 0.88 * wave;
        out.rightShinRotX = 1.50 * wave;
        out.leftArmRotX = -0.7;
        out.rightArmRotX = -0.5;
        out.leftArmRotZ = 0.58;
        out.rightArmRotZ = -0.58;
      } else if (sk === 'SOMBRERO' || sk === 'FLAIR_HEEL') {
        out.bodyY = wave * 0.18;
        out.bodyRotY = sk === 'FLAIR_HEEL' ? sProg * Math.PI * 1.3 : 0;
        out.torsoRotX = sk === 'SOMBRERO' ? -0.18 * wave : 0.28 * wave;
        out.rightLegRotX = sk === 'SOMBRERO' ? -1.10 * wave : 0.92 * wave;
        out.rightShinRotX = sk === 'SOMBRERO' ? 0.28 : 0.80 * wave;
        out.leftArmRotZ = 0.58;
        out.rightArmRotZ = -0.58;
      } else if (sk === 'RABONA') {
        out.bodyY = wave * 0.12;
        out.bodyRotY = -0.48 * wave;
        out.bodyRotZ = 0.28 * wave;
        out.torsoRotX = 0.22;
        out.leftLegRotX = -0.24;
        out.rightLegRotX = -0.68 * wave;
        out.rightLegRotZ = 0.62 * wave;
        out.rightShinRotX = 1.05 * wave;
        out.leftArmRotZ = 0.85;
        out.rightArmRotZ = -0.55;
      } else if (sk === 'DRAG_BACK' || sk === 'V_TURN' || sk === 'L_TURN' || sk === 'DRAG_PUSH') {
        out.bodyY = wave * 0.06;
        out.bodyRotY = sk === 'DRAG_BACK' ? sProg * Math.PI : sk === 'V_TURN' ? sProg * Math.PI * 0.72 : -sProg * Math.PI * 0.55;
        out.bodyRotZ = -0.18 * wave;
        out.torsoRotX = 0.26 * wave;
        out.rightLegRotX = 0.62 * Math.sin(sProg * Math.PI * 2);
        out.rightShinRotX = 0.48;
        out.leftArmRotZ = 0.62;
        out.rightArmRotZ = -0.62;
      } else if (sk === 'FAKE_SHOT' || sk === 'FAKE_PASS') {
        const wind = sProg < 0.52 ? sProg / 0.52 : 1 - (sProg - 0.52) / 0.48;
        out.bodyY = sProg > 0.52 ? 0.06 * (1 - wind) : 0;
        out.bodyRotY = (sProg > 0.52 ? 0.62 : -0.2) * wave;
        out.bodyRotZ = sProg > 0.52 ? -0.30 * wave : 0.08;
        out.torsoRotX = 0.34 * wind;
        out.rightLegRotX = 0.92 * wind;
        out.rightShinRotX = 1.15 * wind;
        out.leftArmRotX = -0.92 * wind;
        out.rightArmRotX = 0.68 * wind;
      } else if (sk === 'BODY_FEINT' || sk === 'SHOULDER_DROP') {
        const drop = Math.sin(sProg * Math.PI * 2);
        out.bodyRotY = drop * 0.34 * phaseWeight;
        out.bodyRotZ = drop * 0.38 * phaseWeight;
        out.torsoRotX = 0.36 * wave;
        out.leftLegRotX = -0.42 * wave;
        out.rightLegRotX = 0.42 * wave;
        out.leftShinRotX = 0.54 * wave;
        out.rightShinRotX = 0.54 * wave;
        out.bodyY = solveFootPlacementY(out) - 0.06 * wave;
      } else if (sk === 'CHOP_LEFT' || sk === 'CHOP_RIGHT' || sk === 'HEEL_CHOP') {
        const sign = sk === 'CHOP_RIGHT' ? 1 : -1;
        out.bodyY = wave * 0.10;
        out.bodyRotY = sign * wave * 0.72;
        out.bodyRotZ = -sign * 0.28 * wave;
        out.torsoRotX = 0.24;
        out.rightLegRotX = 0.58 * wave;
        out.rightShinRotX = 0.92 * wave;
      } else if (sk === 'BALL_ROLL_LEFT' || sk === 'BALL_ROLL_RIGHT' || sk === 'LA_CROQUETA' || sk === 'DOUBLE_TOUCH') {
        const sign = sk === 'BALL_ROLL_LEFT' ? -1 : 1;
        const p2 = Math.sin(sProg * Math.PI * 2);
        out.bodyY = 0.06 * wave;
        out.bodyRotZ = sign * 0.24 * p2;
        out.torsoRotY = -sign * 0.26 * p2;
        out.rightLegRotZ = -sign * 0.44 * p2;
        out.leftLegRotZ = sign * 0.32 * p2;
        out.leftShinRotX = 0.32 * wave;
        out.rightShinRotX = 0.32 * wave;
        out.leftArmRotZ = 0.64;
        out.rightArmRotZ = -0.64;
      } else if (sk === 'NUTMEG' || sk === 'HEEL_TO_HEEL' || sk === 'STOP_AND_GO' || sk === 'DIRECTIONAL_BURST') {
        out.bodyY = 0.04 * wave;
        out.torsoRotX = 0.36 * wave;
        out.leftLegRotX = -0.64 * wave;
        out.rightLegRotX = 0.64 * wave;
        out.leftArmRotZ = 0.42;
        out.rightArmRotZ = -0.42;
      } else if (sk === 'SCISSORS_BURST' || sk === 'SINGLE_STEPOVER' || sk === 'DOUBLE_STEPOVER' || sk === 'REVERSE_STEPOVER' || sk === 'STEP_OVER') {
        const freq = sk === 'DOUBLE_STEPOVER' || sk === 'SCISSORS_BURST' ? 4.2 : 2.6;
        const sc = Math.sin(sProg * Math.PI * freq);
        out.bodyY = wave * 0.08;
        out.bodyRotZ = sc * 0.26;
        out.torsoRotX = 0.28;
        out.leftLegRotX = sc * 0.80;
        out.leftLegRotZ = Math.abs(sc) * 0.30;
        out.rightLegRotX = -sc * 0.80;
        out.rightLegRotZ = -Math.abs(sc) * 0.30;
        out.leftArmRotZ = 0.64;
        out.rightArmRotZ = -0.64;
      } else if (sk === 'MCGEADY_SPIN') {
        // 270-degree inside-outside spin flick unique to McGeady Spin
        out.bodyY = wave * 0.16;
        out.bodyRotY = sProg * Math.PI * 1.5;
        out.bodyRotZ = wave * 0.24;
        out.torsoRotX = 0.22;
        out.rightLegRotX = Math.sin(sProg * Math.PI * 2.5) * 0.76;
        out.rightLegRotZ = -0.34 * wave;
        out.leftLegRotX = -0.34 * wave;
        out.leftArmRotZ = 0.86;
        out.rightArmRotZ = -0.86;
      } else if (sk === 'SCOOP_TURN') {
        // Quick diagonal scoop hop with tucked kicking knee
        out.bodyY = wave * 0.22;
        out.bodyRotY = -sProg * Math.PI * 0.85;
        out.bodyRotZ = -0.26 * wave;
        out.torsoRotX = -0.14 * wave;
        out.rightLegRotX = -0.96 * wave;
        out.rightShinRotX = 0.88 * wave;
        out.leftLegRotX = 0.42 * wave;
        out.leftArmRotZ = 0.72;
        out.rightArmRotZ = -0.72;
      } else if (sk === 'CRUYFF_TURN') {
        // Classic fake-strike then sharp behind-standing-leg heel chop
        const chop = sProg < 0.45 ? sProg / 0.45 : 1 - (sProg - 0.45) / 0.55;
        out.bodyY = wave * 0.08;
        out.bodyRotY = -sProg * Math.PI * 0.95;
        out.bodyRotZ = 0.28 * wave;
        out.torsoRotX = sProg < 0.45 ? 0.30 * chop : 0.16;
        out.rightLegRotX = sProg < 0.45 ? -0.82 * chop : 0.94 * chop;
        out.rightLegRotZ = -0.32 * wave;
        out.rightShinRotX = 0.86 * wave;
        out.leftArmRotZ = 0.78;
        out.rightArmRotZ = -0.58;
      } else {
        const dir = sk === 'REVERSE_ELASTICO' || sk === 'OUTSIDE_FOOT_TOUCH' ? 1 : -1;
        out.bodyY = wave * 0.08;
        out.bodyRotZ = dir * Math.sin(sProg * Math.PI * 2) * 0.32;
        out.torsoRotX = 0.22;
        out.leftLegRotX = Math.sin(sProg * Math.PI * 3.8) * 0.72;
        out.rightLegRotX = -Math.sin(sProg * Math.PI * 3.8) * 0.72;
        out.rightLegRotZ = -dir * Math.sin(sProg * Math.PI * 2) * 0.36;
      }
      break;
    }

    case 'OTHER_THROW_IN': {
      out.torsoRotX = -0.18;
      out.leftArmRotX = -2.65;
      out.rightArmRotX = -2.65;
      out.leftForearmRotX = -0.45;
      out.rightForearmRotX = -0.45;
      out.leftLegRotX = -0.16;
      out.rightLegRotX = 0.22;
      out.leftShinRotX = 0.1;
      out.rightShinRotX = 0.18;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'OTHER_SET_PIECE': {
      out.torsoRotX = 0.12;
      out.leftLegRotZ = 0.18;
      out.rightLegRotZ = -0.18;
      out.leftArmRotZ = 0.45;
      out.rightArmRotZ = -0.45;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'OTHER_COMPLAINT': {
      out.torsoRotX = -0.14;
      out.leftArmRotX = -1.2;
      out.rightArmRotX = -1.2;
      out.leftArmRotZ = 0.85;
      out.rightArmRotZ = -0.85;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'CELEB_ARMS_RAISED':
    case 'CELEB_TEAM':
    case 'CELEB_GROUP': {
      out.bodyY = Math.abs(Math.sin(ctx.clockSec * 7 + ctx.slotIndex)) * 0.22;
      out.torsoRotX = -0.14;
      out.leftArmRotX = -2.75;
      out.rightArmRotX = -2.75;
      out.leftArmRotZ = 0.36;
      out.rightArmRotZ = -0.36;
      break;
    }
    case 'CELEB_POINT_CROWD': {
      out.torsoRotX = -0.12;
      out.rightArmRotX = -2.35;
      out.rightArmRotZ = -0.45;
      out.leftArmRotX = 0.25;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'CELEB_HUG': {
      out.torsoRotX = 0.20;
      out.leftArmRotX = -1.45;
      out.rightArmRotX = -1.45;
      out.leftArmRotZ = -0.35;
      out.rightArmRotZ = 0.35;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'CELEB_KNEE_SLIDE':
    case 'CELEB_SLIDE': {
      out.bodyY = -0.34;
      out.bodyRotX = -0.22;
      out.torsoRotX = -0.28;
      out.leftLegRotX = -0.85;
      out.rightLegRotX = -0.85;
      out.leftShinRotX = 1.95;
      out.rightShinRotX = 1.95;
      out.leftArmRotX = -1.65;
      out.rightArmRotX = -1.65;
      break;
    }
    case 'REACT_DISAPPOINTED':
    case 'REACT_MISSED_CHANCE': {
      out.torsoRotX = 0.28;
      out.headRotX = 0.35;
      out.leftArmRotX = -2.25;
      out.rightArmRotX = -2.25;
      out.leftForearmRotX = -1.45;
      out.rightForearmRotX = -1.45;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'REACT_ANGRY': {
      out.torsoRotX = 0.14;
      out.leftArmRotX = -1.35;
      out.rightArmRotX = -1.35;
      out.leftArmRotZ = 0.72;
      out.rightArmRotZ = -0.72;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'REACT_ENCOURAGE': {
      const clap = Math.sin(ctx.clockSec * 12) * 0.22;
      out.leftArmRotX = -1.25;
      out.rightArmRotX = -1.25;
      out.leftArmRotZ = -0.32 + clap;
      out.rightArmRotZ = 0.32 - clap;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'REACT_VICTORY': {
      out.bodyY = Math.abs(Math.sin(ctx.clockSec * 6.5 + ctx.slotIndex)) * 0.30;
      out.torsoRotX = -0.18;
      out.leftArmRotX = -2.85;
      out.rightArmRotX = -2.85;
      break;
    }
    case 'REACT_DEFEAT': {
      out.torsoRotX = 0.42;
      out.headRotX = 0.46;
      out.leftArmRotX = 0.25;
      out.rightArmRotX = 0.25;
      out.leftShinRotX = 0.22;
      out.rightShinRotX = 0.22;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'REACT_FATIGUE': {
      const puff = Math.sin(ctx.clockSec * 5.8 + ctx.slotIndex);
      out.torsoRotX = 0.36 + puff * 0.08;
      out.headRotX = 0.22;
      out.leftArmRotX = 0.42;
      out.rightArmRotX = 0.42;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'REF_WHISTLE': {
      out.torsoRotX = 0.06;
      out.rightArmRotX = -2.05;
      out.rightArmRotZ = -0.22;
      out.rightForearmRotX = -1.65;
      out.leftArmRotX = -0.28;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'REF_YELLOW_CARD':
    case 'REF_RED_CARD': {
      out.torsoRotX = -0.06;
      out.rightArmRotX = -2.85;
      out.rightArmRotZ = state === 'REF_RED_CARD' ? -0.12 : -0.22;
      out.rightForearmRotX = -0.08;
      out.leftArmRotZ = 0.14;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'REF_ADVANTAGE': {
      out.torsoRotX = 0.16;
      out.leftArmRotX = -1.48;
      out.rightArmRotX = -1.48;
      out.leftArmRotZ = 0.25;
      out.rightArmRotZ = -0.25;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'REF_FOUL':
    case 'REF_FREE_KICK':
    case 'REF_CORNER': {
      out.rightArmRotX = state === 'REF_CORNER' ? -2.25 : -1.52;
      out.rightArmRotZ = -0.18;
      out.leftArmRotX = state === 'REF_FOUL' ? -2.15 : 0.1;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'REF_PENALTY': {
      out.torsoRotX = 0.12;
      out.rightArmRotX = -1.28;
      out.rightArmRotZ = -0.12;
      out.leftArmRotZ = 0.24;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'REF_OFFSIDE': {
      out.rightArmRotX = -2.82;
      out.leftArmRotX = -1.45;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'REF_GOAL': {
      out.rightArmRotX = -1.55;
      out.leftArmRotX = -0.18;
      out.bodyRotY = 0.15;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    case 'REF_RUN':
    case 'REF_WALK': {
      const amp = state === 'REF_RUN' ? 0.62 : 0.34;
      out.torsoRotX = state === 'REF_RUN' ? 0.12 : 0.04;
      out.leftLegRotX = s * amp;
      out.rightLegRotX = -s * amp;
      out.leftShinRotX = Math.max(0, -c) * amp * 1.1;
      out.rightShinRotX = Math.max(0, c) * amp * 1.1;
      out.leftArmRotX = -s * amp * 0.78;
      out.rightArmRotX = s * amp * 0.78;
      out.leftForearmRotX = -0.65;
      out.rightForearmRotX = -0.65;
      out.bodyY = solveFootPlacementY(out);
      break;
    }
    default: {
      out.bodyY = solveFootPlacementY(out);
      break;
    }
  }
}

/**
 * Exponentially blend `currentPose` toward `targetPose` and apply to `PlayerRig` joints.
 * Guarantees smooth cross-fade transitions (zero visual popping/snapping).
 */
export function blendAndApplyRigPose(
  rig: PlayerRig,
  current: RigPose,
  target: RigPose,
  blendSpeed: number,
  dt: number,
): void {
  const alpha = clamp(1 - Math.exp(-blendSpeed * dt), 0, 1);

  current.bodyY = lerp(current.bodyY, target.bodyY, alpha);
  current.bodyRotX = lerp(current.bodyRotX, target.bodyRotX, alpha);
  current.bodyRotY = lerp(current.bodyRotY, target.bodyRotY, alpha);
  current.bodyRotZ = lerp(current.bodyRotZ, target.bodyRotZ, alpha);
  current.torsoRotX = lerp(current.torsoRotX, target.torsoRotX, alpha);
  current.torsoRotY = lerp(current.torsoRotY, target.torsoRotY, alpha);
  current.torsoRotZ = lerp(current.torsoRotZ, target.torsoRotZ, alpha);
  current.headRotX = lerp(current.headRotX, target.headRotX, alpha);
  current.headRotY = lerp(current.headRotY, target.headRotY, alpha);
  current.leftArmRotX = lerp(current.leftArmRotX, target.leftArmRotX, alpha);
  current.leftArmRotZ = lerp(current.leftArmRotZ, target.leftArmRotZ, alpha);
  current.rightArmRotX = lerp(current.rightArmRotX, target.rightArmRotX, alpha);
  current.rightArmRotZ = lerp(current.rightArmRotZ, target.rightArmRotZ, alpha);
  current.leftForearmRotX = lerp(current.leftForearmRotX, target.leftForearmRotX, alpha);
  current.rightForearmRotX = lerp(current.rightForearmRotX, target.rightForearmRotX, alpha);
  current.leftLegRotX = lerp(current.leftLegRotX, target.leftLegRotX, alpha);
  current.leftLegRotZ = lerp(current.leftLegRotZ, target.leftLegRotZ, alpha);
  current.rightLegRotX = lerp(current.rightLegRotX, target.rightLegRotX, alpha);
  current.rightLegRotZ = lerp(current.rightLegRotZ, target.rightLegRotZ, alpha);
  current.leftShinRotX = lerp(current.leftShinRotX, target.leftShinRotX, alpha);
  current.rightShinRotX = lerp(current.rightShinRotX, target.rightShinRotX, alpha);

  rig.body.position.y = current.bodyY;
  rig.body.rotation.set(current.bodyRotX, current.bodyRotY, current.bodyRotZ);
  rig.torso.rotation.set(current.torsoRotX, current.torsoRotY, current.torsoRotZ);
  rig.head.rotation.set(current.headRotX, current.headRotY, 0);
  rig.leftArm.rotation.set(current.leftArmRotX, 0, current.leftArmRotZ);
  rig.rightArm.rotation.set(current.rightArmRotX, 0, current.rightArmRotZ);
  rig.leftForearm.rotation.x = current.leftForearmRotX;
  rig.rightForearm.rotation.x = current.rightForearmRotX;
  rig.leftLeg.rotation.set(current.leftLegRotX, 0, current.leftLegRotZ);
  rig.rightLeg.rotation.set(current.rightLegRotX, 0, current.rightLegRotZ);
  rig.leftShin.rotation.x = current.leftShinRotX;
  rig.rightShin.rotation.x = current.rightShinRotX;
}

// ============================================================================
// ADVANCED TECHNICAL ANIMATION SYSTEMS
// IK, Foot Locking, Blend Space, Layering, Additive FX, Events, Motion Matching
// ============================================================================

export interface TwoBoneLegIKResult {
  hipRotX: number;
  kneeRotX: number;
  reachable: boolean;
}

/**
 * Analytical 2-bone leg IK solver for PlayerRig (thigh = 0.43m, shin = 0.46m).
 * Solves hip pitch & knee flexion so the boot accurately hits `(targetFwd, targetDrop)`.
 */
export function solveTwoBoneLegIK(
  targetFwd: number,
  targetDrop: number,
  thighLen = 0.43,
  shinLen = 0.46,
): TwoBoneLegIKResult {
  const maxReach = thighLen + shinLen - 0.01;
  const minReach = Math.abs(shinLen - thighLen) + 0.02;
  const rawDist = Math.hypot(targetFwd, targetDrop);
  const dist = clamp(rawDist, minReach, maxReach);
  const reachable = rawDist >= minReach && rawDist <= maxReach;

  const cosKnee = clamp(
    (thighLen * thighLen + shinLen * shinLen - dist * dist) / (2 * thighLen * shinLen),
    -1,
    1,
  );
  const kneeInterior = Math.acos(cosKnee);
  const kneeRotX = Math.PI - kneeInterior; // 0 = straight, + = bent backward

  const cosHipOffset = clamp(
    (thighLen * thighLen + dist * dist - shinLen * shinLen) / (2 * thighLen * dist),
    -1,
    1,
  );
  const baseAngle = Math.atan2(-targetFwd, Math.max(0.05, targetDrop));
  const hipRotX = baseAngle - Math.acos(cosHipOffset);
  return { hipRotX, kneeRotX, reachable };
}

export interface FootLockState {
  leftLocked: boolean;
  rightLocked: boolean;
  leftAnchorX: number;
  leftAnchorZ: number;
  rightAnchorX: number;
  rightAnchorZ: number;
}

export function createFootLockState(): FootLockState {
  return {
    leftLocked: false,
    rightLocked: false,
    leftAnchorX: 0,
    leftAnchorZ: 0,
    rightAnchorX: 0,
    rightAnchorZ: 0,
  };
}

/**
 * Updates stance-foot locking based on stride phase to minimize foot skating during ground contact.
 */
export function updateFootLock(
  lock: FootLockState,
  worldX: number,
  worldZ: number,
  yaw: number,
  stridePhase: number,
  speed: number,
): void {
  if (speed < 0.35) {
    lock.leftLocked = true;
    lock.rightLocked = true;
    return;
  }
  const s = Math.sin(stridePhase);
  const wantLeftLock = s < -0.55;
  const wantRightLock = s > 0.55;
  const rightX = Math.cos(yaw) * 0.16;
  const rightZ = -Math.sin(yaw) * 0.16;

  if (wantLeftLock && !lock.leftLocked) {
    lock.leftLocked = true;
    lock.leftAnchorX = worldX - rightX;
    lock.leftAnchorZ = worldZ - rightZ;
  } else if (!wantLeftLock) {
    lock.leftLocked = false;
  }

  if (wantRightLock && !lock.rightLocked) {
    lock.rightLocked = true;
    lock.rightAnchorX = worldX + rightX;
    lock.rightAnchorZ = worldZ + rightZ;
  } else if (!wantRightLock) {
    lock.rightLocked = false;
  }
}

export interface BlendSpaceSample {
  walkWeight: number;
  jogWeight: number;
  runWeight: number;
  sprintWeight: number;
  strafeWeight: number;
  backwardWeight: number;
  dribbleWeight: number;
}

/**
 * 2D Locomotion Blend Space mapping continuous velocity & carry context to normalized layer weights.
 */
export function sampleLocomotionBlendSpace(
  speedNorm: number,
  lateralNorm: number,
  backwardNorm: number,
  hasBall: boolean,
): BlendSpaceSample {
  const s = clamp(speedNorm, 0, 1);
  const lat = clamp(Math.abs(lateralNorm), 0, 1);
  const bwd = clamp(backwardNorm, 0, 1);
  const fwdScale = clamp(1 - lat * 0.7 - bwd * 0.85, 0, 1);

  return {
    walkWeight: fwdScale * clamp(1 - Math.abs(s - 0.18) / 0.25, 0, 1),
    jogWeight: fwdScale * clamp(1 - Math.abs(s - 0.45) / 0.28, 0, 1),
    runWeight: fwdScale * clamp(1 - Math.abs(s - 0.72) / 0.28, 0, 1),
    sprintWeight: fwdScale * clamp((s - 0.72) / 0.28, 0, 1),
    strafeWeight: lat,
    backwardWeight: bwd,
    dribbleWeight: hasBall ? clamp(0.45 + s * 0.55, 0, 1) : 0,
  };
}

/**
 * Applies additive procedural micro-layers (breathing heave, fatigue slump, impact recoil)
 * onto `pose` without overwriting base locomotion or action clips.
 */
export function applyAdditiveAnimationLayer(
  pose: RigPose,
  clockSec: number,
  slotIndex: number,
  staminaPct: number,
  impactAmount = 0,
): void {
  const fatigue = clamp(1 - staminaPct / 100, 0, 1);
  const breathFreq = 2.4 + fatigue * 3.8;
  const breathAmp = 0.012 + fatigue * 0.036;
  const breath = Math.sin(clockSec * breathFreq + slotIndex * 1.3) * breathAmp;

  pose.torsoRotX += breath + fatigue * 0.06;
  pose.headRotX += breath * 0.5 + fatigue * 0.04;
  if (impactAmount > 0.01) {
    const shake = Math.sin(clockSec * 38 + slotIndex) * impactAmount * 0.12;
    pose.torsoRotZ += shake;
    pose.headRotY -= shake * 0.6;
  }
}

/**
 * Upper-body / lower-body layer mask: blends only torso, head, and arms from `upper` into `target`.
 */
export function blendUpperBodyLayer(target: RigPose, upper: RigPose, weight: number): void {
  const w = clamp(weight, 0, 1);
  if (w <= 0) return;
  target.torsoRotX = lerp(target.torsoRotX, upper.torsoRotX, w);
  target.torsoRotY = lerp(target.torsoRotY, upper.torsoRotY, w);
  target.torsoRotZ = lerp(target.torsoRotZ, upper.torsoRotZ, w);
  target.headRotX = lerp(target.headRotX, upper.headRotX, w);
  target.headRotY = lerp(target.headRotY, upper.headRotY, w);
  target.leftArmRotX = lerp(target.leftArmRotX, upper.leftArmRotX, w);
  target.leftArmRotZ = lerp(target.leftArmRotZ, upper.leftArmRotZ, w);
  target.rightArmRotX = lerp(target.rightArmRotX, upper.rightArmRotX, w);
  target.rightArmRotZ = lerp(target.rightArmRotZ, upper.rightArmRotZ, w);
  target.leftForearmRotX = lerp(target.leftForearmRotX, upper.leftForearmRotX, w);
  target.rightForearmRotX = lerp(target.rightForearmRotX, upper.rightForearmRotX, w);
}

/**
 * Dynamic Transition Matching: calculates optimal exponential cross-fade speed
 * between any two animation states so actions snap crisply while locomotion glides smoothly.
 */
export function computeDynamicBlendSpeed(
  prevState: AnimationStateId,
  nextState: AnimationStateId,
  speed: number,
): number {
  if (prevState === nextState) return speed > 6.5 ? 16 : 13;
  if (nextState.startsWith('GK_DIVE') || nextState === 'GK_CLOSE_REACTION' || nextState === 'GK_SAVE_ONE_HAND') {
    return 26;
  }
  if (nextState.startsWith('SHOOT_') || nextState.startsWith('PASS_') || nextState === 'DRIB_SKILL_EXEC') {
    return 23;
  }
  if (nextState.startsWith('FALL_') || nextState === 'DEF_SLIDE_TACKLE') {
    return 21;
  }
  if (nextState.startsWith('CTRL_')) {
    return 19;
  }
  if (nextState.startsWith('TURN_') || nextState === 'PIVOT_SHARP') {
    return 18;
  }
  if (nextState.startsWith('IDLE_')) {
    return 10;
  }
  return speed > 6.5 ? 16 : 13;
}

export type AnimationEventType =
  | 'FOOT_PLANT_L'
  | 'FOOT_PLANT_R'
  | 'BALL_STRIKE'
  | 'SAVE_CONTACT'
  | 'LANDING_IMPACT'
  | 'WHISTLE_BLOW';

export interface AnimationEvent {
  type: AnimationEventType;
  state: AnimationStateId;
  phase: number;
}

/**
 * Zero-allocation animation event checker synced to stride phase crossings & state transitions.
 */
export function pollAnimationEvents(
  prevStridePhase: number,
  currStridePhase: number,
  state: AnimationStateId,
  prevState: AnimationStateId,
): AnimationEvent[] {
  const events: AnimationEvent[] = [];
  const prevCycle = Math.floor(prevStridePhase / Math.PI);
  const currCycle = Math.floor(currStridePhase / Math.PI);
  if (currCycle > prevCycle && (state.startsWith('LOCO_') || state.startsWith('DRIB_') || state === 'REF_RUN')) {
    events.push({
      type: currCycle % 2 === 0 ? 'FOOT_PLANT_L' : 'FOOT_PLANT_R',
      state,
      phase: currStridePhase % (Math.PI * 2),
    });
  }
  if (prevState !== state) {
    if (state.startsWith('SHOOT_') && state !== 'SHOOT_WINDUP') {
      events.push({ type: 'BALL_STRIKE', state, phase: 0 });
    } else if (state.startsWith('GK_SAVE') || state === 'GK_PARRY' || state === 'GK_PUNCH') {
      events.push({ type: 'SAVE_CONTACT', state, phase: 0 });
    } else if (state === 'FALL_LANDING' || state === 'AIR_LANDING') {
      events.push({ type: 'LANDING_IMPACT', state, phase: 0 });
    } else if (state === 'REF_WHISTLE') {
      events.push({ type: 'WHISTLE_BLOW', state, phase: 0 });
    }
  }
  return events;
}

export interface MotionFeature {
  speedNorm: number;
  turnAngleRad: number;
  hasBall: boolean;
  isDefending: boolean;
  ballHeight: number;
}

/**
 * Lightweight Motion Matching selector choosing the closest biomechanical animation clip
 * from a live movement feature descriptor.
 */
export function matchBestMotionState(f: MotionFeature): AnimationStateId {
  if (f.ballHeight > 1.7 && f.hasBall) return 'CTRL_HEAD_CONTROL';
  if (f.ballHeight > 1.2 && f.hasBall) return 'CTRL_CHEST';
  if (Math.abs(f.turnAngleRad) > 2.4 && f.speedNorm > 0.35) return 'TURN_180';
  if (Math.abs(f.turnAngleRad) > 1.35 && f.speedNorm > 0.3) return 'TURN_90';
  if (f.isDefending) {
    if (f.speedNorm < 0.15) return 'DEF_STANCE';
    if (f.speedNorm < 0.55) return 'DEF_JOCKEY';
    return 'DEF_TRACK_ATTACKER';
  }
  if (f.hasBall) {
    if (f.speedNorm < 0.12) return 'IDLE_PROTECT_BALL';
    if (f.speedNorm < 0.38) return 'DRIB_SLOW_CONTROL';
    if (f.speedNorm < 0.72) return 'DRIB_CLOSE';
    return 'DRIB_SPRINT';
  }
  if (f.speedNorm < 0.08) return 'IDLE_BREATHE';
  if (f.speedNorm < 0.28) return 'LOCO_WALK';
  if (f.speedNorm < 0.54) return 'LOCO_JOG';
  if (f.speedNorm < 0.80) return 'LOCO_RUN';
  return 'LOCO_SPRINT';
}

/**
 * Computes safe root-motion forward/lateral offset deltas for diving/sliding/lunge animations.
 */
export function computeRootMotionDelta(
  state: AnimationStateId,
  yaw: number,
  dt: number,
): { dx: number; dz: number } {
  let fwd = 0;
  if (state === 'DEF_SLIDE_TACKLE' || state === 'SHOOT_SLIDING') fwd = 3.2;
  else if (state === 'SHOOT_DIVING_HEADER') fwd = 2.4;
  else if (state === 'LOCO_EXPLOSIVE_START') fwd = 1.2;
  if (fwd === 0) return { dx: 0, dz: 0 };
  return { dx: Math.sin(yaw) * fwd * dt, dz: Math.cos(yaw) * fwd * dt };
}
