import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Crown,
  Dumbbell,
  Play,
  Plus,
  RefreshCw,
  Shield,
  TrendingUp,
  Trophy,
  User,
} from 'lucide-react';
import { REAL_TEAMS } from '../data/teams';
import {
  acceptPlayerTransferOffer,
  advancePlayerCareerSeason,
  clearPlayerCareer,
  createPlayerCareer,
  getNextPlayerFixture,
  getSortedPlayerStandings,
  loadPlayerCareer,
  savePlayerCareer,
  simulateNextPlayerMatch,
  spendPlayerSkillPoint,
  trainPlayerCareer,
  type PlayerCareerAttrKey,
  type PlayerCareerFocus,
  type PlayerCareerRecord,
} from '../services/playerCareer';
import type { DifficultyLevel, Language, Position, WeatherMode } from '../types/game';

interface PlayerCareerScreenProps {
  language: Language;
  onStartMatch: (payload: {
    fixtureId: string;
    homeTeamId: string;
    awayTeamId: string;
    weather: WeatherMode;
    difficulty: DifficultyLevel;
  }) => void;
  onSwitchCareerMode?: (mode: 'MANAGER_CAREER' | 'MASTER_LEAGUE') => void;
  onBack: () => void;
}

const PRO_POSITIONS: Array<Exclude<Position, 'GK'>> = ['ST', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'LB', 'RB', 'CB'];

const ATTR_META: Array<{ key: PlayerCareerAttrKey; ar: string; en: string }> = [
  { key: 'pac', ar: 'السرعة', en: 'Pace' },
  { key: 'sho', ar: 'التسديد', en: 'Shooting' },
  { key: 'pas', ar: 'التمرير', en: 'Passing' },
  { key: 'dri', ar: 'المراوغة', en: 'Dribbling' },
  { key: 'def', ar: 'الدفاع', en: 'Defending' },
  { key: 'phy', ar: 'البدنية', en: 'Physical' },
];

export function PlayerCareerScreen({
  language,
  onStartMatch,
  onSwitchCareerMode,
  onBack,
}: PlayerCareerScreenProps) {
  const isAr = language === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const [record, setRecord] = useState<PlayerCareerRecord | null>(() => loadPlayerCareer());
  const [tab, setTab] = useState<'OVERVIEW' | 'ATTRIBUTES' | 'TABLE' | 'TRANSFERS'>('OVERVIEW');
  const [notice, setNotice] = useState('');

  // Creator form
  const [nameEn, setNameEn] = useState('Adam Nabil');
  const [nameAr, setNameAr] = useState('آدم نبيل');
  const [position, setPosition] = useState<Exclude<Position, 'GK'>>('ST');
  const [foot, setFoot] = useState<'RIGHT' | 'LEFT'>('RIGHT');
  const [shirtNumber, setShirtNumber] = useState(10);
  const [starterClubId, setStarterClubId] = useState(REAL_TEAMS[3]?.id ?? REAL_TEAMS[0].id);

  const starterPool = useMemo(
    () => REAL_TEAMS.filter((t) => t.ovr >= 74 && t.ovr <= 85).slice(0, 12),
    [],
  );

  const commit = (next: PlayerCareerRecord) => {
    savePlayerCareer(next);
    setRecord(next);
  };

  const handleCreate = () => {
    const created = createPlayerCareer({
      playerNameEn: nameEn,
      playerNameAr: nameAr,
      position,
      preferredFoot: foot,
      shirtNumber,
      starterClubId,
    });
    commit(created);
    setNotice(isAr ? 'تم إنشاء مسيرة اللاعب بنجاح' : 'Player career created');
  };

  if (!record) {
    return (
      <div className="fixed inset-0 z-30 flex flex-col bg-[#08101c] text-slate-100">
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10 bg-[#0b1626] safe-pad-x safe-pad-t shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 min-h-[42px] px-3 py-1.5 rounded-lg border border-white/15 hover:bg-white/10 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <BackIcon className="w-4 h-4" />
              <span>{isAr ? 'رجوع' : 'Back'}</span>
            </button>
            <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
              <User className="w-5 h-5 text-cyan-400" />
              <span>{isAr ? 'مسيرة اللاعب (كن أسطورة)' : 'Player Career (Become a Legend)'}</span>
            </h2>
          </div>
          {onSwitchCareerMode && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSwitchCareerMode('MANAGER_CAREER')}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-white/15 bg-slate-900 hover:bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                {isAr ? 'مسيرة مدرب' : 'Manager'}
              </button>
              <button
                type="button"
                onClick={() => onSwitchCareerMode('MASTER_LEAGUE')}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-white/15 bg-slate-900 hover:bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                {isAr ? 'ماستر ليج' : 'Master League'}
              </button>
            </div>
          )}
        </header>

        <main className="flex-1 overflow-y-auto pitch-scroll p-4 sm:p-8 safe-pad-b">
          <div className="max-w-3xl mx-auto rounded-2xl border border-white/12 bg-[#0e1b2f] p-5 sm:p-7 space-y-5">
            <div>
              <h3 className="text-lg font-extrabold text-white">
                {isAr ? 'أنشئ لاعبك المحترف' : 'Create Your Pro Player'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {isAr
                  ? 'ابدأ رحلتك من لاعب شاب، طوّر طاقاتك من المباريات والتدريبات، وانتقل لأكبر الأندية.'
                  : 'Start your pro journey, upgrade attributes via match ratings, and earn transfers to top clubs.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs font-bold text-slate-300">
                <span>{isAr ? 'الاسم بالعربية' : 'Arabic Name'}</span>
                <input
                  type="text"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  className="min-h-[44px] px-3 rounded-lg bg-[#08101c] border border-white/15 text-sm text-white"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-bold text-slate-300">
                <span>{isAr ? 'الاسم بالإنجليزية' : 'English Name'}</span>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className="min-h-[44px] px-3 rounded-lg bg-[#08101c] border border-white/15 text-sm text-white"
                />
              </label>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-300 mb-2">{isAr ? 'المركز المفضل' : 'Preferred Position'}</div>
              <div className="flex flex-wrap gap-1.5">
                {PRO_POSITIONS.map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setPosition(pos)}
                    className={`min-h-[42px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer ${
                      position === pos
                        ? 'bg-cyan-400 border-cyan-300 text-[#071122]'
                        : 'bg-[#08101c] border-white/15 text-slate-300 hover:text-white'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="text-xs font-bold text-slate-300 mb-2">{isAr ? 'القدم المفضلة' : 'Preferred Foot'}</div>
                <div className="flex gap-2">
                  {(['RIGHT', 'LEFT'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFoot(f)}
                      className={`flex-1 min-h-[42px] rounded-lg text-xs font-extrabold border cursor-pointer ${
                        foot === f
                          ? 'bg-emerald-400 border-emerald-300 text-[#071122]'
                          : 'bg-[#08101c] border-white/15 text-slate-300'
                      }`}
                    >
                      {f === 'RIGHT' ? (isAr ? 'يمنى' : 'Right') : isAr ? 'يسرى' : 'Left'}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex flex-col gap-1 text-xs font-bold text-slate-300">
                <span>{isAr ? 'رقم القميص' : 'Shirt Number'}</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={shirtNumber}
                  onChange={(e) => setShirtNumber(Math.max(1, Math.min(99, Number(e.target.value) || 10)))}
                  className="min-h-[42px] px-3 rounded-lg bg-[#08101c] border border-white/15 text-sm text-white tabular-nums"
                />
              </label>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-300 mb-2">{isAr ? 'نادي البداية' : 'Starter Club'}</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {starterPool.map((club) => (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => setStarterClubId(club.id)}
                    className={`min-h-[46px] p-2.5 rounded-xl border text-start cursor-pointer transition-colors ${
                      starterClubId === club.id
                        ? 'bg-[#142b52] border-cyan-300 text-white'
                        : 'bg-[#08101c] border-white/12 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    <div className="text-xs font-extrabold truncate">{isAr ? club.nameAr : club.name}</div>
                    <div className="text-[11px] text-amber-300 font-bold tabular-nums">OVR {club.ovr}</div>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCreate}
              className="w-full min-h-[48px] py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-[#071122] font-black text-sm cursor-pointer"
            >
              {isAr ? 'ابدأ مسيرة اللاعب الآن' : 'Start Player Career'}
            </button>
          </div>
        </main>
      </div>
    );
  }

  const nextFx = getNextPlayerFixture(record);
  const standings = getSortedPlayerStandings(record);
  const seasonFinished = !nextFx;
  const avgRating =
    record.seasonStats.appearances > 0
      ? (record.seasonStats.ratingSum / record.seasonStats.appearances).toFixed(1)
      : '0.0';
  const oppClubId = nextFx
    ? nextFx.homeClubId === record.clubId
      ? nextFx.awayClubId
      : nextFx.homeClubId
    : null;
  const oppRow = record.standings.find((s) => s.clubId === oppClubId);

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#08101c] text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0b1626] safe-pad-x safe-pad-t shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center justify-center w-10 h-10 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 cursor-pointer shrink-0"
            aria-label={isAr ? 'رجوع' : 'Back'}
          >
            <BackIcon className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-extrabold text-white truncate">
              {isAr ? record.playerNameAr : record.playerNameEn} · #{record.shirtNumber} {record.position}
            </div>
            <div className="text-[11px] text-slate-300 tabular-nums truncate">
              {isAr ? record.clubNameAr : record.clubNameEn} · OVR {record.ovr} · {isAr ? `موسم ${record.season}` : `Season ${record.season}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onSwitchCareerMode && (
            <>
              <button
                type="button"
                onClick={() => onSwitchCareerMode('MANAGER_CAREER')}
                className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-white/15 bg-slate-900 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <Briefcase className="w-3.5 h-3.5 inline me-1" />
                <span>{isAr ? 'المدرب' : 'Manager'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchCareerMode('MASTER_LEAGUE')}
                className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-white/15 bg-slate-900 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <Crown className="w-3.5 h-3.5 inline me-1 text-amber-300" />
                <span>{isAr ? 'ماستر ليج' : 'Master'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              clearPlayerCareer();
              setRecord(null);
            }}
            className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-rose-400/35 text-[11px] font-bold text-rose-200 hover:bg-rose-500/20 cursor-pointer whitespace-nowrap"
          >
            {isAr ? 'مسيرة جديدة' : 'Reset'}
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 px-4 sm:px-6 py-2 border-b border-white/10 bg-[#091220] overflow-x-auto no-scrollbar shrink-0">
        {([
          ['OVERVIEW', isAr ? 'النظرة العامة' : 'Overview'],
          ['ATTRIBUTES', isAr ? `التطوير (${record.skillPoints} SP)` : `Upgrade (${record.skillPoints} SP)`],
          ['TABLE', isAr ? 'جدول الدوري' : 'League Table'],
          ['TRANSFERS', isAr ? `عروض الانتقال (${record.transferOffers.length})` : `Offers (${record.transferOffers.length})`],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap cursor-pointer ${
              tab === id ? 'bg-cyan-400 text-[#071122]' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <main className="flex-1 overflow-y-auto pitch-scroll p-4 sm:p-6 max-w-5xl w-full mx-auto space-y-4 safe-pad-b">
        {notice && (
          <div className="px-4 py-2.5 rounded-xl border border-emerald-400/40 bg-emerald-950/50 text-xs font-bold text-emerald-200">
            {notice}
          </div>
        )}

        {tab === 'OVERVIEW' && (
          <>
            {/* Next Match Card */}
            <section className="rounded-2xl border border-cyan-400/35 bg-[#0e1d36] p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              {seasonFinished ? (
                <>
                  <div>
                    <div className="text-xs font-bold text-amber-300">{isAr ? 'نهاية الموسم' : 'Season Completed'}</div>
                    <h3 className="text-lg font-extrabold text-white mt-0.5">
                      {isAr
                        ? `أنهيت الموسم بـ ${record.seasonStats.goals} هدف و${record.seasonStats.assists} أسيست`
                        : `Finished Season ${record.season}: ${record.seasonStats.goals}G / ${record.seasonStats.assists}A`}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => commit(advancePlayerCareerSeason(record))}
                    className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-amber-400 text-[#071122] font-black text-sm cursor-pointer whitespace-nowrap"
                  >
                    {isAr ? 'بدء الموسم الجديد' : 'Start Next Season'}
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <div className="text-xs font-bold text-cyan-300 tabular-nums">
                      {isAr ? `الجولة ${nextFx.matchday} / ${record.fixtures.length / 4}` : `Matchday ${nextFx.matchday}`} · {nextFx.weather}
                    </div>
                    <h3 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                      {isAr
                        ? `${record.clubNameAr} ضد ${oppRow?.nameAr ?? 'المنافس'}`
                        : `${record.clubNameEn} vs ${oppRow?.nameEn ?? 'Opponent'}`}
                    </h3>
                    <div className="text-xs text-slate-300 mt-1 tabular-nums">
                      {isAr ? 'متوسط التقييم:' : 'Avg Rating:'} {avgRating} · {isAr ? 'أهداف الموسم:' : 'Goals:'} {record.seasonStats.goals}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => commit(simulateNextPlayerMatch(record))}
                      className="flex-1 sm:flex-none min-h-[46px] px-4 py-2.5 rounded-xl border border-white/20 bg-white/5 hover:bg-white/15 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      {isAr ? 'محاكاة سريعة' : 'Quick Sim'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onStartMatch({
                          fixtureId: nextFx.id,
                          homeTeamId: nextFx.homeClubId,
                          awayTeamId: nextFx.awayClubId,
                          weather: nextFx.weather,
                          difficulty: record.difficulty,
                        })
                      }
                      className="flex-1 sm:flex-none min-h-[46px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-[#071122] font-black text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>{isAr ? 'العب المباراة 3D' : 'Play 3D Match'}</span>
                    </button>
                  </div>
                </>
              )}
            </section>

            {/* KPI Strip */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
              {[
                { label: isAr ? 'التقييم العام' : 'Overall', val: `${record.ovr}`, sub: `LVL ${record.level} (${record.xp}/${record.xpToNextLevel})` },
                { label: isAr ? 'نقاط التطوير' : 'Skill Points', val: `${record.skillPoints}`, sub: isAr ? 'متاحة للتوزيع' : 'Available SP' },
                { label: isAr ? 'إجمالي الأهداف' : 'Career Goals', val: `${record.careerStats.goals}`, sub: `${record.careerStats.assists} ${isAr ? 'أسيست' : 'Assists'}` },
                { label: isAr ? 'القيمة السوقية' : 'Market Value', val: `€${record.marketValueM}M`, sub: `€${record.weeklyWageK}K / wk` },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-xl border border-white/10 bg-[#0d192c] p-3.5">
                  <div className="text-[11px] font-bold text-slate-400">{kpi.label}</div>
                  <div className="text-xl font-black text-white mt-0.5">{kpi.val}</div>
                  <div className="text-[11px] text-cyan-300 mt-0.5">{kpi.sub}</div>
                </div>
              ))}
            </section>

            {/* Weekly Pro Training Focus */}
            <section className="rounded-2xl border border-white/10 bg-[#0d192c] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Dumbbell className="w-4 h-4 text-emerald-400" />
                  <span>{isAr ? 'التدريب الفردي لهذه الجولة' : 'Weekly Individual Training'}</span>
                </h4>
                <span className="text-xs font-bold text-slate-400">
                  {record.trainingLeftThisRound ? (isAr ? 'جلسة متاحة' : 'Session Ready') : isAr ? 'تم التدريب' : 'Completed'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {([
                  ['FINISHING', isAr ? 'إنهاء وهجوم (+SHO)' : 'Finishing (+SHO)'],
                  ['PLAYMAKING', isAr ? 'صناعة لعب (+PAS)' : 'Playmaking (+PAS)'],
                  ['FITNESS', isAr ? 'سرعة ولياقة (+PAC)' : 'Speed & Fit (+PAC)'],
                  ['DEFENSE', isAr ? 'تمركز دفاعي (+DEF)' : 'Defending (+DEF)'],
                ] as Array<[PlayerCareerFocus, string]>).map(([fKey, label]) => (
                  <button
                    key={fKey}
                    type="button"
                    disabled={!record.trainingLeftThisRound}
                    onClick={() => {
                      commit(trainPlayerCareer(record, fKey));
                      setNotice(isAr ? 'تمت جلسة التدريب واكتساب +135 XP' : 'Training done (+135 XP)');
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-white/15 bg-[#08101c] hover:border-emerald-400/50 disabled:opacity-40 text-xs font-bold text-slate-100 cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>

            {/* Recent Match Logs */}
            {record.matchHistory.length > 0 && (
              <section className="rounded-2xl border border-white/10 bg-[#0d192c] p-4 sm:p-5">
                <h4 className="text-sm font-extrabold text-white mb-3">{isAr ? 'سجل المباريات الأخيرة' : 'Recent Match Ratings'}</h4>
                <div className="divide-y divide-white/10 text-xs tabular-nums">
                  {record.matchHistory.slice(0, 6).map((m) => (
                    <div key={m.matchId} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-bold text-white">{isAr ? m.opponentAr : m.opponentEn}</span>
                        <span className="text-slate-400 ms-2">MD {m.matchday} · {m.scoreLabel}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 font-bold">
                        <span className="text-emerald-300">{m.playerGoals}G · {m.playerAssists}A</span>
                        <span className="text-amber-300">{m.rating.toFixed(1)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {tab === 'ATTRIBUTES' && (
          <section className="rounded-2xl border border-white/10 bg-[#0d192c] p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                <span>{isAr ? 'تطوير طاقات اللاعب' : 'Player Attribute Progression'}</span>
              </h3>
              <span className="text-xs font-extrabold text-cyan-300 tabular-nums">
                {record.skillPoints} SP
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ATTR_META.map((item) => {
                const val = record.attributes[item.key];
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-white/10 bg-[#08101c]"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                        <span className="text-slate-200">{isAr ? item.ar : item.en}</span>
                        <span className="text-white tabular-nums font-black">{val}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400" style={{ width: `${val}%` }} />
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={record.skillPoints <= 0 || val >= 99}
                      onClick={() => commit(spendPlayerSkillPoint(record, item.key))}
                      className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-35 text-[#071122] font-black cursor-pointer shrink-0"
                      aria-label={`Upgrade ${item.en}`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {tab === 'TABLE' && (
          <section className="rounded-2xl border border-white/10 bg-[#0d192c] p-4 sm:p-5 overflow-x-auto">
            <h3 className="text-sm font-extrabold text-white mb-3 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>{isAr ? `ترتيب الدوري — موسم ${record.season}` : `League Standings — Season ${record.season}`}</span>
            </h3>
            <table className="w-full text-xs tabular-nums text-start">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2 pe-2 text-start">#</th>
                  <th className="py-2 pe-2 text-start">{isAr ? 'النادي' : 'Club'}</th>
                  <th className="py-2 px-1.5 text-center">P</th>
                  <th className="py-2 px-1.5 text-center">W</th>
                  <th className="py-2 px-1.5 text-center">D</th>
                  <th className="py-2 px-1.5 text-center">L</th>
                  <th className="py-2 px-1.5 text-center">GD</th>
                  <th className="py-2 ps-2 text-end">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {standings.map((row, idx) => {
                  const isMine = row.clubId === record.clubId;
                  return (
                    <tr key={row.clubId} className={isMine ? 'bg-cyan-500/15 font-bold text-white' : 'text-slate-200'}>
                      <td className="py-2.5 pe-2">{idx + 1}</td>
                      <td className="py-2.5 pe-2 truncate max-w-[160px]">{isAr ? row.nameAr : row.nameEn}</td>
                      <td className="py-2.5 px-1.5 text-center">{row.played}</td>
                      <td className="py-2.5 px-1.5 text-center">{row.won}</td>
                      <td className="py-2.5 px-1.5 text-center">{row.drawn}</td>
                      <td className="py-2.5 px-1.5 text-center">{row.lost}</td>
                      <td className="py-2.5 px-1.5 text-center">{row.gf - row.ga}</td>
                      <td className="py-2.5 ps-2 text-end font-black text-amber-300">{row.points}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}

        {tab === 'TRANSFERS' && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                <span>{isAr ? 'عروض الانتقال المتاحة' : 'Incoming Club Transfer Offers'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setNotice(isAr ? 'يتم تحديث العروض مع ارتفاع تقييمك' : 'Offers refresh as your OVR climbs')}
                className="min-h-[38px] px-3 py-1 rounded-lg border border-white/15 text-xs font-bold text-slate-300 cursor-pointer flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isAr ? 'تحديث' : 'Refresh'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {record.transferOffers.map((offer) => {
                const eligible = record.ovr >= offer.minOvr;
                return (
                  <div key={offer.id} className="rounded-2xl border border-white/12 bg-[#0d192c] p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                        <Shield className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span className="truncate">{isAr ? offer.clubNameAr : offer.clubNameEn}</span>
                      </div>
                      <div className="text-xs text-slate-300 mt-1">{isAr ? offer.roleLabelAr : offer.roleLabelEn}</div>
                      <div className="text-xs text-amber-300 font-bold mt-2 tabular-nums">
                        €{offer.weeklyWageK}K / wk · {isAr ? `مطلوب OVR ${offer.minOvr}` : `Req OVR ${offer.minOvr}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!eligible}
                      onClick={() => {
                        commit(acceptPlayerTransferOffer(record, offer.id));
                        setTab('OVERVIEW');
                        setNotice(isAr ? `انتقلت بنجاح إلى ${offer.clubNameAr}!` : `Signed for ${offer.clubNameEn}!`);
                      }}
                      className="w-full min-h-[44px] py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-[#071122] font-black text-xs cursor-pointer"
                    >
                      {eligible ? (isAr ? 'توقيع العقد والانتقال' : 'Sign Contract') : isAr ? `ارفع OVR إلى ${offer.minOvr}` : `Need OVR ${offer.minOvr}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
