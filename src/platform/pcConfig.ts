import {
  DEFAULT_PC_SETTINGS,
  type GraphicsQuality,
  type PcActionKey,
  type PcGraphicsProfile,
  type PcInputProfileId,
  type PcPlatformSettings,
} from '../types/game';

export interface PcGraphicsSpec {
  profile: PcGraphicsProfile;
  labelEn: string;
  labelAr: string;
  engineTier: GraphicsQuality;
  maxPixelRatio: number;
  shadowMapEnabled: boolean;
  softShadows: boolean;
  grassTufts: boolean;
  maxAnisotropy: number;
  particleBudgetScale: number;
  recommendedFps: 60 | 120 | 144;
}

export const PC_GRAPHICS_PROFILES: Record<PcGraphicsProfile, PcGraphicsSpec> = {
  LOW: {
    profile: 'LOW',
    labelEn: 'Low (720p / Max FPS)',
    labelAr: 'منخفض (أعلى فريمات)',
    engineTier: 'SMOOTH',
    maxPixelRatio: 0.9,
    shadowMapEnabled: false,
    softShadows: false,
    grassTufts: false,
    maxAnisotropy: 2,
    particleBudgetScale: 0.55,
    recommendedFps: 60,
  },
  MEDIUM: {
    profile: 'MEDIUM',
    labelEn: 'Medium (1080p Balanced)',
    labelAr: 'متوسط (متوازن)',
    engineTier: 'BALANCED',
    maxPixelRatio: 1.15,
    shadowMapEnabled: true,
    softShadows: false,
    grassTufts: true,
    maxAnisotropy: 4,
    particleBudgetScale: 0.85,
    recommendedFps: 60,
  },
  HIGH: {
    profile: 'HIGH',
    labelEn: 'High (1080p / 1440p Crisp)',
    labelAr: 'عالي (وضوح وظلال)',
    engineTier: 'BALANCED',
    maxPixelRatio: 1.5,
    shadowMapEnabled: true,
    softShadows: true,
    grassTufts: true,
    maxAnisotropy: 6,
    particleBudgetScale: 1.0,
    recommendedFps: 120,
  },
  ULTRA: {
    profile: 'ULTRA',
    labelEn: 'Ultra (Adaptive Max Hardware)',
    labelAr: 'فائق Ultra (أعلى جودة للجهاز)',
    engineTier: 'ULTRA',
    maxPixelRatio: 2.0,
    shadowMapEnabled: true,
    softShadows: true,
    grassTufts: true,
    maxAnisotropy: 8,
    particleBudgetScale: 1.25,
    recommendedFps: 144,
  },
};

export function mapPcProfileToGraphicsQuality(profile: PcGraphicsProfile): GraphicsQuality {
  return PC_GRAPHICS_PROFILES[profile]?.engineTier ?? 'BALANCED';
}

export function mapGraphicsQualityToPcProfile(quality?: GraphicsQuality): PcGraphicsProfile {
  if (quality === 'SMOOTH') return 'LOW';
  if (quality === 'ULTRA') return 'ULTRA';
  if (quality === 'BALANCED') return 'MEDIUM';
  return 'HIGH';
}

export const PC_ACTION_META: ReadonlyArray<{
  action: PcActionKey;
  labelEn: string;
  labelAr: string;
}> = [
  { action: 'moveUp', labelEn: 'Move Up', labelAr: 'تحرك للأعلى' },
  { action: 'moveDown', labelEn: 'Move Down', labelAr: 'تحرك للأسفل' },
  { action: 'moveLeft', labelEn: 'Move Left', labelAr: 'تحرك لليسار' },
  { action: 'moveRight', labelEn: 'Move Right', labelAr: 'تحرك لليمين' },
  { action: 'pass', labelEn: 'Pass / Press', labelAr: 'تمريرة / ضغط' },
  { action: 'shoot', labelEn: 'Shoot / Slide', labelAr: 'تسديد / زحلقة' },
  { action: 'through', labelEn: 'Through Pass', labelAr: 'تمريرة بينية' },
  { action: 'cross', labelEn: 'Cross / Lob', labelAr: 'عرضية / كرة عالية' },
  { action: 'sprint', labelEn: 'Sprint', labelAr: 'جري سريع' },
  { action: 'switchPlayer', labelEn: 'Switch Player', labelAr: 'تبديل اللاعب' },
  { action: 'skill', labelEn: 'Skill Move', labelAr: 'مهارة ومراوغة' },
  { action: 'finesse', labelEn: 'Finesse / Curve', labelAr: 'تسديدة مقوسة (R2)' },
  { action: 'chip', labelEn: 'Chip / Lob Shot', labelAr: 'تسديدة ساقطة (L1)' },
  { action: 'driven', labelEn: 'Driven Low Shot', labelAr: 'تسديدة أرضية صاروخية' },
  { action: 'closeControl', labelEn: 'Close Control / Shield', labelAr: 'تحكم دقيق / حماية الكرة' },
  { action: 'pause', labelEn: 'Pause Match', labelAr: 'إيقاف مؤقت' },
];

export const PC_KEYBINDING_PRESETS: Record<
  Exclude<PcInputProfileId, 'CUSTOM'>,
  Record<PcActionKey, string>
> = {
  DEFAULT: { ...DEFAULT_PC_SETTINGS.keyBindings },
  PES_CLASSIC: {
    moveUp: 'ArrowUp',
    moveDown: 'ArrowDown',
    moveLeft: 'ArrowLeft',
    moveRight: 'ArrowRight',
    pass: 'KeyX',
    shoot: 'KeyD',
    through: 'KeyW',
    cross: 'KeyA',
    sprint: 'KeyE',
    switchPlayer: 'KeyQ',
    skill: 'KeyC',
    finesse: 'KeyZ',
    chip: 'KeyH',
    driven: 'KeyV',
    closeControl: 'KeyR',
    pause: 'Escape',
  },
  EA_FC: {
    moveUp: 'ArrowUp',
    moveDown: 'ArrowDown',
    moveLeft: 'ArrowLeft',
    moveRight: 'ArrowRight',
    pass: 'KeyS',
    shoot: 'Space',
    through: 'KeyW',
    cross: 'KeyA',
    sprint: 'ShiftLeft',
    switchPlayer: 'KeyQ',
    skill: 'KeyE',
    finesse: 'KeyC',
    chip: 'KeyL',
    driven: 'KeyZ',
    closeControl: 'ControlLeft',
    pause: 'Escape',
  },
};

export type ControllerBrand = 'XBOX' | 'PLAYSTATION' | 'NINTENDO' | 'GENERIC';

export function detectControllerBrand(controllerId: string): ControllerBrand {
  const id = (controllerId || '').toLowerCase();
  if (
    id.includes('dualsense') ||
    id.includes('dualshock') ||
    id.includes('054c') ||
    id.includes('playstation') ||
    id.includes('sony')
  ) {
    return 'PLAYSTATION';
  }
  if (id.includes('xbox') || id.includes('045e') || id.includes('xinput')) {
    return 'XBOX';
  }
  if (id.includes('nintendo') || id.includes('057e') || id.includes('pro controller')) {
    return 'NINTENDO';
  }
  return 'GENERIC';
}

export function getControllerButtonLabel(brand: ControllerBrand, buttonIndex: number): string {
  const ps: Record<number, string> = {
    0: '✕ Cross',
    1: '◯ Circle',
    2: '▢ Square',
    3: '△ Triangle',
    4: 'L1',
    5: 'R1',
    6: 'L2',
    7: 'R2',
    8: 'Share',
    9: 'Options',
    10: 'L3',
    11: 'R3',
  };
  const xbox: Record<number, string> = {
    0: 'A',
    1: 'B',
    2: 'X',
    3: 'Y',
    4: 'LB',
    5: 'RB',
    6: 'LT',
    7: 'RT',
    8: 'View',
    9: 'Menu',
    10: 'LS',
    11: 'RS',
  };
  const nintendo: Record<number, string> = {
    0: 'B',
    1: 'A',
    2: 'Y',
    3: 'X',
    4: 'L',
    5: 'R',
    6: 'ZL',
    7: 'ZR',
    8: '-',
    9: '+',
    10: 'LS',
    11: 'RS',
  };
  const map = brand === 'PLAYSTATION' ? ps : brand === 'NINTENDO' ? nintendo : xbox;
  return map[buttonIndex] ?? `Btn ${buttonIndex}`;
}

export function formatKeyCodeLabel(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft') return 'L-Shift';
  if (code === 'ShiftRight') return 'R-Shift';
  if (code === 'ControlLeft') return 'L-Ctrl';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  return code;
}

export function calibrateStickAxis(raw: number, deadzone: number, sensitivity: number): number {
  const dz = Math.max(0.04, Math.min(0.45, deadzone));
  const sens = Math.max(0.5, Math.min(1.6, sensitivity));
  if (Math.abs(raw) < dz) return 0;
  const normalized = (Math.abs(raw) - dz) / (1 - dz);
  const curved = Math.pow(Math.min(1, normalized), 1 / sens);
  return Math.sign(raw) * Math.min(1, curved);
}

export function normalizePcSettings(partial?: Partial<PcPlatformSettings>): PcPlatformSettings {
  const src = partial ?? {};
  const resolutionScale =
    typeof src.resolutionScale === 'number' && Number.isFinite(src.resolutionScale)
      ? Math.max(0.65, Math.min(1.25, src.resolutionScale))
      : DEFAULT_PC_SETTINGS.resolutionScale;
  const gamepadDeadzone =
    typeof src.gamepadDeadzone === 'number' && Number.isFinite(src.gamepadDeadzone)
      ? Math.max(0.05, Math.min(0.4, src.gamepadDeadzone))
      : DEFAULT_PC_SETTINGS.gamepadDeadzone;
  const gamepadSensitivity =
    typeof src.gamepadSensitivity === 'number' && Number.isFinite(src.gamepadSensitivity)
      ? Math.max(0.5, Math.min(1.5, src.gamepadSensitivity))
      : DEFAULT_PC_SETTINGS.gamepadSensitivity;
  const vibrationIntensity =
    typeof src.vibrationIntensity === 'number' && Number.isFinite(src.vibrationIntensity)
      ? Math.max(0, Math.min(1, src.vibrationIntensity))
      : DEFAULT_PC_SETTINGS.vibrationIntensity;

  return {
    displayMode: src.displayMode ?? DEFAULT_PC_SETTINGS.displayMode,
    targetFps: src.targetFps ?? DEFAULT_PC_SETTINGS.targetFps,
    monitorIndex: typeof src.monitorIndex === 'number' && src.monitorIndex >= 0 ? Math.floor(src.monitorIndex) : 0,
    resolutionScale,
    dynamicResolution: src.dynamicResolution ?? DEFAULT_PC_SETTINGS.dynamicResolution,
    graphicsProfile: src.graphicsProfile ?? DEFAULT_PC_SETTINGS.graphicsProfile,
    pauseOnFocusLost: src.pauseOnFocusLost ?? DEFAULT_PC_SETTINGS.pauseOnFocusLost,
    vibrationEnabled: src.vibrationEnabled ?? DEFAULT_PC_SETTINGS.vibrationEnabled,
    vibrationIntensity,
    gamepadDeadzone,
    gamepadSensitivity,
    activeInputProfile: src.activeInputProfile ?? DEFAULT_PC_SETTINGS.activeInputProfile,
    keyBindings: {
      ...DEFAULT_PC_SETTINGS.keyBindings,
      ...(src.keyBindings ?? {}),
    },
    gamepadBindings: {
      ...DEFAULT_PC_SETTINGS.gamepadBindings,
      ...(src.gamepadBindings ?? {}),
    },
  };
}
