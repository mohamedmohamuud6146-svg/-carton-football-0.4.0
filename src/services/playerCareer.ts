import { REAL_TEAMS } from '../data/teams';
import type { DifficultyLevel, Position, WeatherMode } from '../types/game';

export const PLAYER_CAREER_STORAGE_KEY = 'propitch_player_career_v1';

export type PlayerCareerAttrKey = 'pac' | 'sho' | 'pas' | 'dri' | 'def' | 'phy';
export type PlayerCareerFocus = 'FINISHING' | 'PLAYMAKING' | 'FITNESS' | 'DEFENSE';

export interface PlayerCareerOffer {
  id: string;
  clubId: string;
  clubNameEn: string;
  clubNameAr: string;
  weeklyWageK: number;
  roleLabelEn: string;
  roleLabelAr: string;
  minOvr: number;
}

export interface PlayerCareerFixture {
  id: string;
  matchday: number;
  homeClubId: string;
  awayClubId: string;
  weather: WeatherMode;
  played: boolean;
  homeGoals?: number;
  awayGoals?: number;
  playerGoals?: number;
  playerAssists?: number;
  rating?: number;
}

export interface PlayerCareerStanding {
  clubId: string;
  nameEn: string;
  nameAr: string;
  primary: string;
  secondary: string;
  ovr: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface PlayerCareerMatchLog {
  matchId: string;
  matchday: number;
  opponentEn: string;
  opponentAr: string;
  scoreLabel: string;
  playerGoals: number;
  playerAssists: number;
  rating: number;
  xpEarned: number;
  played3D: boolean;
}

export interface PlayerCareerRecord {
  id: string;
  schemaVersion: 1;
  createdAt: number;
  updatedAt: number;
  playerNameEn: string;
  playerNameAr: string;
  nationality: string;
  position: Exclude<Position, 'GK'>;
  preferredFoot: 'RIGHT' | 'LEFT';
  heightCm: number;
  shirtNumber: number;
  age: number;
  clubId: string;
  clubNameEn: string;
  clubNameAr: string;
  clubPrimary: string;
  clubSecondary: string;
  season: number;
  matchday: number;
  difficulty: DifficultyLevel;
  weeklyWageK: number;
  marketValueM: number;
  ovr: number;
  level: number;
  xp: number;
  xpToNextLevel: number;
  skillPoints: number;
  trainingLeftThisRound: boolean;
  attributes: Record<PlayerCareerAttrKey, number>;
  seasonStats: {
    appearances: number;
    goals: number;
    assists: number;
    motmAwards: number;
    ratingSum: number;
  };
  careerStats: {
    appearances: number;
    goals: number;
    assists: number;
    trophies: number;
    goldenBoots: number;
  };
  standings: PlayerCareerStanding[];
  fixtures: PlayerCareerFixture[];
  transferOffers: PlayerCareerOffer[];
  matchHistory: PlayerCareerMatchLog[];
}

const POSITION_WEIGHTS: Record<Exclude<Position, 'GK'>, Record<PlayerCareerAttrKey, number>> = {
  ST: { pac: 0.2, sho: 0.34, pas: 0.1, dri: 0.22, def: 0.02, phy: 0.12 },
  LW: { pac: 0.28, sho: 0.2, pas: 0.16, dri: 0.28, def: 0.02, phy: 0.06 },
  RW: { pac: 0.28, sho: 0.2, pas: 0.16, dri: 0.28, def: 0.02, phy: 0.06 },
  CAM: { pac: 0.14, sho: 0.2, pas: 0.3, dri: 0.28, def: 0.03, phy: 0.05 },
  CM: { pac: 0.12, sho: 0.14, pas: 0.28, dri: 0.22, def: 0.12, phy: 0.12 },
  CDM: { pac: 0.1, sho: 0.08, pas: 0.22, dri: 0.14, def: 0.28, phy: 0.18 },
  LB: { pac: 0.22, sho: 0.05, pas: 0.18, dri: 0.15, def: 0.26, phy: 0.14 },
  RB: { pac: 0.22, sho: 0.05, pas: 0.18, dri: 0.15, def: 0.26, phy: 0.14 },
  CB: { pac: 0.12, sho: 0.04, pas: 0.1, dri: 0.08, def: 0.38, phy: 0.28 },
};

const BASE_ATTRS_BY_POS: Record<Exclude<Position, 'GK'>, Record<PlayerCareerAttrKey, number>> = {
  ST: { pac: 75, sho: 76, pas: 64, dri: 73, def: 36, phy: 70 },
  LW: { pac: 79, sho: 70, pas: 69, dri: 77, def: 38, phy: 63 },
  RW: { pac: 79, sho: 70, pas: 69, dri: 77, def: 38, phy: 63 },
  CAM: { pac: 71, sho: 71, pas: 77, dri: 76, def: 46, phy: 62 },
  CM: { pac: 69, sho: 67, pas: 76, dri: 73, def: 66, phy: 70 },
  CDM: { pac: 66, sho: 60, pas: 73, dri: 68, def: 75, phy: 75 },
  LB: { pac: 76, sho: 55, pas: 70, dri: 69, def: 73, phy: 70 },
  RB: { pac: 76, sho: 55, pas: 70, dri: 69, def: 73, phy: 70 },
  CB: { pac: 66, sho: 46, pas: 62, dri: 58, def: 78, phy: 78 },
};

export function computePlayerCareerOvr(
  attrs: Record<PlayerCareerAttrKey, number>,
  position: Exclude<Position, 'GK'>,
): number {
  const w = POSITION_WEIGHTS[position] ?? POSITION_WEIGHTS.ST;
  const raw =
    attrs.pac * w.pac +
    attrs.sho * w.sho +
    attrs.pas * w.pas +
    attrs.dri * w.dri +
    attrs.def * w.def +
    attrs.phy * w.phy;
  return Math.max(55, Math.min(99, Math.round(raw)));
}

function computeMarketValueM(ovr: number, age: number): number {
  const base = Math.max(0.8, Math.pow(Math.max(1, ovr - 58), 1.48) * 0.35);
  const ageMult = age <= 24 ? 1.25 : age <= 29 ? 1.0 : 0.72;
  return Number((base * ageMult).toFixed(1));
}

function buildLeagueSchedule(clubIds: string[]): PlayerCareerFixture[] {
  const n = clubIds.length;
  const list = [...clubIds];
  const rounds = n - 1;
  const fixtures: PlayerCareerFixture[] = [];
  const weathers: WeatherMode[] = ['NIGHT', 'DAY', 'SUNSET', 'NIGHT', 'RAIN'];

  for (let leg = 0; leg < 2; leg++) {
    const rotating = [...list];
    for (let r = 0; r < rounds; r++) {
      const md = leg * rounds + r + 1;
      for (let i = 0; i < n / 2; i++) {
        const a = rotating[i];
        const b = rotating[n - 1 - i];
        const home = leg === 0 ? a : b;
        const away = leg === 0 ? b : a;
        fixtures.push({
          id: `pc_fx_${md}_${i}`,
          matchday: md,
          homeClubId: home,
          awayClubId: away,
          weather: weathers[(md + i) % weathers.length],
          played: false,
        });
      }
      const last = rotating.pop()!;
      rotating.splice(1, 0, last);
    }
  }
  return fixtures;
}

function buildStandingsForClub(userClubId: string): PlayerCareerStanding[] {
  const selected = REAL_TEAMS.find((t) => t.id === userClubId) ?? REAL_TEAMS[0];
  const pool = REAL_TEAMS.filter((t) => t.id !== selected.id)
    .sort((a, b) => Math.abs(a.ovr - selected.ovr) - Math.abs(b.ovr - selected.ovr))
    .slice(0, 7);
  return [selected, ...pool].map((t) => ({
    clubId: t.id,
    nameEn: t.name,
    nameAr: t.nameAr,
    primary: t.primary,
    secondary: t.secondary,
    ovr: t.ovr,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    points: 0,
  }));
}

export function generateTransferOffers(ovr: number, currentClubId: string): PlayerCareerOffer[] {
  const eligible = REAL_TEAMS.filter(
    (t) => t.id !== currentClubId && t.ovr <= ovr + 12 && t.ovr >= Math.max(70, ovr - 5),
  )
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 3);

  return eligible.map((t, idx) => ({
    id: `offer_${t.id}_${ovr}_${idx}`,
    clubId: t.id,
    clubNameEn: t.name,
    clubNameAr: t.nameAr,
    weeklyWageK: Math.max(12, Math.round((ovr - 55) * 3.8 + t.ovr * 0.6)),
    roleLabelEn: t.ovr <= ovr ? 'Key First-Team Star' : 'Rotation Prospect',
    roleLabelAr: t.ovr <= ovr ? 'نجم أساسي بالفريق' : 'منافس على التشكيلة',
    minOvr: Math.max(66, t.ovr - 8),
  }));
}

export function createPlayerCareer(input: {
  playerNameEn: string;
  playerNameAr: string;
  nationality?: string;
  position: Exclude<Position, 'GK'>;
  preferredFoot?: 'RIGHT' | 'LEFT';
  heightCm?: number;
  shirtNumber?: number;
  starterClubId?: string;
  difficulty?: DifficultyLevel;
}): PlayerCareerRecord {
  const club = REAL_TEAMS.find((t) => t.id === input.starterClubId) ?? REAL_TEAMS[3] ?? REAL_TEAMS[0];
  const attrs = { ...(BASE_ATTRS_BY_POS[input.position] ?? BASE_ATTRS_BY_POS.ST) };
  const ovr = computePlayerCareerOvr(attrs, input.position);
  const standings = buildStandingsForClub(club.id);
  const fixtures = buildLeagueSchedule(standings.map((s) => s.clubId));

  return {
    id: `pc_${Date.now()}`,
    schemaVersion: 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    playerNameEn: input.playerNameEn.trim() || 'Adam Nabil',
    playerNameAr: input.playerNameAr.trim() || 'آدم نبيل',
    nationality: input.nationality ?? 'EGY',
    position: input.position,
    preferredFoot: input.preferredFoot ?? 'RIGHT',
    heightCm: input.heightCm ?? 179,
    shirtNumber: input.shirtNumber ?? 10,
    age: 19,
    clubId: club.id,
    clubNameEn: club.name,
    clubNameAr: club.nameAr,
    clubPrimary: club.primary,
    clubSecondary: club.secondary,
    season: 1,
    matchday: 1,
    difficulty: input.difficulty ?? 'NORMAL',
    weeklyWageK: 18,
    marketValueM: computeMarketValueM(ovr, 19),
    ovr,
    level: 1,
    xp: 0,
    xpToNextLevel: 240,
    skillPoints: 3,
    trainingLeftThisRound: true,
    attributes: attrs,
    seasonStats: {
      appearances: 0,
      goals: 0,
      assists: 0,
      motmAwards: 0,
      ratingSum: 0,
    },
    careerStats: {
      appearances: 0,
      goals: 0,
      assists: 0,
      trophies: 0,
      goldenBoots: 0,
    },
    standings,
    fixtures,
    transferOffers: generateTransferOffers(ovr, club.id),
    matchHistory: [],
  };
}

export function loadPlayerCareer(): PlayerCareerRecord | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(PLAYER_CAREER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlayerCareerRecord;
    return parsed && parsed.schemaVersion === 1 && parsed.id ? parsed : null;
  } catch {
    return null;
  }
}

export function savePlayerCareer(record: PlayerCareerRecord): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(PLAYER_CAREER_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage limits
  }
}

export function clearPlayerCareer(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(PLAYER_CAREER_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function spendPlayerSkillPoint(
  record: PlayerCareerRecord,
  attr: PlayerCareerAttrKey,
): PlayerCareerRecord {
  if (record.skillPoints <= 0 || record.attributes[attr] >= 99) return record;
  const nextAttrs = {
    ...record.attributes,
    [attr]: Math.min(99, record.attributes[attr] + 1),
  };
  const nextOvr = computePlayerCareerOvr(nextAttrs, record.position);
  return {
    ...record,
    updatedAt: Date.now(),
    skillPoints: record.skillPoints - 1,
    attributes: nextAttrs,
    ovr: nextOvr,
    marketValueM: computeMarketValueM(nextOvr, record.age),
  };
}

export function trainPlayerCareer(
  record: PlayerCareerRecord,
  focus: PlayerCareerFocus,
): PlayerCareerRecord {
  if (!record.trainingLeftThisRound) return record;
  const focusMap: Record<PlayerCareerFocus, PlayerCareerAttrKey> = {
    FINISHING: 'sho',
    PLAYMAKING: 'pas',
    FITNESS: 'pac',
    DEFENSE: 'def',
  };
  const targetAttr = focusMap[focus];
  let xp = record.xp + 135;
  let level = record.level;
  let xpToNext = record.xpToNextLevel;
  let sp = record.skillPoints;
  while (xp >= xpToNext) {
    xp -= xpToNext;
    level += 1;
    sp += 2;
    xpToNext = Math.round(xpToNext * 1.15);
  }
  const boosted = Math.min(99, record.attributes[targetAttr] + (Math.random() < 0.4 ? 1 : 0));
  const nextAttrs = { ...record.attributes, [targetAttr]: boosted };
  const nextOvr = computePlayerCareerOvr(nextAttrs, record.position);
  return {
    ...record,
    updatedAt: Date.now(),
    xp,
    level,
    xpToNextLevel: xpToNext,
    skillPoints: sp,
    trainingLeftThisRound: false,
    attributes: nextAttrs,
    ovr: nextOvr,
    marketValueM: computeMarketValueM(nextOvr, record.age),
  };
}

export function getNextPlayerFixture(record: PlayerCareerRecord): PlayerCareerFixture | null {
  return (
    record.fixtures.find(
      (f) => !f.played && (f.homeClubId === record.clubId || f.awayClubId === record.clubId),
    ) ?? null
  );
}

export function getSortedPlayerStandings(record: PlayerCareerRecord): PlayerCareerStanding[] {
  return [...record.standings].sort(
    (a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf,
  );
}

function applyResultToTable(
  standings: PlayerCareerStanding[],
  homeId: string,
  awayId: string,
  hg: number,
  ag: number,
): PlayerCareerStanding[] {
  return standings.map((row) => {
    if (row.clubId !== homeId && row.clubId !== awayId) return row;
    const isHome = row.clubId === homeId;
    const gf = isHome ? hg : ag;
    const ga = isHome ? ag : hg;
    const won = gf > ga ? 1 : 0;
    const drawn = gf === ga ? 1 : 0;
    const lost = gf < ga ? 1 : 0;
    return {
      ...row,
      played: row.played + 1,
      won: row.won + won,
      drawn: row.drawn + drawn,
      lost: row.lost + lost,
      gf: row.gf + gf,
      ga: row.ga + ga,
      points: row.points + won * 3 + drawn,
    };
  });
}

export function recordPlayerCareerMatch(
  record: PlayerCareerRecord,
  payload: {
    fixtureId: string;
    homeGoals: number;
    awayGoals: number;
    playerGoals?: number;
    playerAssists?: number;
    rating?: number;
    played3D: boolean;
  },
): PlayerCareerRecord {
  const target = record.fixtures.find((f) => f.id === payload.fixtureId);
  if (!target || target.played) return record;

  const isUserHome = target.homeClubId === record.clubId;
  const userTeamGoals = isUserHome ? payload.homeGoals : payload.awayGoals;
  const oppTeamGoals = isUserHome ? payload.awayGoals : payload.homeGoals;
  const oppClubId = isUserHome ? target.awayClubId : target.homeClubId;
  const oppRow = record.standings.find((s) => s.clubId === oppClubId);

  const pGoals =
    payload.playerGoals !== undefined
      ? Math.min(userTeamGoals, Math.max(0, payload.playerGoals))
      : userTeamGoals > 0 && Math.random() < (record.position === 'ST' ? 0.72 : 0.45)
      ? 1 + (userTeamGoals >= 3 && Math.random() < 0.4 ? 1 : 0)
      : 0;
  const pAssists =
    payload.playerAssists !== undefined
      ? Math.max(0, payload.playerAssists)
      : userTeamGoals > pGoals && Math.random() < 0.48
      ? 1
      : 0;
  const rating = Number(
    (
      payload.rating ??
      Math.min(
        9.9,
        Math.max(
          5.8,
          6.4 +
            pGoals * 0.85 +
            pAssists * 0.55 +
            (userTeamGoals > oppTeamGoals ? 0.5 : userTeamGoals === oppTeamGoals ? 0.15 : -0.25),
        ),
      )
    ).toFixed(1),
  );

  let nextStandings = applyResultToTable(
    record.standings,
    target.homeClubId,
    target.awayClubId,
    payload.homeGoals,
    payload.awayGoals,
  );

  const roundFixtures = record.fixtures.map((f) => {
    if (f.id === target.id) {
      return {
        ...f,
        played: true,
        homeGoals: payload.homeGoals,
        awayGoals: payload.awayGoals,
        playerGoals: pGoals,
        playerAssists: pAssists,
        rating,
      };
    }
    if (!f.played && f.matchday === target.matchday) {
      const hRow = nextStandings.find((s) => s.clubId === f.homeClubId);
      const aRow = nextStandings.find((s) => s.clubId === f.awayClubId);
      const diff = ((hRow?.ovr ?? 78) - (aRow?.ovr ?? 78)) * 0.04;
      const hg = Math.max(0, Math.min(5, Math.round(1.2 + diff + (Math.random() - 0.35) * 2)));
      const ag = Math.max(0, Math.min(5, Math.round(1.0 - diff + (Math.random() - 0.35) * 2)));
      nextStandings = applyResultToTable(nextStandings, f.homeClubId, f.awayClubId, hg, ag);
      return { ...f, played: true, homeGoals: hg, awayGoals: ag };
    }
    return f;
  });

  const isMotm = rating >= 8.2;
  const xpGain = Math.round(90 + rating * 18 + pGoals * 35 + pAssists * 20 + (payload.played3D ? 45 : 0));
  let xp = record.xp + xpGain;
  let level = record.level;
  let xpToNext = record.xpToNextLevel;
  let skillPoints = record.skillPoints + (isMotm ? 1 : 0);
  while (xp >= xpToNext) {
    xp -= xpToNext;
    level += 1;
    skillPoints += 2;
    xpToNext = Math.round(xpToNext * 1.15);
  }

  const nextHistory: PlayerCareerMatchLog[] = [
    {
      matchId: target.id,
      matchday: target.matchday,
      opponentEn: oppRow?.nameEn ?? 'Opponent',
      opponentAr: oppRow?.nameAr ?? 'المنافس',
      scoreLabel: `${userTeamGoals} - ${oppTeamGoals}`,
      playerGoals: pGoals,
      playerAssists: pAssists,
      rating,
      xpEarned: xpGain,
      played3D: payload.played3D,
    },
    ...record.matchHistory,
  ].slice(0, 20);

  return {
    ...record,
    updatedAt: Date.now(),
    matchday: target.matchday + 1,
    level,
    xp,
    xpToNextLevel: xpToNext,
    skillPoints,
    trainingLeftThisRound: true,
    standings: nextStandings,
    fixtures: roundFixtures,
    transferOffers: generateTransferOffers(record.ovr, record.clubId),
    seasonStats: {
      appearances: record.seasonStats.appearances + 1,
      goals: record.seasonStats.goals + pGoals,
      assists: record.seasonStats.assists + pAssists,
      motmAwards: record.seasonStats.motmAwards + (isMotm ? 1 : 0),
      ratingSum: Number((record.seasonStats.ratingSum + rating).toFixed(1)),
    },
    careerStats: {
      ...record.careerStats,
      appearances: record.careerStats.appearances + 1,
      goals: record.careerStats.goals + pGoals,
      assists: record.careerStats.assists + pAssists,
    },
    matchHistory: nextHistory,
  };
}

export function simulateNextPlayerMatch(record: PlayerCareerRecord): PlayerCareerRecord {
  const fx = getNextPlayerFixture(record);
  if (!fx) return record;
  const hRow = record.standings.find((s) => s.clubId === fx.homeClubId);
  const aRow = record.standings.find((s) => s.clubId === fx.awayClubId);
  const userBonus = (record.ovr - 72) * 0.035;
  const hStr = (hRow?.ovr ?? 76) + (fx.homeClubId === record.clubId ? userBonus * 10 : 0);
  const aStr = (aRow?.ovr ?? 76) + (fx.awayClubId === record.clubId ? userBonus * 10 : 0);
  const diff = (hStr - aStr) * 0.04;
  const homeGoals = Math.max(0, Math.min(5, Math.round(1.3 + diff + (Math.random() - 0.35) * 2.1)));
  const awayGoals = Math.max(0, Math.min(5, Math.round(1.1 - diff + (Math.random() - 0.35) * 2.1)));
  return recordPlayerCareerMatch(record, {
    fixtureId: fx.id,
    homeGoals,
    awayGoals,
    played3D: false,
  });
}

export function acceptPlayerTransferOffer(
  record: PlayerCareerRecord,
  offerId: string,
): PlayerCareerRecord {
  const offer = record.transferOffers.find((o) => o.id === offerId);
  if (!offer || record.ovr < offer.minOvr) return record;
  const nextClub = REAL_TEAMS.find((t) => t.id === offer.clubId);
  if (!nextClub) return record;

  const standings = buildStandingsForClub(nextClub.id);
  const fixtures = buildLeagueSchedule(standings.map((s) => s.clubId));

  return {
    ...record,
    updatedAt: Date.now(),
    clubId: nextClub.id,
    clubNameEn: nextClub.name,
    clubNameAr: nextClub.nameAr,
    clubPrimary: nextClub.primary,
    clubSecondary: nextClub.secondary,
    weeklyWageK: offer.weeklyWageK,
    season: record.season + 1,
    matchday: 1,
    age: record.age + 1,
    trainingLeftThisRound: true,
    standings,
    fixtures,
    transferOffers: generateTransferOffers(record.ovr, nextClub.id),
    seasonStats: { appearances: 0, goals: 0, assists: 0, motmAwards: 0, ratingSum: 0 },
  };
}

export function advancePlayerCareerSeason(record: PlayerCareerRecord): PlayerCareerRecord {
  const sorted = getSortedPlayerStandings(record);
  const wonLeague = sorted[0]?.clubId === record.clubId ? 1 : 0;
  const wonBoot = record.seasonStats.goals >= 10 ? 1 : 0;
  const standings = buildStandingsForClub(record.clubId);
  const fixtures = buildLeagueSchedule(standings.map((s) => s.clubId));
  return {
    ...record,
    updatedAt: Date.now(),
    season: record.season + 1,
    matchday: 1,
    age: record.age + 1,
    trainingLeftThisRound: true,
    standings,
    fixtures,
    marketValueM: computeMarketValueM(record.ovr, record.age + 1),
    transferOffers: generateTransferOffers(record.ovr, record.clubId),
    careerStats: {
      ...record.careerStats,
      trophies: record.careerStats.trophies + wonLeague,
      goldenBoots: record.careerStats.goldenBoots + wonBoot,
    },
    seasonStats: { appearances: 0, goals: 0, assists: 0, motmAwards: 0, ratingSum: 0 },
  };
}
