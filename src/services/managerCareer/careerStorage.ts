import {
  MANAGER_CAREER_SCHEMA_VERSION,
  MANAGER_CAREER_STORAGE_KEY,
  MAX_CAREER_SLOTS,
  type CareerFixture,
  type CareerSlotSummary,
  type ManagerCareerRecord,
  type ManagerCareerStoreEnvelope,
} from '../../types/managerCareer';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function createEmptyEnvelope(): ManagerCareerStoreEnvelope {
  return {
    schemaVersion: MANAGER_CAREER_SCHEMA_VERSION,
    slots: {},
    corruptedBackups: [],
  };
}

export function isValidCareerRecord(value: unknown): value is ManagerCareerRecord {
  if (!value || typeof value !== 'object') return false;
  const r = value as Partial<ManagerCareerRecord>;
  return (
    typeof r.slotId === 'string' &&
    r.slotId.length > 0 &&
    typeof r.schemaVersion === 'number' &&
    typeof r.season === 'number' &&
    r.season >= 1 &&
    typeof r.currentDateIso === 'string' &&
    Boolean(r.manager && typeof r.manager.nameEn === 'string') &&
    Array.isArray(r.clubs) &&
    Array.isArray(r.competitions) &&
    Array.isArray(r.fixtures) &&
    Array.isArray(r.completedFixtureIds)
  );
}

/**
 * Safely migrates older Manager Career envelopes forward without touching
 * legacy My Team (`propitch_3d_save_v1`) or mini career (`propitch_career_mode_v1`) keys.
 */
function migrateEnvelope(parsed: Partial<ManagerCareerStoreEnvelope>): ManagerCareerStoreEnvelope {
  const base = createEmptyEnvelope();
  if (Array.isArray(parsed.corruptedBackups)) {
    base.corruptedBackups = parsed.corruptedBackups.slice(-5);
  }
  if (parsed.slots && typeof parsed.slots === 'object') {
    for (const [slotId, rec] of Object.entries(parsed.slots)) {
      if (isValidCareerRecord(rec)) {
        base.slots[slotId] = {
          ...rec,
          schemaVersion: MANAGER_CAREER_SCHEMA_VERSION,
        };
      }
    }
  }
  return base;
}

export function loadCareerStoreEnvelope(storage: StorageLike | null = getDefaultStorage()): ManagerCareerStoreEnvelope {
  if (!storage) return createEmptyEnvelope();
  const raw = storage.getItem(MANAGER_CAREER_STORAGE_KEY);
  if (!raw) return createEmptyEnvelope();

  try {
    const parsed = JSON.parse(raw) as Partial<ManagerCareerStoreEnvelope>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.schemaVersion !== 'number') {
      throw new Error('Missing schemaVersion or root object');
    }
    return migrateEnvelope(parsed);
  } catch (err) {
    // Quarantine corrupted payload rather than crashing or losing diagnostic snippet
    const recovered = createEmptyEnvelope();
    recovered.corruptedBackups.push({
      timestamp: Date.now(),
      rawSnippet: raw.slice(0, 500),
      reason: err instanceof Error ? err.message : String(err),
    });
    try {
      storage.setItem(MANAGER_CAREER_STORAGE_KEY, JSON.stringify(recovered));
    } catch {
      // ignore quota failures
    }
    return recovered;
  }
}

export function persistCareerStoreEnvelope(
  envelope: ManagerCareerStoreEnvelope,
  storage: StorageLike | null = getDefaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(MANAGER_CAREER_STORAGE_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function listCareerSlots(storage: StorageLike | null = getDefaultStorage()): CareerSlotSummary[] {
  const env = loadCareerStoreEnvelope(storage);
  return Object.values(env.slots)
    .map((rec) => {
      const club = rec.currentClubId ? rec.clubs.find((c) => c.id === rec.currentClubId) : undefined;
      return {
        slotId: rec.slotId,
        managerNameEn: rec.manager.nameEn,
        managerNameAr: rec.manager.nameAr,
        clubId: rec.currentClubId,
        clubNameEn: club?.nameEn ?? 'Unemployed',
        clubNameAr: club?.nameAr ?? 'عاطل عن العمل',
        season: rec.season,
        currentDateIso: rec.currentDateIso,
        boardConfidence: rec.boardConfidence,
        updatedAt: rec.updatedAt,
      };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function saveCareerSlot(
  record: ManagerCareerRecord,
  storage: StorageLike | null = getDefaultStorage(),
): { ok: boolean; reason?: 'SLOT_LIMIT' | 'INVALID_RECORD' | 'STORAGE_ERROR' } {
  if (!isValidCareerRecord(record)) {
    return { ok: false, reason: 'INVALID_RECORD' };
  }
  const env = loadCareerStoreEnvelope(storage);
  const exists = Boolean(env.slots[record.slotId]);
  if (!exists && Object.keys(env.slots).length >= MAX_CAREER_SLOTS) {
    return { ok: false, reason: 'SLOT_LIMIT' };
  }
  env.slots[record.slotId] = {
    ...record,
    schemaVersion: MANAGER_CAREER_SCHEMA_VERSION,
    updatedAt: Date.now(),
  };
  return persistCareerStoreEnvelope(env, storage) ? { ok: true } : { ok: false, reason: 'STORAGE_ERROR' };
}

export function loadCareerSlot(
  slotId: string,
  storage: StorageLike | null = getDefaultStorage(),
): ManagerCareerRecord | null {
  const env = loadCareerStoreEnvelope(storage);
  const rec = env.slots[slotId];
  return isValidCareerRecord(rec) ? rec : null;
}

/** Requires explicit confirmed=true to prevent accidental deletion of multi-season saves. */
export function deleteCareerSlot(
  slotId: string,
  confirmed: boolean,
  storage: StorageLike | null = getDefaultStorage(),
): { ok: boolean; reason?: 'CONFIRMATION_REQUIRED' | 'NOT_FOUND' | 'STORAGE_ERROR' } {
  if (!confirmed) return { ok: false, reason: 'CONFIRMATION_REQUIRED' };
  const env = loadCareerStoreEnvelope(storage);
  if (!env.slots[slotId]) return { ok: false, reason: 'NOT_FOUND' };
  delete env.slots[slotId];
  return persistCareerStoreEnvelope(env, storage) ? { ok: true } : { ok: false, reason: 'STORAGE_ERROR' };
}

export function exportCareerSlotJson(
  slotId: string,
  storage: StorageLike | null = getDefaultStorage(),
): string | null {
  const rec = loadCareerSlot(slotId, storage);
  if (!rec) return null;
  return JSON.stringify(rec, null, 2);
}

export function importCareerSlotJson(
  rawJson: string,
  overrideSlotId?: string,
  storage: StorageLike | null = getDefaultStorage(),
): { ok: boolean; slotId?: string; reason?: string } {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!isValidCareerRecord(parsed)) {
      return { ok: false, reason: 'INVALID_CAREER_SCHEMA' };
    }
    const targetSlotId = overrideSlotId?.trim() || parsed.slotId;
    const saved = saveCareerSlot({ ...parsed, slotId: targetSlotId }, storage);
    if (!saved.ok) return { ok: false, reason: saved.reason };
    return { ok: true, slotId: targetSlotId };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'PARSE_ERROR' };
  }
}

/**
 * Duplicate-result guard: ensures a fixture can never be played or simulated twice.
 */
export function recordFixtureResultOnce(
  record: ManagerCareerRecord,
  fixtureId: string,
  homeGoals: number,
  awayGoals: number,
  mode: NonNullable<CareerFixture['simulationMode']>,
): { ok: boolean; record: ManagerCareerRecord; reason?: 'ALREADY_RECORDED' | 'FIXTURE_NOT_FOUND' } {
  if (record.completedFixtureIds.includes(fixtureId)) {
    return { ok: false, record, reason: 'ALREADY_RECORDED' };
  }
  const idx = record.fixtures.findIndex((f) => f.id === fixtureId);
  if (idx < 0) {
    return { ok: false, record, reason: 'FIXTURE_NOT_FOUND' };
  }
  const target = record.fixtures[idx];
  if (target.played) {
    return { ok: false, record, reason: 'ALREADY_RECORDED' };
  }

  const nextFixtures = [...record.fixtures];
  nextFixtures[idx] = {
    ...target,
    played: true,
    homeGoals: Math.max(0, Math.floor(homeGoals)),
    awayGoals: Math.max(0, Math.floor(awayGoals)),
    simulationMode: mode,
  };

  return {
    ok: true,
    record: {
      ...record,
      fixtures: nextFixtures,
      completedFixtureIds: [...record.completedFixtureIds, fixtureId],
      updatedAt: Date.now(),
    },
  };
}
