import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { classifyDeviceProfile } from '../../src/hooks/useDeviceProfile';
import { isHapticsEnabled, setHapticsEnabled, triggerHaptic } from '../../src/utils/haptics';
import { DEFAULT_SETTINGS } from '../../src/types/game';

describe('Mobile Readiness — Device Classification, Touch Defaults, Haptics & PWA Manifest', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
    setHapticsEnabled(true);
  });

  it('classifies portrait and high-DPI landscape phones as MOBILE with touch enabled', () => {
    const portraitPhone = classifyDeviceProfile({
      width: 390,
      height: 844,
      coarsePointer: true,
      noHover: true,
      touchPoints: 5,
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    });
    expect(portraitPhone).toEqual({ kind: 'MOBILE', isTouch: true, isLandscape: false });

    // Wide Android landscape viewport must NOT fall back to DESKTOP
    const landscapeAndroid = classifyDeviceProfile({
      width: 1220,
      height: 540,
      coarsePointer: true,
      noHover: true,
      touchPoints: 5,
      ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) Mobile',
    });
    expect(landscapeAndroid).toEqual({ kind: 'MOBILE', isTouch: true, isLandscape: true });
  });

  it('promotes devices with observed touch pointers cleanly without breaking desktop detection', () => {
    const desktop = classifyDeviceProfile({
      width: 1920,
      height: 1080,
      coarsePointer: false,
      noHover: false,
      touchPoints: 0,
      ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    });
    expect(desktop).toEqual({ kind: 'DESKTOP', isTouch: false, isLandscape: true });

    const observedTouchTablet = classifyDeviceProfile({
      width: 1180,
      height: 820,
      coarsePointer: false,
      noHover: false,
      touchPoints: 0,
      ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      observedTouch: true,
    });
    expect(observedTouchTablet).toEqual({ kind: 'TABLET', isTouch: true, isLandscape: true });
  });

  it('provides mobile-friendly defaults and respects haptic toggle state', () => {
    expect(DEFAULT_SETTINGS.floatingJoystick).toBe(true);
    expect(DEFAULT_SETTINGS.mobileHaptics).toBe(true);
    expect(DEFAULT_SETTINGS.mobileBatterySaver).toBe(false);

    const vibrateSpy = vi.fn();
    Object.defineProperty(globalThis, 'navigator', {
      value: { vibrate: vibrateSpy },
      configurable: true,
    });

    setHapticsEnabled(true);
    expect(isHapticsEnabled()).toBe(true);
    triggerHaptic(20);
    expect(vibrateSpy).toHaveBeenCalledWith(20);

    vibrateSpy.mockClear();
    setHapticsEnabled(false);
    expect(isHapticsEnabled()).toBe(false);
    triggerHaptic(20);
    expect(vibrateSpy).not.toHaveBeenCalled();
  });

  it('configures manifest.webmanifest as standalone PWA supporting portrait menus and landscape play', () => {
    const raw = readFileSync(resolve(process.cwd(), 'public/manifest.webmanifest'), 'utf-8');
    const manifest = JSON.parse(raw) as {
      display: string;
      orientation: string;
      icons: Array<{ purpose?: string; sizes: string }>;
    };
    expect(manifest.display).toBe('standalone');
    expect(manifest.orientation).toBe('any');
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
  });
});
