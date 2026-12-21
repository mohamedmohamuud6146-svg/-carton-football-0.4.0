import type { PcDisplayMode } from '../types/game';

export interface PcDisplayInfo {
  index: number;
  id: string;
  label: string;
  width: number;
  height: number;
  refreshRate: number;
  scaleFactor: number;
  isPrimary: boolean;
}

export interface PcSystemInfo {
  isDesktop: boolean;
  platform: string;
  cpuCores: number;
  ramGb: number;
  gpuRenderer: string;
  saveDirectory: string;
  electronVersion?: string;
}

export interface DesktopBridgeApi {
  platform: string;
  isStudio: boolean;
  versions: {
    electron?: string;
    chrome?: string;
    node?: string;
  };
  getDisplays?: () => Promise<PcDisplayInfo[]>;
  setDisplayOptions?: (opts: {
    displayMode: PcDisplayMode;
    monitorIndex: number;
    width?: number;
    height?: number;
  }) => Promise<{ ok: boolean; displayMode: PcDisplayMode }>;
  getSystemInfo?: () => Promise<PcSystemInfo>;
  saveDesktopData?: (key: string, jsonText: string) => Promise<boolean>;
  loadDesktopData?: (key: string) => Promise<string | null>;
  getCrashState?: () => Promise<{ uncleanShutdown: boolean; timestamp?: number }>;
  markSessionActive?: () => Promise<boolean>;
  clearCrashMarker?: () => Promise<boolean>;
  onFocusChanged?: (cb: (focused: boolean) => void) => () => void;
}

declare global {
  interface Window {
    cartoonFootballDesktop?: DesktopBridgeApi;
  }
}

const CRASH_STORAGE_KEY = 'cf_pc_session_marker_v1';
const DESKTOP_BACKUP_PREFIX = 'cf_desktop_backup_';

function getDesktopApi(): DesktopBridgeApi | null {
  if (typeof window === 'undefined') return null;
  return window.cartoonFootballDesktop ?? null;
}

export function isElectronDesktop(): boolean {
  return Boolean(getDesktopApi()?.versions?.electron);
}

export async function getDesktopDisplays(): Promise<PcDisplayInfo[]> {
  const api = getDesktopApi();
  if (api?.getDisplays) {
    try {
      const list = await api.getDisplays();
      if (Array.isArray(list) && list.length > 0) return list;
    } catch {
      // fall through to browser display info
    }
  }
  if (typeof window === 'undefined') {
    return [
      {
        index: 0,
        id: 'primary',
        label: 'Primary Display (1920x1080)',
        width: 1920,
        height: 1080,
        refreshRate: 60,
        scaleFactor: 1,
        isPrimary: true,
      },
    ];
  }
  const sw = window.screen?.width || window.innerWidth || 1920;
  const sh = window.screen?.height || window.innerHeight || 1080;
  return [
    {
      index: 0,
      id: 'browser-primary',
      label: `Primary Display (${sw}x${sh})`,
      width: sw,
      height: sh,
      refreshRate: 60,
      scaleFactor: window.devicePixelRatio || 1,
      isPrimary: true,
    },
  ];
}

export async function applyDisplaySettings(opts: {
  displayMode: PcDisplayMode;
  monitorIndex: number;
  width?: number;
  height?: number;
}): Promise<{ ok: boolean; displayMode: PcDisplayMode }> {
  const api = getDesktopApi();
  if (api?.setDisplayOptions) {
    try {
      return await api.setDisplayOptions(opts);
    } catch {
      return { ok: false, displayMode: opts.displayMode };
    }
  }
  // Safe browser fallback via Fullscreen API
  if (typeof document !== 'undefined') {
    try {
      if (opts.displayMode === 'FULLSCREEN' && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else if (opts.displayMode !== 'FULLSCREEN' && document.fullscreenElement) {
        await document.exitFullscreen?.();
      }
      return { ok: true, displayMode: opts.displayMode };
    } catch {
      return { ok: false, displayMode: opts.displayMode };
    }
  }
  return { ok: false, displayMode: opts.displayMode };
}

function detectWebGlRendererString(): string {
  if (typeof document === 'undefined') return 'Headless / SSR';
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return 'Software / No WebGL';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || 'WebGL GPU');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return gpu;
  } catch {
    return 'WebGL GPU';
  }
}

export async function getDesktopSystemInfo(): Promise<PcSystemInfo> {
  const api = getDesktopApi();
  const gpuRenderer = detectWebGlRendererString();
  if (api?.getSystemInfo) {
    try {
      const info = await api.getSystemInfo();
      return { ...info, gpuRenderer: info.gpuRenderer || gpuRenderer };
    } catch {
      // fallback below
    }
  }
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
  return {
    isDesktop: false,
    platform: typeof navigator !== 'undefined' ? navigator.platform || 'Web' : 'Node',
    cpuCores: nav?.hardwareConcurrency ?? 4,
    ramGb: nav?.deviceMemory ?? 8,
    gpuRenderer,
    saveDirectory: 'Browser LocalStorage + Cloud Sync',
    electronVersion: api?.versions?.electron,
  };
}

export async function backupSaveToDesktop(key: string, data: unknown): Promise<boolean> {
  const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  const serialized = JSON.stringify(data);
  const api = getDesktopApi();
  if (api?.saveDesktopData) {
    try {
      return await api.saveDesktopData(safeKey, serialized);
    } catch {
      return false;
    }
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${DESKTOP_BACKUP_PREFIX}${safeKey}`, serialized);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function loadDesktopBackup<T>(key: string): Promise<T | null> {
  const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  const api = getDesktopApi();
  if (api?.loadDesktopData) {
    try {
      const raw = await api.loadDesktopData(safeKey);
      if (raw) return JSON.parse(raw) as T;
    } catch {
      // fallback below
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(`${DESKTOP_BACKUP_PREFIX}${safeKey}`);
      if (raw) return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
  return null;
}

export async function checkAndMarkSessionStart(): Promise<{ uncleanPreviousSession: boolean }> {
  const api = getDesktopApi();
  if (api?.getCrashState && api?.markSessionActive) {
    try {
      const prev = await api.getCrashState();
      await api.markSessionActive();
      return { uncleanPreviousSession: Boolean(prev.uncleanShutdown) };
    } catch {
      // fallback below
    }
  }
  if (typeof window === 'undefined') return { uncleanPreviousSession: false };
  try {
    const prevRaw = window.localStorage.getItem(CRASH_STORAGE_KEY);
    const uncleanPreviousSession = Boolean(prevRaw && prevRaw === 'ACTIVE');
    window.localStorage.setItem(CRASH_STORAGE_KEY, 'ACTIVE');
    return { uncleanPreviousSession };
  } catch {
    return { uncleanPreviousSession: false };
  }
}

export async function markSessionCleanExit(): Promise<void> {
  const api = getDesktopApi();
  if (api?.clearCrashMarker) {
    try {
      await api.clearCrashMarker();
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CRASH_STORAGE_KEY, 'CLEAN');
    } catch {
      // ignore
    }
  }
}

export function onWindowFocusChange(cb: (focused: boolean) => void): () => void {
  const cleanups: Array<() => void> = [];
  const api = getDesktopApi();
  if (api?.onFocusChanged) {
    cleanups.push(api.onFocusChanged(cb));
  }
  if (typeof window !== 'undefined') {
    const onBlur = () => cb(false);
    const onFocus = () => cb(true);
    const onVis = () => cb(!document.hidden);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    cleanups.push(() => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    });
  }
  return () => {
    for (const fn of cleanups) fn();
  };
}

export function triggerGamepadRumble(
  intensity = 0.75,
  durationMs = 140,
  strongRatio = 0.85,
  weakRatio = 0.55,
): boolean {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return false;
  try {
    const pads = Array.from(navigator.getGamepads() ?? []);
    const pad = pads.find((p) => p && p.connected);
    const actuator = (pad as (Gamepad & {
      vibrationActuator?: {
        playEffect?: (type: string, params: Record<string, number>) => Promise<string>;
      };
    }) | undefined)?.vibrationActuator;
    if (!actuator?.playEffect) return false;
    const scale = Math.max(0, Math.min(1, intensity));
    if (scale <= 0.01) return false;
    void actuator.playEffect('dual-rumble', {
      startDelay: 0,
      duration: Math.max(30, Math.min(1200, durationMs)),
      strongMagnitude: Math.max(0, Math.min(1, strongRatio * scale)),
      weakMagnitude: Math.max(0, Math.min(1, weakRatio * scale)),
    }).catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}
