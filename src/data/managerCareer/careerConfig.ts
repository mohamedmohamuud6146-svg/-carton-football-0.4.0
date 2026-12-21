import type {
  BodyBuildPreset,
  CareerDifficulty,
  CareerFormationId,
  CareerTacticalPreset,
  FinancialDifficulty,
  StartingScenario,
  TransferDifficulty,
  WeeklyTrainingSlot,
} from '../../types/managerCareer';

export const CAREER_FORMATIONS: readonly CareerFormationId[] = [
  '4-3-3',
  '4-4-2',
  '4-2-3-1',
  '4-1-4-1',
  '4-3-2-1',
  '3-5-2',
  '3-4-3',
  '5-3-2',
  '5-4-1',
] as const;

export const BODY_BUILD_PRESETS: readonly BodyBuildPreset[] = [
  'SLIM',
  'ATHLETIC',
  'LEAN',
  'AVERAGE',
  'STRONG',
  'MUSCULAR',
  'TALL',
  'SHORT',
  'GK_BUILD',
] as const;

export const CAREER_DIFFICULTY_MODIFIERS: Record<CareerDifficulty, { aiBoost: number; expectationMod: number }> = {
  EASY: { aiBoost: -6, expectationMod: -10 },
  NORMAL: { aiBoost: 0, expectationMod: 0 },
  HARD: { aiBoost: 5, expectationMod: 8 },
  LEGENDARY: { aiBoost: 10, expectationMod: 15 },
};

export const FINANCIAL_DIFFICULTY_MODIFIERS: Record<FinancialDifficulty, number> = {
  GENEROUS: 1.4,
  BALANCED: 1.0,
  STRICT: 0.72,
  AUSTERITY: 0.48,
};

export const TRANSFER_DIFFICULTY_MODIFIERS: Record<TransferDifficulty, number> = {
  EASY: 0.85,
  REALISTIC: 1.0,
  TOUGH: 1.22,
};

export const SCENARIO_REPUTATION_RANGE: Record<StartingScenario, { min: number; max: number; startRep: number }> = {
  UNEMPLOYED: { min: 0, max: 55, startRep: 28 },
  SMALL_CLUB: { min: 25, max: 55, startRep: 38 },
  MID_TABLE: { min: 48, max: 70, startRep: 55 },
  AMBITIOUS_CLUB: { min: 65, max: 82, startRep: 68 },
  ESTABLISHED_CLUB: { min: 78, max: 100, startRep: 82 },
};

export function createDefaultTacticalPreset(): CareerTacticalPreset {
  return {
    id: 'preset_balanced_433',
    nameEn: 'Balanced 4-3-3',
    nameAr: '4-3-3 متوازن',
    formation: '4-3-3',
    mentality: 'BALANCED',
    blockStyle: 'MID_BLOCK',
    approach: 'BALANCED',
    transition: 'BALANCED',
    buildUpSpeed: 55,
    defensiveLine: 55,
    teamWidth: 62,
    pressingIntensity: 58,
    compactness: 60,
    attackingSupport: 58,
    overlappingFullbacks: true,
    underlappingRuns: false,
    creativeFreedom: 52,
    playerInstructions: {},
  };
}

export function createDefaultWeeklyTraining(): WeeklyTrainingSlot[] {
  return [
    { dayIndex: 0, session: 'RECOVERY', intensity: 'LOW' },
    { dayIndex: 1, session: 'PHYSICAL', intensity: 'HIGH' },
    { dayIndex: 2, session: 'TACTICAL', intensity: 'MEDIUM' },
    { dayIndex: 3, session: 'POSSESSION', intensity: 'MEDIUM' },
    { dayIndex: 4, session: 'FINISHING', intensity: 'MEDIUM' },
    { dayIndex: 5, session: 'MATCH_PREP', intensity: 'LOW' },
    { dayIndex: 6, session: 'REST', intensity: 'LOW' },
  ];
}
