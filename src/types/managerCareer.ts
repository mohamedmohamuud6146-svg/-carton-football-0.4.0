import type { PlayerAttributes, PlayerSkill, PlayingStyle, Position, WeatherMode } from './game';

export const MANAGER_CAREER_SCHEMA_VERSION = 1;
export const MANAGER_CAREER_STORAGE_KEY = 'propitch_manager_career_slots_v1';
export const MAX_CAREER_SLOTS = 6;

export type CareerDifficulty = 'EASY' | 'NORMAL' | 'HARD' | 'LEGENDARY';
export type FinancialDifficulty = 'GENEROUS' | 'BALANCED' | 'STRICT' | 'AUSTERITY';
export type TransferDifficulty = 'EASY' | 'REALISTIC' | 'TOUGH';
export type StartingScenario =
  | 'UNEMPLOYED'
  | 'SMALL_CLUB'
  | 'MID_TABLE'
  | 'AMBITIOUS_CLUB'
  | 'ESTABLISHED_CLUB';

export type CoachingLicense = 'NONE' | 'NATIONAL_C' | 'NATIONAL_B' | 'NATIONAL_A' | 'PRO_LICENSE';
export type TacticalIdentity =
  | 'POSSESSION'
  | 'HIGH_PRESS'
  | 'COUNTER_ATTACK'
  | 'DIRECT'
  | 'BALANCED'
  | 'CATENACCIO';
export type ManagerPersonality = 'MOTIVATOR' | 'TACTICIAN' | 'DISCIPLINARIAN' | 'YOUTH_MENTOR' | 'NEGOTIATOR';

export interface ManagerAttributes {
  tactics: number; // 1..99
  attacking: number;
  defending: number;
  fitness: number;
  goalkeeping: number;
  manManagement: number;
  youthDevelopment: number;
  negotiation: number;
  scoutingEye: number;
  discipline: number;
}

export interface ManagerAppearance {
  avatarId: string;
  skinTone: string;
  hairStyle: 'short' | 'fade' | 'curly' | 'buzz' | 'swept' | 'bald';
  hairColor: string;
  beardStyle: 'none' | 'stubble' | 'trimmed' | 'full';
  outfit: 'suit_dark' | 'suit_navy' | 'tracksuit' | 'coat';
}

export interface ManagerProfile {
  nameEn: string;
  nameAr: string;
  nationality: string;
  age: number;
  appearance: ManagerAppearance;
  reputation: number; // 0..100
  experience: number;
  license: CoachingLicense;
  identity: TacticalIdentity;
  personality: ManagerPersonality;
  attributes: ManagerAttributes;
  contractYearsLeft: number;
  weeklySalaryK: number; // thousands €
}

export type CareerFormationId =
  | '4-3-3'
  | '4-4-2'
  | '4-2-3-1'
  | '4-1-4-1'
  | '4-3-2-1'
  | '3-5-2'
  | '3-4-3'
  | '5-3-2'
  | '5-4-1';

export type CareerMentality = 'DEFENSIVE' | 'BALANCED' | 'ATTACKING';
export type DefensiveBlockStyle = 'LOW_BLOCK' | 'MID_BLOCK' | 'HIGH_PRESS';
export type TransitionStyle = 'FAST_COUNTER' | 'BALANCED' | 'PATIENT_BUILDUP';
export type PlayingApproach = 'POSSESSION' | 'BALANCED' | 'DIRECT';

export type IndividualInstruction =
  | 'STAY_BACK'
  | 'JOIN_ATTACK'
  | 'FREE_ROAM'
  | 'HOLD_POSITION'
  | 'GET_FORWARD'
  | 'TRACK_BACK'
  | 'STAY_WIDE'
  | 'CUT_INSIDE'
  | 'TARGET_MAN'
  | 'PLAYMAKER'
  | 'PRESS_AGGRESSIVELY';

export interface CareerTacticalPreset {
  id: string;
  nameEn: string;
  nameAr: string;
  formation: CareerFormationId;
  mentality: CareerMentality;
  blockStyle: DefensiveBlockStyle;
  approach: PlayingApproach;
  transition: TransitionStyle;
  buildUpSpeed: number; // 0..100
  defensiveLine: number; // 0..100
  teamWidth: number; // 0..100
  pressingIntensity: number; // 0..100
  compactness: number; // 0..100
  attackingSupport: number; // 0..100
  overlappingFullbacks: boolean;
  underlappingRuns: boolean;
  creativeFreedom: number; // 0..100
  playerInstructions: Record<string, IndividualInstruction[]>;
}

export type SquadUnit = 'FIRST_TEAM' | 'RESERVE' | 'YOUTH';
export type SquadRole = 'KEY_PLAYER' | 'REGULAR_STARTER' | 'ROTATION' | 'PROSPECT' | 'BACKUP';
export type BodyBuildPreset =
  | 'SLIM'
  | 'ATHLETIC'
  | 'LEAN'
  | 'AVERAGE'
  | 'STRONG'
  | 'MUSCULAR'
  | 'TALL'
  | 'SHORT'
  | 'GK_BUILD';

export interface CareerPlayerCondition {
  stamina: number; // 0..100
  matchFitness: number; // 0..100
  trainingFitness: number; // 0..100
  fatigue: number; // 0..100
  sharpness: number; // 0..100
  morale: number; // 0..100
  confidence: number; // 0..100
  form: number; // 0..100
  happiness: number; // 0..100
  tacticalFamiliarity: number; // 0..100
  roleSatisfaction: number; // 0..100
  injuryDaysLeft: number;
  injuryLabel?: string;
  suspendedMatchesLeft: number;
  yellowCardsAccum: number;
}

export interface CareerPlayerPersonality {
  professionalism: number; // 0..100
  ambition: number; // 0..100
  leadership: number; // 0..100
  temperament: number; // 0..100
  loyalty: number; // 0..100
}

export interface CareerPlayerContract {
  weeklyWageK: number; // thousands €
  yearsRemaining: number;
  releaseClauseM?: number;
  sellOnPct?: number;
  signingBonusK?: number;
  performanceBonusK?: number;
  onLoanFromClubId?: string;
  loanPurchaseOptionM?: number;
  expiringSoon: boolean;
  preContractClubId?: string;
}

export interface CareerPlayer {
  id: string;
  clubId: string;
  nameEn: string;
  nameAr: string;
  nationality: string;
  age: number;
  heightCm: number;
  weightKg: number;
  bodyBuild: BodyBuildPreset;
  position: Position;
  secondaryPositions: Position[];
  preferredFoot: 'R' | 'L';
  weakFootRating: number; // 1..5
  style: PlayingStyle;
  ovr: number;
  potential: number;
  marketValueM: number;
  attrs: PlayerAttributes;
  skills: PlayerSkill[];
  squadNumber: number;
  unit: SquadUnit;
  role: SquadRole;
  condition: CareerPlayerCondition;
  personality: CareerPlayerPersonality;
  contract: CareerPlayerContract;
  complaints: string[];
  seasonStats: {
    appearances: number;
    goals: number;
    assists: number;
    cleanSheets: number;
    avgRating: number;
  };
  scoutingKnowledgePct: number; // 0..100 (100 for own club players)
  modelAssetId?: string; // Optional GLB asset mapping for Part B
}

export interface CareerClubFinances {
  balanceM: number;
  transferBudgetM: number;
  wageBudgetK: number; // weekly
  committedWagesK: number;
  matchdayRevenueK: number;
  sponsorshipRevenueK: number;
  operatingCostsK: number;
  ffpNetSpendLimitM: number;
  allowDebt: boolean;
}

export interface CareerClubFacilities {
  trainingLevel: number; // 1..5
  youthAcademyLevel: number; // 1..5
  medicalLevel: number; // 1..5
  scoutingNetworkLevel: number; // 1..5
  stadiumCapacity: number;
}

export interface CareerClub {
  id: string;
  nameEn: string;
  nameAr: string;
  shortName: string;
  country: string;
  leagueId: string;
  tier: 1 | 2 | 3;
  reputation: number; // 0..100
  ambition: 'SURVIVAL' | 'MID_TABLE' | 'EUROPEAN_PUSH' | 'TITLE_CONTENDER';
  primaryColor: string;
  secondaryColor: string;
  shortsColor: string;
  socksColor: string;
  gkColor: string;
  stadiumNameEn: string;
  stadiumNameAr: string;
  squadStrength: number; // 40..95 aggregate
  finances: CareerClubFinances;
  facilities: CareerClubFacilities;
  philosophy: string;
  rivalClubIds: string[];
  captainId?: string;
  viceCaptainId?: string;
}

export interface CareerObjective {
  id: string;
  category: 'LEAGUE' | 'CUP' | 'FINANCE' | 'YOUTH' | 'LONG_TERM';
  titleEn: string;
  titleAr: string;
  targetValue: number;
  currentValue: number;
  importance: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  completed: boolean;
}

export interface LeagueStandingRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: Array<'W' | 'D' | 'L'>;
}

export interface CareerCompetition {
  id: string;
  nameEn: string;
  nameAr: string;
  type: 'LEAGUE' | 'DOMESTIC_CUP' | 'CONTINENTAL' | 'FRIENDLY' | 'YOUTH';
  tier: 1 | 2 | 3;
  clubIds: string[];
  standings: LeagueStandingRow[];
  promotionSpots: number;
  relegationSpots: number;
}

export interface MatchRecordStats {
  homePossession: number;
  awayPossession: number;
  homeShots: number;
  awayShots: number;
  homeOnTarget: number;
  awayOnTarget: number;
  homePasses: number;
  awayPasses: number;
  homeTackles: number;
  awayTackles: number;
  homeSaves: number;
  awaySaves: number;
}

export interface CareerFixture {
  id: string;
  competitionId: string;
  season: number;
  matchday: number;
  dateIso: string; // YYYY-MM-DD
  homeClubId: string;
  awayClubId: string;
  weather: WeatherMode;
  postponed: boolean;
  played: boolean;
  simulationMode?: 'PLAYED_3D' | 'QUICK_SIM' | 'TACTICAL_SIM';
  homeGoals?: number;
  awayGoals?: number;
  stats?: MatchRecordStats;
  scorers?: Array<{ playerId: string; clubId: string; minute: number }>;
  playerRatings?: Record<string, number>;
}

export type TransferOfferType = 'BUY' | 'LOAN' | 'LOAN_OPTION' | 'PRE_CONTRACT' | 'FREE_AGENT';
export type TransferOfferStatus = 'PENDING' | 'COUNTERED' | 'ACCEPTED' | 'REJECTED' | 'COMPLETED' | 'WITHDRAWN';

export interface TransferNegotiation {
  id: string;
  playerId: string;
  fromClubId: string;
  toClubId: string;
  type: TransferOfferType;
  status: TransferOfferStatus;
  feeM: number;
  wageOfferK: number;
  contractYears: number;
  installmentsM: number;
  agentFeeK: number;
  signingBonusK: number;
  sellOnPct: number;
  releaseClauseM?: number;
  round: number;
  maxRounds: number;
  rejectionReason?: string;
  createdDateIso: string;
}

export type StaffRole =
  | 'ASSISTANT_MANAGER'
  | 'ATTACK_COACH'
  | 'DEFENSE_COACH'
  | 'MIDFIELD_COACH'
  | 'GK_COACH'
  | 'FITNESS_COACH'
  | 'MEDICAL_HEAD'
  | 'PHYSIO'
  | 'HEAD_SCOUT'
  | 'SCOUT'
  | 'YOUTH_DIRECTOR'
  | 'TACTICAL_ANALYST';

export interface CareerStaffMember {
  id: string;
  role: StaffRole;
  nameEn: string;
  nameAr: string;
  rating: number; // 1..99
  experience: number; // years
  weeklySalaryK: number;
  contractYearsLeft: number;
  reputation: number;
  assignment?: string;
}

export interface ScoutingAssignment {
  id: string;
  scoutId: string;
  region: string;
  targetPosition?: Position;
  maxAge?: number;
  weeksRemaining: number;
  budgetK: number;
  discoveredPlayerIds: string[];
}

export type TrainingSessionType =
  | 'RECOVERY'
  | 'MATCH_PREP'
  | 'TACTICAL'
  | 'ATTACKING'
  | 'DEFENDING'
  | 'POSSESSION'
  | 'FINISHING'
  | 'PASSING'
  | 'SET_PIECES'
  | 'PHYSICAL'
  | 'INDIVIDUAL'
  | 'REST';

export interface WeeklyTrainingSlot {
  dayIndex: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  session: TrainingSessionType;
  intensity: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface CareerNewsItem {
  id: string;
  dateIso: string;
  category: 'MATCH' | 'TRANSFER' | 'BOARD' | 'INJURY' | 'PRESS' | 'YOUTH' | 'FINANCE' | 'JOB_OFFER';
  headlineEn: string;
  headlineAr: string;
  bodyEn: string;
  bodyAr: string;
  read: boolean;
  requiresAction?: boolean;
}

export interface CareerJobOffer {
  id: string;
  clubId: string;
  weeklySalaryK: number;
  contractYears: number;
  transferBudgetM: number;
  dateIso: string;
  expiresDateIso: string;
}

export interface SeasonHistoryEntry {
  season: number;
  clubId: string;
  clubNameEn: string;
  clubNameAr: string;
  leaguePosition: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  trophies: string[];
  boardConfidenceEnd: number;
}

export interface ManagerCareerRecord {
  schemaVersion: number;
  slotId: string;
  createdAt: number;
  updatedAt: number;
  seed: number;

  // Settings
  careerDifficulty: CareerDifficulty;
  financialDifficulty: FinancialDifficulty;
  transferDifficulty: TransferDifficulty;
  startingScenario: StartingScenario;

  // Calendar & employment
  season: number;
  currentDateIso: string;
  transferWindowOpen: boolean;
  manager: ManagerProfile;
  currentClubId: string | null; // null if UNEMPLOYED
  boardConfidence: number; // 0..100
  fanSatisfaction: number; // 0..100
  jobSecurity: 'SAFE' | 'STABLE' | 'UNDER_PRESSURE' | 'IN_DANGER';

  // World state
  clubs: CareerClub[];
  competitions: CareerCompetition[];
  players: CareerPlayer[];
  fixtures: CareerFixture[];
  completedFixtureIds: string[]; // Guard preventing duplicate match recording
  negotiations: TransferNegotiation[];
  shortlistPlayerIds: string[];
  scoutingAssignments: ScoutingAssignment[];
  staff: CareerStaffMember[];
  weeklyTraining: WeeklyTrainingSlot[];
  activeTactics: CareerTacticalPreset;
  savedTactics: CareerTacticalPreset[];
  objectives: CareerObjective[];
  newsInbox: CareerNewsItem[];
  jobOffers: CareerJobOffer[];
  history: SeasonHistoryEntry[];
  trophies: string[];
  careerStats: {
    matchesManaged: number;
    wins: number;
    draws: number;
    losses: number;
    goalsFor: number;
    goalsAgainst: number;
    promotions: number;
    relegations: number;
    awards: string[];
  };
}

export interface CareerSlotSummary {
  slotId: string;
  managerNameEn: string;
  managerNameAr: string;
  clubId: string | null;
  clubNameEn: string;
  clubNameAr: string;
  season: number;
  currentDateIso: string;
  boardConfidence: number;
  updatedAt: number;
}

export interface ManagerCareerStoreEnvelope {
  schemaVersion: number;
  slots: Record<string, ManagerCareerRecord>;
  corruptedBackups: Array<{ timestamp: number; rawSnippet: string; reason: string }>;
}
