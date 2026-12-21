export interface FriendEntry {
  friendCode: string;
  name: string;
  clubName: string;
  teamOvr: number;
  winsAgainst: number;
  drawsAgainst: number;
  lossesAgainst: number;
  addedAt: number;
  lastPlayedAt?: number;
}

export interface SocialProfile {
  myFriendCode: string;
  displayName: string;
  clubName: string;
  friends: FriendEntry[];
}

const STORAGE_KEY = 'propitch_friends_social_v1';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const FRIEND_CODE_RE = /^CF-[A-Z0-9]{6}$/;

function sanitizeText(raw: string, fallback: string, maxLen = 32): string {
  const cleaned = String(raw || '')
    .replace(/[\r\n\t<>]/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function normalizeFriendCode(code: string): string {
  const stripped = String(code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (stripped.startsWith('CF') && stripped.length >= 8) {
    return `CF-${stripped.slice(2, 8)}`;
  }
  if (stripped.length >= 6) {
    return `CF-${stripped.slice(0, 6)}`;
  }
  return '';
}

export function isValidFriendCodeFormat(code: string): boolean {
  return FRIEND_CODE_RE.test(normalizeFriendCode(code));
}

export function generateFriendCode(seed?: number): string {
  let out = 'CF-';
  let s = typeof seed === 'number' && Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : 0;
  for (let i = 0; i < 6; i++) {
    if (seed !== undefined) {
      s = (s * 1664525 + 1013904223) >>> 0;
      out += CODE_CHARS[s % CODE_CHARS.length];
    } else {
      out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
  }
  return out;
}

export function createDefaultSocialProfile(): SocialProfile {
  return {
    myFriendCode: generateFriendCode(),
    displayName: 'Pro Manager',
    clubName: 'Pro Pitch FC',
    friends: [],
  };
}

export function loadSocialProfile(): SocialProfile {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const def = createDefaultSocialProfile();
      saveSocialProfile(def);
      return def;
    }
    const parsed = JSON.parse(raw) as Partial<SocialProfile>;
    const myFriendCode = isValidFriendCodeFormat(parsed.myFriendCode ?? '')
      ? normalizeFriendCode(parsed.myFriendCode!)
      : generateFriendCode();
    const friends: FriendEntry[] = Array.isArray(parsed.friends)
      ? parsed.friends
          .filter((f): f is FriendEntry => Boolean(f && typeof f.friendCode === 'string'))
          .slice(0, 64)
          .map((f) => ({
            friendCode: normalizeFriendCode(f.friendCode) || generateFriendCode(),
            name: sanitizeText(f.name, 'Friend', 32),
            clubName: sanitizeText(f.clubName, 'Club FC', 32),
            teamOvr: Math.max(40, Math.min(115, Math.round(Number(f.teamOvr) || 78))),
            winsAgainst: Math.max(0, Math.floor(Number(f.winsAgainst) || 0)),
            drawsAgainst: Math.max(0, Math.floor(Number(f.drawsAgainst) || 0)),
            lossesAgainst: Math.max(0, Math.floor(Number(f.lossesAgainst) || 0)),
            addedAt: Number(f.addedAt) || Date.now(),
            lastPlayedAt: typeof f.lastPlayedAt === 'number' ? f.lastPlayedAt : undefined,
          }))
      : [];
    return {
      myFriendCode,
      displayName: sanitizeText(parsed.displayName ?? '', 'Pro Manager', 32),
      clubName: sanitizeText(parsed.clubName ?? '', 'Pro Pitch FC', 32),
      friends,
    };
  } catch {
    return createDefaultSocialProfile();
  }
}

export function saveSocialProfile(profile: SocialProfile): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function addFriendByCode(
  profile: SocialProfile,
  input: { friendCode: string; name: string; clubName?: string; teamOvr?: number },
): { ok: boolean; reason?: 'INVALID_CODE' | 'SELF_CODE' | 'ALREADY_ADDED' | 'LIMIT_REACHED'; profile: SocialProfile } {
  const code = normalizeFriendCode(input.friendCode);
  if (!FRIEND_CODE_RE.test(code)) {
    return { ok: false, reason: 'INVALID_CODE', profile };
  }
  if (code === profile.myFriendCode) {
    return { ok: false, reason: 'SELF_CODE', profile };
  }
  if (profile.friends.some((f) => f.friendCode === code)) {
    return { ok: false, reason: 'ALREADY_ADDED', profile };
  }
  if (profile.friends.length >= 64) {
    return { ok: false, reason: 'LIMIT_REACHED', profile };
  }

  const nextEntry: FriendEntry = {
    friendCode: code,
    name: sanitizeText(input.name, 'Friend', 32),
    clubName: sanitizeText(input.clubName ?? 'Rival FC', 'Rival FC', 32),
    teamOvr: Math.max(40, Math.min(115, Math.round(input.teamOvr ?? 78))),
    winsAgainst: 0,
    drawsAgainst: 0,
    lossesAgainst: 0,
    addedAt: Date.now(),
  };

  const nextProfile: SocialProfile = {
    ...profile,
    friends: [nextEntry, ...profile.friends],
  };
  saveSocialProfile(nextProfile);
  return { ok: true, profile: nextProfile };
}

export function removeFriend(profile: SocialProfile, friendCode: string): SocialProfile {
  const code = normalizeFriendCode(friendCode) || friendCode;
  const nextProfile: SocialProfile = {
    ...profile,
    friends: profile.friends.filter((f) => f.friendCode !== code),
  };
  saveSocialProfile(nextProfile);
  return nextProfile;
}

export function recordHeadToHeadResult(
  profile: SocialProfile,
  input: { opponentCode: string; goalsFor: number; goalsAgainst: number },
): SocialProfile {
  const code = normalizeFriendCode(input.opponentCode);
  if (!code) return profile;
  const gf = Math.max(0, Math.floor(input.goalsFor));
  const ga = Math.max(0, Math.floor(input.goalsAgainst));
  const won = gf > ga;
  const draw = gf === ga;

  const nextFriends = profile.friends.map((f) => {
    if (f.friendCode !== code) return f;
    return {
      ...f,
      winsAgainst: f.winsAgainst + (won ? 1 : 0),
      drawsAgainst: f.drawsAgainst + (draw ? 1 : 0),
      lossesAgainst: f.lossesAgainst + (!won && !draw ? 1 : 0),
      lastPlayedAt: Date.now(),
    };
  });

  const nextProfile: SocialProfile = {
    ...profile,
    friends: nextFriends,
  };
  saveSocialProfile(nextProfile);
  return nextProfile;
}

export function buildChallengeInviteUrl(roomCode: string, origin?: string): string {
  const cleaned = String(roomCode || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
  const base =
    origin ??
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://propitch.app');
  return cleaned ? `${base}/?room=${cleaned}` : base;
}
