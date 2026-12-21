import { PLAYER_DATABASE } from '../data/players';
import { REAL_TEAMS } from '../data/teams';
import type { DifficultyLevel, WeatherMode } from '../types/game';

export const MASTER_LEAGUE_STORAGE_KEY = 'propitch_master_league_v1';

export type MasterSponsorId = 'STEADY_MEDIA' | 'VICTORY_GEAR' | 'CROWN_APEX';
export type MasterDivision = 1 | 2;

export interface MasterSponsor {
  id: MasterSponsorId;
  nameAr: string;
  nameEn: string;
  signingBonusM: number;
  winBonusM: number;
  titleBonusM: number;
}

export const MASTER_SPONSORS: readonly MasterSponsor[] = [
  {
    id: 'STEADY_MEDIA',
    nameAr: 'شبكة أفق للبث',
    nameEn: 'Horizon Broadcast',
    signingBonusM: 18,
    winBonusM: 1.4,
    titleBonusM: 12,
  },
  {
    id: 'VICTORY_GEAR',
    nameAr: 'تايتان للمعدات الرياضية',
    nameEn: 'Titan Sport Gear',
    signingBonusM: 10,
    winBonusM: 2.6,
    titleBonusM: 16,
  },
  {
    id: 'CROWN_APEX',
    nameAr: 'تاج القمة للاستثمار',
    nameEn: 'Crown Apex Capital',
    signingBonusM: 6,
    winBonusM: 1.8,
    titleBonusM: 28,
  },
];

export interface MasterSquadMember {
  id: string;
  nameEn: string;
  nameAr: string;
  position: string;
  age: number;
  ovr: number;
  valueM: number;
  isHomegrown?: boolean;
}

export interface MasterStandingRow {
  clubId: string;
  nameEn: string;
  nameAr: string;
  ovr: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface MasterFixture {
  id: string;
  matchday: number;
  homeClubId: string;
  awayClubId: string;
  weather: WeatherMode;
  played: boolean;
  homeGoals?: number;
  awayGoals?: number;
}

export interface MasterLeagueRecord {
  id: string;
  schemaVersion: 1;
  createdAt: number;
  updatedAt: number;
  clubId: string;
  clubNameEn: string;
  clubNameAr: string;
  division: MasterDivision;
  season: number;
  matchday: number;
  budgetM: number;
  fanSupport: number; // 0..100
  sponsorId: MasterSponsorId;
  difficulty: DifficultyLevel;
  facilities: {
    youth: number; // 1..5
    scouting: number; // 1..5
    medical: number; // 1..5
  };
  titlesDiv1: number;
  titlesDiv2: number;
  squad: MasterSquadMember[];
  scoutTargets: MasterSquadMember[];
  standings: MasterStandingRow[];
  fixtures: MasterFixture[];
}

function buildDivClubs(userClubId: string, userNameEn: string, userNameAr: string, division: MasterDivision, squadOvr: number): MasterStandingRow[] {
  const sorted = [...REAL_TEAMS].sort((a, b) => a.ovr - b.ovr);
  const rivals =
    division === 2
      ? sorted.filter((t) => t.id !== userClubId).slice(0, 7)
      : sorted.filter((t) => t.id !== userClubId).slice(-7);

  return [
    {
      clubId: userClubId,
      nameEn: userNameEn,
      nameAr: userNameAr,
      ovr: squadOvr,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
    },
    ...rivals.map((t) => ({
      clubId: t.id,
      nameEn: t.name,
      nameAr: t.nameAr,
      ovr: division === 2 ? Math.min(82, t.ovr) : t.ovr,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
    })),
  ];
}

function buildMasterSchedule(clubIds: string[]): MasterFixture[] {
  const n = clubIds.length;
  const list = [...clubIds];
  const rounds = n - 1;
  const fixtures: MasterFixture[] = [];
  const weathers: WeatherMode[] = ['NIGHT', 'SUNSET', 'DAY', 'RAIN', 'NIGHT'];

  for (let leg = 0; leg < 2; leg++) {
    const rot = [...list];
    for (let r = 0; r < rounds; r++) {
      const md = leg * rounds + r + 1;
      for (let i = 0; i < n / 2; i++) {
        const a = rot[i];
        const b = rot[n - 1 - i];
        fixtures.push({
          id: `ml_fx_${md}_${i}`,
          matchday: md,
          homeClubId: leg === 0 ? a : b,
          awayClubId: leg === 0 ? b : a,
          weather: weathers[(md + i) % weathers.length],
          played: false,
        });
      }
      const last = rot.pop()!;
      rot.splice(1, 0, last);
    }
  }
  return fixtures;
}

function buildInitialSquad(startWithOriginals: boolean): MasterSquadMember[] {
  const base = PLAYER_DATABASE.slice(0, 14);
  return base.map((p, i) => {
    const ovr = startWithOriginals ? Math.max(69, Math.min(76, 70 + (i % 6))) : p.ovr;
    return {
      id: p.id,
      nameEn: startWithOriginals ? `${p.name.split(' ').slice(-1)[0]} (ML)` : p.name,
      nameAr: p.nameAr,
      position: p.position,
      age: 20 + (i % 9),
      ovr,
      valueM: Number(Math.max(2.5, (ovr - 62) * 1.4).toFixed(1)),
    };
  });
}

function buildScoutTargets(scoutingLevel: number, ownedIds: Set<string>): MasterSquadMember[] {
  const maxOvr = 79 + scoutingLevel * 4;
  return PLAYER_DATABASE.filter((p) => !ownedIds.has(p.id) && p.ovr <= maxOvr)
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 6)
    .map((p, i) => ({
      id: p.id,
      nameEn: p.name,
      nameAr: p.nameAr,
      position: p.position,
      age: 21 + (i % 7),
      ovr: p.ovr,
      valueM: Number(Math.max(4, (p.ovr - 63) * 1.85).toFixed(1)),
    }));
}

export function computeMasterSquadOvr(squad: MasterSquadMember[]): number {
  const top11 = [...squad].sort((a, b) => b.ovr - a.ovr).slice(0, 11);
  const sum = top11.reduce((acc, s) => acc + s.ovr, 0);
  return Math.round(sum / Math.max(1, top11.length));
}

export function createMasterLeague(input: {
  clubNameEn: string;
  clubNameAr: string;
  startMode: 'ORIGINALS_DIV2' | 'REAL_DIV1';
  realClubId?: string;
  sponsorId: MasterSponsorId;
  difficulty?: DifficultyLevel;
}): MasterLeagueRecord {
  const sponsor = MASTER_SPONSORS.find((s) => s.id === input.sponsorId) ?? MASTER_SPONSORS[0];
  const isOriginals = input.startMode === 'ORIGINALS_DIV2';
  const pickedReal = REAL_TEAMS.find((t) => t.id === input.realClubId) ?? REAL_TEAMS[0];
  const clubId = isOriginals ? 'ml_user_club' : pickedReal.id;
  const clubNameEn = isOriginals ? input.clubNameEn.trim() || 'Master United' : pickedReal.name;
  const clubNameAr = isOriginals ? input.clubNameAr.trim() || 'ماستر يونايتد' : pickedReal.nameAr;
  const division: MasterDivision = isOriginals ? 2 : 1;
  const squad = buildInitialSquad(isOriginals);
  const squadOvr = computeMasterSquadOvr(squad);
  const standings = buildDivClubs(clubId, clubNameEn, clubNameAr, division, squadOvr);
  const fixtures = buildMasterSchedule(standings.map((s) => s.clubId));

  return {
    id: `ml_${Date.now()}`,
    schemaVersion: 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    clubId,
    clubNameEn,
    clubNameAr,
    division,
    season: 1,
    matchday: 1,
    budgetM: Number(((isOriginals ? 28 : 55) + sponsor.signingBonusM).toFixed(1)),
    fanSupport: isOriginals ? 52 : 68,
    sponsorId: sponsor.id,
    difficulty: input.difficulty ?? 'NORMAL',
    facilities: { youth: 1, scouting: 1, medical: 1 },
    titlesDiv1: 0,
    titlesDiv2: 0,
    squad,
    scoutTargets: buildScoutTargets(1, new Set(squad.map((s) => s.id))),
    standings,
    fixtures,
  };
}

export function loadMasterLeague(): MasterLeagueRecord | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(MASTER_LEAGUE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MasterLeagueRecord;
    return parsed && parsed.schemaVersion === 1 && parsed.id ? parsed : null;
  } catch {
    return null;
  }
}

export function saveMasterLeague(record: MasterLeagueRecord): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(MASTER_LEAGUE_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // ignore quota errors
  }
}

export function clearMasterLeague(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(MASTER_LEAGUE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getNextMasterFixture(record: MasterLeagueRecord): MasterFixture | null {
  return (
    record.fixtures.find(
      (f) => !f.played && (f.homeClubId === record.clubId || f.awayClubId === record.clubId),
    ) ?? null
  );
}

export function getSortedMasterStandings(record: MasterLeagueRecord): MasterStandingRow[] {
  return [...record.standings].sort(
    (a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf,
  );
}

function applyMasterTableResult(
  rows: MasterStandingRow[],
  homeId: string,
  awayId: string,
  hg: number,
  ag: number,
): MasterStandingRow[] {
  return rows.map((row) => {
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

export function recordMasterLeagueMatch(
  record: MasterLeagueRecord,
  payload: { fixtureId: string; homeGoals: number; awayGoals: number },
): MasterLeagueRecord {
  const target = record.fixtures.find((f) => f.id === payload.fixtureId);
  if (!target || target.played) return record;

  const isUserHome = target.homeClubId === record.clubId;
  const userGoals = isUserHome ? payload.homeGoals : payload.awayGoals;
  const oppGoals = isUserHome ? payload.awayGoals : payload.homeGoals;
  const won = userGoals > oppGoals;
  const draw = userGoals === oppGoals;

  const sponsor = MASTER_SPONSORS.find((s) => s.id === record.sponsorId) ?? MASTER_SPONSORS[0];
  const matchCash = won ? sponsor.winBonusM + 0.6 : draw ? 0.5 : 0.2;
  const supportDelta = won ? 3 : draw ? 0 : -2;

  let nextStandings = applyMasterTableResult(
    record.standings,
    target.homeClubId,
    target.awayClubId,
    payload.homeGoals,
    payload.awayGoals,
  );

  const nextFixtures = record.fixtures.map((f) => {
    if (f.id === target.id) {
      return { ...f, played: true, homeGoals: payload.homeGoals, awayGoals: payload.awayGoals };
    }
    if (!f.played && f.matchday === target.matchday) {
      const hRow = nextStandings.find((s) => s.clubId === f.homeClubId);
      const aRow = nextStandings.find((s) => s.clubId === f.awayClubId);
      const diff = ((hRow?.ovr ?? 76) - (aRow?.ovr ?? 76)) * 0.04;
      const hg = Math.max(0, Math.min(5, Math.round(1.2 + diff + (Math.random() - 0.35) * 2)));
      const ag = Math.max(0, Math.min(5, Math.round(1.0 - diff + (Math.random() - 0.35) * 2)));
      nextStandings = applyMasterTableResult(nextStandings, f.homeClubId, f.awayClubId, hg, ag);
      return { ...f, played: true, homeGoals: hg, awayGoals: ag };
    }
    return f;
  });

  // Slight organic player growth per played round based on Youth + Medical facilities
  const growthBoost = record.facilities.medical * 0.06;
  const nextSquad = record.squad.map((m, i) =>
    m.age <= 24 && Math.random() < 0.14 + growthBoost && i % 2 === target.matchday % 2
      ? { ...m, ovr: Math.min(96, m.ovr + 1) }
      : m,
  );

  return {
    ...record,
    updatedAt: Date.now(),
    matchday: target.matchday + 1,
    budgetM: Number((record.budgetM + matchCash).toFixed(1)),
    fanSupport: Math.max(10, Math.min(100, record.fanSupport + supportDelta)),
    squad: nextSquad,
    standings: nextStandings,
    fixtures: nextFixtures,
  };
}

export function simulateNextMasterMatch(record: MasterLeagueRecord): MasterLeagueRecord {
  const fx = getNextMasterFixture(record);
  if (!fx) return record;
  const hRow = record.standings.find((s) => s.clubId === fx.homeClubId);
  const aRow = record.standings.find((s) => s.clubId === fx.awayClubId);
  const diff = ((hRow?.ovr ?? 76) - (aRow?.ovr ?? 76)) * 0.045;
  const homeGoals = Math.max(0, Math.min(5, Math.round(1.3 + diff + (Math.random() - 0.35) * 2)));
  const awayGoals = Math.max(0, Math.min(5, Math.round(1.0 - diff + (Math.random() - 0.35) * 2)));
  return recordMasterLeagueMatch(record, { fixtureId: fx.id, homeGoals, awayGoals });
}

export function signMasterScoutTarget(record: MasterLeagueRecord, playerId: string): MasterLeagueRecord {
  const target = record.scoutTargets.find((t) => t.id === playerId);
  if (!target || record.budgetM < target.valueM) return record;
  const nextSquad = [target, ...record.squad];
  const squadOvr = computeMasterSquadOvr(nextSquad);
  const ownedIds = new Set(nextSquad.map((s) => s.id));
  return {
    ...record,
    updatedAt: Date.now(),
    budgetM: Number((record.budgetM - target.valueM).toFixed(1)),
    squad: nextSquad,
    scoutTargets: buildScoutTargets(record.facilities.scouting, ownedIds),
    standings: record.standings.map((r) => (r.clubId === record.clubId ? { ...r, ovr: squadOvr } : r)),
  };
}

export function upgradeMasterFacility(
  record: MasterLeagueRecord,
  key: 'youth' | 'scouting' | 'medical',
): MasterLeagueRecord {
  const cur = record.facilities[key];
  const cost = cur * 8;
  if (cur >= 5 || record.budgetM < cost) return record;
  const nextFacilities = { ...record.facilities, [key]: cur + 1 };
  const ownedIds = new Set(record.squad.map((s) => s.id));
  return {
    ...record,
    updatedAt: Date.now(),
    budgetM: Number((record.budgetM - cost).toFixed(1)),
    facilities: nextFacilities,
    scoutTargets: buildScoutTargets(nextFacilities.scouting, ownedIds),
  };
}

export function advanceMasterLeagueSeason(record: MasterLeagueRecord): MasterLeagueRecord {
  const sorted = getSortedMasterStandings(record);
  const userRank = sorted.findIndex((s) => s.clubId === record.clubId) + 1;
  const sponsor = MASTER_SPONSORS.find((s) => s.id === record.sponsorId) ?? MASTER_SPONSORS[0];

  let nextDivision: MasterDivision = record.division;
  let titlesDiv1 = record.titlesDiv1;
  let titlesDiv2 = record.titlesDiv2;
  let titleCash = 5;

  if (record.division === 2 && userRank <= 2) {
    nextDivision = 1;
    if (userRank === 1) {
      titlesDiv2 += 1;
      titleCash = sponsor.titleBonusM * 0.7;
    }
  } else if (record.division === 1) {
    if (userRank === 1) {
      titlesDiv1 += 1;
      titleCash = sponsor.titleBonusM;
    } else if (userRank === sorted.length) {
      nextDivision = 2;
    }
  }

  const squadOvr = computeMasterSquadOvr(record.squad);
  const standings = buildDivClubs(record.clubId, record.clubNameEn, record.clubNameAr, nextDivision, squadOvr);
  const fixtures = buildMasterSchedule(standings.map((s) => s.clubId));

  return {
    ...record,
    updatedAt: Date.now(),
    division: nextDivision,
    season: record.season + 1,
    matchday: 1,
    budgetM: Number((record.budgetM + titleCash + sponsor.signingBonusM * 0.5).toFixed(1)),
    titlesDiv1,
    titlesDiv2,
    standings,
    fixtures,
  };
}
