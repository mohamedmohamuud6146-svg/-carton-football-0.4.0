import { createSeedCareerClubs } from '../../data/managerCareer/clubs';
import {
  CAREER_DIFFICULTY_MODIFIERS,
  FINANCIAL_DIFFICULTY_MODIFIERS,
  createDefaultTacticalPreset,
  createDefaultWeeklyTraining,
} from '../../data/managerCareer/careerConfig';
import { createSeedCompetitions } from '../../data/managerCareer/competitions';
import { DeterministicRng } from '../../game/simulation/SimulationRng';
import type { DifficultyLevel, PlayingStyle, Position } from '../../types/game';
import {
  MANAGER_CAREER_SCHEMA_VERSION,
  type CareerClub,
  type CareerDifficulty,
  type CareerFixture,
  type CareerNewsItem,
  type CareerPlayer,
  type FinancialDifficulty,
  type LeagueStandingRow,
  type ManagerCareerRecord,
  type TacticalIdentity,
  type TransferDifficulty,
} from '../../types/managerCareer';
import { recordFixtureResultOnce } from './careerStorage';
import {
  executeTransferOffer,
  generateRoundRobinFixtures,
  simulateLeagueRound,
  type ScoutedYouthProspect,
  type SimClubState,
  type SimFixture,
} from './leagueSimulator';

const FIRST_NAMES_EN = [
  'Karim', 'Mateo', 'Lucas', 'Omar', 'Youssef', 'Noah', 'Diego', 'Sami',
  'Rafael', 'Adam', 'Ziad', 'Hugo', 'Tariq', 'Nico', 'Bilal', 'Leo',
  'Rami', 'Gabriel', 'Hamza', 'David', 'Amir', 'Enzo', 'Nabil', 'Tomas',
];
const LAST_NAMES_EN = [
  'Silva', 'Mansour', 'Reyes', 'Haddad', 'Costa', 'Farid', 'Moreno', 'Khoury',
  'Navarro', 'Nasser', 'Ferreira', 'Saleh', 'Gomez', 'Salem', 'Almeida', 'Tarek',
  'Romero', 'Awad', 'Torres', 'Khalil', 'Mendez', 'Jaber', 'Cruz', 'Zain',
];
const FIRST_NAMES_AR = [
  'كريم', 'ماتيو', 'لوكاس', 'عمر', 'يوسف', 'نوح', 'دييغو', 'سامي',
  'رافاييل', 'آدم', 'زياد', 'هوغو', 'طارق', 'نيكو', 'بلال', 'ليو',
  'رامي', 'غابرييل', 'حمزة', 'ديفيد', 'أمير', 'إنزو', 'نبيل', 'توماس',
];
const LAST_NAMES_AR = [
  'سيلفا', 'منصور', 'رييس', 'حداد', 'كوستا', 'فريد', 'مورينو', 'خوري',
  'نافارو', 'ناصر', 'فيريرا', 'صالح', 'غوميز', 'سالم', 'ألميدا', 'طارق',
  'روميرو', 'عوض', 'توريس', 'خليل', 'مينديز', 'جابر', 'كروز', 'زين',
];

const SQUAD_TEMPLATE: Array<{ pos: Position; style: PlayingStyle; num: number; ageRange: [number, number] }> = [
  { pos: 'GK', style: 'OFFENSIVE_GK', num: 1, ageRange: [23, 33] },
  { pos: 'GK', style: 'DEFENSIVE_GK', num: 13, ageRange: [19, 28] },
  { pos: 'RB', style: 'OFFENSIVE_FB', num: 2, ageRange: [21, 30] },
  { pos: 'CB', style: 'BUILD_UP', num: 4, ageRange: [22, 32] },
  { pos: 'CB', style: 'DESTROYER', num: 5, ageRange: [22, 31] },
  { pos: 'LB', style: 'OFFENSIVE_FB', num: 3, ageRange: [20, 29] },
  { pos: 'CB', style: 'BUILD_UP', num: 15, ageRange: [19, 26] },
  { pos: 'CDM', style: 'ANCHOR_MAN', num: 6, ageRange: [22, 30] },
  { pos: 'CM', style: 'BOX_TO_BOX', num: 8, ageRange: [21, 29] },
  { pos: 'CAM', style: 'PLAYMAKER', num: 10, ageRange: [21, 30] },
  { pos: 'CM', style: 'HOLE_PLAYER', num: 14, ageRange: [19, 26] },
  { pos: 'RW', style: 'PROLIFIC_WINGER', num: 7, ageRange: [20, 29] },
  { pos: 'LW', style: 'PROLIFIC_WINGER', num: 11, ageRange: [20, 28] },
  { pos: 'ST', style: 'GOAL_POACHER', num: 9, ageRange: [21, 30] },
  { pos: 'ST', style: 'TARGET_MAN', num: 19, ageRange: [19, 27] },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function addDaysIso(dateIso: string, days: number): string {
  const dt = new Date(`${dateIso}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function careerDifficultyToMatchDifficulty(diff: CareerDifficulty): DifficultyLevel {
  switch (diff) {
    case 'EASY':
      return 'EASY';
    case 'NORMAL':
      return 'NORMAL';
    case 'HARD':
      return 'HARD';
    case 'LEGENDARY':
      return 'LEGEND';
  }
}

function buildAttrsForPosition(pos: Position, ovr: number, rng: DeterministicRng): CareerPlayer['attrs'] {
  const jitter = () => rng.int(-4, 4);
  const c = (v: number) => clamp(Math.round(v), 35, 97);
  if (pos === 'GK') {
    return {
      pac: c(ovr - 24 + jitter()),
      acc: c(ovr - 22 + jitter()),
      sho: c(ovr - 32 + jitter()),
      pas: c(ovr - 12 + jitter()),
      dri: c(ovr - 20 + jitter()),
      def: c(ovr + 3 + jitter()),
      phy: c(ovr - 2 + jitter()),
      sta: c(ovr - 8 + jitter()),
      cur: c(ovr - 28 + jitter()),
      pos: c(ovr + 2 + jitter()),
    };
  }
  if (pos === 'ST' || pos === 'LW' || pos === 'RW') {
    return {
      pac: c(ovr + (pos === 'ST' ? 2 : 5) + jitter()),
      acc: c(ovr + (pos === 'ST' ? 2 : 6) + jitter()),
      sho: c(ovr + (pos === 'ST' ? 5 : 1) + jitter()),
      pas: c(ovr - 6 + jitter()),
      dri: c(ovr + 3 + jitter()),
      def: c(ovr - 34 + jitter()),
      phy: c(ovr - (pos === 'ST' ? 1 : 9) + jitter()),
      sta: c(ovr - 2 + jitter()),
      cur: c(ovr + jitter()),
      pos: c(ovr + 4 + jitter()),
    };
  }
  if (pos === 'CB' || pos === 'LB' || pos === 'RB') {
    const isFb = pos !== 'CB';
    return {
      pac: c(ovr + (isFb ? 4 : -6) + jitter()),
      acc: c(ovr + (isFb ? 4 : -7) + jitter()),
      sho: c(ovr - (isFb ? 18 : 26) + jitter()),
      pas: c(ovr - (isFb ? 4 : 10) + jitter()),
      dri: c(ovr - (isFb ? 5 : 16) + jitter()),
      def: c(ovr + (isFb ? 1 : 5) + jitter()),
      phy: c(ovr + (isFb ? -2 : 4) + jitter()),
      sta: c(ovr + (isFb ? 4 : -2) + jitter()),
      cur: c(ovr - 14 + jitter()),
      pos: c(ovr - 12 + jitter()),
    };
  }
  return {
    pac: c(ovr - 1 + jitter()),
    acc: c(ovr + jitter()),
    sho: c(ovr - 4 + jitter()),
    pas: c(ovr + 5 + jitter()),
    dri: c(ovr + 3 + jitter()),
    def: c(ovr + (pos === 'CDM' ? 4 : -10) + jitter()),
    phy: c(ovr + (pos === 'CDM' ? 2 : -4) + jitter()),
    sta: c(ovr + 4 + jitter()),
    cur: c(ovr + 2 + jitter()),
    pos: c(ovr + 1 + jitter()),
  };
}

function generateClubSquad(club: CareerClub, seedOffset: number): CareerPlayer[] {
  const rng = new DeterministicRng(seedOffset);
  return SQUAD_TEMPLATE.map((slot, idx) => {
    const fnIdx = rng.int(0, FIRST_NAMES_EN.length - 1);
    const lnIdx = rng.int(0, LAST_NAMES_EN.length - 1);
    const age = rng.int(slot.ageRange[0], slot.ageRange[1]);
    const ovr = clamp(Math.round(club.squadStrength + rng.range(-6, 5)), 52, 92);
    const potential = clamp(ovr + (age <= 22 ? rng.int(6, 13) : age <= 26 ? rng.int(2, 6) : rng.int(0, 1)), ovr, 95);
    const marketValueM = Number(clamp(((ovr - 48) ** 1.65) * 0.08 * (age <= 24 ? 1.25 : age >= 30 ? 0.65 : 1), 0.8, 120).toFixed(1));
    const weeklyWageK = Math.max(8, Math.round(marketValueM * 3.1));
    return {
      id: `${club.id}_p_${idx + 1}`,
      clubId: club.id,
      nameEn: `${FIRST_NAMES_EN[fnIdx]} ${LAST_NAMES_EN[lnIdx]}`,
      nameAr: `${FIRST_NAMES_AR[fnIdx]} ${LAST_NAMES_AR[lnIdx]}`,
      nationality: club.country,
      age,
      heightCm: slot.pos === 'GK' ? rng.int(187, 198) : slot.pos === 'CB' ? rng.int(183, 194) : rng.int(172, 188),
      weightKg: slot.pos === 'GK' ? rng.int(80, 92) : rng.int(68, 86),
      bodyBuild: slot.pos === 'GK' ? 'GK_BUILD' : slot.pos === 'CB' ? 'STRONG' : 'ATHLETIC',
      position: slot.pos,
      secondaryPositions: [],
      preferredFoot: rng.chance(0.76) ? 'R' : 'L',
      weakFootRating: rng.int(2, 5),
      style: slot.style,
      ovr,
      potential,
      marketValueM,
      attrs: buildAttrsForPosition(slot.pos, ovr, rng),
      skills: [],
      squadNumber: slot.num,
      unit: 'FIRST_TEAM',
      role: idx < 11 ? 'REGULAR_STARTER' : 'ROTATION',
      condition: {
        stamina: 92,
        matchFitness: 90,
        trainingFitness: 88,
        fatigue: 8,
        sharpness: 78,
        morale: 76,
        confidence: 74,
        form: 70,
        happiness: 78,
        tacticalFamiliarity: 72,
        roleSatisfaction: 76,
        injuryDaysLeft: 0,
        suspendedMatchesLeft: 0,
        yellowCardsAccum: 0,
      },
      personality: {
        professionalism: rng.int(55, 92),
        ambition: rng.int(55, 92),
        leadership: rng.int(40, 88),
        temperament: rng.int(50, 90),
        loyalty: rng.int(45, 90),
      },
      contract: {
        weeklyWageK,
        yearsRemaining: rng.int(1, 4),
        expiringSoon: false,
      },
      complaints: [],
      seasonStats: { appearances: 0, goals: 0, assists: 0, cleanSheets: 0, avgRating: 6.5 },
      scoutingKnowledgePct: 100,
    };
  });
}

export interface CreateCareerOptions {
  managerNameEn: string;
  managerNameAr: string;
  nationality: string;
  clubId: string;
  identity: TacticalIdentity;
  careerDifficulty: CareerDifficulty;
  financialDifficulty?: FinancialDifficulty;
  transferDifficulty?: TransferDifficulty;
}

export function createNewCareerRecord(opts: CreateCareerOptions): ManagerCareerRecord {
  const seed = Math.floor(Date.now() % 1_000_000);
  const finMult = FINANCIAL_DIFFICULTY_MODIFIERS[opts.financialDifficulty ?? 'BALANCED'];
  const clubs = createSeedCareerClubs().map((c) => ({
    ...c,
    finances: {
      ...c.finances,
      transferBudgetM: Math.round(c.finances.transferBudgetM * finMult),
      balanceM: Math.round(c.finances.balanceM * finMult),
    },
  }));
  const competitions = createSeedCompetitions(clubs);
  const premierClubs = clubs.filter((c) => c.leagueId === 'lg_premier');
  const rawFixtures = generateRoundRobinFixtures(premierClubs.map((c) => c.id));
  const startDateIso = '2026-08-15';
  const weathers: CareerFixture['weather'][] = ['DAY', 'NIGHT', 'SUNSET', 'DAY', 'RAIN', 'NIGHT'];

  const fixtures: CareerFixture[] = rawFixtures.map((fx, i) => ({
    id: `s1_${fx.id}`,
    competitionId: 'lg_premier',
    season: 1,
    matchday: fx.round,
    dateIso: addDaysIso(startDateIso, (fx.round - 1) * 7),
    homeClubId: fx.homeClubId,
    awayClubId: fx.awayClubId,
    weather: weathers[(fx.round + i) % weathers.length],
    postponed: false,
    played: false,
  }));

  const players: CareerPlayer[] = [];
  clubs.forEach((c, idx) => {
    players.push(...generateClubSquad(c, seed + idx * 131));
  });

  const selectedClub = clubs.find((c) => c.id === opts.clubId) ?? premierClubs[0];
  const slotId = `career_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const activeTactics = createDefaultTacticalPreset();
  if (opts.identity === 'HIGH_PRESS') {
    activeTactics.blockStyle = 'HIGH_PRESS';
    activeTactics.pressingIntensity = 78;
  } else if (opts.identity === 'COUNTER_ATTACK') {
    activeTactics.transition = 'FAST_COUNTER';
    activeTactics.mentality = 'DEFENSIVE';
  } else if (opts.identity === 'POSSESSION') {
    activeTactics.approach = 'POSSESSION';
    activeTactics.buildUpSpeed = 42;
  }

  const diffMod = CAREER_DIFFICULTY_MODIFIERS[opts.careerDifficulty];
  const targetPos =
    selectedClub.ambition === 'TITLE_CONTENDER'
      ? 2
      : selectedClub.ambition === 'EUROPEAN_PUSH'
      ? 4
      : selectedClub.ambition === 'MID_TABLE'
      ? 6
      : 8;

  const welcomeNews: CareerNewsItem = {
    id: `news_init_${slotId}`,
    dateIso: startDateIso,
    category: 'BOARD',
    headlineEn: `Welcome to ${selectedClub.nameEn}`,
    headlineAr: `أهلاً بك في ${selectedClub.nameAr}`,
    bodyEn: `The board welcomes you as the new head coach. Target finish: top ${targetPos}.`,
    bodyAr: `يرحب بك مجلس الإدارة كمدرب جديد للفريق. الهدف المطلوب: إنهاء الموسم ضمن أول ${targetPos} مراكز.`,
    read: false,
  };

  return {
    schemaVersion: MANAGER_CAREER_SCHEMA_VERSION,
    slotId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    seed,
    careerDifficulty: opts.careerDifficulty,
    financialDifficulty: opts.financialDifficulty ?? 'BALANCED',
    transferDifficulty: opts.transferDifficulty ?? 'REALISTIC',
    startingScenario: 'MID_TABLE',
    season: 1,
    currentDateIso: startDateIso,
    transferWindowOpen: true,
    manager: {
      nameEn: opts.managerNameEn.trim() || 'Head Coach',
      nameAr: opts.managerNameAr.trim() || 'المدرب',
      nationality: opts.nationality.trim() || 'INT',
      age: 38,
      appearance: {
        avatarId: 'coach_1',
        skinTone: '#d6a47e',
        hairStyle: 'short',
        hairColor: '#1f1b18',
        beardStyle: 'trimmed',
        outfit: 'suit_navy',
      },
      reputation: clamp(55 + diffMod.expectationMod, 30, 85),
      experience: 1,
      license: 'PRO_LICENSE',
      identity: opts.identity,
      personality: 'TACTICIAN',
      attributes: {
        tactics: 72,
        attacking: 70,
        defending: 70,
        fitness: 68,
        goalkeeping: 66,
        manManagement: 71,
        youthDevelopment: 69,
        negotiation: 67,
        scoutingEye: 68,
        discipline: 70,
      },
      contractYearsLeft: 3,
      weeklySalaryK: 65,
    },
    currentClubId: selectedClub.id,
    boardConfidence: 75,
    fanSatisfaction: 72,
    jobSecurity: 'STABLE',
    clubs,
    competitions,
    players,
    fixtures,
    completedFixtureIds: [],
    negotiations: [],
    shortlistPlayerIds: [],
    scoutingAssignments: [],
    staff: [],
    weeklyTraining: createDefaultWeeklyTraining(),
    activeTactics,
    savedTactics: [activeTactics],
    objectives: [
      {
        id: 'obj_league',
        category: 'LEAGUE',
        titleEn: `Finish Top ${targetPos}`,
        titleAr: `إنهاء الدوري في المركز ${targetPos} أو أعلى`,
        targetValue: targetPos,
        currentValue: premierClubs.length,
        importance: 'CRITICAL',
        completed: false,
      },
      {
        id: 'obj_finance',
        category: 'FINANCE',
        titleEn: 'Keep Positive Club Balance',
        titleAr: 'الحفاظ على رصيد مالي إيجابي',
        targetValue: 1,
        currentValue: selectedClub.finances.balanceM > 0 ? 1 : 0,
        importance: 'HIGH',
        completed: selectedClub.finances.balanceM > 0,
      },
    ],
    newsInbox: [welcomeNews],
    jobOffers: [],
    history: [],
    trophies: [],
    careerStats: {
      matchesManaged: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      promotions: 0,
      relegations: 0,
      awards: [],
    },
  };
}

function toSimClubs(clubs: CareerClub[], standings: LeagueStandingRow[]): SimClubState[] {
  const rowMap = new Map(standings.map((r) => [r.clubId, r]));
  return clubs.map((c) => {
    const r = rowMap.get(c.id);
    return {
      id: c.id,
      name: c.nameEn,
      reputation: clamp(c.reputation / 100, 0.1, 1.0),
      morale: 0.65,
      transferBudget: c.finances.transferBudgetM,
      weeklyWageBudget: Math.max(0, c.finances.wageBudgetK - c.finances.committedWagesK),
      stadiumLevel: Math.max(1, Math.min(5, Math.round(c.facilities.stadiumCapacity / 16000))),
      academyLevel: c.facilities.youthAcademyLevel,
      played: r?.played ?? 0,
      won: r?.won ?? 0,
      drawn: r?.drawn ?? 0,
      lost: r?.lost ?? 0,
      goalsFor: r?.goalsFor ?? 0,
      goalsAgainst: r?.goalsAgainst ?? 0,
      points: r?.points ?? 0,
    };
  });
}

function rebuildStandingsFromFixtures(clubIds: string[], fixtures: CareerFixture[]): LeagueStandingRow[] {
  const map = new Map<string, LeagueStandingRow>();
  for (const id of clubIds) {
    map.set(id, {
      clubId: id,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0,
      form: [],
    });
  }
  const sortedFx = [...fixtures]
    .filter((f) => f.played && typeof f.homeGoals === 'number' && typeof f.awayGoals === 'number')
    .sort((a, b) => a.matchday - b.matchday);

  for (const fx of sortedFx) {
    const h = map.get(fx.homeClubId);
    const a = map.get(fx.awayClubId);
    if (!h || !a) continue;
    const hg = fx.homeGoals!;
    const ag = fx.awayGoals!;
    h.played += 1;
    a.played += 1;
    h.goalsFor += hg;
    h.goalsAgainst += ag;
    a.goalsFor += ag;
    a.goalsAgainst += hg;
    if (hg > ag) {
      h.won += 1;
      h.points += 3;
      h.form.push('W');
      a.lost += 1;
      a.form.push('L');
    } else if (ag > hg) {
      a.won += 1;
      a.points += 3;
      a.form.push('W');
      h.lost += 1;
      h.form.push('L');
    } else {
      h.drawn += 1;
      a.drawn += 1;
      h.points += 1;
      a.points += 1;
      h.form.push('D');
      a.form.push('D');
    }
    h.goalDifference = h.goalsFor - h.goalsAgainst;
    a.goalDifference = a.goalsFor - a.goalsAgainst;
    if (h.form.length > 5) h.form.shift();
    if (a.form.length > 5) a.form.shift();
  }
  return Array.from(map.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
    return b.goalsFor - a.goalsFor;
  });
}

function deriveJobSecurity(conf: number): ManagerCareerRecord['jobSecurity'] {
  if (conf >= 75) return 'SAFE';
  if (conf >= 55) return 'STABLE';
  if (conf >= 35) return 'UNDER_PRESSURE';
  return 'IN_DANGER';
}

export function getSortedStandings(record: ManagerCareerRecord): LeagueStandingRow[] {
  const lg = record.competitions[0];
  if (!lg) return [];
  return rebuildStandingsFromFixtures(lg.clubIds, record.fixtures);
}

export function getNextUserFixture(record: ManagerCareerRecord): CareerFixture | null {
  if (!record.currentClubId) return null;
  const unplayed = record.fixtures
    .filter(
      (f) =>
        !f.played &&
        (f.homeClubId === record.currentClubId || f.awayClubId === record.currentClubId),
    )
    .sort((a, b) => a.matchday - b.matchday);
  return unplayed[0] ?? null;
}

export function applyPlayedFixtureToCareer(
  record: ManagerCareerRecord,
  fixtureId: string,
  homeGoals: number,
  awayGoals: number,
  mode: NonNullable<CareerFixture['simulationMode']>,
): ManagerCareerRecord {
  const res = recordFixtureResultOnce(record, fixtureId, homeGoals, awayGoals, mode);
  if (!res.ok) return record;
  let next = res.record;
  const fx = next.fixtures.find((f) => f.id === fixtureId);
  if (!fx) return next;

  // Also simulate remaining matches in the same matchday
  const lg = next.competitions[0];
  if (lg) {
    const simClubs = toSimClubs(
      next.clubs.filter((c) => lg.clubIds.includes(c.id)),
      lg.standings,
    );
    const simFx: SimFixture[] = next.fixtures.map((f) => ({
      id: f.id,
      round: f.matchday,
      homeClubId: f.homeClubId,
      awayClubId: f.awayClubId,
      played: f.played,
      homeGoals: f.homeGoals ?? 0,
      awayGoals: f.awayGoals ?? 0,
    }));
    const simOut = simulateLeagueRound(simClubs, simFx, fx.matchday, next.seed + next.season * 19);
    const fxMap = new Map(simOut.updatedFixtures.map((s) => [s.id, s]));
    const updatedFixtures = next.fixtures.map((f) => {
      const s = fxMap.get(f.id);
      if (s && s.played && !f.played) {
        return {
          ...f,
          played: true,
          homeGoals: s.homeGoals,
          awayGoals: s.awayGoals,
          simulationMode: 'QUICK_SIM' as const,
        };
      }
      return f;
    });
    const standings = rebuildStandingsFromFixtures(lg.clubIds, updatedFixtures);
    const isHome = fx.homeClubId === next.currentClubId;
    const isAway = fx.awayClubId === next.currentClubId;
    let deltaConf = 0;
    let wins = next.careerStats.wins;
    let draws = next.careerStats.draws;
    let losses = next.careerStats.losses;
    let gf = next.careerStats.goalsFor;
    let ga = next.careerStats.goalsAgainst;
    let matchesManaged = next.careerStats.matchesManaged;
    let news = next.newsInbox;

    if (isHome || isAway) {
      const userGoals = isHome ? homeGoals : awayGoals;
      const oppGoals = isHome ? awayGoals : homeGoals;
      matchesManaged += 1;
      gf += userGoals;
      ga += oppGoals;
      if (userGoals > oppGoals) {
        wins += 1;
        deltaConf = 4;
      } else if (userGoals === oppGoals) {
        draws += 1;
        deltaConf = 0;
      } else {
        losses += 1;
        deltaConf = -5;
      }
      const homeClub = next.clubs.find((c) => c.id === fx.homeClubId);
      const awayClub = next.clubs.find((c) => c.id === fx.awayClubId);
      news = [
        {
          id: `news_fx_${fx.id}`,
          dateIso: fx.dateIso,
          category: 'MATCH' as const,
          headlineEn: `FT: ${homeClub?.shortName ?? 'HOM'} ${homeGoals} - ${awayGoals} ${awayClub?.shortName ?? 'AWY'}`,
          headlineAr: `نهاية المباراة: ${homeClub?.nameAr ?? ''} ${homeGoals} - ${awayGoals} ${awayClub?.nameAr ?? ''}`,
          bodyEn:
            userGoals > oppGoals
              ? 'Crucial 3 points secured. Fan confidence is rising.'
              : userGoals === oppGoals
              ? 'Points shared on matchday.'
              : 'Tough defeat. Review tactics before the next round.',
          bodyAr:
            userGoals > oppGoals
              ? 'ثلاث نقاط مهمة ترفع ثقة الإدارة والجماهير.'
              : userGoals === oppGoals
              ? 'تعادل وتقاسم للنقاط في هذه الجولة.'
              : 'خسارة صعبة، راجع التكتيك قبل الجولة القادمة.',
          read: false,
        },
        ...next.newsInbox,
      ].slice(0, 30);
    }

    const boardConfidence = clamp(next.boardConfidence + deltaConf, 10, 100);
    const fanSatisfaction = clamp(next.fanSatisfaction + deltaConf, 10, 100);
    next = {
      ...next,
      fixtures: updatedFixtures,
      currentDateIso: addDaysIso(fx.dateIso, 7),
      competitions: [{ ...lg, standings }, ...next.competitions.slice(1)],
      boardConfidence,
      fanSatisfaction,
      jobSecurity: deriveJobSecurity(boardConfidence),
      newsInbox: news,
      careerStats: {
        ...next.careerStats,
        matchesManaged,
        wins,
        draws,
        losses,
        goalsFor: gf,
        goalsAgainst: ga,
      },
      updatedAt: Date.now(),
    };
  }
  return next;
}

export function simulateNextCareerRound(record: ManagerCareerRecord): ManagerCareerRecord {
  const nextFx = getNextUserFixture(record);
  if (!nextFx) return record;
  const lg = record.competitions[0];
  if (!lg) return record;
  const rng = new DeterministicRng(record.seed + nextFx.matchday * 41 + record.season * 13);
  const home = record.clubs.find((c) => c.id === nextFx.homeClubId);
  const away = record.clubs.find((c) => c.id === nextFx.awayClubId);
  const homeStr = home ? home.squadStrength / 100 : 0.72;
  const awayStr = away ? away.squadStrength / 100 : 0.7;
  const homeGoals = Math.max(0, Math.round(rng.range(0, 1.3 + homeStr * 1.9 + 0.25)));
  const awayGoals = Math.max(0, Math.round(rng.range(0, 1.1 + awayStr * 1.8)));
  return applyPlayedFixtureToCareer(record, nextFx.id, homeGoals, awayGoals, 'QUICK_SIM');
}

export function attemptCareerTransfer(
  record: ManagerCareerRecord,
  playerId: string,
  feeM: number,
  wageOfferK: number,
  contractYears: number,
): { ok: boolean; reason: string; record: ManagerCareerRecord } {
  const buyerId = record.currentClubId;
  if (!buyerId) return { ok: false, reason: 'no_club', record };
  const player = record.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, reason: 'player_not_found', record };
  if (player.clubId === buyerId) return { ok: false, reason: 'already_owned', record };

  const minFee = player.marketValueM * (record.transferDifficulty === 'TOUGH' ? 1.1 : record.transferDifficulty === 'EASY' ? 0.8 : 0.92);
  if (feeM < minFee) {
    return { ok: false, reason: 'offer_too_low', record };
  }

  const lg = record.competitions[0];
  const simClubs = toSimClubs(record.clubs, lg?.standings ?? []);
  const res = executeTransferOffer(simClubs, {
    playerId,
    fromClubId: player.clubId,
    toClubId: buyerId,
    fee: feeM,
    weeklyWage: wageOfferK,
    contractYears,
  });
  if (!res.accepted) {
    return { ok: false, reason: res.reason, record };
  }

  const updatedClubs = record.clubs.map((c) => {
    if (c.id === buyerId) {
      return {
        ...c,
        finances: {
          ...c.finances,
          transferBudgetM: Number(Math.max(0, c.finances.transferBudgetM - feeM).toFixed(1)),
          balanceM: Number((c.finances.balanceM - feeM).toFixed(1)),
          committedWagesK: c.finances.committedWagesK + wageOfferK,
        },
      };
    }
    if (c.id === player.clubId) {
      return {
        ...c,
        finances: {
          ...c.finances,
          transferBudgetM: Number((c.finances.transferBudgetM + feeM).toFixed(1)),
          balanceM: Number((c.finances.balanceM + feeM).toFixed(1)),
        },
      };
    }
    return c;
  });

  const updatedPlayers = record.players.map((p) =>
    p.id === playerId
      ? {
          ...p,
          clubId: buyerId,
          contract: { ...p.contract, weeklyWageK: wageOfferK, yearsRemaining: contractYears },
        }
      : p,
  );

  const newsItem: CareerNewsItem = {
    id: `news_tr_${playerId}_${Date.now()}`,
    dateIso: record.currentDateIso,
    category: 'TRANSFER',
    headlineEn: `Signed ${player.nameEn} (€${feeM.toFixed(1)}M)`,
    headlineAr: `التعاقد مع ${player.nameAr} (€${feeM.toFixed(1)}M)`,
    bodyEn: `${player.nameEn} joined your squad on a ${contractYears}-year contract.`,
    bodyAr: `انضم ${player.nameAr} إلى فريقك بعقد لمدة ${contractYears} سنوات.`,
    read: false,
  };

  return {
    ok: true,
    reason: 'completed',
    record: {
      ...record,
      clubs: updatedClubs,
      players: updatedPlayers,
      newsInbox: [newsItem, ...record.newsInbox].slice(0, 30),
      updatedAt: Date.now(),
    },
  };
}

export function promoteCareerYouthProspect(
  record: ManagerCareerRecord,
  prospect: ScoutedYouthProspect,
): ManagerCareerRecord {
  if (!record.currentClubId) return record;
  const rng = new DeterministicRng(record.seed + prospect.ovr * 7 + record.players.length);
  const newPlayer: CareerPlayer = {
    id: `${record.currentClubId}_${prospect.id}`,
    clubId: record.currentClubId,
    nameEn: prospect.name,
    nameAr: prospect.name,
    nationality: 'ACD',
    age: prospect.age,
    heightCm: prospect.position === 'GK' ? 190 : 180,
    weightKg: 74,
    bodyBuild: prospect.position === 'GK' ? 'GK_BUILD' : 'LEAN',
    position: prospect.position,
    secondaryPositions: [],
    preferredFoot: prospect.preferredFoot,
    weakFootRating: 3,
    style: prospect.position === 'GK' ? 'OFFENSIVE_GK' : prospect.position === 'ST' ? 'GOAL_POACHER' : 'BOX_TO_BOX',
    ovr: prospect.ovr,
    potential: prospect.potential,
    marketValueM: Number(Math.max(1.2, (prospect.ovr - 42) * 0.25).toFixed(1)),
    attrs: buildAttrsForPosition(prospect.position, prospect.ovr, rng),
    skills: [],
    squadNumber: 30 + (record.players.filter((p) => p.clubId === record.currentClubId).length % 69),
    unit: 'FIRST_TEAM',
    role: 'PROSPECT',
    condition: {
      stamina: 96,
      matchFitness: 84,
      trainingFitness: 90,
      fatigue: 4,
      sharpness: 75,
      morale: 88,
      confidence: 80,
      form: 72,
      happiness: 90,
      tacticalFamiliarity: 65,
      roleSatisfaction: 92,
      injuryDaysLeft: 0,
      suspendedMatchesLeft: 0,
      yellowCardsAccum: 0,
    },
    personality: { professionalism: 76, ambition: 84, leadership: 52, temperament: 75, loyalty: 86 },
    contract: { weeklyWageK: 6, yearsRemaining: 4, expiringSoon: false },
    complaints: [],
    seasonStats: { appearances: 0, goals: 0, assists: 0, cleanSheets: 0, avgRating: 6.5 },
    scoutingKnowledgePct: 100,
  };

  return {
    ...record,
    players: [...record.players, newPlayer],
    newsInbox: [
      {
        id: `news_yp_${prospect.id}`,
        dateIso: record.currentDateIso,
        category: 'YOUTH' as const,
        headlineEn: `Promoted ${prospect.name} (${prospect.position}, ${prospect.ovr} OVR)`,
        headlineAr: `تصعيد الموهبة ${prospect.name} (${prospect.position}, ${prospect.ovr} OVR)`,
        bodyEn: `Academy graduate added to the first-team squad (POT ${prospect.potential}).`,
        bodyAr: `تم تصعيد لاعب الأكاديمية إلى الفريق الأول (إمكانية ${prospect.potential}).`,
        read: false,
      },
      ...record.newsInbox,
    ].slice(0, 30),
    updatedAt: Date.now(),
  };
}

export type CareerFacilityKey = 'trainingLevel' | 'youthAcademyLevel' | 'medicalLevel' | 'scoutingNetworkLevel';

export function upgradeCareerFacility(
  record: ManagerCareerRecord,
  key: CareerFacilityKey,
  costM: number,
): { ok: boolean; record: ManagerCareerRecord } {
  const club = record.clubs.find((c) => c.id === record.currentClubId);
  if (!club) return { ok: false, record };
  if (club.facilities[key] >= 5 || club.finances.balanceM < costM) return { ok: false, record };

  const updatedClubs = record.clubs.map((c) =>
    c.id === club.id
      ? {
          ...c,
          facilities: { ...c.facilities, [key]: c.facilities[key] + 1 },
          finances: { ...c.finances, balanceM: Number((c.finances.balanceM - costM).toFixed(1)) },
        }
      : c,
  );
  return {
    ok: true,
    record: {
      ...record,
      clubs: updatedClubs,
      updatedAt: Date.now(),
    },
  };
}

export type CareerTrainingFocus = 'ATTACKING' | 'DEFENDING' | 'FITNESS' | 'POSSESSION' | 'YOUTH_DEV';

export function runCareerWeeklyTraining(
  record: ManagerCareerRecord,
  focus: CareerTrainingFocus,
): { record: ManagerCareerRecord; upgradedCount: number } {
  const club = record.clubs.find((c) => c.id === record.currentClubId);
  if (!club) return { record, upgradedCount: 0 };

  const trainingLevel = club.facilities.trainingLevel;
  const rng = new DeterministicRng(record.seed + record.careerStats.matchesManaged * 31 + Date.now() % 1000);
  let upgradedCount = 0;

  const updatedPlayers = record.players.map((p) => {
    if (p.clubId !== club.id) return p;
    const sharpnessBoost = 4 + trainingLevel;
    const fitnessDelta = focus === 'FITNESS' ? 8 : -2;
    const nextCond = {
      ...p.condition,
      sharpness: clamp(p.condition.sharpness + sharpnessBoost, 40, 100),
      matchFitness: clamp(p.condition.matchFitness + fitnessDelta, 50, 100),
      morale: clamp(p.condition.morale + (focus === 'YOUTH_DEV' && p.age <= 22 ? 6 : 2), 30, 100),
      trainingFitness: clamp(p.condition.trainingFitness + 5, 45, 100),
    };

    let nextOvr = p.ovr;
    const attrs = { ...p.attrs };
    const isYoung = p.age <= 24;
    const growChance =
      (focus === 'YOUTH_DEV' && isYoung ? 0.55 : isYoung ? 0.25 : 0.08) + trainingLevel * 0.06;

    if (p.ovr < p.potential && rng.chance(Math.min(0.85, growChance))) {
      nextOvr = p.ovr + 1;
      upgradedCount += 1;
      if (focus === 'ATTACKING') {
        attrs.sho = clamp(attrs.sho + 2, 35, 99);
        attrs.pos = clamp(attrs.pos + 1, 35, 99);
      } else if (focus === 'DEFENDING') {
        attrs.def = clamp(attrs.def + 2, 35, 99);
        attrs.phy = clamp(attrs.phy + 1, 35, 99);
      } else if (focus === 'FITNESS') {
        attrs.pac = clamp(attrs.pac + 1, 35, 99);
        attrs.sta = clamp(attrs.sta + 2, 35, 99);
      } else if (focus === 'POSSESSION') {
        attrs.pas = clamp(attrs.pas + 2, 35, 99);
        attrs.dri = clamp(attrs.dri + 1, 35, 99);
      } else {
        attrs.acc = clamp(attrs.acc + 1, 35, 99);
        attrs.dri = clamp(attrs.dri + 1, 35, 99);
        attrs.pas = clamp(attrs.pas + 1, 35, 99);
      }
    }

    return {
      ...p,
      ovr: nextOvr,
      attrs,
      marketValueM:
        nextOvr > p.ovr ? Number((p.marketValueM * 1.07).toFixed(1)) : p.marketValueM,
      condition: nextCond,
    };
  });

  const labelMap: Record<CareerTrainingFocus, { ar: string; en: string }> = {
    ATTACKING: { ar: 'التدريب الهجومي والإنهاء', en: 'Attacking & Finishing' },
    DEFENDING: { ar: 'التنظيم الدفاعي والضغط', en: 'Defending & Pressing' },
    FITNESS: { ar: 'اللياقة البدنية والاستشفاء', en: 'Fitness & Recovery' },
    POSSESSION: { ar: 'الاستحواذ والتمرير السريع', en: 'Possession & Passing' },
    YOUTH_DEV: { ar: 'تطوير المواهب الشابة', en: 'Youth Development' },
  };

  return {
    upgradedCount,
    record: {
      ...record,
      players: updatedPlayers,
      newsInbox: [
        {
          id: `news_tr_sess_${Date.now()}`,
          dateIso: record.currentDateIso,
          category: 'BOARD' as const,
          headlineEn: `Training: ${labelMap[focus].en} (${upgradedCount} +1 OVR)`,
          headlineAr: `حصة تدريب: ${labelMap[focus].ar} (${upgradedCount} تطور +1)`,
          bodyEn:
            upgradedCount > 0
              ? `${upgradedCount} player(s) gained +1 OVR and squad sharpness increased.`
              : 'Squad sharpness and match readiness improved.',
          bodyAr:
            upgradedCount > 0
              ? `تطور ${upgradedCount} لاعب (+1 OVR) وارتفعت جاهزية الفريق.`
              : 'ارتفعت حدة الأداء وجاهزية اللاعبين للمباراة القادمة.',
          read: false,
        },
        ...record.newsInbox,
      ].slice(0, 30),
      updatedAt: Date.now(),
    },
  };
}

export function renewCareerPlayerContract(
  record: ManagerCareerRecord,
  playerId: string,
  extraYears: number,
  newWageK: number,
): { ok: boolean; reason?: string; record: ManagerCareerRecord } {
  const club = record.clubs.find((c) => c.id === record.currentClubId);
  const player = record.players.find((p) => p.id === playerId && p.clubId === record.currentClubId);
  if (!club || !player) return { ok: false, reason: 'not_found', record };

  const wageDelta = newWageK - player.contract.weeklyWageK;
  const freeWage = club.finances.wageBudgetK - club.finances.committedWagesK;
  if (wageDelta > freeWage) return { ok: false, reason: 'insufficient_wage_budget', record };

  const updatedPlayers = record.players.map((p) =>
    p.id === playerId
      ? {
          ...p,
          contract: {
            ...p.contract,
            weeklyWageK: Math.max(4, Math.round(newWageK)),
            yearsRemaining: Math.min(5, p.contract.yearsRemaining + extraYears),
            expiringSoon: false,
          },
          condition: {
            ...p.condition,
            morale: clamp(p.condition.morale + 10, 0, 100),
            happiness: clamp(p.condition.happiness + 12, 0, 100),
          },
        }
      : p,
  );

  const updatedClubs = record.clubs.map((c) =>
    c.id === club.id
      ? {
          ...c,
          finances: {
            ...c.finances,
            committedWagesK: Math.max(0, c.finances.committedWagesK + wageDelta),
          },
        }
      : c,
  );

  return {
    ok: true,
    record: {
      ...record,
      clubs: updatedClubs,
      players: updatedPlayers,
      newsInbox: [
        {
          id: `news_renew_${playerId}_${Date.now()}`,
          dateIso: record.currentDateIso,
          category: 'TRANSFER' as const,
          headlineEn: `Contract Renewed: ${player.nameEn}`,
          headlineAr: `تجديد عقد: ${player.nameAr}`,
          bodyEn: `Signed extension until +${extraYears}yr at €${Math.round(newWageK)}K/wk.`,
          bodyAr: `تم تمديد العقد لمدة ${extraYears} سنوات براتب €${Math.round(newWageK)}K أسبوعياً.`,
          read: false,
        },
        ...record.newsInbox,
      ].slice(0, 30),
      updatedAt: Date.now(),
    },
  };
}

export function advanceCareerToNextSeason(record: ManagerCareerRecord): ManagerCareerRecord {
  const club = record.clubs.find((c) => c.id === record.currentClubId);
  const standings = getSortedStandings(record);
  const myRowIdx = club ? standings.findIndex((r) => r.clubId === club.id) : -1;
  const myRow = myRowIdx >= 0 ? standings[myRowIdx] : null;
  const leaguePos = myRowIdx >= 0 ? myRowIdx + 1 : standings.length;
  const isChampion = leaguePos === 1;
  const nextSeason = record.season + 1;
  const prizeMoneyM = Math.max(6, Math.round((standings.length - leaguePos + 1) * 5.5 + (isChampion ? 18 : 0)));

  const newTrophies = [...record.trophies];
  const seasonTrophies: string[] = [];
  if (isChampion && club) {
    const label = `S${record.season} League Champion (${club.nameEn})`;
    newTrophies.push(label);
    seasonTrophies.push(label);
  }

  const historyEntry = club && myRow
    ? {
        season: record.season,
        clubId: club.id,
        clubNameEn: club.nameEn,
        clubNameAr: club.nameAr,
        leaguePosition: leaguePos,
        played: myRow.played,
        won: myRow.won,
        drawn: myRow.drawn,
        lost: myRow.lost,
        goalsFor: myRow.goalsFor,
        goalsAgainst: myRow.goalsAgainst,
        points: myRow.points,
        trophies: seasonTrophies,
        boardConfidenceEnd: record.boardConfidence,
      }
    : null;

  // Age all players +1yr, grow youngsters, gentle decline for veterans 31+
  const updatedPlayers = record.players.map((p) => {
    const nextAge = p.age + 1;
    let delta = 0;
    if (nextAge <= 23 && p.ovr < p.potential) delta = 2;
    else if (nextAge <= 26 && p.ovr < p.potential) delta = 1;
    else if (nextAge >= 32) delta = -1;
    const nextOvr = clamp(p.ovr + delta, 48, 96);
    const nextYears = Math.max(1, p.contract.yearsRemaining - 1);
    return {
      ...p,
      age: nextAge,
      ovr: nextOvr,
      contract: {
        ...p.contract,
        yearsRemaining: nextYears,
        expiringSoon: nextYears <= 1,
      },
      condition: {
        ...p.condition,
        matchFitness: 92,
        stamina: 95,
        fatigue: 5,
        morale: isChampion ? 92 : 76,
      },
      seasonStats: { appearances: 0, goals: 0, assists: 0, cleanSheets: 0, avgRating: 6.5 },
    };
  });

  const lg = record.competitions[0];
  const newStartDate = `${2025 + nextSeason}-08-15`;
  const weathers: CareerFixture['weather'][] = ['DAY', 'NIGHT', 'SUNSET', 'DAY', 'RAIN', 'NIGHT'];
  const rawFixtures = lg ? generateRoundRobinFixtures(lg.clubIds) : [];
  const nextFixtures: CareerFixture[] = rawFixtures.map((fx, i) => ({
    id: `s${nextSeason}_${fx.id}`,
    competitionId: lg?.id ?? 'lg_premier',
    season: nextSeason,
    matchday: fx.round,
    dateIso: addDaysIso(newStartDate, (fx.round - 1) * 7),
    homeClubId: fx.homeClubId,
    awayClubId: fx.awayClubId,
    weather: weathers[(fx.round + i) % weathers.length],
    postponed: false,
    played: false,
  }));

  const updatedClubs = record.clubs.map((c) =>
    c.id === club?.id
      ? {
          ...c,
          finances: {
            ...c.finances,
            balanceM: Number((c.finances.balanceM + prizeMoneyM).toFixed(1)),
            transferBudgetM: Number((c.finances.transferBudgetM + Math.round(prizeMoneyM * 0.72)).toFixed(1)),
          },
        }
      : c,
  );

  const resetStandings: LeagueStandingRow[] = (lg?.clubIds ?? []).map((id) => ({
    clubId: id,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDifference: 0,
    points: 0,
    form: [],
  }));

  return {
    ...record,
    season: nextSeason,
    currentDateIso: newStartDate,
    clubs: updatedClubs,
    players: updatedPlayers,
    fixtures: nextFixtures,
    competitions: lg
      ? [{ ...lg, standings: resetStandings }, ...record.competitions.slice(1)]
      : record.competitions,
    trophies: newTrophies,
    history: historyEntry ? [historyEntry, ...record.history] : record.history,
    boardConfidence: clamp(isChampion ? 92 : 74, 40, 100),
    newsInbox: [
      {
        id: `news_s${nextSeason}_start`,
        dateIso: newStartDate,
        category: 'BOARD' as const,
        headlineEn: `Season ${nextSeason} Begins! Prize Money: €${prizeMoneyM}M`,
        headlineAr: `انطلاق الموسم ${nextSeason}! جائزة الموسم: €${prizeMoneyM}M`,
        bodyEn: isChampion
          ? `Champions! €${prizeMoneyM}M added after lifting the league title.`
          : `Finished #${leaguePos}. €${prizeMoneyM}M added to rebuild for Season ${nextSeason}.`,
        bodyAr: isChampion
          ? `أبطال الدوري! تم إضافة €${prizeMoneyM}M بعد التتويج باللقب.`
          : `أنهيت الموسم في المركز #${leaguePos}. تم إضافة €${prizeMoneyM}M للاستعداد للموسم ${nextSeason}.`,
        read: false,
      },
      ...record.newsInbox,
    ].slice(0, 30),
    updatedAt: Date.now(),
  };
}
