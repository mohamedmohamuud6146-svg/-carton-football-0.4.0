import { DeterministicRng } from '../../game/simulation/SimulationRng';

export interface SimClubState {
  id: string;
  name: string;
  reputation: number; // 0.1..1.0
  morale: number; // 0.1..1.0
  transferBudget: number;
  weeklyWageBudget: number;
  stadiumLevel: number;
  academyLevel: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

export interface SimFixture {
  id: string;
  round: number;
  homeClubId: string;
  awayClubId: string;
  played: boolean;
  homeGoals: number;
  awayGoals: number;
}

export interface SimTransferOffer {
  playerId: string;
  fromClubId: string;
  toClubId: string;
  fee: number;
  weeklyWage: number;
  contractYears: number;
}

export interface ScoutedYouthProspect {
  id: string;
  name: string;
  position: 'GK' | 'CB' | 'CM' | 'RW' | 'LW' | 'ST';
  age: number;
  ovr: number;
  potential: number;
  preferredFoot: 'R' | 'L';
}

const YOUTH_NAMES = ['Tariq', 'Ziad', 'Youssef', 'Omar', 'Mateo', 'Lucas', 'Karim', 'Nabil', 'Sami', 'Rayan'];
const YOUTH_POSITIONS: ScoutedYouthProspect['position'][] = ['GK', 'CB', 'CM', 'RW', 'LW', 'ST'];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function generateRoundRobinFixtures(clubIds: readonly string[]): SimFixture[] {
  if (clubIds.length < 2) return [];
  const ids = [...clubIds];
  if (ids.length % 2 === 1) ids.push('__BYE__');

  const n = ids.length;
  const rounds = n - 1;
  const fixtures: SimFixture[] = [];

  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < n / 2; i++) {
      const home = ids[i];
      const away = ids[n - 1 - i];
      if (home !== '__BYE__' && away !== '__BYE__') {
        fixtures.push({
          id: `r${r + 1}_${home}_${away}`,
          round: r + 1,
          homeClubId: home,
          awayClubId: away,
          played: false,
          homeGoals: 0,
          awayGoals: 0,
        });
      }
    }
    const last = ids.pop()!;
    ids.splice(1, 0, last);
  }

  return fixtures;
}

export function simulateLeagueRound(
  clubs: SimClubState[],
  fixtures: SimFixture[],
  round: number,
  seed: number,
): { playedCount: number; updatedClubs: SimClubState[]; updatedFixtures: SimFixture[] } {
  const rng = new DeterministicRng(seed + round * 97);
  const clubMap = new Map(clubs.map((c) => [c.id, { ...c }]));
  const updatedFixtures = fixtures.map((f) => ({ ...f }));
  let playedCount = 0;

  for (const fx of updatedFixtures) {
    if (fx.played || fx.round !== round) continue;
    const home = clubMap.get(fx.homeClubId);
    const away = clubMap.get(fx.awayClubId);
    if (!home || !away) continue;

    const homePow = 1.25 + home.reputation * 1.4 + home.morale * 0.45 + 0.25;
    const awayPow = 1.05 + away.reputation * 1.3 + away.morale * 0.45;
    fx.homeGoals = Math.max(0, Math.round(rng.range(0, homePow)));
    fx.awayGoals = Math.max(0, Math.round(rng.range(0, awayPow)));
    fx.played = true;

    home.played += 1;
    away.played += 1;
    home.goalsFor += fx.homeGoals;
    home.goalsAgainst += fx.awayGoals;
    away.goalsFor += fx.awayGoals;
    away.goalsAgainst += fx.homeGoals;

    if (fx.homeGoals > fx.awayGoals) {
      home.won += 1;
      home.points += 3;
      away.lost += 1;
      home.morale = clamp(home.morale + 0.04, 0.1, 1);
      away.morale = clamp(away.morale - 0.03, 0.1, 1);
    } else if (fx.awayGoals > fx.homeGoals) {
      away.won += 1;
      away.points += 3;
      home.lost += 1;
      away.morale = clamp(away.morale + 0.05, 0.1, 1);
      home.morale = clamp(home.morale - 0.04, 0.1, 1);
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += 1;
      away.points += 1;
    }
    playedCount += 1;
  }

  return {
    playedCount,
    updatedClubs: Array.from(clubMap.values()),
    updatedFixtures,
  };
}

export function sortLeagueStandings(clubs: readonly SimClubState[]): SimClubState[] {
  return [...clubs].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.goalsFor - a.goalsAgainst;
    const gdB = b.goalsFor - b.goalsAgainst;
    if (gdB !== gdA) return gdB - gdA;
    return b.goalsFor - a.goalsFor;
  });
}

export function executeTransferOffer(
  clubs: readonly SimClubState[],
  offer: SimTransferOffer,
): { accepted: boolean; reason: string; updatedClubs: SimClubState[] } {
  const copy = clubs.map((c) => ({ ...c }));
  const buyer = copy.find((c) => c.id === offer.toClubId);
  const seller = copy.find((c) => c.id === offer.fromClubId);

  if (!buyer || !seller) return { accepted: false, reason: 'invalid_club', updatedClubs: copy };
  if (offer.fee < 0 || offer.weeklyWage < 0) return { accepted: false, reason: 'negative_terms', updatedClubs: copy };
  if (buyer.transferBudget < offer.fee) return { accepted: false, reason: 'insufficient_transfer_budget', updatedClubs: copy };
  if (buyer.weeklyWageBudget < offer.weeklyWage) return { accepted: false, reason: 'insufficient_wage_budget', updatedClubs: copy };

  buyer.transferBudget -= offer.fee;
  buyer.weeklyWageBudget -= offer.weeklyWage;
  seller.transferBudget += offer.fee;
  return { accepted: true, reason: 'completed', updatedClubs: copy };
}

export function scoutYouthAcademy(academyLevel: number, count: number, seed: number): ScoutedYouthProspect[] {
  const rng = new DeterministicRng(seed);
  const lvl = clamp(academyLevel, 1, 5);
  const list: ScoutedYouthProspect[] = [];
  for (let i = 0; i < count; i++) {
    const baseOvr = Math.round(rng.range(52 + lvl * 2, 64 + lvl * 3));
    const potBonus = Math.round(rng.range(10 + lvl * 2, 24 + lvl * 2));
    list.push({
      id: `youth_${seed}_${i}`,
      name: YOUTH_NAMES[rng.int(0, YOUTH_NAMES.length - 1)],
      position: YOUTH_POSITIONS[rng.int(0, YOUTH_POSITIONS.length - 1)],
      age: rng.int(16, 18),
      ovr: clamp(baseOvr, 48, 82),
      potential: clamp(baseOvr + potBonus, 70, 96),
      preferredFoot: rng.chance(0.75) ? 'R' : 'L',
    });
  }
  return list;
}
