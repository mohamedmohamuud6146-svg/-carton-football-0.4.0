import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  Check,
  Download,
  Play,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { CAREER_FORMATIONS } from '../data/managerCareer/careerConfig';
import { createSeedCareerClubs } from '../data/managerCareer/clubs';
import {
  advanceCareerToNextSeason,
  attemptCareerTransfer,
  careerDifficultyToMatchDifficulty,
  createNewCareerRecord,
  getNextUserFixture,
  getSortedStandings,
  promoteCareerYouthProspect,
  renewCareerPlayerContract,
  runCareerWeeklyTraining,
  simulateNextCareerRound,
  upgradeCareerFacility,
  type CareerFacilityKey,
  type CareerTrainingFocus,
} from '../services/managerCareer/careerRuntime';
import {
  deleteCareerSlot,
  exportCareerSlotJson,
  listCareerSlots,
  loadCareerSlot,
  saveCareerSlot,
} from '../services/managerCareer/careerStorage';
import { scoutYouthAcademy, type ScoutedYouthProspect } from '../services/managerCareer/leagueSimulator';
import type { DifficultyLevel, Position } from '../types/game';
import type {
  CareerDifficulty,
  CareerFormationId,
  CareerMentality,
  CareerSlotSummary,
  DefensiveBlockStyle,
  ManagerCareerRecord,
  TacticalIdentity,
} from '../types/managerCareer';

interface ManagerCareerScreenProps {
  language: 'ar' | 'en';
  initialSlotId?: string | null;
  onStartCareerMatch: (payload: {
    slotId: string;
    fixtureId: string;
    homeClubId: string;
    awayClubId: string;
    homeColor: string;
    awayColor: string;
    weather: ManagerCareerRecord['fixtures'][number]['weather'];
    difficulty: DifficultyLevel;
  }) => void;
  onSwitchCareerMode?: (mode: 'PLAYER_CAREER' | 'MASTER_LEAGUE') => void;
  onBack: () => void;
}

type WorkspaceTab = 'OVERVIEW' | 'LEAGUE' | 'SQUAD' | 'TRANSFERS' | 'ACADEMY';

const IDENTITIES: Array<{ id: TacticalIdentity; ar: string; en: string }> = [
  { id: 'BALANCED', ar: 'متوازن', en: 'Balanced' },
  { id: 'POSSESSION', ar: 'استحواذ', en: 'Possession' },
  { id: 'HIGH_PRESS', ar: 'ضغط عالٍ', en: 'High Press' },
  { id: 'COUNTER_ATTACK', ar: 'مرتدات سريعة', en: 'Counter Attack' },
  { id: 'DIRECT', ar: 'لعب مباشر', en: 'Direct Play' },
];

const DIFFICULTIES: Array<{ id: CareerDifficulty; ar: string; en: string }> = [
  { id: 'EASY', ar: 'سهل', en: 'Easy' },
  { id: 'NORMAL', ar: 'عادي', en: 'Normal' },
  { id: 'HARD', ar: 'صعب', en: 'Hard' },
  { id: 'LEGENDARY', ar: 'أسطوري', en: 'Legendary' },
];

const MENTALITIES: Array<{ id: CareerMentality; ar: string; en: string }> = [
  { id: 'DEFENSIVE', ar: 'دفاعي', en: 'Defensive' },
  { id: 'BALANCED', ar: 'متوازن', en: 'Balanced' },
  { id: 'ATTACKING', ar: 'هجومي', en: 'Attacking' },
];

const BLOCKS: Array<{ id: DefensiveBlockStyle; ar: string; en: string }> = [
  { id: 'LOW_BLOCK', ar: 'كتلة منخفضة', en: 'Low Block' },
  { id: 'MID_BLOCK', ar: 'ضغط متوسط', en: 'Mid Block' },
  { id: 'HIGH_PRESS', ar: 'ضغط عالٍ', en: 'High Press' },
];

const TRANSFER_POSITIONS: Array<Position | 'ALL'> = ['ALL', 'GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];

export function ManagerCareerScreen({
  language,
  initialSlotId = null,
  onStartCareerMatch,
  onSwitchCareerMode,
  onBack,
}: ManagerCareerScreenProps) {
  const isAr = language === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  const [slots, setSlots] = useState<CareerSlotSummary[]>(() => listCareerSlots());
  const [activeRecord, setActiveRecord] = useState<ManagerCareerRecord | null>(() => {
    if (initialSlotId) return loadCareerSlot(initialSlotId);
    return null;
  });
  const [showCreator, setShowCreator] = useState(() => listCareerSlots().length === 0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [tab, setTab] = useState<WorkspaceTab>('OVERVIEW');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // New Career form state
  const seedClubs = useMemo(() => createSeedCareerClubs().filter((c) => c.leagueId === 'lg_premier'), []);
  const [mgrNameEn, setMgrNameEn] = useState('Tariq Al-Mansour');
  const [mgrNameAr, setMgrNameAr] = useState('طارق المنصور');
  const [mgrNat, setMgrNat] = useState('SAU');
  const [mgrIdentity, setMgrIdentity] = useState<TacticalIdentity>('HIGH_PRESS');
  const [mgrDiff, setMgrDiff] = useState<CareerDifficulty>('NORMAL');
  const [selectedClubId, setSelectedClubId] = useState(seedClubs[0]?.id ?? 'mc_solaris_fc');

  // Transfers state
  const [searchQuery, setSearchQuery] = useState('');
  const [posFilter, setPosFilter] = useState<Position | 'ALL'>('ALL');
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [offerFeeM, setOfferFeeM] = useState('');
  const [offerWageK, setOfferWageK] = useState('');
  const [offerYears, setOfferYears] = useState(3);

  // Academy state
  const [scoutSeedBump, setScoutSeedBump] = useState(1);
  const [promotedIds, setPromotedIds] = useState<string[]>([]);

  // League fixture round filter
  const [fixtureRound, setFixtureRound] = useState<number | 'ALL'>('ALL');

  const flash = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback((cur) => (cur?.text === text ? null : cur)), 3400);
  };

  const commitRecord = (next: ManagerCareerRecord) => {
    const res = saveCareerSlot(next);
    if (!res.ok) {
      flash(
        'err',
        res.reason === 'SLOT_LIMIT'
          ? isAr
            ? 'الحد الأقصى 6 حفظات. احذف حفظة قديمة أولاً.'
            : 'Maximum 6 career slots reached. Delete an old save first.'
          : isAr
          ? 'فشل حفظ المسيرة.'
          : 'Failed to save career.',
      );
      return false;
    }
    setActiveRecord(next);
    setSlots(listCareerSlots());
    return true;
  };

  const handleCreateCareer = () => {
    const created = createNewCareerRecord({
      managerNameEn: mgrNameEn,
      managerNameAr: mgrNameAr,
      nationality: mgrNat,
      clubId: selectedClubId,
      identity: mgrIdentity,
      careerDifficulty: mgrDiff,
    });
    if (commitRecord(created)) {
      setShowCreator(false);
      setTab('OVERVIEW');
      flash('ok', isAr ? 'تم إنشاء المسيرة بنجاح!' : 'Career created successfully!');
    }
  };

  const handleContinueSlot = (slotId: string) => {
    const loaded = loadCareerSlot(slotId);
    if (!loaded) {
      flash('err', isAr ? 'تعذر تحميل المسيرة.' : 'Could not load career save.');
      return;
    }
    setActiveRecord(loaded);
    setShowCreator(false);
    setTab('OVERVIEW');
  };

  const handleDeleteSlot = (slotId: string) => {
    const res = deleteCareerSlot(slotId, true);
    if (res.ok) {
      setSlots(listCareerSlots());
      setConfirmDeleteId(null);
      if (activeRecord?.slotId === slotId) setActiveRecord(null);
      flash('ok', isAr ? 'تم حذف المسيرة.' : 'Career slot deleted.');
    }
  };

  const handleExportSlot = (slotId: string) => {
    const json = exportCareerSlotJson(slotId);
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slotId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentClub = activeRecord?.clubs.find((c) => c.id === activeRecord.currentClubId) ?? null;
  const standings = useMemo(
    () => (activeRecord ? getSortedStandings(activeRecord) : []),
    [activeRecord],
  );
  const nextFixture = useMemo(
    () => (activeRecord ? getNextUserFixture(activeRecord) : null),
    [activeRecord],
  );
  const clubPosition = standings.findIndex((s) => s.clubId === currentClub?.id) + 1;

  const userSquad = useMemo(() => {
    if (!activeRecord || !currentClub) return [];
    return activeRecord.players
      .filter((p) => p.clubId === currentClub.id)
      .sort((a, b) => b.ovr - a.ovr);
  }, [activeRecord, currentClub]);

  const transferCandidates = useMemo(() => {
    if (!activeRecord || !currentClub) return [];
    const q = searchQuery.trim().toLowerCase();
    return activeRecord.players
      .filter((p) => {
        if (p.clubId === currentClub.id) return false;
        if (posFilter !== 'ALL' && p.position !== posFilter) return false;
        if (!q) return true;
        return (
          p.nameEn.toLowerCase().includes(q) ||
          p.nameAr.includes(q) ||
          p.position.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 40);
  }, [activeRecord, currentClub, searchQuery, posFilter]);

  const prospects = useMemo<ScoutedYouthProspect[]>(() => {
    if (!activeRecord || !currentClub) return [];
    return scoutYouthAcademy(
      currentClub.facilities.youthAcademyLevel,
      4,
      activeRecord.seed + scoutSeedBump * 73,
    ).filter((p) => !promotedIds.includes(p.id));
  }, [activeRecord, currentClub, scoutSeedBump, promotedIds]);

  const maxRound = useMemo(() => {
    if (!activeRecord) return 1;
    return activeRecord.fixtures.reduce((m, f) => Math.max(m, f.matchday), 1);
  }, [activeRecord]);

  const visibleFixtures = useMemo(() => {
    if (!activeRecord) return [];
    return activeRecord.fixtures
      .filter((f) => (fixtureRound === 'ALL' ? true : f.matchday === fixtureRound))
      .sort((a, b) => a.matchday - b.matchday);
  }, [activeRecord, fixtureRound]);

  const clubMap = useMemo(() => {
    const m = new Map<string, NonNullable<typeof currentClub>>();
    activeRecord?.clubs.forEach((c) => m.set(c.id, c));
    return m;
  }, [activeRecord]);

  const handleSimulateRound = () => {
    if (!activeRecord || !nextFixture) return;
    const updated = simulateNextCareerRound(activeRecord);
    if (commitRecord(updated)) {
      flash('ok', isAr ? `تمت محاكاة الجولة ${nextFixture.matchday}.` : `Matchday ${nextFixture.matchday} simulated.`);
    }
  };

  const handlePlayNext3D = () => {
    if (!activeRecord || !nextFixture) return;
    const home = clubMap.get(nextFixture.homeClubId);
    const away = clubMap.get(nextFixture.awayClubId);
    onStartCareerMatch({
      slotId: activeRecord.slotId,
      fixtureId: nextFixture.id,
      homeClubId: nextFixture.homeClubId,
      awayClubId: nextFixture.awayClubId,
      homeColor: home?.primaryColor ?? '#ffffff',
      awayColor: away?.primaryColor ?? '#1d4ed8',
      weather: nextFixture.weather,
      difficulty: careerDifficultyToMatchDifficulty(activeRecord.careerDifficulty),
    });
  };

  const handleUpdateTactics = (patch: Partial<ManagerCareerRecord['activeTactics']>) => {
    if (!activeRecord) return;
    const next: ManagerCareerRecord = {
      ...activeRecord,
      activeTactics: { ...activeRecord.activeTactics, ...patch },
    };
    commitRecord(next);
  };

  const handleSelectTransferTarget = (playerId: string) => {
    const p = activeRecord?.players.find((pl) => pl.id === playerId);
    if (!p) return;
    setSelectedTargetId(playerId);
    setOfferFeeM(String(p.marketValueM));
    setOfferWageK(String(p.contract.weeklyWageK));
    setOfferYears(3);
  };

  const handleSubmitOffer = () => {
    if (!activeRecord || !selectedTargetId) return;
    const fee = Math.max(0, Number(offerFeeM) || 0);
    const wage = Math.max(1, Number(offerWageK) || 1);
    const res = attemptCareerTransfer(activeRecord, selectedTargetId, fee, wage, offerYears);
    if (res.ok) {
      commitRecord(res.record);
      setSelectedTargetId(null);
      flash('ok', isAr ? 'تمت الصفقة بنجاح!' : 'Transfer completed!');
    } else {
      const msgMap: Record<string, string> = {
        offer_too_low: isAr ? 'العرض أقل من قيمة اللاعب المطلوبة.' : 'Offer is below the club valuation.',
        insufficient_transfer_budget: isAr ? 'ميزانية الانتقالات غير كافية.' : 'Insufficient transfer budget.',
        insufficient_wage_budget: isAr ? 'ميزانية الرواتب غير كافية.' : 'Insufficient wage budget.',
      };
      flash('err', msgMap[res.reason] ?? (isAr ? 'تم رفض العرض.' : 'Offer rejected.'));
    }
  };

  const handlePromoteYouth = (prospect: ScoutedYouthProspect) => {
    if (!activeRecord) return;
    const next = promoteCareerYouthProspect(activeRecord, prospect);
    if (commitRecord(next)) {
      setPromotedIds((prev) => [...prev, prospect.id]);
      flash('ok', isAr ? `تم تصعيد ${prospect.name} للفريق الأول.` : `${prospect.name} promoted to first team.`);
    }
  };

  const handleUpgradeFacility = (key: CareerFacilityKey, costM: number) => {
    if (!activeRecord) return;
    const res = upgradeCareerFacility(activeRecord, key, costM);
    if (res.ok) {
      commitRecord(res.record);
      flash('ok', isAr ? 'تمت ترقية المرفق بنجاح.' : 'Facility upgraded.');
    } else {
      flash('err', isAr ? 'الرصيد غير كافٍ أو المرفق بأقصى مستوى.' : 'Insufficient funds or max level reached.');
    }
  };

  const handleRunTraining = (focus: CareerTrainingFocus) => {
    if (!activeRecord) return;
    const res = runCareerWeeklyTraining(activeRecord, focus);
    if (commitRecord(res.record)) {
      flash(
        'ok',
        res.upgradedCount > 0
          ? isAr
            ? `اكتمل التدريب! تطور ${res.upgradedCount} لاعب (+1 OVR).`
            : `Training done! ${res.upgradedCount} player(s) gained +1 OVR.`
          : isAr
            ? 'اكتملت الحصة التدريبية وارتفعت الجاهزية.'
            : 'Training session complete. Squad sharpness improved.',
      );
    }
  };

  const handleRenewContract = (playerId: string, currentWageK: number) => {
    if (!activeRecord) return;
    const nextWage = Math.max(currentWageK, Math.round(currentWageK * 1.1));
    const res = renewCareerPlayerContract(activeRecord, playerId, 2, nextWage);
    if (res.ok) {
      commitRecord(res.record);
      flash('ok', isAr ? 'تم تجديد العقد لمدة سنتين.' : 'Contract renewed for +2 years.');
    } else {
      flash('err', isAr ? 'ميزانية الرواتب لا تكفي لتجديد العقد.' : 'Insufficient wage budget for renewal.');
    }
  };

  const handleAdvanceSeason = () => {
    if (!activeRecord) return;
    const next = advanceCareerToNextSeason(activeRecord);
    if (commitRecord(next)) {
      flash('ok', isAr ? `انطلق الموسم ${next.season}!` : `Season ${next.season} has begun!`);
    }
  };

  return (
    <div className="fixed inset-0 z-30 h-[100dvh] w-screen bg-[#0b1626] text-[#eef2f6] flex flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-[#091322] border-b border-[#d4af37]/25 safe-pad-x safe-pad-t">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (activeRecord) {
                setActiveRecord(null);
                setShowCreator(false);
              } else {
                onBack();
              }
            }}
            className="w-9 h-9 rounded-lg border border-white/15 bg-[#102038] hover:bg-[#19304f] flex items-center justify-center cursor-pointer shrink-0"
            aria-label={isAr ? 'رجوع' : 'Back'}
          >
            <BackIcon className="w-4 h-4 text-[#f3f5f8]" />
          </button>
          <div className="w-8 h-8 rounded-lg border border-[#d4af37]/50 bg-[#12243d] flex items-center justify-center shrink-0">
            <Briefcase className="w-4 h-4 text-[#d4af37]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold text-[#f7f4eb] truncate">
              {activeRecord && currentClub
                ? isAr
                  ? currentClub.nameAr
                  : currentClub.nameEn
                : isAr
                ? 'مسيرة مدرب احترافية'
                : 'Manager Career'}
            </h1>
            <div className="text-[11px] text-[#a9bbd0] truncate tabular-nums">
              {activeRecord ? (
                <>
                  <span>{isAr ? activeRecord.manager.nameAr : activeRecord.manager.nameEn}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{isAr ? `الموسم ${activeRecord.season}` : `Season ${activeRecord.season}`}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{activeRecord.currentDateIso}</span>
                </>
              ) : isAr ? (
                `${slots.length} / 6 ملفات حفظ`
              ) : (
                `${slots.length} / 6 save slots`
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {activeRecord && currentClub && (
            <div className="hidden lg:flex items-center gap-2 text-xs font-bold text-[#e7ca6a] tabular-nums px-3 py-1.5 rounded-lg bg-[#102038] border border-[#d4af37]/25">
              <span>{isAr ? 'الميزانية' : 'Budget'}: €{currentClub.finances.transferBudgetM.toFixed(1)}M</span>
            </div>
          )}
          {onSwitchCareerMode && (
            <>
              <button
                type="button"
                onClick={() => onSwitchCareerMode('PLAYER_CAREER')}
                className="px-2.5 py-1.5 rounded-lg border border-cyan-400/35 bg-[#102038] hover:bg-[#19304f] text-cyan-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                {isAr ? 'مسيرة لاعب' : 'Player Career'}
              </button>
              <button
                type="button"
                onClick={() => onSwitchCareerMode('MASTER_LEAGUE')}
                className="px-2.5 py-1.5 rounded-lg border border-amber-400/35 bg-[#102038] hover:bg-[#19304f] text-amber-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                {isAr ? 'ماستر ليج' : 'Master League'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-1.5 rounded-lg border border-white/15 bg-[#102038] hover:bg-[#19304f] text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            {isAr ? 'الرئيسية' : 'Main Menu'}
          </button>
        </div>
      </header>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`shrink-0 px-4 py-2 text-xs font-bold text-center border-b ${
            feedback.type === 'ok'
              ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Save Hub / New Career Creator */}
      {!activeRecord && (
        <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-5">
          <div className="max-w-5xl mx-auto flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-[#f7f4eb]">
                  {isAr ? 'ملفات المسيرة' : 'Career Save Slots'}
                </h2>
                <p className="text-xs text-[#9fb1c6]">
                  {isAr
                    ? 'اختر مسيرة سابقة للمتابعة أو ابدأ رحلة تدريب جديدة متعددة المواسم.'
                    : 'Continue an existing career or start a new multi-season club journey.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreator((v) => !v)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#d4af37] hover:bg-[#e2c15d] text-[#0b1626] text-xs font-extrabold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{showCreator ? (isAr ? 'إخفاء النموذج' : 'Hide Creator') : isAr ? 'مسيرة جديدة' : 'New Career'}</span>
              </button>
            </div>

            {slots.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {slots.map((slot) => (
                  <div
                    key={slot.slotId}
                    className="rounded-xl border border-white/12 bg-[#102038] p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-[#f7f4eb] truncate">
                          {isAr ? slot.clubNameAr : slot.clubNameEn}
                        </div>
                        <div className="text-[11px] text-[#a9bbd0] truncate tabular-nums">
                          {isAr ? slot.managerNameAr : slot.managerNameEn} · {isAr ? `موسم ${slot.season}` : `S${slot.season}`} · {slot.currentDateIso}
                        </div>
                      </div>
                      <div className="text-xs font-bold text-[#e7ca6a] tabular-nums shrink-0">
                        {slot.boardConfidence}%
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => handleContinueSlot(slot.slotId)}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#d4af37] hover:bg-[#e2c15d] text-[#0b1626] text-xs font-extrabold cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{isAr ? 'متابعة المسيرة' : 'Continue'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportSlot(slot.slotId)}
                        className="w-9 h-9 rounded-lg border border-white/15 bg-[#0b1626] hover:bg-[#162b49] flex items-center justify-center cursor-pointer"
                        title={isAr ? 'تصدير JSON' : 'Export JSON'}
                      >
                        <Download className="w-4 h-4 text-[#cbd8e6]" />
                      </button>
                      {confirmDeleteId === slot.slotId ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteSlot(slot.slotId)}
                            className="px-2.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                          >
                            {isAr ? 'تأكيد' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-2 rounded-lg border border-white/15 text-[11px] font-bold cursor-pointer"
                          >
                            {isAr ? 'إلغاء' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(slot.slotId)}
                          className="w-9 h-9 rounded-lg border border-white/15 bg-[#0b1626] hover:bg-rose-950/70 flex items-center justify-center cursor-pointer"
                          title={isAr ? 'حذف' : 'Delete'}
                        >
                          <Trash2 className="w-4 h-4 text-rose-300" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {showCreator && (
              <section className="rounded-xl border border-[#d4af37]/30 bg-[#0f1f36] p-4 sm:p-5 flex flex-col gap-4">
                <h3 className="text-sm font-extrabold text-[#e7ca6a] uppercase tracking-wider">
                  {isAr ? 'إنشاء مسيرة جديدة' : 'Create New Career'}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[#c1cfdf]">
                    <span>{isAr ? 'اسم المدرب (عربي)' : 'Manager Name (AR)'}</span>
                    <input
                      value={mgrNameAr}
                      onChange={(e) => setMgrNameAr(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-[#091322] border border-white/15 text-[#f7f4eb] text-xs outline-none focus:border-[#d4af37]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[#c1cfdf]">
                    <span>{isAr ? 'اسم المدرب (إنجليزي)' : 'Manager Name (EN)'}</span>
                    <input
                      value={mgrNameEn}
                      onChange={(e) => setMgrNameEn(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-[#091322] border border-white/15 text-[#f7f4eb] text-xs outline-none focus:border-[#d4af37]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[#c1cfdf]">
                    <span>{isAr ? 'الجنسية (رمز)' : 'Nationality Code'}</span>
                    <input
                      value={mgrNat}
                      maxLength={3}
                      onChange={(e) => setMgrNat(e.target.value.toUpperCase())}
                      className="px-3 py-2 rounded-lg bg-[#091322] border border-white/15 text-[#f7f4eb] text-xs uppercase outline-none focus:border-[#d4af37]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[#c1cfdf]">
                      {isAr ? 'الهوية التكتيكية' : 'Tactical Identity'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {IDENTITIES.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setMgrIdentity(item.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                            mgrIdentity === item.id
                              ? 'bg-[#d4af37] text-[#0b1626] border-[#e8cb6e]'
                              : 'bg-[#091322] text-[#c7d5e4] border-white/15 hover:border-[#d4af37]/40'
                          }`}
                        >
                          {isAr ? item.ar : item.en}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[#c1cfdf]">
                      {isAr ? 'الصعوبة' : 'Difficulty'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {DIFFICULTIES.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setMgrDiff(item.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                            mgrDiff === item.id
                              ? 'bg-[#d4af37] text-[#0b1626] border-[#e8cb6e]'
                              : 'bg-[#091322] text-[#c7d5e4] border-white/15 hover:border-[#d4af37]/40'
                          }`}
                        >
                          {isAr ? item.ar : item.en}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-[#c1cfdf]">
                    {isAr ? 'اختر النادي الذي ستتولى تدريبه' : 'Select Starting Club'}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {seedClubs.map((club) => {
                      const active = selectedClubId === club.id;
                      return (
                        <button
                          key={club.id}
                          type="button"
                          onClick={() => setSelectedClubId(club.id)}
                          className={`rounded-lg border p-3 text-start cursor-pointer transition-colors ${
                            active
                              ? 'border-[#d4af37] bg-[#162b49]'
                              : 'border-white/12 bg-[#091322] hover:border-white/30'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span
                              className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                              style={{ backgroundColor: club.primaryColor }}
                            />
                            <span className="text-[11px] font-bold text-[#e7ca6a] tabular-nums">
                              OVR {club.squadStrength}
                            </span>
                          </div>
                          <div className="text-xs font-extrabold text-[#f7f4eb] truncate">
                            {isAr ? club.nameAr : club.nameEn}
                          </div>
                          <div className="text-[10px] text-[#9fb1c6] tabular-nums mt-0.5">
                            €{club.finances.transferBudgetM}M · {isAr ? club.stadiumNameAr : club.stadiumNameEn}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleCreateCareer}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#d4af37] hover:bg-[#e2c15d] text-[#0b1626] text-xs font-extrabold cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isAr ? 'ابدأ المسيرة الآن' : 'Launch Career'}</span>
                  </button>
                </div>
              </section>
            )}
          </div>
        </main>
      )}

      {/* Active Career Workspace */}
      {activeRecord && currentClub && (
        <>
          <nav className="shrink-0 flex items-center gap-1 px-4 sm:px-6 bg-[#0d1c31] border-b border-white/10 overflow-x-auto">
            {(
              [
                { id: 'OVERVIEW', ar: 'نظرة عامة', en: 'Overview', icon: Briefcase },
                { id: 'LEAGUE', ar: 'الترتيب والمباريات', en: 'League', icon: Trophy },
                { id: 'SQUAD', ar: 'التشكيلة والتكتيك', en: 'Squad & Tactics', icon: Shield },
                { id: 'TRANSFERS', ar: 'الانتقالات', en: 'Transfers', icon: Users },
                { id: 'ACADEMY', ar: 'الأكاديمية والمرافق', en: 'Academy', icon: Sparkles },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-[#d4af37] text-[#e7ca6a]'
                      : 'border-transparent text-[#a8bad0] hover:text-[#f7f4eb]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{isAr ? item.ar : item.en}</span>
                </button>
              );
            })}
          </nav>

          <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4">
            <div className="max-w-6xl mx-auto flex flex-col gap-4">
              {tab === 'OVERVIEW' && (
                <>
                  {/* Single Unboxed KPI Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 rounded-xl border border-white/12 bg-[#102038] p-4">
                    <div>
                      <div className="text-[10px] uppercase text-[#9fb1c6] font-semibold">
                        {isAr ? 'الترتيب' : 'Position'}
                      </div>
                      <div className="text-xl font-extrabold text-[#e7ca6a] tabular-nums">
                        #{clubPosition || 1}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-[#9fb1c6] font-semibold">
                        {isAr ? 'الرصيد' : 'Balance'}
                      </div>
                      <div className="text-xl font-extrabold text-[#f7f4eb] tabular-nums">
                        €{currentClub.finances.balanceM.toFixed(1)}M
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-[#9fb1c6] font-semibold">
                        {isAr ? 'ميزانية السوق' : 'Transfer Budget'}
                      </div>
                      <div className="text-xl font-extrabold text-emerald-300 tabular-nums">
                        €{currentClub.finances.transferBudgetM.toFixed(1)}M
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-[#9fb1c6] font-semibold">
                        {isAr ? 'فائض الرواتب' : 'Wage Free'}
                      </div>
                      <div className="text-xl font-extrabold text-[#f7f4eb] tabular-nums">
                        €{Math.max(0, currentClub.finances.wageBudgetK - currentClub.finances.committedWagesK)}K
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-[#9fb1c6] font-semibold">
                        {isAr ? 'ثقة الإدارة' : 'Board Confidence'}
                      </div>
                      <div className="text-xl font-extrabold text-[#e7ca6a] tabular-nums">
                        {activeRecord.boardConfidence}%
                      </div>
                    </div>
                  </div>

                  {/* Next Fixture Card */}
                  <section className="rounded-xl border border-[#d4af37]/30 bg-[#102038] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    {nextFixture ? (
                      <>
                        <div className="flex flex-col gap-1">
                          <div className="text-[11px] font-bold text-[#e7ca6a] uppercase flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5" />
                            <span>
                              {isAr ? `الجولة ${nextFixture.matchday}` : `Matchday ${nextFixture.matchday}`} · {nextFixture.dateIso} · {nextFixture.weather}
                            </span>
                          </div>
                          <div className="text-lg sm:text-xl font-extrabold text-[#f7f4eb]">
                            {isAr
                              ? clubMap.get(nextFixture.homeClubId)?.nameAr
                              : clubMap.get(nextFixture.homeClubId)?.nameEn}{' '}
                            <span className="text-[#d4af37] mx-1">VS</span>{' '}
                            {isAr
                              ? clubMap.get(nextFixture.awayClubId)?.nameAr
                              : clubMap.get(nextFixture.awayClubId)?.nameEn}
                          </div>
                          <div className="text-xs text-[#a9bbd0] tabular-nums">
                            {isAr
                              ? `سجلك: ${activeRecord.careerStats.wins}ف · ${activeRecord.careerStats.draws}ت · ${activeRecord.careerStats.losses}خ`
                              : `Record: ${activeRecord.careerStats.wins}W · ${activeRecord.careerStats.draws}D · ${activeRecord.careerStats.losses}L`}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={handlePlayNext3D}
                            className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#d4af37] hover:bg-[#e2c15d] text-[#0b1626] text-xs font-extrabold cursor-pointer whitespace-nowrap"
                          >
                            <Play className="w-4 h-4" />
                            <span>{isAr ? 'العب المباراة' : 'Play 3D Match'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleSimulateRound}
                            className="px-4 py-2.5 rounded-lg border border-white/20 bg-[#091322] hover:bg-[#162b49] text-[#eef2f6] text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            {isAr ? 'محاكاة الجولة' : 'Sim Round'}
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex flex-col gap-0.5">
                          <div className="text-sm font-extrabold text-[#e7ca6a]">
                            {isAr ? `اكتملت مباريات الموسم ${activeRecord.season}!` : `Season ${activeRecord.season} Complete!`}
                          </div>
                          <div className="text-xs text-[#a9bbd0]">
                            {isAr
                              ? 'احفظ النتائج وتسلّم الجائزة المالية وابدأ الموسم الجديد.'
                              : 'Archive results, collect prize money, and kick off next season.'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleAdvanceSeason}
                          className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#d4af37] hover:bg-[#e2c15d] text-[#0b1626] text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Trophy className="w-4 h-4" />
                          <span>{isAr ? `ابدأ الموسم ${activeRecord.season + 1}` : `Start Season ${activeRecord.season + 1}`}</span>
                        </button>
                      </div>
                    )}
                  </section>

                  {/* Weekly Training Bar */}
                  <section className="rounded-xl border border-white/12 bg-[#102038] p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#e7ca6a]">
                        {isAr ? 'التدريب الأسبوعي وتطوير اللاعبين' : 'Weekly Training & Development'}
                      </h3>
                      <span className="text-[11px] text-[#9fb1c6] tabular-nums">
                        {isAr
                          ? `مستوى المنشأة: ${currentClub.facilities.trainingLevel}/5`
                          : `Training Facility: Lv.${currentClub.facilities.trainingLevel}/5`}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {(
                        [
                          { id: 'ATTACKING', ar: 'هجومي', en: 'Attacking' },
                          { id: 'DEFENDING', ar: 'دفاعي', en: 'Defending' },
                          { id: 'FITNESS', ar: 'لياقة', en: 'Fitness' },
                          { id: 'POSSESSION', ar: 'استحواذ', en: 'Possession' },
                          { id: 'YOUTH_DEV', ar: 'شباب', en: 'Youth Dev' },
                        ] as { id: CareerTrainingFocus; ar: string; en: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleRunTraining(opt.id)}
                          className="px-3 py-2 rounded-lg border border-white/15 bg-[#091322] hover:border-[#d4af37]/60 hover:bg-[#162b49] text-xs font-bold text-[#eef2f6] cursor-pointer transition-colors whitespace-nowrap"
                        >
                          {isAr ? opt.ar : opt.en}
                        </button>
                      ))}
                    </div>
                  </section>

                  {/* Objectives + News */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <section className="rounded-xl border border-white/12 bg-[#102038] p-4 flex flex-col gap-2.5">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#e7ca6a]">
                        {isAr ? 'أهداف الإدارة' : 'Board Objectives'}
                      </h3>
                      {activeRecord.objectives.map((obj) => (
                        <div key={obj.id} className="border-t border-white/10 pt-2 first:border-t-0 first:pt-0">
                          <div className="text-xs font-bold text-[#f7f4eb]">
                            {isAr ? obj.titleAr : obj.titleEn}
                          </div>
                          <div className="text-[11px] text-[#9fb1c6] uppercase">
                            {obj.category} · {obj.importance}
                          </div>
                        </div>
                      ))}
                    </section>

                    <section className="rounded-xl border border-white/12 bg-[#102038] p-4 flex flex-col gap-2.5">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#e7ca6a]">
                        {isAr ? 'آخر الأخبار' : 'Club News'}
                      </h3>
                      {activeRecord.newsInbox.slice(0, 5).map((n) => (
                        <div key={n.id} className="border-t border-white/10 pt-2 first:border-t-0 first:pt-0">
                          <div className="text-xs font-bold text-[#f7f4eb]">
                            {isAr ? n.headlineAr : n.headlineEn}
                          </div>
                          <div className="text-[11px] text-[#a9bbd0]">{isAr ? n.bodyAr : n.bodyEn}</div>
                        </div>
                      ))}
                    </section>
                  </div>

                  {/* Season History & Trophies */}
                  {(activeRecord.history.length > 0 || activeRecord.trophies.length > 0) && (
                    <section className="rounded-xl border border-[#d4af37]/25 bg-[#102038] p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#e7ca6a] flex items-center gap-1.5">
                          <Trophy className="w-3.5 h-3.5" />
                          <span>{isAr ? 'سجل المواسم والبطولات' : 'Season History & Trophies'}</span>
                        </h3>
                        <span className="text-[11px] text-[#e7ca6a] font-bold tabular-nums">
                          {activeRecord.trophies.length} {isAr ? 'بطولة' : activeRecord.trophies.length === 1 ? 'Trophy' : 'Trophies'}
                        </span>
                      </div>
                      {activeRecord.trophies.length > 0 && (
                        <div className="text-xs text-[#f7f4eb] border-b border-white/10 pb-2">
                          {activeRecord.trophies.join(' · ')}
                        </div>
                      )}
                      {activeRecord.history.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs border-collapse tabular-nums">
                            <thead>
                              <tr className="text-[#a9bbd0] border-b border-white/10">
                                <th className="py-1.5 text-start">{isAr ? 'الموسم' : 'Season'}</th>
                                <th className="py-1.5 text-start">{isAr ? 'النادي' : 'Club'}</th>
                                <th className="py-1.5 text-center">{isAr ? 'المركز' : 'Pos'}</th>
                                <th className="py-1.5 text-center">{isAr ? 'ف/ت/خ' : 'W/D/L'}</th>
                                <th className="py-1.5 text-end">{isAr ? 'نقاط' : 'Pts'}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {activeRecord.history.map((h) => (
                                <tr key={`${h.season}_${h.clubId}`} className="border-b border-white/8 last:border-b-0">
                                  <td className="py-1.5 font-bold text-[#e7ca6a]">S{h.season}</td>
                                  <td className="py-1.5">{isAr ? h.clubNameAr : h.clubNameEn}</td>
                                  <td className="py-1.5 text-center font-bold">#{h.leaguePosition}</td>
                                  <td className="py-1.5 text-center text-[#a9bbd0]">
                                    {h.won}/{h.drawn}/{h.lost}
                                  </td>
                                  <td className="py-1.5 text-end font-extrabold">{h.points}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>
                  )}
                </>
              )}

              {tab === 'LEAGUE' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <section className="lg:col-span-2 rounded-xl border border-white/12 bg-[#102038] overflow-x-auto">
                    <table className="w-full text-xs text-start border-collapse">
                      <thead>
                        <tr className="bg-[#091322] text-[#a9bbd0] border-b border-white/10">
                          <th className="px-3 py-2.5 text-start">#</th>
                          <th className="px-3 py-2.5 text-start">{isAr ? 'النادي' : 'Club'}</th>
                          <th className="px-2 py-2.5 text-center">{isAr ? 'لعب' : 'P'}</th>
                          <th className="px-2 py-2.5 text-center">{isAr ? 'ف' : 'W'}</th>
                          <th className="px-2 py-2.5 text-center">{isAr ? 'ت' : 'D'}</th>
                          <th className="px-2 py-2.5 text-center">{isAr ? 'خ' : 'L'}</th>
                          <th className="px-2 py-2.5 text-center hidden sm:table-cell">{isAr ? 'له' : 'GF'}</th>
                          <th className="px-2 py-2.5 text-center hidden sm:table-cell">{isAr ? 'عليه' : 'GA'}</th>
                          <th className="px-2 py-2.5 text-center">{isAr ? 'فارق' : 'GD'}</th>
                          <th className="px-3 py-2.5 text-center text-[#e7ca6a]">{isAr ? 'نقاط' : 'PTS'}</th>
                        </tr>
                      </thead>
                      <tbody className="tabular-nums">
                        {standings.map((row, idx) => {
                          const c = clubMap.get(row.clubId);
                          const isMine = row.clubId === currentClub.id;
                          return (
                            <tr
                              key={row.clubId}
                              className={`border-b border-white/8 ${isMine ? 'bg-[#1a3152]' : ''}`}
                            >
                              <td className="px-3 py-2.5 font-bold text-[#e7ca6a]">{idx + 1}</td>
                              <td className="px-3 py-2.5 font-bold text-[#f7f4eb] whitespace-nowrap">
                                {c ? (isAr ? c.nameAr : c.nameEn) : row.clubId}
                              </td>
                              <td className="px-2 py-2.5 text-center">{row.played}</td>
                              <td className="px-2 py-2.5 text-center">{row.won}</td>
                              <td className="px-2 py-2.5 text-center">{row.drawn}</td>
                              <td className="px-2 py-2.5 text-center">{row.lost}</td>
                              <td className="px-2 py-2.5 text-center hidden sm:table-cell">{row.goalsFor}</td>
                              <td className="px-2 py-2.5 text-center hidden sm:table-cell">{row.goalsAgainst}</td>
                              <td className="px-2 py-2.5 text-center">{row.goalDifference}</td>
                              <td className="px-3 py-2.5 text-center font-extrabold text-[#e7ca6a]">{row.points}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </section>

                  <section className="rounded-xl border border-white/12 bg-[#102038] p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-extrabold text-[#e7ca6a] uppercase">
                        {isAr ? 'النتائج والمباريات' : 'Fixtures'}
                      </h3>
                      <select
                        value={fixtureRound}
                        onChange={(e) => setFixtureRound(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
                        className="px-2 py-1 rounded bg-[#091322] border border-white/15 text-[11px] text-[#f7f4eb]"
                      >
                        <option value="ALL">{isAr ? 'كل الجولات' : 'All Rounds'}</option>
                        {Array.from({ length: maxRound }, (_, i) => i + 1).map((r) => (
                          <option key={r} value={r}>
                            {isAr ? `الجولة ${r}` : `Round ${r}`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-col gap-2 max-h-96 overflow-y-auto">
                      {visibleFixtures.map((fx) => {
                        const h = clubMap.get(fx.homeClubId);
                        const a = clubMap.get(fx.awayClubId);
                        const isMine = fx.homeClubId === currentClub.id || fx.awayClubId === currentClub.id;
                        return (
                          <div
                            key={fx.id}
                            className={`rounded-lg border px-2.5 py-2 text-[11px] flex items-center justify-between gap-2 tabular-nums ${
                              isMine ? 'border-[#d4af37]/40 bg-[#162b49]' : 'border-white/8 bg-[#091322]'
                            }`}
                          >
                            <span className="truncate flex-1 text-start">{h?.shortName ?? fx.homeClubId}</span>
                            <span className="font-extrabold text-[#e7ca6a] shrink-0">
                              {fx.played ? `${fx.homeGoals} - ${fx.awayGoals}` : `R${fx.matchday}`}
                            </span>
                            <span className="truncate flex-1 text-end">{a?.shortName ?? fx.awayClubId}</span>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              )}

              {tab === 'SQUAD' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <section className="lg:col-span-2 rounded-xl border border-white/12 bg-[#102038] overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#091322] text-[#a9bbd0] border-b border-white/10">
                          <th className="px-3 py-2.5 text-start">#</th>
                          <th className="px-3 py-2.5 text-start">{isAr ? 'اللاعب' : 'Player'}</th>
                          <th className="px-2 py-2.5 text-center">{isAr ? 'المركز' : 'POS'}</th>
                          <th className="px-2 py-2.5 text-center">{isAr ? 'العمر' : 'AGE'}</th>
                          <th className="px-2 py-2.5 text-center text-[#e7ca6a]">OVR</th>
                          <th className="px-2 py-2.5 text-center hidden sm:table-cell">POT</th>
                          <th className="px-2 py-2.5 text-center">{isAr ? 'العقد' : 'CTR'}</th>
                          <th className="px-3 py-2.5 text-end">{isAr ? 'الراتب' : 'Wage'}</th>
                          <th className="px-2 py-2.5 text-end">{isAr ? 'تجديد' : 'Action'}</th>
                        </tr>
                      </thead>
                      <tbody className="tabular-nums">
                        {userSquad.map((p) => (
                          <tr key={p.id} className="border-b border-white/8">
                            <td className="px-3 py-2 text-[#a9bbd0]">{p.squadNumber}</td>
                            <td className="px-3 py-2 font-bold text-[#f7f4eb] whitespace-nowrap">
                              {isAr ? p.nameAr : p.nameEn}
                            </td>
                            <td className="px-2 py-2 text-center font-bold text-[#c1cfdf]">{p.position}</td>
                            <td className="px-2 py-2 text-center">{p.age}</td>
                            <td className="px-2 py-2 text-center font-extrabold text-[#e7ca6a]">{p.ovr}</td>
                            <td className="px-2 py-2 text-center text-emerald-300 hidden sm:table-cell">{p.potential}</td>
                            <td
                              className={`px-2 py-2 text-center font-bold ${
                                p.contract.yearsRemaining <= 1 ? 'text-amber-400' : 'text-[#c1cfdf]'
                              }`}
                            >
                              {p.contract.yearsRemaining}{isAr ? 'س' : 'y'}
                            </td>
                            <td className="px-3 py-2 text-end">€{p.contract.weeklyWageK}K</td>
                            <td className="px-2 py-2 text-end">
                              {p.contract.yearsRemaining < 5 ? (
                                <button
                                  type="button"
                                  onClick={() => handleRenewContract(p.id, p.contract.weeklyWageK)}
                                  className="px-2 py-1 rounded border border-[#d4af37]/40 bg-[#091322] hover:bg-[#d4af37] hover:text-[#0b1626] text-[10px] font-bold text-[#e7ca6a] cursor-pointer whitespace-nowrap transition-colors"
                                >
                                  {isAr ? '+2س' : '+2y'}
                                </button>
                              ) : (
                                <span className="text-[10px] text-[#7f94ad]">MAX</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>

                  <section className="rounded-xl border border-white/12 bg-[#102038] p-4 flex flex-col gap-3">
                    <h3 className="text-xs font-extrabold text-[#e7ca6a] uppercase">
                      {isAr ? 'الخطة والتكتيك' : 'Tactics Preset'}
                    </h3>
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="text-[#a9bbd0]">{isAr ? 'التشكيلة' : 'Formation'}</span>
                      <select
                        value={activeRecord.activeTactics.formation}
                        onChange={(e) => handleUpdateTactics({ formation: e.target.value as CareerFormationId })}
                        className="px-3 py-2 rounded-lg bg-[#091322] border border-white/15 text-[#f7f4eb] text-xs"
                      >
                        {CAREER_FORMATIONS.map((f) => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </select>
                    </label>
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-[#a9bbd0]">{isAr ? 'العقلية' : 'Mentality'}</span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {MENTALITIES.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => handleUpdateTactics({ mentality: m.id })}
                            className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              activeRecord.activeTactics.mentality === m.id
                                ? 'bg-[#d4af37] text-[#0b1626] border-[#e8cb6e]'
                                : 'bg-[#091322] text-[#cbd8e6] border-white/15'
                            }`}
                          >
                            {isAr ? m.ar : m.en}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-[#a9bbd0]">{isAr ? 'أسلوب الضغط' : 'Defensive Block'}</span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {BLOCKS.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => handleUpdateTactics({ blockStyle: b.id })}
                            className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              activeRecord.activeTactics.blockStyle === b.id
                                ? 'bg-[#d4af37] text-[#0b1626] border-[#e8cb6e]'
                                : 'bg-[#091322] text-[#cbd8e6] border-white/15'
                            }`}
                          >
                            {isAr ? b.ar : b.en}
                          </button>
                        ))}
                      </div>
                    </div>
                    <label className="flex flex-col gap-1 text-xs">
                      <div className="flex justify-between text-[#a9bbd0] tabular-nums">
                        <span>{isAr ? 'شدة الضغط' : 'Pressing Intensity'}</span>
                        <span className="font-bold text-[#e7ca6a]">{activeRecord.activeTactics.pressingIntensity}</span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={95}
                        value={activeRecord.activeTactics.pressingIntensity}
                        onChange={(e) => handleUpdateTactics({ pressingIntensity: Number(e.target.value) })}
                        className="accent-[#d4af37]"
                      />
                    </label>
                  </section>
                </div>
              )}

              {tab === 'TRANSFERS' && (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="w-3.5 h-3.5 text-[#9fb1c6] absolute top-1/2 -translate-y-1/2 start-3" />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={isAr ? 'ابحث باسم اللاعب...' : 'Search player name...'}
                        className="w-full ps-8 pe-3 py-2 rounded-lg bg-[#102038] border border-white/15 text-xs text-[#f7f4eb] outline-none focus:border-[#d4af37]"
                      />
                    </div>
                    <select
                      value={posFilter}
                      onChange={(e) => setPosFilter(e.target.value as Position | 'ALL')}
                      className="px-3 py-2 rounded-lg bg-[#102038] border border-white/15 text-xs text-[#f7f4eb]"
                    >
                      {TRANSFER_POSITIONS.map((pos) => (
                        <option key={pos} value={pos}>
                          {pos === 'ALL' ? (isAr ? 'كل المراكز' : 'All Positions') : pos}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedTargetId && (() => {
                    const target = activeRecord.players.find((p) => p.id === selectedTargetId);
                    if (!target) return null;
                    return (
                      <div className="rounded-xl border border-[#d4af37]/40 bg-[#142742] p-4 flex flex-wrap items-end gap-3">
                        <div className="min-w-[160px] flex-1">
                          <div className="text-xs font-extrabold text-[#f7f4eb]">
                            {isAr ? target.nameAr : target.nameEn}
                          </div>
                          <div className="text-[11px] text-[#a9bbd0] tabular-nums">
                            {target.position} · OVR {target.ovr} · {isAr ? 'القيمة' : 'Val'} €{target.marketValueM}M
                          </div>
                        </div>
                        <label className="flex flex-col gap-1 text-[11px] text-[#a9bbd0]">
                          <span>{isAr ? 'قيمة الصفقة (€M)' : 'Fee (€M)'}</span>
                          <input
                            type="number"
                            step="0.5"
                            value={offerFeeM}
                            onChange={(e) => setOfferFeeM(e.target.value)}
                            className="w-24 px-2.5 py-1.5 rounded bg-[#091322] border border-white/15 text-xs text-[#f7f4eb] tabular-nums"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] text-[#a9bbd0]">
                          <span>{isAr ? 'الراتب (€K)' : 'Wage (€K)'}</span>
                          <input
                            type="number"
                            value={offerWageK}
                            onChange={(e) => setOfferWageK(e.target.value)}
                            className="w-24 px-2.5 py-1.5 rounded bg-[#091322] border border-white/15 text-xs text-[#f7f4eb] tabular-nums"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] text-[#a9bbd0]">
                          <span>{isAr ? 'السنوات' : 'Years'}</span>
                          <select
                            value={offerYears}
                            onChange={(e) => setOfferYears(Number(e.target.value))}
                            className="px-2 py-1.5 rounded bg-[#091322] border border-white/15 text-xs text-[#f7f4eb]"
                          >
                            {[2, 3, 4, 5].map((y) => <option key={y} value={y}>{y}</option>)}
                          </select>
                        </label>
                        <button
                          type="button"
                          onClick={handleSubmitOffer}
                          className="px-4 py-2 rounded-lg bg-[#d4af37] hover:bg-[#e2c15d] text-[#0b1626] text-xs font-extrabold cursor-pointer"
                        >
                          {isAr ? 'إرسال العرض' : 'Submit Offer'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedTargetId(null)}
                          className="px-3 py-2 rounded-lg border border-white/15 text-xs font-bold cursor-pointer"
                        >
                          {isAr ? 'إلغاء' : 'Cancel'}
                        </button>
                      </div>
                    );
                  })()}

                  <section className="rounded-xl border border-white/12 bg-[#102038] overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#091322] text-[#a9bbd0] border-b border-white/10">
                          <th className="px-3 py-2.5 text-start">{isAr ? 'اللاعب' : 'Player'}</th>
                          <th className="px-2 py-2.5 text-center">{isAr ? 'المركز' : 'POS'}</th>
                          <th className="px-2 py-2.5 text-center">{isAr ? 'العمر' : 'AGE'}</th>
                          <th className="px-2 py-2.5 text-center text-[#e7ca6a]">OVR</th>
                          <th className="px-3 py-2.5 text-end">{isAr ? 'القيمة' : 'Value'}</th>
                          <th className="px-3 py-2.5 text-end">{isAr ? 'إجراء' : 'Action'}</th>
                        </tr>
                      </thead>
                      <tbody className="tabular-nums">
                        {transferCandidates.map((p) => (
                          <tr key={p.id} className="border-b border-white/8">
                            <td className="px-3 py-2 font-bold text-[#f7f4eb] whitespace-nowrap">
                              {isAr ? p.nameAr : p.nameEn}
                              <span className="text-[10px] text-[#9fb1c6] ms-2 font-normal">
                                {clubMap.get(p.clubId)?.shortName}
                              </span>
                            </td>
                            <td className="px-2 py-2 text-center">{p.position}</td>
                            <td className="px-2 py-2 text-center">{p.age}</td>
                            <td className="px-2 py-2 text-center font-extrabold text-[#e7ca6a]">{p.ovr}</td>
                            <td className="px-3 py-2 text-end">€{p.marketValueM}M</td>
                            <td className="px-3 py-2 text-end">
                              <button
                                type="button"
                                onClick={() => handleSelectTransferTarget(p.id)}
                                className="px-2.5 py-1 rounded border border-[#d4af37]/50 text-[#e7ca6a] hover:bg-[#d4af37] hover:text-[#0b1626] text-[11px] font-bold cursor-pointer"
                              >
                                {isAr ? 'تقديم عرض' : 'Offer'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                </div>
              )}

              {tab === 'ACADEMY' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <section className="rounded-xl border border-white/12 bg-[#102038] p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-extrabold text-[#e7ca6a] uppercase">
                        {isAr ? 'مواهب الأكاديمية' : 'Youth Prospects'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setScoutSeedBump((n) => n + 1)}
                        className="px-3 py-1 rounded-lg border border-white/15 bg-[#091322] hover:bg-[#162b49] text-[11px] font-bold cursor-pointer"
                      >
                        {isAr ? 'كشف مواهب جديدة' : 'Scout New Batch'}
                      </button>
                    </div>
                    <div className="flex flex-col gap-2">
                      {prospects.map((pr) => (
                        <div
                          key={pr.id}
                          className="rounded-lg border border-white/10 bg-[#091322] px-3 py-2.5 flex items-center justify-between gap-2 tabular-nums"
                        >
                          <div>
                            <div className="text-xs font-bold text-[#f7f4eb]">{pr.name}</div>
                            <div className="text-[11px] text-[#9fb1c6]">
                              {pr.position} · {pr.age}y · OVR {pr.ovr} · POT {pr.potential}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handlePromoteYouth(pr)}
                            className="px-3 py-1.5 rounded-lg bg-[#d4af37] hover:bg-[#e2c15d] text-[#0b1626] text-[11px] font-extrabold cursor-pointer"
                          >
                            {isAr ? 'تصعيد' : 'Promote'}
                          </button>
                        </div>
                      ))}
                      {prospects.length === 0 && (
                        <div className="text-xs text-[#9fb1c6] py-4 text-center">
                          {isAr ? 'اضغط "كشف مواهب جديدة" لجلب لاعبين.' : 'Click "Scout New Batch" for fresh prospects.'}
                        </div>
                      )}
                    </div>
                  </section>

                  <section className="rounded-xl border border-white/12 bg-[#102038] p-4 flex flex-col gap-3">
                    <h3 className="text-xs font-extrabold text-[#e7ca6a] uppercase flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'مرافق النادي' : 'Club Facilities'}</span>
                    </h3>
                    {(
                      [
                        { key: 'trainingLevel', ar: 'مركز التدريب', en: 'Training Center', cost: 12 },
                        { key: 'youthAcademyLevel', ar: 'أكاديمية الشباب', en: 'Youth Academy', cost: 10 },
                        { key: 'medicalLevel', ar: 'المركز الطبي', en: 'Medical Center', cost: 9 },
                        { key: 'scoutingNetworkLevel', ar: 'شبكة الكشافة', en: 'Scouting Network', cost: 8 },
                      ] as const
                    ).map((fac) => {
                      const lvl = currentClub.facilities[fac.key];
                      const upgradeCost = fac.cost + lvl * 4;
                      return (
                        <div
                          key={fac.key}
                          className="rounded-lg border border-white/10 bg-[#091322] px-3 py-2.5 flex items-center justify-between gap-2 tabular-nums"
                        >
                          <div>
                            <div className="text-xs font-bold text-[#f7f4eb]">{isAr ? fac.ar : fac.en}</div>
                            <div className="text-[11px] text-[#e7ca6a]">
                              {isAr ? `المستوى ${lvl} / 5` : `Level ${lvl} / 5`}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={lvl >= 5}
                            onClick={() => handleUpgradeFacility(fac.key, upgradeCost)}
                            className="px-3 py-1.5 rounded-lg border border-[#d4af37]/50 text-[#e7ca6a] hover:bg-[#d4af37] hover:text-[#0b1626] disabled:opacity-40 text-[11px] font-bold cursor-pointer"
                          >
                            {lvl >= 5
                              ? isAr
                                ? 'الحد الأقصى'
                                : 'MAX'
                              : isAr
                              ? `ترقية · €${upgradeCost}M`
                              : `Upgrade · €${upgradeCost}M`}
                          </button>
                        </div>
                      );
                    })}
                  </section>
                </div>
              )}
            </div>
          </main>
        </>
      )}
    </div>
  );
}
