import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Crown,
  Play,
  Shield,
  TrendingUp,
  Trophy,
  User,
  UserPlus,
} from 'lucide-react';
import { REAL_TEAMS } from '../data/teams';
import {
  MASTER_SPONSORS,
  advanceMasterLeagueSeason,
  clearMasterLeague,
  computeMasterSquadOvr,
  createMasterLeague,
  getNextMasterFixture,
  getSortedMasterStandings,
  loadMasterLeague,
  saveMasterLeague,
  signMasterScoutTarget,
  simulateNextMasterMatch,
  upgradeMasterFacility,
  type MasterLeagueRecord,
  type MasterSponsorId,
} from '../services/masterLeague';
import type { DifficultyLevel, Language, WeatherMode } from '../types/game';

interface MasterLeagueScreenProps {
  language: Language;
  onStartMatch: (payload: {
    fixtureId: string;
    homeTeamId: string;
    awayTeamId: string;
    weather: WeatherMode;
    difficulty: DifficultyLevel;
  }) => void;
  onSwitchCareerMode?: (mode: 'MANAGER_CAREER' | 'PLAYER_CAREER') => void;
  onBack: () => void;
}

export function MasterLeagueScreen({
  language,
  onStartMatch,
  onSwitchCareerMode,
  onBack,
}: MasterLeagueScreenProps) {
  const isAr = language === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const [record, setRecord] = useState<MasterLeagueRecord | null>(() => loadMasterLeague());
  const [tab, setTab] = useState<'CAMPAIGN' | 'SCOUTING' | 'CLUB' | 'TABLE'>('CAMPAIGN');
  const [notice, setNotice] = useState('');

  // Setup state
  const [startMode, setStartMode] = useState<'ORIGINALS_DIV2' | 'REAL_DIV1'>('ORIGINALS_DIV2');
  const [clubNameAr, setClubNameAr] = useState('ماستر يونايتد');
  const [clubNameEn, setClubNameEn] = useState('Master United');
  const [realClubId, setRealClubId] = useState(REAL_TEAMS[0].id);
  const [sponsorId, setSponsorId] = useState<MasterSponsorId>('VICTORY_GEAR');

  const commit = (next: MasterLeagueRecord) => {
    saveMasterLeague(next);
    setRecord(next);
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
              <Crown className="w-5 h-5 text-amber-400" />
              <span>{isAr ? 'الماستر ليج (Master League)' : 'Master League'}</span>
            </h2>
          </div>
          {onSwitchCareerMode && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSwitchCareerMode('MANAGER_CAREER')}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-white/15 bg-slate-900 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                {isAr ? 'مسيرة مدرب' : 'Manager'}
              </button>
              <button
                type="button"
                onClick={() => onSwitchCareerMode('PLAYER_CAREER')}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-white/15 bg-slate-900 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                {isAr ? 'مسيرة لاعب' : 'Player'}
              </button>
            </div>
          )}
        </header>

        <main className="flex-1 overflow-y-auto pitch-scroll p-4 sm:p-8 safe-pad-b">
          <div className="max-w-3xl mx-auto rounded-2xl border border-amber-400/25 bg-[#0e1b2f] p-5 sm:p-7 space-y-5">
            <div>
              <h3 className="text-lg font-extrabold text-white">
                {isAr ? 'ابدأ رحلة الماستر ليج الكلاسيكية' : 'Launch Classic Master League'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {isAr
                  ? 'اصعد من الدرجة الثانية بتشكيلة الماستر الأصلية أو نافس مباشرة في الدرجة الأولى مع عقود الرعاية والتعاقدات.'
                  : 'Climb from Division 2 with the ML Originals or contend straight in Division 1 with club sponsors and scouting.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setStartMode('ORIGINALS_DIV2')}
                className={`min-h-[60px] p-3.5 rounded-xl border text-start cursor-pointer ${
                  startMode === 'ORIGINALS_DIV2'
                    ? 'bg-amber-400/15 border-amber-300 text-white'
                    : 'bg-[#08101c] border-white/15 text-slate-300'
                }`}
              >
                <div className="text-xs font-black text-amber-300">{isAr ? 'الدرجة الثانية (تحدي الصعود)' : 'Division 2 (ML Originals)'}</div>
                <div className="text-[11px] text-slate-300 mt-0.5">{isAr ? 'ابنِ ناديك الخاص واصعد للقمة' : 'Build your club & win promotion'}</div>
              </button>
              <button
                type="button"
                onClick={() => setStartMode('REAL_DIV1')}
                className={`min-h-[60px] p-3.5 rounded-xl border text-start cursor-pointer ${
                  startMode === 'REAL_DIV1'
                    ? 'bg-cyan-400/15 border-cyan-300 text-white'
                    : 'bg-[#08101c] border-white/15 text-slate-300'
                }`}
              >
                <div className="text-xs font-black text-cyan-300">{isAr ? 'الدرجة الأولى (الأندية الكبرى)' : 'Division 1 (Top Flight)'}</div>
                <div className="text-[11px] text-slate-300 mt-0.5">{isAr ? 'تولّ قيادة نادٍ عالمي مباشرة' : 'Lead an established giant'}</div>
              </button>
            </div>

            {startMode === 'ORIGINALS_DIV2' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-bold text-slate-300">
                  <span>{isAr ? 'اسم النادي (عربي)' : 'Club Name (AR)'}</span>
                  <input
                    type="text"
                    value={clubNameAr}
                    onChange={(e) => setClubNameAr(e.target.value)}
                    className="min-h-[44px] px-3 rounded-lg bg-[#08101c] border border-white/15 text-sm text-white"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-bold text-slate-300">
                  <span>{isAr ? 'اسم النادي (إنجليزي)' : 'Club Name (EN)'}</span>
                  <input
                    type="text"
                    value={clubNameEn}
                    onChange={(e) => setClubNameEn(e.target.value)}
                    className="min-h-[44px] px-3 rounded-lg bg-[#08101c] border border-white/15 text-sm text-white"
                  />
                </label>
              </div>
            ) : (
              <div>
                <div className="text-xs font-bold text-slate-300 mb-2">{isAr ? 'اختر النادي' : 'Choose Club'}</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto pitch-scroll">
                  {REAL_TEAMS.slice(0, 12).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setRealClubId(t.id)}
                      className={`min-h-[44px] p-2 rounded-lg border text-start cursor-pointer ${
                        realClubId === t.id ? 'bg-[#142b52] border-cyan-300 text-white' : 'bg-[#08101c] border-white/10 text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold truncate">{isAr ? t.nameAr : t.name}</div>
                      <div className="text-[10px] text-amber-300 tabular-nums">OVR {t.ovr}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="text-xs font-bold text-slate-300 mb-2">{isAr ? 'الراعي الرسمي للنادي' : 'Official Club Sponsor'}</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {MASTER_SPONSORS.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setSponsorId(sp.id)}
                    className={`p-3 rounded-xl border text-start cursor-pointer ${
                      sponsorId === sp.id
                        ? 'bg-amber-400/15 border-amber-300 text-white'
                        : 'bg-[#08101c] border-white/12 text-slate-300'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{isAr ? sp.nameAr : sp.nameEn}</div>
                    <div className="text-[11px] text-emerald-300 mt-1 tabular-nums">
                      +€{sp.signingBonusM}M · €{sp.winBonusM}M/Win · €{sp.titleBonusM}M Title
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                commit(
                  createMasterLeague({
                    clubNameEn,
                    clubNameAr,
                    startMode,
                    realClubId,
                    sponsorId,
                  }),
                )
              }
              className="w-full min-h-[48px] py-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071122] font-black text-sm cursor-pointer"
            >
              {isAr ? 'بدء الماستر ليج' : 'Start Master League'}
            </button>
          </div>
        </main>
      </div>
    );
  }

  const nextFx = getNextMasterFixture(record);
  const standings = getSortedMasterStandings(record);
  const seasonDone = !nextFx;
  const squadOvr = computeMasterSquadOvr(record.squad);
  const oppId = nextFx ? (nextFx.homeClubId === record.clubId ? nextFx.awayClubId : nextFx.homeClubId) : null;
  const oppRow = record.standings.find((s) => s.clubId === oppId);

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
              {isAr ? record.clubNameAr : record.clubNameEn} · {isAr ? `الدرجة ${record.division}` : `Div ${record.division}`}
            </div>
            <div className="text-[11px] text-amber-300 tabular-nums truncate">
              €{record.budgetM}M · OVR {squadOvr} · {isAr ? `ألقاب ${record.titlesDiv1 + record.titlesDiv2}` : `Titles ${record.titlesDiv1 + record.titlesDiv2}`}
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
                onClick={() => onSwitchCareerMode('PLAYER_CAREER')}
                className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-white/15 bg-slate-900 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <User className="w-3.5 h-3.5 inline me-1 text-cyan-300" />
                <span>{isAr ? 'اللاعب' : 'Player'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              clearMasterLeague();
              setRecord(null);
            }}
            className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-rose-400/35 text-[11px] font-bold text-rose-200 hover:bg-rose-500/20 cursor-pointer whitespace-nowrap"
          >
            {isAr ? 'حملة جديدة' : 'Reset'}
          </button>
        </div>
      </header>

      <div className="flex items-center gap-1.5 px-4 sm:px-6 py-2 border-b border-white/10 bg-[#091220] overflow-x-auto no-scrollbar shrink-0">
        {([
          ['CAMPAIGN', isAr ? 'المسيرة والمباراة' : 'Campaign'],
          ['SCOUTING', isAr ? `الكشافون (${record.scoutTargets.length})` : `Scouting (${record.scoutTargets.length})`],
          ['CLUB', isAr ? 'البنية التحتية والتشكيلة' : 'Club & Squad'],
          ['TABLE', isAr ? 'جدول الدرجة' : 'Standings'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap cursor-pointer ${
              tab === id ? 'bg-amber-400 text-[#071122]' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <main className="flex-1 overflow-y-auto pitch-scroll p-4 sm:p-6 max-w-5xl w-full mx-auto space-y-4 safe-pad-b">
        {notice && (
          <div className="px-4 py-2.5 rounded-xl border border-amber-400/40 bg-amber-950/40 text-xs font-bold text-amber-200">
            {notice}
          </div>
        )}

        {tab === 'CAMPAIGN' && (
          <>
            <section className="rounded-2xl border border-amber-400/35 bg-[#0e1d36] p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              {seasonDone ? (
                <>
                  <div>
                    <div className="text-xs font-bold text-amber-300">{isAr ? 'نهاية موسم الماستر ليج' : 'Season Complete'}</div>
                    <h3 className="text-lg font-extrabold text-white mt-0.5">
                      {isAr
                        ? `الترتيب النهائي: #${standings.findIndex((s) => s.clubId === record.clubId) + 1}`
                        : `Final Position: #${standings.findIndex((s) => s.clubId === record.clubId) + 1}`}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => commit(advanceMasterLeagueSeason(record))}
                    className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-amber-400 text-[#071122] font-black text-sm cursor-pointer whitespace-nowrap"
                  >
                    {isAr ? 'بدء الموسم التالي' : 'Advance Season'}
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <div className="text-xs font-bold text-amber-300 tabular-nums">
                      {isAr ? `موسم ${record.season} · جولة ${nextFx.matchday}` : `Season ${record.season} · MD ${nextFx.matchday}`} · {nextFx.weather}
                    </div>
                    <h3 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                      {isAr
                        ? `${record.clubNameAr} ضد ${oppRow?.nameAr ?? 'المنافس'}`
                        : `${record.clubNameEn} vs ${oppRow?.nameEn ?? 'Opponent'}`}
                    </h3>
                    <div className="text-xs text-slate-300 mt-1 tabular-nums">
                      {isAr ? 'شعبية الجماهير:' : 'Fan Support:'} {record.fanSupport}%
                    </div>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => commit(simulateNextMasterMatch(record))}
                      className="flex-1 sm:flex-none min-h-[46px] px-4 py-2.5 rounded-xl border border-white/20 bg-white/5 hover:bg-white/15 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      {isAr ? 'محاكاة' : 'Quick Sim'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onStartMatch({
                          fixtureId: nextFx.id,
                          homeTeamId: nextFx.homeClubId === record.clubId ? REAL_TEAMS[0].id : nextFx.homeClubId,
                          awayTeamId: nextFx.awayClubId === record.clubId ? REAL_TEAMS[0].id : nextFx.awayClubId,
                          weather: nextFx.weather,
                          difficulty: record.difficulty,
                        })
                      }
                      className="flex-1 sm:flex-none min-h-[46px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071122] font-black text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>{isAr ? 'العب المباراة 3D' : 'Play 3D'}</span>
                    </button>
                  </div>
                </>
              )}
            </section>

            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
              {[
                { label: isAr ? 'الميزانية' : 'Club Budget', val: `€${record.budgetM}M` },
                { label: isAr ? 'قوة الفريق' : 'Team OVR', val: `${squadOvr}` },
                { label: isAr ? 'دعم الجماهير' : 'Fan Support', val: `${record.fanSupport}%` },
                { label: isAr ? 'إجمالي الألقاب' : 'ML Titles', val: `${record.titlesDiv1 + record.titlesDiv2}` },
              ].map((k) => (
                <div key={k.label} className="rounded-xl border border-white/10 bg-[#0d192c] p-3.5">
                  <div className="text-[11px] text-slate-400 font-bold">{k.label}</div>
                  <div className="text-xl font-black text-white mt-0.5">{k.val}</div>
                </div>
              ))}
            </section>
          </>
        )}

        {tab === 'SCOUTING' && (
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {record.scoutTargets.map((t) => {
              const afford = record.budgetM >= t.valueM;
              return (
                <div key={t.id} className="rounded-xl border border-white/12 bg-[#0d192c] p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-white truncate">{isAr ? t.nameAr : t.nameEn}</div>
                    <div className="text-xs text-slate-300 tabular-nums mt-0.5">
                      {t.position} · OVR {t.ovr} · €{t.valueM}M
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!afford}
                    onClick={() => {
                      commit(signMasterScoutTarget(record, t.id));
                      setNotice(isAr ? `تم التعاقد مع ${t.nameAr}` : `Signed ${t.nameEn}`);
                    }}
                    className="min-h-[42px] px-3.5 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-[#071122] font-black text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تعاقد' : 'Sign'}</span>
                  </button>
                </div>
              );
            })}
          </section>
        )}

        {tab === 'CLUB' && (
          <div className="space-y-4">
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {([
                ['youth', isAr ? 'أكاديمية الشباب' : 'Youth Academy'],
                ['scouting', isAr ? 'شبكة الكشافة' : 'Scouting Network'],
                ['medical', isAr ? 'الطاقم الطبي' : 'Medical Wing'],
              ] as const).map(([key, label]) => {
                const lvl = record.facilities[key];
                const cost = lvl * 8;
                return (
                  <div key={key} className="rounded-xl border border-white/12 bg-[#0d192c] p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                        <Building2 className="w-4 h-4 text-amber-300" />
                        <span>{label}</span>
                      </div>
                      <div className="text-sm font-black text-cyan-300 mt-1 tabular-nums">LVL {lvl} / 5</div>
                    </div>
                    <button
                      type="button"
                      disabled={lvl >= 5 || record.budgetM < cost}
                      onClick={() => commit(upgradeMasterFacility(record, key))}
                      className="min-h-[42px] px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-[#071122] font-black text-xs cursor-pointer"
                    >
                      {lvl >= 5 ? (isAr ? 'المستوى الأقصى' : 'Max Level') : `${isAr ? 'ترقية' : 'Upgrade'} (€${cost}M)`}
                    </button>
                  </div>
                );
              })}
            </section>

            <section className="rounded-2xl border border-white/10 bg-[#0d192c] p-4">
              <h4 className="text-sm font-extrabold text-white mb-3 flex items-center gap-2">
                <Shield className="w-4 h-4 text-cyan-300" />
                <span>{isAr ? `قائمة الفريق (${record.squad.length})` : `First Team Squad (${record.squad.length})`}</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs tabular-nums">
                {record.squad.map((m) => (
                  <div key={m.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#08101c] border border-white/10">
                    <span className="font-bold text-white truncate">{m.position} · {isAr ? m.nameAr : m.nameEn}</span>
                    <span className="text-amber-300 font-black">OVR {m.ovr}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'TABLE' && (
          <section className="rounded-2xl border border-white/10 bg-[#0d192c] p-4 sm:p-5 overflow-x-auto">
            <h3 className="text-sm font-extrabold text-white mb-3 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>{isAr ? `جدول الدرجة ${record.division}` : `Division ${record.division} Standings`}</span>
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
                  <th className="py-2 ps-2 text-end">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {standings.map((row, idx) => {
                  const isMine = row.clubId === record.clubId;
                  return (
                    <tr key={row.clubId} className={isMine ? 'bg-amber-400/15 font-bold text-white' : 'text-slate-200'}>
                      <td className="py-2.5 pe-2">{idx + 1}</td>
                      <td className="py-2.5 pe-2 truncate max-w-[160px]">{isAr ? row.nameAr : row.nameEn}</td>
                      <td className="py-2.5 px-1.5 text-center">{row.played}</td>
                      <td className="py-2.5 px-1.5 text-center">{row.won}</td>
                      <td className="py-2.5 px-1.5 text-center">{row.drawn}</td>
                      <td className="py-2.5 px-1.5 text-center">{row.lost}</td>
                      <td className="py-2.5 ps-2 text-end font-black text-amber-300">{row.points}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </main>
    </div>
  );
}
