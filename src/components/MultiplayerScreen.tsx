import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Gamepad2,
  Plus,
  Swords,
  Trash2,
  UserPlus,
  Users,
  Wifi,
} from 'lucide-react';
import {
  addFriendByCode,
  buildChallengeInviteUrl,
  loadSocialProfile,
  recordHeadToHeadResult,
  removeFriend,
  saveSocialProfile,
  type SocialProfile,
} from '../services/friendsSocial';
import type { GameSettings, OnlineRoomInfo } from '../types/game';
import { OnlineFriendLobby } from './OnlineFriendLobby';

interface MultiplayerScreenProps {
  settings: GameSettings;
  initialRoomCode?: string;
  onStartLocalMP: () => void;
  onStartOnlineMatch: (role: 'HOST' | 'GUEST', room: OnlineRoomInfo) => void;
  onBack: () => void;
}

export function MultiplayerScreen({
  settings,
  initialRoomCode = '',
  onStartLocalMP,
  onStartOnlineMatch,
  onBack,
}: MultiplayerScreenProps) {
  const isAr = settings.language === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const [tab, setTab] = useState<'LOBBY' | 'FRIENDS'>('LOBBY');
  const [social, setSocial] = useState<SocialProfile>(() => loadSocialProfile());
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [friendNameInput, setFriendNameInput] = useState('');
  const [friendClubInput, setFriendClubInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [notice, setNotice] = useState('');
  const [inviteSeedCode, setInviteSeedCode] = useState(initialRoomCode);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? '' : cur)), 3200);
  };

  const handleCopyMyCode = async () => {
    try {
      await navigator.clipboard.writeText(social.myFriendCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      flash(social.myFriendCode);
    }
  };

  const handleAddFriend = () => {
    const res = addFriendByCode(social, {
      friendCode: friendCodeInput,
      name: friendNameInput || (isAr ? 'صديق' : 'Friend'),
      clubName: friendClubInput || 'Pro Rival FC',
    });
    if (!res.ok) {
      const errMap = {
        INVALID_CODE: isAr ? 'صيغة الكود غير صحيحة (مثال: CF-ABC123)' : 'Invalid code format (e.g. CF-ABC123)',
        SELF_CODE: isAr ? 'لا يمكنك إضافة كودك الشخصي' : 'Cannot add your own friend code',
        ALREADY_ADDED: isAr ? 'الصديق مضاف بالفعل في قائمتك' : 'Friend is already in your list',
        LIMIT_REACHED: isAr ? 'وصلت للحد الأقصى للأصدقاء (64)' : 'Friend list limit reached (64)',
      };
      flash(errMap[res.reason ?? 'INVALID_CODE']);
      return;
    }
    setSocial(res.profile);
    setFriendCodeInput('');
    setFriendNameInput('');
    setFriendClubInput('');
    flash(isAr ? 'تمت إضافة الصديق بنجاح' : 'Friend added to rivalry hub');
  };

  const handleRemoveFriend = (code: string) => {
    setSocial(removeFriend(social, code));
  };

  const handleChallengeFriend = async (friendCode: string) => {
    const roomStub = friendCode.replace(/[^A-Z0-9]/g, '').slice(-6);
    setInviteSeedCode(roomStub);
    setTab('LOBBY');
    const url = buildChallengeInviteUrl(roomStub);
    try {
      await navigator.clipboard.writeText(url);
      flash(isAr ? `تم نسخ رابط التحدي (${roomStub}) والانتقال للغرفة` : `Challenge invite copied (${roomStub})`);
    } catch {
      flash(isAr ? `جاهز للتحدي — كود الغرفة ${roomStub}` : `Ready to challenge — Room ${roomStub}`);
    }
  };

  const handleQuickLogH2H = (friendCode: string, gf: number, ga: number) => {
    const next = recordHeadToHeadResult(social, { opponentCode: friendCode, goalsFor: gf, goalsAgainst: ga });
    setSocial(next);
  };

  const handleUpdateDisplayName = (nextName: string) => {
    const updated: SocialProfile = {
      ...social,
      displayName: nextName.slice(0, 32),
    };
    saveSocialProfile(updated);
    setSocial(updated);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col text-slate-100"
      style={{
        background:
          'radial-gradient(ellipse at 20% 0%, rgba(16, 185, 129, 0.22) 0%, transparent 48%), linear-gradient(180deg, #0a164b 0%, #060d2d 60%, #04081c 100%)',
      }}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/15 bg-[#081240] safe-pad-x safe-pad-t shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 text-xs font-bold border border-white/20 rounded-xl hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            <BackIcon className="w-4 h-4" />
            <span>{isAr ? 'الرئيسية' : 'Back'}</span>
          </button>
          <h2 className="text-base sm:text-xl font-extrabold flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-400" />
            <span>{isAr ? 'الأصدقاء واللعب الجماعي' : 'Friends & Multiplayer'}</span>
          </h2>
        </div>

        <div className="flex items-center p-1 rounded-xl bg-[#050c2b] border border-white/15">
          <button
            type="button"
            onClick={() => setTab('LOBBY')}
            className={`flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap transition-colors ${
              tab === 'LOBBY' ? 'bg-emerald-400 text-[#051034]' : 'text-blue-200 hover:text-white'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>{isAr ? 'غرفة اللعب' : 'Match Lobby'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('FRIENDS')}
            className={`flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap transition-colors ${
              tab === 'FRIENDS' ? 'bg-cyan-400 text-[#051034]' : 'text-blue-200 hover:text-white'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>
              {isAr ? 'الأصدقاء' : 'Friends'} ({social.friends.length})
            </span>
          </button>
        </div>
      </header>

      {notice && (
        <div className="px-4 py-2 text-center text-xs font-bold bg-emerald-950/80 border-b border-emerald-400/30 text-emerald-200">
          {notice}
        </div>
      )}

      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto pitch-scroll max-w-5xl w-full mx-auto flex flex-col gap-5 safe-pad-b">
        {tab === 'LOBBY' ? (
          <>
            <OnlineFriendLobby
              settings={settings}
              initialRoomCode={inviteSeedCode}
              onStartOnlineMatch={onStartOnlineMatch}
            />

            <section className="p-5 sm:p-6 rounded-2xl bg-[#0d1d59] border border-amber-400/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-300/45 flex items-center justify-center shrink-0">
                  <Gamepad2 className="w-6 h-6 text-amber-300" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-white">
                    {isAr ? 'مباراة صديق محلية (لاعبان على نفس الجهاز)' : 'Local 2-Player Match (Same Keyboard)'}
                  </h3>
                  <p className="text-xs text-blue-100/80 mt-1">
                    <strong className="text-cyan-300">{isAr ? 'اللاعب 1:' : 'P1:'}</strong> WASD + J/U/L + Shift
                    {'  ·  '}
                    <strong className="text-amber-300">{isAr ? 'اللاعب 2:' : 'P2:'}</strong>{' '}
                    {isAr ? 'الأسهم' : 'Arrows'} + ,/Enter/Shift
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onStartLocalMP}
                className="w-full md:w-auto min-h-[46px] px-7 py-3 bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-[#051034] font-black text-sm rounded-xl cursor-pointer shrink-0 whitespace-nowrap"
              >
                {isAr ? 'ابدأ فرند ماتش محلي' : 'Start Local 2P'}
              </button>
            </section>
          </>
        ) : (
          <div className="flex flex-col gap-5">
            {/* My Friend Identity Card */}
            <section className="rounded-2xl border border-cyan-400/30 bg-[#0d1d59] p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="text-xs text-cyan-200/80 font-bold">
                  {isAr ? 'كود الصداقة الخاص بك' : 'Your Friend Code'}
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-xl sm:text-2xl font-black tracking-wider text-white font-mono tabular-nums">
                    {social.myFriendCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyMyCode}
                    className="flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg bg-cyan-400/20 border border-cyan-300/40 text-cyan-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ الكود' : 'Copy Code'}</span>
                  </button>
                </div>
              </div>
              <div className="w-full sm:w-56">
                <label className="block text-[11px] text-blue-200/80 font-bold mb-1">
                  {isAr ? 'اسمك الظاهر للأصدقاء' : 'Display Name'}
                </label>
                <input
                  type="text"
                  value={social.displayName}
                  onChange={(e) => handleUpdateDisplayName(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#050c2b] border border-white/15 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            </section>

            {/* Add Friend Form */}
            <section className="rounded-2xl border border-white/15 bg-[#08123c] p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-400" />
                <span>{isAr ? 'إضافة صديق بكود الدعوة' : 'Add Friend by Code'}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  value={friendCodeInput}
                  onChange={(e) => setFriendCodeInput(e.target.value.toUpperCase())}
                  placeholder="CF-7K9M2P"
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#040a24] border border-white/20 text-xs font-mono text-white uppercase focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="text"
                  value={friendNameInput}
                  onChange={(e) => setFriendNameInput(e.target.value)}
                  placeholder={isAr ? 'اسم الصديق' : 'Friend name'}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#040a24] border border-white/20 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="text"
                  value={friendClubInput}
                  onChange={(e) => setFriendClubInput(e.target.value)}
                  placeholder={isAr ? 'اسم النادي (اختياري)' : 'Club name (optional)'}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#040a24] border border-white/20 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={handleAddFriend}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#051034] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isAr ? 'إضافة صديق' : 'Add Friend'}</span>
                </button>
              </div>
            </section>

            {/* Friends List & H2H Rivalry Records */}
            <section className="rounded-2xl border border-white/15 bg-[#08123c] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white">
                  {isAr ? 'قائمة الأصدقاء وسجل المواجهات المباشرة' : 'Friends & Head-to-Head Rivalry'}
                </h3>
                <span className="text-xs text-blue-200/75 tabular-nums">
                  {social.friends.length} / 64
                </span>
              </div>

              {social.friends.length === 0 ? (
                <div className="py-8 text-center text-xs text-blue-200/70">
                  {isAr
                    ? 'لا يوجد أصدقاء مضافون بعد. شارك كودك CF-XXXXXX أو أضف صديقاً أعلاه.'
                    : 'No friends added yet. Share your CF-XXXXXX code or add a friend above.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {social.friends.map((friend) => (
                    <div
                      key={friend.friendCode}
                      className="p-3.5 rounded-xl bg-[#0b184b] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-sm text-white truncate">{friend.name}</span>
                          <span className="text-xs text-blue-200/75">· {friend.clubName}</span>
                          <span className="text-xs font-mono text-cyan-300">{friend.friendCode}</span>
                        </div>
                        <div className="text-xs text-slate-300 mt-1 tabular-nums">
                          {isAr ? 'المواجهات المباشرة:' : 'H2H:'}{' '}
                          <span className="text-emerald-300 font-bold">{friend.winsAgainst}W</span>
                          {' · '}
                          <span className="text-amber-300 font-bold">{friend.drawsAgainst}D</span>
                          {' · '}
                          <span className="text-rose-300 font-bold">{friend.lossesAgainst}L</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleQuickLogH2H(friend.friendCode, 2, 1)}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-emerald-400/35 bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                          title={isAr ? 'تسجيل فوز ودي' : 'Record friendly win'}
                        >
                          {isAr ? '+ فوز' : '+ Win'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChallengeFriend(friend.friendCode)}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#051034] text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Swords className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تحدي أونلاين' : 'Challenge'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveFriend(friend.friendCode)}
                          aria-label={isAr ? 'حذف' : 'Remove'}
                          className="min-h-[40px] w-10 flex items-center justify-center rounded-lg border border-white/15 hover:bg-rose-950/70 text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
