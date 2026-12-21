export interface MatchReportIntegrityInput {
  context: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  durationSec?: number;
  homeShots?: number;
  awayShots?: number;
  homeOnTarget?: number;
  awayOnTarget?: number;
  coinsAwarded?: number;
}

export interface IntegrityValidationResult {
  ok: boolean;
  reason?: string;
  flaggedAnomalies: string[];
}

export interface EconomyMutationInput {
  deltaCoins: number;
  deltaGp: number;
  currentCoins: number;
  currentGp: number;
}

const FRIEND_CODE_RE = /^CF-[A-Z0-9]{6}$/;
const ROOM_CODE_RE = /^[A-Z0-9]{4,10}$/;

export function sanitizeUserText(value: string, maxLen = 48): string {
  return String(value ?? '')
    .replace(/[\r\n\t<>`"'\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function isValidFriendCode(code: string): boolean {
  return FRIEND_CODE_RE.test(String(code ?? '').trim().toUpperCase());
}

export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE_RE.test(String(code ?? '').trim().toUpperCase());
}

export function validateMatchReportIntegrity(
  report: MatchReportIntegrityInput,
): IntegrityValidationResult {
  const flaggedAnomalies: string[] = [];

  if (!report.homeTeam?.trim() || !report.awayTeam?.trim()) {
    flaggedAnomalies.push('MISSING_TEAM_NAME');
  }
  if (!report.context?.trim()) {
    flaggedAnomalies.push('MISSING_MATCH_CONTEXT');
  }

  const isValidScore = (n: number) =>
    typeof n === 'number' && Number.isFinite(n) && Number.isInteger(n) && n >= 0 && n <= 25;

  if (!isValidScore(report.homeScore) || !isValidScore(report.awayScore)) {
    flaggedAnomalies.push('INVALID_SCORE_RANGE');
  }

  if (typeof report.durationSec === 'number') {
    if (!Number.isFinite(report.durationSec) || report.durationSec < 0 || report.durationSec > 3600) {
      flaggedAnomalies.push('INVALID_MATCH_DURATION');
    } else if (report.durationSec < 10 && (report.homeScore > 0 || report.awayScore > 0)) {
      flaggedAnomalies.push('IMPOSSIBLE_SCORING_PACE');
    }
  }

  if (typeof report.homeShots === 'number' && typeof report.homeOnTarget === 'number') {
    if (
      !Number.isFinite(report.homeShots) ||
      !Number.isFinite(report.homeOnTarget) ||
      report.homeShots < 0 ||
      report.homeOnTarget < 0 ||
      report.homeOnTarget > report.homeShots
    ) {
      flaggedAnomalies.push('HOME_SHOT_TELEMETRY_MISMATCH');
    } else if (report.homeScore > report.homeShots + 2) {
      flaggedAnomalies.push('HOME_GOALS_EXCEED_SHOTS');
    }
  }

  if (typeof report.awayShots === 'number' && typeof report.awayOnTarget === 'number') {
    if (
      !Number.isFinite(report.awayShots) ||
      !Number.isFinite(report.awayOnTarget) ||
      report.awayShots < 0 ||
      report.awayOnTarget < 0 ||
      report.awayOnTarget > report.awayShots
    ) {
      flaggedAnomalies.push('AWAY_SHOT_TELEMETRY_MISMATCH');
    } else if (report.awayScore > report.awayShots + 2) {
      flaggedAnomalies.push('AWAY_GOALS_EXCEED_SHOTS');
    }
  }

  if (typeof report.coinsAwarded === 'number') {
    if (!Number.isFinite(report.coinsAwarded) || report.coinsAwarded < 0 || report.coinsAwarded > 50_000) {
      flaggedAnomalies.push('INVALID_COIN_REWARD');
    }
  }

  return {
    ok: flaggedAnomalies.length === 0,
    reason: flaggedAnomalies[0],
    flaggedAnomalies,
  };
}

export function validateEconomyMutation(input: EconomyMutationInput): IntegrityValidationResult {
  const flaggedAnomalies: string[] = [];
  const nums = [input.deltaCoins, input.deltaGp, input.currentCoins, input.currentGp];
  if (nums.some((n) => typeof n !== 'number' || !Number.isFinite(n))) {
    flaggedAnomalies.push('NON_FINITE_CURRENCY');
  }
  if (Math.abs(input.deltaCoins) > 500_000) {
    flaggedAnomalies.push('COINS_MUTATION_OUT_OF_BOUNDS');
  }
  if (Math.abs(input.deltaGp) > 5_000_000) {
    flaggedAnomalies.push('GP_MUTATION_OUT_OF_BOUNDS');
  }
  if (input.currentCoins + input.deltaCoins < 0) {
    flaggedAnomalies.push('NEGATIVE_COINS_BALANCE');
  }
  if (input.currentGp + input.deltaGp < 0) {
    flaggedAnomalies.push('NEGATIVE_GP_BALANCE');
  }

  return {
    ok: flaggedAnomalies.length === 0,
    reason: flaggedAnomalies[0],
    flaggedAnomalies,
  };
}

export class TokenBucketRateLimiter {
  private readonly capacity: number;
  private readonly refillPerSec: number;
  private readonly buckets = new Map<string, { tokens: number; lastRefillMs: number }>();

  constructor(capacity: number, refillPerSec: number) {
    this.capacity = Math.max(1, capacity);
    this.refillPerSec = Math.max(0.01, refillPerSec);
  }

  allow(key: string, nowMs = Date.now()): boolean {
    const cleanKey = key || 'default';
    const cur = this.buckets.get(cleanKey);
    if (!cur) {
      this.buckets.set(cleanKey, { tokens: this.capacity - 1, lastRefillMs: nowMs });
      return true;
    }
    const elapsedSec = Math.max(0, (nowMs - cur.lastRefillMs) / 1000);
    const replenished = Math.min(this.capacity, cur.tokens + elapsedSec * this.refillPerSec);
    if (replenished < 1) {
      cur.tokens = replenished;
      cur.lastRefillMs = nowMs;
      return false;
    }
    cur.tokens = replenished - 1;
    cur.lastRefillMs = nowMs;
    return true;
  }

  reset(key?: string): void {
    if (key) this.buckets.delete(key);
    else this.buckets.clear();
  }
}
