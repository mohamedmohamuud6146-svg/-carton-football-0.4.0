import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createNeutralPose } from '../../src/game/animationSystem';
import {
  CUSTOM_ENGINE_PRESETS,
  ProPitchCustomEngine,
  createDefaultEngineProfile,
  normalizeEngineProfile,
  sampleCustomClipPose,
} from '../../src/game/customEngine';
import {
  addKeyframeToClip,
  createBlankCustomClip,
  mirrorPoseLeftRight,
  parseCustomClipJson,
  removeKeyframeFromClip,
  sampleEngineStateToCustomClip,
} from '../../src/services/animationStudioStore';
import {
  addFriendByCode,
  buildChallengeInviteUrl,
  generateFriendCode,
  isValidFriendCodeFormat,
  loadSocialProfile,
  recordHeadToHeadResult,
  removeFriend,
} from '../../src/services/friendsSocial';
import {
  advanceMasterLeagueSeason,
  createMasterLeague,
  getNextMasterFixture,
  getSortedMasterStandings,
  recordMasterLeagueMatch,
  signMasterScoutTarget,
  upgradeMasterFacility,
} from '../../src/services/masterLeague';
import {
  acceptPlayerTransferOffer,
  advancePlayerCareerSeason,
  createPlayerCareer,
  getNextPlayerFixture,
  recordPlayerCareerMatch,
  spendPlayerSkillPoint,
  trainPlayerCareer,
} from '../../src/services/playerCareer';
import {
  TokenBucketRateLimiter,
  isValidFriendCode,
  isValidRoomCode,
  sanitizeUserText,
  validateEconomyMutation,
  validateMatchReportIntegrity,
} from '../../src/services/securityValidation';
import { analyzeLumaFramesToClip, type VideoLumaFrame } from '../../src/services/videoToAnimation';
import { DEFAULT_SETTINGS } from '../../src/types/game';
import {
  createDefaultSave,
  deleteCustomAnimationInSave,
  loadSave,
  updateSaveEngineProfile,
  upsertCustomAnimationInSave,
} from '../../src/utils/storage';

describe('Complete Script Systems: Career, Master League, Friends, Security, Custom Engine & Animation Studio', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    const store = new Map<string, string>();
    const mockStorage: Storage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (key: string) => store.get(key) ?? null,
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      removeItem: (key: string) => {
        store.delete(key);
      },
      setItem: (key: string, value: string) => {
        store.set(key, String(value));
      },
    };
    if (typeof window === 'undefined') {
      vi.stubGlobal('window', { localStorage: mockStorage });
    } else if (window.localStorage) {
      window.localStorage.clear();
    }
  });

  it('runs Player Career creation, skill training, match recording, transfers, and season advancement', () => {
    let pro = createPlayerCareer({
      playerNameEn: 'Adam Nabil',
      playerNameAr: 'آدم نبيل',
      position: 'ST',
      preferredFoot: 'RIGHT',
      shirtNumber: 9,
    });
    expect(pro.ovr).toBeGreaterThanOrEqual(68);
    expect(pro.skillPoints).toBe(3);

    const beforeSho = pro.attributes.sho;
    pro = spendPlayerSkillPoint(pro, 'sho');
    expect(pro.attributes.sho).toBe(beforeSho + 1);
    expect(pro.skillPoints).toBe(2);

    pro = trainPlayerCareer(pro, 'FINISHING');
    expect(pro.trainingLeftThisRound).toBe(false);
    expect(pro.xp).toBeGreaterThan(0);

    const fx = getNextPlayerFixture(pro);
    expect(fx).not.toBeNull();
    const isHome = fx!.homeClubId === pro.clubId;
    pro = recordPlayerCareerMatch(pro, {
      fixtureId: fx!.id,
      homeGoals: isHome ? 3 : 1,
      awayGoals: isHome ? 1 : 3,
      playerGoals: 2,
      playerAssists: 1,
      rating: 8.8,
      played3D: true,
    });
    expect(pro.seasonStats.goals).toBe(2);
    expect(pro.seasonStats.motmAwards).toBe(1);
    expect(pro.trainingLeftThisRound).toBe(true);
    expect(pro.matchHistory.length).toBe(1);

    const eligibleOffer = pro.transferOffers.find((o) => pro.ovr >= o.minOvr);
    if (eligibleOffer) {
      const moved = acceptPlayerTransferOffer(pro, eligibleOffer.id);
      expect(moved.clubId).toBe(eligibleOffer.clubId);
      expect(moved.season).toBe(2);
    }

    const nextSeason = advancePlayerCareerSeason(pro);
    expect(nextSeason.season).toBe(pro.season + 1);
    expect(nextSeason.seasonStats.appearances).toBe(0);
  });

  it('runs Master League Div 2 campaign, scouting, facility upgrades, match play, and promotion', () => {
    let ml = createMasterLeague({
      clubNameEn: 'Master United',
      clubNameAr: 'ماستر يونايتد',
      startMode: 'ORIGINALS_DIV2',
      sponsorId: 'VICTORY_GEAR',
    });
    expect(ml.division).toBe(2);
    expect(ml.squad.length).toBeGreaterThanOrEqual(11);

    const startBudget = ml.budgetM;
    ml = upgradeMasterFacility(ml, 'scouting');
    expect(ml.facilities.scouting).toBe(2);
    expect(ml.budgetM).toBeLessThan(startBudget);

    const affordableTarget = ml.scoutTargets.find((t) => t.valueM <= ml.budgetM);
    if (affordableTarget) {
      const prevCount = ml.squad.length;
      ml = signMasterScoutTarget(ml, affordableTarget.id);
      expect(ml.squad.length).toBe(prevCount + 1);
    }

    // Play remaining user fixtures with wins to guarantee top-2 finish and Div 1 promotion
    let fx = getNextMasterFixture(ml);
    while (fx) {
      const userHome = fx.homeClubId === ml.clubId;
      ml = recordMasterLeagueMatch(ml, {
        fixtureId: fx.id,
        homeGoals: userHome ? 3 : 0,
        awayGoals: userHome ? 0 : 3,
      });
      fx = getNextMasterFixture(ml);
    }

    const sorted = getSortedMasterStandings(ml);
    expect(sorted[0].clubId).toBe(ml.clubId);

    const promoted = advanceMasterLeagueSeason(ml);
    expect(promoted.division).toBe(1);
    expect(promoted.titlesDiv2).toBe(1);
    expect(promoted.season).toBe(2);
  });

  it('manages Friends & Social profiles, validation, H2H stats, and challenge URLs', () => {
    const profile = loadSocialProfile();
    expect(isValidFriendCodeFormat(profile.myFriendCode)).toBe(true);

    const selfAttempt = addFriendByCode(profile, {
      friendCode: profile.myFriendCode,
      name: 'Self',
    });
    expect(selfAttempt.ok).toBe(false);
    expect(selfAttempt.reason).toBe('SELF_CODE');

    const rivalCode = generateFriendCode(424242);
    const added = addFriendByCode(profile, {
      friendCode: rivalCode,
      name: 'Karim',
      clubName: 'Cairo Stars',
      teamOvr: 84,
    });
    expect(added.ok).toBe(true);
    expect(added.profile.friends).toHaveLength(1);

    const dupAttempt = addFriendByCode(added.profile, {
      friendCode: rivalCode,
      name: 'Karim',
    });
    expect(dupAttempt.ok).toBe(false);
    expect(dupAttempt.reason).toBe('ALREADY_ADDED');

    const afterWin = recordHeadToHeadResult(added.profile, {
      opponentCode: rivalCode,
      goalsFor: 4,
      goalsAgainst: 1,
    });
    expect(afterWin.friends[0].winsAgainst).toBe(1);

    const afterRemove = removeFriend(afterWin, rivalCode);
    expect(afterRemove.friends).toHaveLength(0);

    expect(buildChallengeInviteUrl('ab-1234', 'https://cartoonfootball.app')).toBe(
      'https://cartoonfootball.app/?room=AB1234',
    );
  });

  it('enforces Security & Anti-Cheat validation for matches, economy, text, and rate limits', () => {
    expect(
      validateMatchReportIntegrity({
        context: 'FRIENDLY',
        homeTeam: 'Real Madrid',
        awayTeam: 'Barcelona',
        homeScore: 3,
        awayScore: 2,
        durationSec: 180,
        homeShots: 8,
        homeOnTarget: 5,
        awayShots: 6,
        awayOnTarget: 3,
        coinsAwarded: 250,
      }).ok,
    ).toBe(true);

    const cheated = validateMatchReportIntegrity({
      context: 'FRIENDLY',
      homeTeam: 'Real Madrid',
      awayTeam: 'Barcelona',
      homeScore: 45,
      awayScore: 0,
      durationSec: 4,
      homeShots: 1,
      homeOnTarget: 4,
      coinsAwarded: 999_999,
    });
    expect(cheated.ok).toBe(false);
    expect(cheated.flaggedAnomalies).toContain('INVALID_SCORE_RANGE');
    expect(cheated.flaggedAnomalies).toContain('IMPOSSIBLE_SCORING_PACE');
    expect(cheated.flaggedAnomalies).toContain('HOME_SHOT_TELEMETRY_MISMATCH');
    expect(cheated.flaggedAnomalies).toContain('INVALID_COIN_REWARD');

    expect(
      validateEconomyMutation({
        deltaCoins: -200,
        deltaGp: 500,
        currentCoins: 100,
        currentGp: 1000,
      }).ok,
    ).toBe(false);

    expect(sanitizeUserText('  <script>alert(1)</script>\nTeam  ')).toBe('script alert(1) /script Team');
    expect(isValidFriendCode('CF-A9K2M7')).toBe(true);
    expect(isValidFriendCode('BAD')).toBe(false);
    expect(isValidRoomCode('ROOM99')).toBe(true);

    const limiter = new TokenBucketRateLimiter(2, 1);
    expect(limiter.allow('user1', 1000)).toBe(true);
    expect(limiter.allow('user1', 1000)).toBe(true);
    expect(limiter.allow('user1', 1000)).toBe(false);
    expect(limiter.allow('user1', 2100)).toBe(true);
  });

  it('powers the Dedicated Custom Engine, Animation Studio keyframes, and SaveData integration', () => {
    const normalized = normalizeEngineProfile({
      id: 'CUSTOM',
      shotPowerScale: 99,
      ballGravityScale: 0.1,
    });
    expect(normalized.shotPowerScale).toBe(1.35);
    expect(normalized.ballGravityScale).toBe(0.8);

    const sampled = sampleEngineStateToCustomClip(
      'SHOOT_FINESSE',
      'Curled Beauty',
      'تسديدة مقوسة خاصة',
      'SHOOT_FINESSE',
    );
    expect(sampled.keyframes.length).toBe(5);
    expect(sampled.boundState).toBe('SHOOT_FINESSE');

    const blank = createBlankCustomClip();
    const withAdded = addKeyframeToClip(blank, 0.25, mirrorPoseLeftRight(blank.keyframes[1].pose));
    expect(withAdded.keyframes.length).toBe(4);
    const afterRemove = removeKeyframeFromClip(withAdded, 1);
    expect(afterRemove.keyframes.length).toBe(3);

    const poseOut = createNeutralPose();
    expect(sampleCustomClipPose(sampled, 0.5, poseOut)).toBe(true);

    const customEngine = new ProPitchCustomEngine(CUSTOM_ENGINE_PRESETS.CARTOON_ULTRA, [sampled]);
    expect(customEngine.hasBindingForState('SHOOT_FINESSE')).toBe(true);
    expect(customEngine.sampleCustomPoseForState('SHOOT_FINESSE', 0.2, poseOut)).toBe(true);
    expect(customEngine.getRuntimeDiagnostics().customClipCount).toBe(1);

    const imported = parseCustomClipJson(JSON.stringify(sampled));
    expect(imported.ok).toBe(true);
    expect(imported.clip?.keyframes.length).toBe(5);

    // SaveData integration & persistence
    let save = createDefaultSave();
    expect(save.engineProfile?.id).toBe('PRO_HYBRID');
    save = updateSaveEngineProfile(save, {
      ...createDefaultEngineProfile(),
      id: 'ARCADE_BLITZ',
      shotPowerScale: 1.18,
    });
    save = upsertCustomAnimationInSave(save, sampled);

    const reloaded = loadSave();
    expect(reloaded.engineProfile?.id).toBe('ARCADE_BLITZ');
    expect(reloaded.customAnimations?.length).toBe(1);
    expect(reloaded.customAnimations?.[0].boundState).toBe('SHOOT_FINESSE');

    const cleaned = deleteCustomAnimationInSave(reloaded, sampled.id);
    expect(cleaned.customAnimations?.length).toBe(0);
  });

  it('provides skill slow-motion defaults and converts video luma frames into 3D PlayerRig keyframes', () => {
    expect(DEFAULT_SETTINGS.skillSlowMotion).toBe(true);
    expect(DEFAULT_SETTINGS.skillSlowMoScale).toBeGreaterThanOrEqual(0.25);
    expect(DEFAULT_SETTINGS.skillSlowMoScale).toBeLessThanOrEqual(0.75);

    const w = 64;
    const h = 64;
    const paintRect = (buf: Uint8Array, x0: number, y0: number, rw: number, rh: number, val: number) => {
      for (let y = Math.max(0, y0); y < Math.min(h, y0 + rh); y++) {
        for (let x = Math.max(0, x0); x < Math.min(w, x0 + rw); x++) {
          buf[y * w + x] = val;
        }
      }
    };

    const frames: VideoLumaFrame[] = [];
    for (let i = 0; i < 6; i++) {
      const luma = new Uint8Array(w * h).fill(20);
      const shiftX = Math.round((i - 2) * 3);
      // Head, Torso, raised Arms, swinging Right Leg
      paintRect(luma, 27 + shiftX, 6, 10, 9, 210);
      paintRect(luma, 24 + shiftX, 16, 16, 20, 200);
      paintRect(luma, 14, 10 - i, 7, 14, 220);
      paintRect(luma, 43, 10 - i, 7, 14, 220);
      paintRect(luma, 22 + shiftX, 38, 7, 20, 195);
      paintRect(luma, 35 + shiftX + i * 2, 36 - i, 8, 18, 235);
      frames.push({ width: w, height: h, luma, timeSec: i * 0.22 });
    }

    const res = analyzeLumaFramesToClip(frames, {
      name: 'Video Bicycle Whip',
      nameAr: 'دبل كيك من الفيديو',
      smoothing: 0.35,
      motionPreset: 'AUTO',
    });

    expect(res.clip.keyframes).toHaveLength(6);
    expect(res.clip.keyframes[0].timeNorm).toBe(0);
    expect(res.clip.keyframes[5].timeNorm).toBe(1);
    expect(res.clip.durationSec).toBeCloseTo(1.1, 2);
    expect(res.frameAnalyses).toHaveLength(6);
    expect(res.frameAnalyses.some((fa) => fa.motionEnergy > 0.05)).toBe(true);

    const engine = new ProPitchCustomEngine(undefined, [res.clip]);
    const sampledPose = createNeutralPose();
    expect(engine.sampleCustomPoseForState(res.clip.boundState ?? 'DRIB_SKILL_EXEC', 0.6, sampledPose)).toBe(true);

    const save = upsertCustomAnimationInSave(createDefaultSave(), res.clip);
    expect(save.customAnimations?.some((c) => c.id === res.clip.id)).toBe(true);
  });
});
