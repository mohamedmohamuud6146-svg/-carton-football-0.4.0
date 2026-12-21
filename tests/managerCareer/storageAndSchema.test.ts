import { describe, expect, it } from 'vitest';
import {
  MANAGER_CAREER_SCHEMA_VERSION,
  MANAGER_CAREER_STORAGE_KEY,
  MAX_CAREER_SLOTS,
  type ManagerCareerRecord,
} from '../../src/types/managerCareer';
import {
  CAREER_FORMATIONS,
  createDefaultTacticalPreset,
  createDefaultWeeklyTraining,
} from '../../src/data/managerCareer/careerConfig';
import { createSeedCareerClubs } from '../../src/data/managerCareer/clubs';
import { createSeedCompetitions } from '../../src/data/managerCareer/competitions';
import {
  deleteCareerSlot,
  exportCareerSlotJson,
  importCareerSlotJson,
  listCareerSlots,
  loadCareerSlot,
  loadCareerStoreEnvelope,
  recordFixtureResultOnce,
  saveCareerSlot,
  type StorageLike,
} from '../../src/services/managerCareer';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  public removeItem(key: string): void {
    this.map.delete(key);
  }
}

function makeSampleCareer(slotId: string, managerNameEn = 'Tariq Hassan'): ManagerCareerRecord {
  const clubs = createSeedCareerClubs();
  const competitions = createSeedCompetitions(clubs);
  return {
    schemaVersion: MANAGER_CAREER_SCHEMA_VERSION,
    slotId,
    createdAt: 1000,
    updatedAt: 1000,
    seed: 202604,
    careerDifficulty: 'NORMAL',
    financialDifficulty: 'BALANCED',
    transferDifficulty: 'REALISTIC',
    startingScenario: 'MID_TABLE',
    season: 1,
    currentDateIso: '2026-07-01',
    transferWindowOpen: true,
    manager: {
      nameEn: managerNameEn,
      nameAr: 'طارق حسن',
      nationality: 'EGY',
      age: 38,
      appearance: {
        avatarId: 'mgr_01',
        skinTone: '#d4a373',
        hairStyle: 'short',
        hairColor: '#1f2937',
        beardStyle: 'trimmed',
        outfit: 'suit_navy',
      },
      reputation: 55,
      experience: 4,
      license: 'NATIONAL_A',
      identity: 'POSSESSION',
      personality: 'TACTICIAN',
      attributes: {
        tactics: 72,
        attacking: 68,
        defending: 66,
        fitness: 64,
        goalkeeping: 55,
        manManagement: 70,
        youthDevelopment: 74,
        negotiation: 62,
        scoutingEye: 65,
        discipline: 69,
      },
      contractYearsLeft: 2,
      weeklySalaryK: 28,
    },
    currentClubId: clubs[0].id,
    boardConfidence: 72,
    fanSatisfaction: 68,
    jobSecurity: 'STABLE',
    clubs,
    competitions,
    players: [],
    fixtures: [
      {
        id: 'fx_s1_m1_1',
        competitionId: 'lg_premier',
        season: 1,
        matchday: 1,
        dateIso: '2026-08-15',
        homeClubId: clubs[0].id,
        awayClubId: clubs[1].id,
        weather: 'NIGHT',
        postponed: false,
        played: false,
      },
    ],
    completedFixtureIds: [],
    negotiations: [],
    shortlistPlayerIds: [],
    scoutingAssignments: [],
    staff: [],
    weeklyTraining: createDefaultWeeklyTraining(),
    activeTactics: createDefaultTacticalPreset(),
    savedTactics: [createDefaultTacticalPreset()],
    objectives: [],
    newsInbox: [],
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

describe('Manager Career Phase 1 — Schema, Seed Data & Safe Versioned Storage', () => {
  it('provides all 9 requested formations and fictional clubs across varied ambitions', () => {
    expect(CAREER_FORMATIONS).toEqual([
      '4-3-3',
      '4-4-2',
      '4-2-3-1',
      '4-1-4-1',
      '4-3-2-1',
      '3-5-2',
      '3-4-3',
      '5-3-2',
      '5-4-1',
    ]);
    const clubs = createSeedCareerClubs();
    expect(clubs.length).toBeGreaterThanOrEqual(8);
    expect(new Set(clubs.map((c) => c.id)).size).toBe(clubs.length);
    const ambitions = new Set(clubs.map((c) => c.ambition));
    expect(ambitions.has('TITLE_CONTENDER')).toBe(true);
    expect(ambitions.has('MID_TABLE')).toBe(true);
    expect(ambitions.has('SURVIVAL')).toBe(true);
  });

  it('keeps Manager Career storage strictly isolated from legacy My Team & mini career keys', () => {
    const store = new MemoryStorage();
    store.setItem('propitch_3d_save_v1', '{"coins":9999}');
    store.setItem('propitch_career_mode_v1', '{"season":3}');

    expect(MANAGER_CAREER_STORAGE_KEY).not.toBe('propitch_3d_save_v1');
    expect(MANAGER_CAREER_STORAGE_KEY).not.toBe('propitch_career_mode_v1');

    const res = saveCareerSlot(makeSampleCareer('slot_1'), store);
    expect(res.ok).toBe(true);
    expect(store.getItem('propitch_3d_save_v1')).toBe('{"coins":9999}');
    expect(store.getItem('propitch_career_mode_v1')).toBe('{"season":3}');
    expect(listCareerSlots(store)).toHaveLength(1);
  });

  it('enforces multi-slot limits, delete confirmation, and export/import validation', () => {
    const store = new MemoryStorage();
    for (let i = 1; i <= MAX_CAREER_SLOTS; i++) {
      expect(saveCareerSlot(makeSampleCareer(`slot_${i}`, `Manager ${i}`), store).ok).toBe(true);
    }
    expect(saveCareerSlot(makeSampleCareer('slot_overflow'), store)).toEqual({
      ok: false,
      reason: 'SLOT_LIMIT',
    });

    // Reject unconfirmed delete
    expect(deleteCareerSlot('slot_1', false, store)).toEqual({
      ok: false,
      reason: 'CONFIRMATION_REQUIRED',
    });
    expect(loadCareerSlot('slot_1', store)).not.toBeNull();

    // Export -> confirmed delete -> import back into same slot
    const exported = exportCareerSlotJson('slot_1', store);
    expect(exported).not.toBeNull();
    expect(deleteCareerSlot('slot_1', true, store).ok).toBe(true);
    expect(loadCareerSlot('slot_1', store)).toBeNull();

    expect(importCareerSlotJson(exported!, 'slot_1', store).ok).toBe(true);
    expect(loadCareerSlot('slot_1', store)?.manager.nameEn).toBe('Manager 1');
    expect(importCareerSlotJson('{"bad":true}', 'slot_x', store).ok).toBe(false);
  });

  it('recovers gracefully from corrupted storage payloads by quarantining them', () => {
    const store = new MemoryStorage();
    store.setItem(MANAGER_CAREER_STORAGE_KEY, '{corrupted_json!!!');

    const env = loadCareerStoreEnvelope(store);
    expect(Object.keys(env.slots)).toHaveLength(0);
    expect(env.corruptedBackups).toHaveLength(1);
    expect(env.corruptedBackups[0].rawSnippet).toContain('corrupted_json');
  });

  it('prevents recording the same fixture result twice', () => {
    const rec = makeSampleCareer('slot_dup');
    const first = recordFixtureResultOnce(rec, 'fx_s1_m1_1', 2, 1, 'QUICK_SIM');
    expect(first.ok).toBe(true);
    expect(first.record.fixtures[0].played).toBe(true);
    expect(first.record.completedFixtureIds).toContain('fx_s1_m1_1');

    const second = recordFixtureResultOnce(first.record, 'fx_s1_m1_1', 0, 3, 'PLAYED_3D');
    expect(second.ok).toBe(false);
    expect(second.reason).toBe('ALREADY_RECORDED');
    expect(second.record.fixtures[0].homeGoals).toBe(2);
    expect(second.record.fixtures[0].awayGoals).toBe(1);
  });
});
