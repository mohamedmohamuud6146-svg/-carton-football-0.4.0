import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PC_GRAPHICS_PROFILES,
  PC_KEYBINDING_PRESETS,
  PcPerformanceMonitor,
  backupSaveToDesktop,
  calibrateStickAxis,
  checkAndMarkSessionStart,
  detectControllerBrand,
  formatKeyCodeLabel,
  getControllerButtonLabel,
  getDesktopDisplays,
  getDesktopSystemInfo,
  loadDesktopBackup,
  mapGraphicsQualityToPcProfile,
  mapPcProfileToGraphicsQuality,
  markSessionCleanExit,
  normalizePcSettings,
  onWindowFocusChange,
} from '../../src/platform';
import { DEFAULT_PC_SETTINGS, type PcActionKey } from '../../src/types/game';

describe('PC Foundation — Profiles, Input Calibration, Telemetry & Recovery', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  it('maps PC adaptive graphics profiles cleanly to engine quality tiers', () => {
    expect(mapPcProfileToGraphicsQuality('LOW')).toBe('SMOOTH');
    expect(mapPcProfileToGraphicsQuality('MEDIUM')).toBe('BALANCED');
    expect(mapPcProfileToGraphicsQuality('HIGH')).toBe('BALANCED');
    expect(mapPcProfileToGraphicsQuality('ULTRA')).toBe('ULTRA');

    expect(mapGraphicsQualityToPcProfile('SMOOTH')).toBe('LOW');
    expect(mapGraphicsQualityToPcProfile('BALANCED')).toBe('MEDIUM');
    expect(mapGraphicsQualityToPcProfile('ULTRA')).toBe('ULTRA');
    expect(PC_GRAPHICS_PROFILES.ULTRA.maxPixelRatio).toBeGreaterThan(PC_GRAPHICS_PROFILES.LOW.maxPixelRatio);
    expect(PC_GRAPHICS_PROFILES.LOW.shadowMapEnabled).toBe(false);
    expect(PC_GRAPHICS_PROFILES.ULTRA.softShadows).toBe(true);
  });

  it('has collision-free keybindings across DEFAULT, PES_CLASSIC and EA_FC presets', () => {
    const moveActions: PcActionKey[] = ['moveUp', 'moveDown', 'moveLeft', 'moveRight'];
    const gameplayActions: PcActionKey[] = ['pass', 'shoot', 'through', 'cross', 'sprint', 'switchPlayer', 'skill'];

    for (const [presetName, map] of Object.entries(PC_KEYBINDING_PRESETS)) {
      const moveCodes = new Set(moveActions.map((k) => map[k]));
      expect(moveCodes.size, `${presetName} movement keys must be distinct`).toBe(4);
      for (const act of gameplayActions) {
        expect(moveCodes.has(map[act]), `${presetName} action ${act} collides with movement key`).toBe(false);
      }
    }

    expect(formatKeyCodeLabel('KeyJ')).toBe('J');
    expect(formatKeyCodeLabel('ShiftLeft')).toBe('L-Shift');
    expect(formatKeyCodeLabel('ArrowUp')).toBe('↑');
  });

  it('detects Xbox, PlayStation, Nintendo and Generic controller brands accurately', () => {
    expect(detectControllerBrand('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('PLAYSTATION');
    expect(detectControllerBrand('DualSense Wireless Controller')).toBe('PLAYSTATION');
    expect(detectControllerBrand('Xbox Series X Controller (Vendor: 045e Product: 0b13)')).toBe('XBOX');
    expect(detectControllerBrand('Nintendo Switch Pro Controller')).toBe('NINTENDO');
    expect(detectControllerBrand('USB Generic Pad')).toBe('GENERIC');

    expect(getControllerButtonLabel('PLAYSTATION', 0)).toContain('Cross');
    expect(getControllerButtonLabel('XBOX', 0)).toBe('A');
    expect(getControllerButtonLabel('NINTENDO', 0)).toBe('B');
  });

  it('calibrates analog stick axis with deadzone and sensitivity bounds', () => {
    expect(calibrateStickAxis(0.1, 0.16, 1.0)).toBe(0);
    expect(calibrateStickAxis(-0.12, 0.16, 1.0)).toBe(0);

    const high = calibrateStickAxis(0.9, 0.16, 1.0);
    const low = calibrateStickAxis(-0.9, 0.16, 1.0);
    expect(high).toBeCloseTo(-low, 5);
    expect(high).toBeGreaterThan(0.8);
    expect(high).toBeLessThanOrEqual(1);

    const sensitive = calibrateStickAxis(0.5, 0.16, 1.4);
    const normal = calibrateStickAxis(0.5, 0.16, 1.0);
    expect(sensitive).toBeGreaterThan(normal);
  });

  it('normalizes and clamps out-of-range PC platform settings', () => {
    const clamped = normalizePcSettings({
      resolutionScale: 99,
      gamepadDeadzone: -5,
      gamepadSensitivity: 10,
      vibrationIntensity: 2,
      monitorIndex: -3,
      keyBindings: { ...DEFAULT_PC_SETTINGS.keyBindings, pass: 'KeyZ' },
    });
    expect(clamped.resolutionScale).toBe(1.25);
    expect(clamped.gamepadDeadzone).toBe(0.05);
    expect(clamped.gamepadSensitivity).toBe(1.5);
    expect(clamped.vibrationIntensity).toBe(1);
    expect(clamped.monitorIndex).toBe(0);
    expect(clamped.keyBindings.pass).toBe('KeyZ');
    expect(clamped.keyBindings.shoot).toBe(DEFAULT_PC_SETTINGS.keyBindings.shoot);
  });

  it('computes rolling frame-time telemetry and recommends adaptive downgrade when overloaded', () => {
    const mon = new PcPerformanceMonitor();
    mon.setState('ULTRA', 1.75);

    // Steady 60fps -> no downgrade for 60fps target
    for (let i = 0; i < 60; i++) {
      mon.recordFrame(1 / 60);
    }
    const steady = mon.getTelemetry();
    expect(steady.fps).toBeGreaterThanOrEqual(58);
    expect(steady.p95FrameTimeMs).toBeLessThan(18);
    expect(steady.droppedFrames).toBe(0);
    expect(mon.recommendAdaptiveProfile(60)).toBeNull();

    // Sustained lag (~30ms / ~33fps) -> recommend stepping ULTRA -> HIGH
    mon.reset();
    mon.setState('ULTRA', 1.75);
    for (let i = 0; i < 50; i++) {
      mon.recordFrame(0.036);
    }
    const lagged = mon.getTelemetry();
    expect(lagged.droppedFrames).toBe(50);
    expect(lagged.p95FrameTimeMs).toBeGreaterThan(33);
    expect(mon.recommendAdaptiveProfile(60)).toBe('HIGH');
  });

  it('handles desktop bridge fallbacks for displays, atomic save backup, crash markers & focus events', async () => {
    const displays = await getDesktopDisplays();
    expect(displays.length).toBeGreaterThanOrEqual(1);
    expect(displays[0].isPrimary).toBe(true);

    const sys = await getDesktopSystemInfo();
    expect(sys.cpuCores).toBeGreaterThanOrEqual(1);
    expect(sys.ramGb).toBeGreaterThanOrEqual(1);

    // Electron IPC backup mock (safe across Node & jsdom)
    const store = new Map<string, string>();
    const hadWindow = 'window' in globalThis;
    const hadDoc = 'document' in globalThis;
    const fakeWindow: Record<string, unknown> = hadWindow
      ? (globalThis.window as unknown as Record<string, unknown>)
      : {
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        };
    if (!hadWindow) {
      Object.defineProperty(globalThis, 'window', { value: fakeWindow, configurable: true, writable: true });
    }
    if (!hadDoc) {
      Object.defineProperty(globalThis, 'document', {
        value: {
          hidden: false,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        },
        configurable: true,
        writable: true,
      });
    }

    const prevDesktop = fakeWindow.cartoonFootballDesktop;
    let crashActive = false;
    const focusHolder: { cb: ((focused: boolean) => void) | null } = { cb: null };

    fakeWindow.cartoonFootballDesktop = {
      platform: 'win32',
      isStudio: false,
      versions: { electron: '35.0.0' },
      saveDesktopData: async (k: string, json: string) => {
        store.set(k, json);
        return true;
      },
      loadDesktopData: async (k: string) => store.get(k) ?? null,
      getCrashState: async () => ({ uncleanShutdown: crashActive }),
      markSessionActive: async () => {
        crashActive = true;
        return true;
      },
      clearCrashMarker: async () => {
        crashActive = false;
        return true;
      },
      onFocusChanged: (cb: (focused: boolean) => void) => {
        focusHolder.cb = cb;
        return () => {
          focusHolder.cb = null;
        };
      },
    };

    try {
      const saved = await backupSaveToDesktop('career_slot_1', { coins: 9999 });
      expect(saved).toBe(true);
      const loaded = await loadDesktopBackup<{ coins: number }>('career_slot_1');
      expect(loaded?.coins).toBe(9999);

      const first = await checkAndMarkSessionStart();
      expect(first.uncleanPreviousSession).toBe(false);

      // Simulate unclean restart before clearCrashMarker
      const afterCrash = await checkAndMarkSessionStart();
      expect(afterCrash.uncleanPreviousSession).toBe(true);

      await markSessionCleanExit();
      const afterClean = await checkAndMarkSessionStart();
      expect(afterClean.uncleanPreviousSession).toBe(false);

      const events: boolean[] = [];
      const unsub = onWindowFocusChange((f) => events.push(f));
      focusHolder.cb?.(false);
      focusHolder.cb?.(true);
      expect(events).toEqual([false, true]);
      unsub();
    } finally {
      fakeWindow.cartoonFootballDesktop = prevDesktop;
      if (!hadWindow) {
        delete (globalThis as Record<string, unknown>).window;
      }
      if (!hadDoc) {
        delete (globalThis as Record<string, unknown>).document;
      }
    }
  });
});
