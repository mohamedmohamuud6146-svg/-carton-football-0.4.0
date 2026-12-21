import { describe, expect, it } from 'vitest';
import {
  executeTransferOffer,
  generateRoundRobinFixtures,
  scoutYouthAcademy,
  simulateLeagueRound,
  sortLeagueStandings,
  type SimClubState,
} from '../../src/services/managerCareer/leagueSimulator';

function makeClubs(): SimClubState[] {
  return ['c1', 'c2', 'c3', 'c4'].map((id, i) => ({
    id,
    name: `Club ${i + 1}`,
    reputation: 0.55 + i * 0.1,
    morale: 0.75,
    transferBudget: 10_000_000,
    weeklyWageBudget: 200_000,
    stadiumLevel: 2,
    academyLevel: 2,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    points: 0,
  }));
}

describe('Manager Career Phase 2: League Sim, Transfers & Youth Scouting', () => {
  it('generates balanced round-robin fixtures and deterministically simulates full season', () => {
    const clubs = makeClubs();
    const fixtures = generateRoundRobinFixtures(clubs.map((c) => c.id));
    expect(fixtures).toHaveLength(6);

    const runSeason = () => {
      let c = clubs;
      let f = fixtures;
      for (let r = 1; r <= 3; r++) {
        const res = simulateLeagueRound(c, f, r, 2026);
        expect(res.playedCount).toBe(2);
        c = res.updatedClubs;
        f = res.updatedFixtures;
      }
      return sortLeagueStandings(c);
    };

    const t1 = runSeason();
    const t2 = runSeason();
    expect(t1.every((x) => x.played === 3)).toBe(true);
    expect(t1.map((x) => x.points)).toEqual(t2.map((x) => x.points));
  });

  it('validates transfer budgets and prevents unaffordable bids', () => {
    const clubs = makeClubs();
    const fail = executeTransferOffer(clubs, {
      playerId: 'p1',
      fromClubId: 'c1',
      toClubId: 'c2',
      fee: 50_000_000,
      weeklyWage: 50_000,
      contractYears: 3,
    });
    expect(fail.accepted).toBe(false);

    const ok = executeTransferOffer(clubs, {
      playerId: 'p1',
      fromClubId: 'c1',
      toClubId: 'c2',
      fee: 4_000_000,
      weeklyWage: 40_000,
      contractYears: 4,
    });
    expect(ok.accepted).toBe(true);
    expect(ok.updatedClubs.find((c) => c.id === 'c2')?.transferBudget).toBe(6_000_000);
    expect(ok.updatedClubs.find((c) => c.id === 'c1')?.transferBudget).toBe(14_000_000);
  });

  it('scouts deterministic youth prospects scaled by academy level', () => {
    const a = scoutYouthAcademy(4, 3, 999);
    const b = scoutYouthAcademy(4, 3, 999);
    expect(a).toEqual(b);
    expect(a.every((p) => p.potential >= p.ovr && p.age >= 16 && p.age <= 18)).toBe(true);
  });
});
