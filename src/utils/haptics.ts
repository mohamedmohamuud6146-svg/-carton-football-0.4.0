const HAPTICS_PREF_KEY = 'cf_mobile_haptics_v1';

let hapticsEnabledCache: boolean | null = null;

export function isHapticsEnabled(): boolean {
  if (hapticsEnabledCache !== null) return hapticsEnabledCache;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(HAPTICS_PREF_KEY);
      if (raw === '0' || raw === 'false') {
        hapticsEnabledCache = false;
        return false;
      }
    } catch {
      // ignore storage restrictions
    }
  }
  hapticsEnabledCache = true;
  return true;
}

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabledCache = enabled;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(HAPTICS_PREF_KEY, enabled ? '1' : '0');
    } catch {
      // ignore storage restrictions
    }
  }
}

/** Safe subtle haptic feedback helper for mobile touch devices */
export function triggerHaptic(pattern: number | number[]): void {
  if (!isHapticsEnabled()) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported or blocked haptics
    }
  }
}
