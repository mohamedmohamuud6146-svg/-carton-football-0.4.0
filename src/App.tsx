import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminControlApp } from './components/AdminControlApp';
import { AnimationStudioScreen } from './components/AnimationStudioScreen';
import { CupScreen } from './components/CupScreen';
import { EngineStudioScreen } from './components/EngineStudioScreen';
import { GameCanvas } from './components/GameCanvas';
import { LeaderboardModal } from './components/LeaderboardModal';
import { MainMenu } from './components/MainMenu';
import { ManagerCareerScreen } from './components/ManagerCareerScreen';
import { MasterLeagueScreen } from './components/MasterLeagueScreen';
import { MatchHUD } from './components/MatchHUD';
import { MatchHubScreen } from './components/MatchHubScreen';
import { MobileControllerScreen } from './components/MobileControllerScreen';
import { MobilePadModal } from './components/MobilePadModal';
import { MultiplayerScreen } from './components/MultiplayerScreen';
import { OrientationGuard, requestFullscreenLandscape } from './components/OrientationGuard';
import { PacksScreen } from './components/PacksScreen';
import { PlayerCareerScreen } from './components/PlayerCareerScreen';
import { RewardsScreen } from './components/RewardsScreen';
import { SettingsModal } from './components/SettingsModal';
import { SquadScreen } from './components/SquadScreen';
import { StoreScreen } from './components/StoreScreen';
import type { FootballEngine } from './game/engine';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutCloud, testConnection } from './firebase';
import { useGamepad } from './hooks/useGamepad';
import { useRemoteMobilePads } from './hooks/useRemoteMobilePads';
import { loadCloudSave, submitMatchReport, syncSaveToCloud } from './services/cloudSync';
import { friendMatchClient } from './services/friendMatchClient';
import { useLiveConfig } from './services/liveConfigClient';
import { applyPlayedFixtureToCareer } from './services/managerCareer/careerRuntime';
import { loadCareerSlot, saveCareerSlot } from './services/managerCareer/careerStorage';
import { loadMasterLeague, recordMasterLeagueMatch, saveMasterLeague } from './services/masterLeague';
import { loadRuntimePatches } from './services/patchLoader';
import { loadPlayerCareer, recordPlayerCareerMatch, savePlayerCareer } from './services/playerCareer';
import { loadTournaments, recordLeagueMatchResult, recordUclMatchResult } from './utils/league';
import type {
  AppScreen,
  DifficultyLevel,
  GameSettings,
  MatchContextType,
  MatchMode,
  MatchSnapshot,
  MatchStats,
  OnlineRoomInfo,
  SaveData,
  TrainingDrill,
} from './types/game';
import { advanceCup, loadSave, persistSave, resetCup } from './utils/storage';
import { setHapticsEnabled } from './utils/haptics';
import {
  applyDisplaySettings,
  backupSaveToDesktop,
  checkAndMarkSessionStart,
  isElectronDesktop,
  loadDesktopBackup,
  markSessionCleanExit,
  onWindowFocusChange,
} from './platform';

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [inviteRoomCode] = useState<string>(() => {
    try {
      const code = new URLSearchParams(window.location.search).get('room') ?? '';
      return code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    } catch {
      return '';
    }
  });
  const [screen, setScreen] = useState<AppScreen>(() => {
    try {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get('admin') === '1' || window.location.pathname.toLowerCase().startsWith('/admin')) {
        return 'ADMIN';
      }
    } catch {
      // ignore
    }
    return inviteRoomCode ? 'MULTIPLAYER' : 'MENU';
  });
  const [controllerMode] = useState<{ active: boolean; code: string; slot?: 'P1' | 'P2' }>(() => {
    try {
      const qs = new URLSearchParams(window.location.search);
      const isPath = window.location.pathname.toLowerCase().startsWith('/controller');
      const code = (qs.get('controller') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      const slotParam = qs.get('slot');
      const slot = slotParam === 'P1' || slotParam === 'P2' ? slotParam : undefined;
      return { active: Boolean(code) || isPath, code, slot };
    } catch {
      return { active: false, code: '' };
    }
  });
  const [padModalOpen, setPadModalOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null);
  const [engineInstance, setEngineInstance] = useState<FootballEngine | null>(null);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const cloudUserRef = useRef<User | null>(null);
  cloudUserRef.current = cloudUser;
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;
  const matchContextRef = useRef<MatchContextType>('FRIENDLY');
  const cupSubContextRef = useRef<'CUP' | 'LEAGUE' | 'UCL'>('CUP');
  const activeCareerMatchRef = useRef<{ slotId: string; fixtureId: string } | null>(null);
  const activePlayerCareerMatchRef = useRef<{ fixtureId: string } | null>(null);
  const activeMasterLeagueMatchRef = useRef<{ fixtureId: string } | null>(null);
  const [returnCareerSlotId, setReturnCareerSlotId] = useState<string | null>(null);
  const engineRef = useRef<FootballEngine | null>(null);
  const gamepad = useGamepad(engineInstance, screen === 'MATCH', save.settings.pc);
  const [pcRecoveryNotice, setPcRecoveryNotice] = useState<string>('');
  const mobilePads = useRemoteMobilePads({
    engineRef,
    onPauseRequest: () => engineRef.current?.togglePause(),
  });
  const { config: liveConfig, lastBroadcast, clearBroadcast } = useLiveConfig();
  const liveConfigRef = useRef(liveConfig);
  liveConfigRef.current = liveConfig;

  // PC Lifecycle: Crash Recovery check, clean-exit marker, & Focus/Blur Auto-Pause
  useEffect(() => {
    let active = true;
    void checkAndMarkSessionStart().then(async ({ uncleanPreviousSession }) => {
      if (!active || !uncleanPreviousSession) return;
      const backup = await loadDesktopBackup<SaveData>('main_save');
      if (
        backup &&
        (backup.matchesPlayed > saveRef.current.matchesPlayed ||
          backup.ownedPlayerIds.length > saveRef.current.ownedPlayerIds.length)
      ) {
        setSave(backup);
        persistSave(backup);
      }
      setPcRecoveryNotice(
        saveRef.current.settings.language === 'ar'
          ? 'تم فحص الجلسة بعد إغلاق غير متوقع وحماية بيانات الحفظ'
          : 'Recovered safely after unexpected shutdown — save data verified',
      );
    });

    const onCleanExit = () => {
      void markSessionCleanExit();
    };
    window.addEventListener('beforeunload', onCleanExit);
    window.addEventListener('pagehide', onCleanExit);

    const unsubFocus = onWindowFocusChange((focused) => {
      if (
        !focused &&
        saveRef.current.settings.pc?.pauseOnFocusLost !== false &&
        matchContextRef.current !== 'REMOTE_LAN'
      ) {
        engineRef.current?.setPaused(true);
      }
    });

    return () => {
      active = false;
      window.removeEventListener('beforeunload', onCleanExit);
      window.removeEventListener('pagehide', onCleanExit);
      unsubFocus();
      void markSessionCleanExit();
    };
  }, []);

  // Verify Firestore connection and subscribe to Google Auth state
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      if (!user) {
        setCloudSynced(false);
        return;
      }
      if (user.emailVerified) {
        setCloudBusy(true);
        void loadCloudSave(user.uid)
          .then(async (remoteSave) => {
            const local = saveRef.current;
            if (
              remoteSave &&
              (remoteSave.matchesPlayed > local.matchesPlayed ||
                remoteSave.ownedPlayerIds.length > local.ownedPlayerIds.length)
            ) {
              setSave(remoteSave);
              persistSave(remoteSave);
            } else {
              await syncSaveToCloud(user.uid, user.displayName ?? 'Manager', local);
            }
            setCloudSynced(true);
          })
          .catch(() => {
            setCloudSynced(false);
          })
          .finally(() => {
            setCloudBusy(false);
          });
      }
    });
    return () => unsub();
  }, []);

  // Sync live GK save difficulty cap to running FootballEngine
  useEffect(() => {
    engineRef.current?.setLiveGkSaveCap(liveConfig.settings.gkSaveCap);
  }, [liveConfig.settings.gkSaveCap]);

  // Sync RTL / LTR direction with selected language & mobile haptics setting
  useEffect(() => {
    const lang = save.settings.language;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [save.settings.language]);

  useEffect(() => {
    setHapticsEnabled(save.settings.mobileHaptics !== false);
  }, [save.settings.mobileHaptics]);

  // Load modular patches from /public/patches/manifest.json on boot
  useEffect(() => {
    void loadRuntimePatches().then(() => {
      engineRef.current?.applyPatchTuning();
    });
  }, []);

  const handleSaveChange = useCallback((next: SaveData) => {
    setSave(next);
    persistSave(next);
    if (isElectronDesktop()) {
      void backupSaveToDesktop('main_save', next);
    }
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSave((prev) => {
      const effectivePatch = { ...patch };
      if (typeof patch.mobileBatterySaver === 'boolean') {
        effectivePatch.graphicsQuality = patch.mobileBatterySaver ? 'SMOOTH' : 'AUTO';
      }
      const next: SaveData = {
        ...prev,
        settings: { ...prev.settings, ...effectivePatch },
      };
      persistSave(next);
      if (isElectronDesktop()) {
        void backupSaveToDesktop('main_save', next);
      }
      if (
        patch.pc &&
        (patch.pc.displayMode !== prev.settings.pc?.displayMode ||
          patch.pc.monitorIndex !== prev.settings.pc?.monitorIndex)
      ) {
        void applyDisplaySettings({
          displayMode: patch.pc.displayMode,
          monitorIndex: patch.pc.monitorIndex,
        });
      }
      return next;
    });
  }, []);

  const handleEngineReady = useCallback((engine: FootballEngine) => {
    engineRef.current = engine;
    setEngineInstance(engine);
    engine.setLiveGkSaveCap(liveConfigRef.current.settings.gkSaveCap);
  }, []);

  const handleCloudSignIn = useCallback(async () => {
    setCloudBusy(true);
    try {
      await signInWithGoogle();
    } catch {
      // user closed popup or sign-in cancelled
    } finally {
      setCloudBusy(false);
    }
  }, []);

  const handleCloudSignOut = useCallback(async () => {
    setCloudBusy(true);
    try {
      await signOutCloud();
      setCloudSynced(false);
    } finally {
      setCloudBusy(false);
    }
  }, []);

  const handleCloudSyncNow = useCallback(async () => {
    const u = cloudUserRef.current;
    if (!u || !u.emailVerified) return;
    setCloudBusy(true);
    try {
      await syncSaveToCloud(u.uid, u.displayName ?? 'Manager', saveRef.current);
      setCloudSynced(true);
    } catch {
      setCloudSynced(false);
    } finally {
      setCloudBusy(false);
    }
  }, []);

  const handleMatchFinish = useCallback(
    (result: { homeScore: number; awayScore: number; coinsAwarded: number; stats: MatchStats }) => {
      let computedNext: SaveData | null = null;
      setSave((prev) => {
        const won = result.homeScore > result.awayScore;
        const draw = result.homeScore === result.awayScore;
        const cMult = liveConfigRef.current.settings.coinMultiplier || 1;
        const gMult = liveConfigRef.current.settings.gpMultiplier || 1;
        const coinsGain = Math.round(result.coinsAwarded * cMult);
        const gpBase = (won ? 4500 : draw ? 2500 : 1200) + result.homeScore * 400;
        const gpGain = Math.round(gpBase * gMult);
        let next: SaveData = {
          ...prev,
          coins: prev.coins + coinsGain,
          gp: (prev.gp ?? 0) + gpGain,
          matchesPlayed: prev.matchesPlayed + 1,
          wins: prev.wins + (won ? 1 : 0),
          draws: prev.draws + (draw ? 1 : 0),
          losses: prev.losses + (!won && !draw ? 1 : 0),
          goalsScored: prev.goalsScored + result.homeScore,
        };
        if (matchContextRef.current === 'CUP') {
          if (cupSubContextRef.current === 'LEAGUE') {
            recordLeagueMatchResult(loadTournaments(), result.homeScore, result.awayScore);
            persistSave(next);
          } else if (cupSubContextRef.current === 'UCL') {
            recordUclMatchResult(loadTournaments(), result.homeScore, result.awayScore);
            persistSave(next);
          } else {
            next = advanceCup(next, won).nextSave;
          }
        } else {
          persistSave(next);
        }
        computedNext = next;
        return next;
      });

      if (activeCareerMatchRef.current) {
        const { slotId, fixtureId } = activeCareerMatchRef.current;
        const slot = loadCareerSlot(slotId);
        if (slot) {
          const fx = slot.fixtures.find((f) => f.id === fixtureId);
          const isAway = Boolean(fx && slot.currentClubId && fx.awayClubId === slot.currentClubId);
          const homeGoals = isAway ? result.awayScore : result.homeScore;
          const awayGoals = isAway ? result.homeScore : result.awayScore;
          const updated = applyPlayedFixtureToCareer(
            slot,
            fixtureId,
            homeGoals,
            awayGoals,
            'PLAYED_3D',
          );
          saveCareerSlot(updated);
        }
      }

      if (activePlayerCareerMatchRef.current) {
        const { fixtureId } = activePlayerCareerMatchRef.current;
        const rec = loadPlayerCareer();
        if (rec) {
          const fx = rec.fixtures.find((f) => f.id === fixtureId);
          const isAway = Boolean(fx && fx.awayClubId === rec.clubId);
          const homeGoals = isAway ? result.awayScore : result.homeScore;
          const awayGoals = isAway ? result.homeScore : result.awayScore;
          const userTeamGoals = isAway ? awayGoals : homeGoals;
          const won = userTeamGoals > (isAway ? homeGoals : awayGoals);
          const playerGoals = Math.min(userTeamGoals, Math.max(0, Math.round(userTeamGoals * 0.45)));
          const playerAssists = Math.max(0, Math.min(2, Math.floor((userTeamGoals - playerGoals) * 0.5)));
          const rating = Number(
            Math.min(10, Math.max(5.8, (won ? 7.2 : 6.4) + playerGoals * 0.8 + playerAssists * 0.4)).toFixed(1),
          );
          const updated = recordPlayerCareerMatch(rec, {
            fixtureId,
            homeGoals,
            awayGoals,
            playerGoals,
            playerAssists,
            rating,
            played3D: true,
          });
          savePlayerCareer(updated);
        }
      }

      if (activeMasterLeagueMatchRef.current) {
        const { fixtureId } = activeMasterLeagueMatchRef.current;
        const ml = loadMasterLeague();
        if (ml) {
          const fx = ml.fixtures.find((f) => f.id === fixtureId);
          const isAway = Boolean(fx && fx.awayClubId === ml.clubId);
          const homeGoals = isAway ? result.awayScore : result.homeScore;
          const awayGoals = isAway ? result.homeScore : result.awayScore;
          const updated = recordMasterLeagueMatch(ml, {
            fixtureId,
            homeGoals,
            awayGoals,
          });
          saveMasterLeague(updated);
        }
      }

      const u = cloudUserRef.current;
      if (u && u.emailVerified && computedNext) {
        const latestSave = computedNext;
        void syncSaveToCloud(u.uid, u.displayName ?? 'Manager', latestSave).catch(() => undefined);
        void submitMatchReport(u.uid, {
          context: matchContextRef.current === 'CUP' ? cupSubContextRef.current : matchContextRef.current,
          homeTeam: saveRef.current.settings.homeTeamId ?? 'Home FC',
          awayTeam: saveRef.current.settings.awayTeamId ?? 'Away FC',
          homeScore: result.homeScore,
          awayScore: result.awayScore,
          homeShots: result.stats.homeShots,
          awayShots: result.stats.awayShots,
          homeOnTarget: result.stats.homeOnTarget,
          awayOnTarget: result.stats.awayOnTarget,
          coinsAwarded: result.coinsAwarded,
        }).catch(() => undefined);
      }
    },
    [],
  );

  const launchMatch = useCallback(
    (mode: MatchMode, context: MatchContextType, difficultyOverride?: DifficultyLevel) => {
      void requestFullscreenLandscape();
      matchContextRef.current = context;
      setScreen('MATCH');
      engineRef.current?.startNewMatch(mode, context, difficultyOverride);
    },
    [],
  );

  const handleStartCupMatch = useCallback(
    (difficulty: DifficultyLevel, context: 'CUP' | 'LEAGUE' | 'UCL' = 'CUP') => {
      activeCareerMatchRef.current = null;
      activePlayerCareerMatchRef.current = null;
      activeMasterLeagueMatchRef.current = null;
      cupSubContextRef.current = context;
      engineRef.current?.configureLanMatch(null);
      launchMatch(save.settings.mode, 'CUP', difficulty);
    },
    [launchMatch, save.settings.mode],
  );

  const handleStartCareerMatch = useCallback(
    (payload: {
      slotId: string;
      fixtureId: string;
      homeClubId: string;
      awayClubId: string;
      homeColor: string;
      awayColor: string;
      weather: SaveData['settings']['weather'];
      difficulty: DifficultyLevel;
    }) => {
      activePlayerCareerMatchRef.current = null;
      activeMasterLeagueMatchRef.current = null;
      activeCareerMatchRef.current = { slotId: payload.slotId, fixtureId: payload.fixtureId };
      setReturnCareerSlotId(payload.slotId);
      setSave((prev) => {
        const next: SaveData = {
          ...prev,
          settings: { ...prev.settings, weather: payload.weather, difficulty: payload.difficulty },
        };
        persistSave(next);
        return next;
      });
      engineRef.current?.configureLanMatch(null);
      launchMatch('11v11', 'FRIENDLY', payload.difficulty);
    },
    [launchMatch],
  );

  const handleStartPlayerCareerMatch = useCallback(
    (payload: {
      fixtureId: string;
      homeTeamId: string;
      awayTeamId: string;
      weather: SaveData['settings']['weather'];
      difficulty: DifficultyLevel;
    }) => {
      activeCareerMatchRef.current = null;
      activeMasterLeagueMatchRef.current = null;
      activePlayerCareerMatchRef.current = { fixtureId: payload.fixtureId };
      setSave((prev) => {
        const next: SaveData = {
          ...prev,
          settings: {
            ...prev.settings,
            homeTeamId: payload.homeTeamId,
            awayTeamId: payload.awayTeamId,
            weather: payload.weather,
            difficulty: payload.difficulty,
          },
        };
        persistSave(next);
        return next;
      });
      engineRef.current?.configureLanMatch(null);
      launchMatch('11v11', 'FRIENDLY', payload.difficulty);
    },
    [launchMatch],
  );

  const handleStartMasterLeagueMatch = useCallback(
    (payload: {
      fixtureId: string;
      homeTeamId: string;
      awayTeamId: string;
      weather: SaveData['settings']['weather'];
      difficulty: DifficultyLevel;
    }) => {
      activeCareerMatchRef.current = null;
      activePlayerCareerMatchRef.current = null;
      activeMasterLeagueMatchRef.current = { fixtureId: payload.fixtureId };
      setSave((prev) => {
        const next: SaveData = {
          ...prev,
          settings: {
            ...prev.settings,
            homeTeamId: payload.homeTeamId,
            awayTeamId: payload.awayTeamId,
            weather: payload.weather,
            difficulty: payload.difficulty,
          },
        };
        persistSave(next);
        return next;
      });
      engineRef.current?.configureLanMatch(null);
      launchMatch('11v11', 'FRIENDLY', payload.difficulty);
    },
    [launchMatch],
  );

  const handleResetCup = useCallback(() => {
    setSave((prev) => resetCup(prev));
  }, []);

  const handleStartLocalMP = useCallback(() => {
    activeCareerMatchRef.current = null;
    activePlayerCareerMatchRef.current = null;
    activeMasterLeagueMatchRef.current = null;
    engineRef.current?.configureLanMatch(null);
    launchMatch(save.settings.mode, 'LOCAL_MP');
  }, [launchMatch, save.settings.mode]);

  const handleStartOnlineMatch = useCallback(
    (role: 'HOST' | 'GUEST', room: OnlineRoomInfo) => {
      activeCareerMatchRef.current = null;
      activePlayerCareerMatchRef.current = null;
      activeMasterLeagueMatchRef.current = null;
      setSave((prev) => {
        const next: SaveData = {
          ...prev,
          settings: {
            ...prev.settings,
            mode: room.mode,
            weather: room.weather,
            stadiumId: room.stadiumId,
            matchMinutes: room.matchMinutes,
            homeTeamId: room.host?.teamId ?? prev.settings.homeTeamId,
            awayTeamId: room.guest?.teamId ?? prev.settings.awayTeamId,
          },
        };
        persistSave(next);
        return next;
      });
      engineRef.current?.configureLanMatch(role, room.code);
      launchMatch(room.mode, 'REMOTE_LAN');
    },
    [launchMatch],
  );

  const handleStartTraining = useCallback((drill: TrainingDrill = 'FREE_PLAY') => {
    activeCareerMatchRef.current = null;
    activePlayerCareerMatchRef.current = null;
    activeMasterLeagueMatchRef.current = null;
    void requestFullscreenLandscape();
    engineRef.current?.configureLanMatch(null);
    matchContextRef.current = 'TRAINING';
    setScreen('MATCH');
    engineRef.current?.startTraining(drill);
  }, []);

  const handleSetControlMode = useCallback((mode: 'AUTO' | 'TOUCH' | 'DESKTOP') => {
    setSave((prev) => {
      const next: SaveData = {
        ...prev,
        settings: { ...prev.settings, controlMode: mode },
      };
      persistSave(next);
      return next;
    });
  }, []);

  const handleExitToMenu = useCallback(() => {
    if (matchContextRef.current === 'REMOTE_LAN') {
      friendMatchClient.leaveRoom();
    }
    engineRef.current?.configureLanMatch(null);
    engineRef.current?.returnToMenu();
    if (activeCareerMatchRef.current) {
      setReturnCareerSlotId(activeCareerMatchRef.current.slotId);
      activeCareerMatchRef.current = null;
      setScreen('MANAGER_CAREER');
      return;
    }
    if (activePlayerCareerMatchRef.current) {
      activePlayerCareerMatchRef.current = null;
      setScreen('PLAYER_CAREER');
      return;
    }
    if (activeMasterLeagueMatchRef.current) {
      activeMasterLeagueMatchRef.current = null;
      setScreen('MASTER_LEAGUE');
      return;
    }
    setScreen(matchContextRef.current === 'CUP' ? 'CUP' : 'MENU');
  }, []);

  const handleRematch = useCallback(() => {
    if (matchContextRef.current === 'TRAINING') {
      engineRef.current?.resetTrainingDrill();
    } else if (matchContextRef.current === 'REMOTE_LAN') {
      friendMatchClient.requestRematch();
      if (friendMatchClient.getRole() === 'HOST') {
        engineRef.current?.startNewMatch(save.settings.mode, 'REMOTE_LAN');
      }
    } else {
      engineRef.current?.startNewMatch(save.settings.mode, matchContextRef.current);
    }
  }, [save.settings.mode]);

  if (controllerMode.active) {
    return (
      <MobileControllerScreen
        initialCode={controllerMode.code}
        initialSlot={controllerMode.slot}
      />
    );
  }

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#070b11]">
      <OrientationGuard isAr={save.settings.language === 'ar'} inMatch={screen === 'MATCH'} />
      {/* 3D Stadium Viewport — Completely hidden while in separated menus */}
      <div className={screen === 'MATCH' ? 'block fixed inset-0 z-0' : 'hidden'}>
        <GameCanvas
          save={save}
          onEngineReady={handleEngineReady}
          onSnapshot={setSnapshot}
          onMatchFinish={handleMatchFinish}
        />
      </div>

      {screen === 'MENU' && (
        <MainMenu
          save={save}
          gamepadConnected={gamepad.connected}
          mobilePadsCount={mobilePads.connectedCount}
          cloudUser={
            cloudUser
              ? { uid: cloudUser.uid, displayName: cloudUser.displayName, email: cloudUser.email }
              : null
          }
          cloudBusy={cloudBusy}
          cloudSynced={cloudSynced}
          onCloudSignIn={handleCloudSignIn}
          onCloudSignOut={handleCloudSignOut}
          onCloudSyncNow={handleCloudSyncNow}
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
          onNavigate={setScreen}
          onOpenMatchHub={() => setScreen('MATCH_HUB')}
          onOpenMobilePads={() => setPadModalOpen(true)}
          onUpdateSettings={handleUpdateSettings}
        />
      )}

      {screen === 'MATCH_HUB' && (
        <MatchHubScreen
          settings={save.settings}
          initialTab={inviteRoomCode ? 'ONLINE' : 'OFFLINE'}
          initialRoomCode={inviteRoomCode}
          onUpdateSettings={handleUpdateSettings}
          onStartFriendly={(m, d) => {
            activeCareerMatchRef.current = null;
            activePlayerCareerMatchRef.current = null;
            activeMasterLeagueMatchRef.current = null;
            engineRef.current?.configureLanMatch(null);
            launchMatch(m, 'FRIENDLY', d);
          }}
          onStartTraining={handleStartTraining}
          onOpenCup={() => setScreen('CUP')}
          onStartLocalMP={handleStartLocalMP}
          onStartOnlineMatch={handleStartOnlineMatch}
          onOpenPlayerCareer={() => setScreen('PLAYER_CAREER')}
          onOpenMasterLeague={() => setScreen('MASTER_LEAGUE')}
          onOpenEngineStudio={() => setScreen('ENGINE_STUDIO')}
          onOpenAnimationStudio={() => setScreen('ANIMATION_STUDIO')}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'MATCH' && snapshot && (
        <MatchHUD
          snap={snapshot}
          language={save.settings.language}
          engine={engineRef.current}
          controlMode={save.settings.controlMode ?? 'AUTO'}
          floatingJoystick={save.settings.floatingJoystick !== false}
          gamepadConnected={gamepad.connected}
          onSetControlMode={handleSetControlMode}
          onExitToMenu={handleExitToMenu}
          onRematch={handleRematch}
        />
      )}

      {screen === 'SQUAD' && (
        <SquadScreen
          save={save}
          onSaveChange={handleSaveChange}
          onUpdateSettings={handleUpdateSettings}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'REWARDS' && (
        <RewardsScreen
          save={save}
          onSaveChange={handleSaveChange}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'PACKS' && (
        <PacksScreen
          save={save}
          onSaveChange={handleSaveChange}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'STORE' && (
        <StoreScreen
          save={save}
          onSaveChange={handleSaveChange}
          onOpenPacks={() => setScreen('PACKS')}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'CUP' && (
        <CupScreen
          save={save}
          onStartCupMatch={handleStartCupMatch}
          onResetCup={handleResetCup}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'MANAGER_CAREER' && (
        <ManagerCareerScreen
          language={save.settings.language}
          initialSlotId={returnCareerSlotId}
          onStartCareerMatch={handleStartCareerMatch}
          onSwitchCareerMode={(mode) => setScreen(mode)}
          onBack={() => {
            setReturnCareerSlotId(null);
            setScreen('MENU');
          }}
        />
      )}

      {screen === 'PLAYER_CAREER' && (
        <PlayerCareerScreen
          language={save.settings.language}
          onStartMatch={handleStartPlayerCareerMatch}
          onSwitchCareerMode={(mode) => setScreen(mode)}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'MASTER_LEAGUE' && (
        <MasterLeagueScreen
          language={save.settings.language}
          onStartMatch={handleStartMasterLeagueMatch}
          onSwitchCareerMode={(mode) => setScreen(mode)}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'ANIMATION_STUDIO' && (
        <AnimationStudioScreen
          save={save}
          onSaveChange={handleSaveChange}
          onOpenEngineStudio={() => setScreen('ENGINE_STUDIO')}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'ENGINE_STUDIO' && (
        <EngineStudioScreen
          save={save}
          onSaveChange={handleSaveChange}
          onOpenAnimationStudio={() => setScreen('ANIMATION_STUDIO')}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'MULTIPLAYER' && (
        <MultiplayerScreen
          settings={save.settings}
          initialRoomCode={inviteRoomCode}
          onStartLocalMP={handleStartLocalMP}
          onStartOnlineMatch={handleStartOnlineMatch}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'SETTINGS' && (
        <SettingsModal
          settings={save.settings}
          saveData={save}
          gamepadConnected={gamepad.connected}
          gamepadName={gamepad.name}
          gamepadBrand={gamepad.brand}
          pcTelemetry={snapshot?.pcTelemetry}
          onUpdate={handleUpdateSettings}
          onPatchesChanged={() => engineRef.current?.applyPatchTuning()}
          onPreviewCommentary={() => engineRef.current?.previewCommentary()}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'ADMIN' && (
        <AdminControlApp
          language={save.settings.language}
          onBackToGame={() => {
            try {
              if (window.location.search.includes('admin=1') || window.location.pathname.toLowerCase().startsWith('/admin')) {
                window.history.replaceState({}, '', '/');
              }
            } catch {
              // ignore
            }
            setScreen('MENU');
          }}
        />
      )}

      {/* Wireless Mobile Gamepad Pairing Modal (QR Codes for P1 & P2) */}
      <MobilePadModal
        open={padModalOpen}
        onClose={() => setPadModalOpen(false)}
        padCode={mobilePads.padCode}
        hosting={mobilePads.hosting}
        p1Status={mobilePads.p1Status}
        p2Status={mobilePads.p2Status}
        error={mobilePads.error}
        onStartHosting={mobilePads.startHosting}
        buildControllerUrl={mobilePads.buildControllerUrl}
        onStartLocalMatch={handleStartLocalMP}
      />

      {/* Global Cloud Leaderboard Modal */}
      <LeaderboardModal
        open={leaderboardOpen}
        isAr={save.settings.language === 'ar'}
        save={save}
        currentUid={cloudUser?.uid ?? null}
        onClose={() => setLeaderboardOpen(false)}
      />

      {/* Live Broadcast Toast pushed from Control App */}
      {lastBroadcast && (
        <button
          type="button"
          onClick={clearBroadcast}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-2xl border-2 shadow-2xl bg-[#041029]/95 text-white text-xs sm:text-sm font-black max-w-[92vw] cursor-pointer"
          style={{ borderColor: lastBroadcast.accent }}
        >
          <span>{save.settings.language === 'ar' ? lastBroadcast.messageAr : lastBroadcast.messageEn}</span>
        </button>
      )}

      {pcRecoveryNotice && (
        <button
          type="button"
          onClick={() => setPcRecoveryNotice('')}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl border border-emerald-400/50 bg-[#061820]/95 text-emerald-200 text-xs font-bold shadow-xl cursor-pointer"
        >
          {pcRecoveryNotice}
        </button>
      )}
    </div>
  );
}
