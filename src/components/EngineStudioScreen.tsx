import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Cpu,
  Download,
  Film,
  RotateCcw,
  Save,
  Sliders,
  Upload,
} from 'lucide-react';
import {
  CUSTOM_ENGINE_PRESETS,
  createDefaultEngineProfile,
  normalizeEngineProfile,
} from '../game/customEngine';
import type { CustomEnginePresetId, CustomEngineProfile, SaveData } from '../types/game';
import { updateSaveEngineProfile } from '../utils/storage';

interface EngineStudioScreenProps {
  save: SaveData;
  onSaveChange: (next: SaveData) => void;
  onOpenAnimationStudio: () => void;
  onBack: () => void;
}

type NumericEngineKey =
  | 'ballGravityScale'
  | 'ballAirDragScale'
  | 'shotPowerScale'
  | 'passSpeedScale'
  | 'dribbleAgilityScale'
  | 'sprintSpeedScale'
  | 'gkReflexScale'
  | 'aiTempoScale'
  | 'animBlendSpeedScale'
  | 'strideFrequencyScale';

const PARAM_SPECS: Array<{
  key: NumericEngineKey;
  ar: string;
  en: string;
  min: number;
  max: number;
  step: number;
  group: 'PHYSICS' | 'GAMEPLAY' | 'ANIMATION';
}> = [
  { key: 'ballGravityScale', ar: 'جاذبية الكرة', en: 'Ball Gravity', min: 0.8, max: 1.35, step: 0.02, group: 'PHYSICS' },
  { key: 'ballAirDragScale', ar: 'مقاومة الهواء', en: 'Ball Air Drag', min: 0.7, max: 1.4, step: 0.02, group: 'PHYSICS' },
  { key: 'shotPowerScale', ar: 'قوة التسديد', en: 'Shot Power', min: 0.75, max: 1.35, step: 0.02, group: 'PHYSICS' },
  { key: 'passSpeedScale', ar: 'سرعة التمرير', en: 'Pass Velocity', min: 0.75, max: 1.35, step: 0.02, group: 'PHYSICS' },
  { key: 'dribbleAgilityScale', ar: 'رشاقة المراوغة', en: 'Dribble Agility', min: 0.75, max: 1.4, step: 0.02, group: 'GAMEPLAY' },
  { key: 'sprintSpeedScale', ar: 'سرعة الركض', en: 'Sprint Speed', min: 0.8, max: 1.25, step: 0.02, group: 'GAMEPLAY' },
  { key: 'gkReflexScale', ar: 'ردة فعل الحارس', en: 'GK Reflexes', min: 0.7, max: 1.3, step: 0.02, group: 'GAMEPLAY' },
  { key: 'aiTempoScale', ar: 'إيقاع الذكاء الاصطناعي', en: 'AI Tempo', min: 0.75, max: 1.35, step: 0.02, group: 'GAMEPLAY' },
  { key: 'animBlendSpeedScale', ar: 'سرعة مزج الحركات', en: 'Anim Blend Speed', min: 0.7, max: 1.6, step: 0.05, group: 'ANIMATION' },
  { key: 'strideFrequencyScale', ar: 'تردد خطوات الجري', en: 'Stride Frequency', min: 0.8, max: 1.3, step: 0.02, group: 'ANIMATION' },
];

export function EngineStudioScreen({
  save,
  onSaveChange,
  onOpenAnimationStudio,
  onBack,
}: EngineStudioScreenProps) {
  const isAr = save.settings.language === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const [draft, setDraft] = useState<CustomEngineProfile>(() =>
    normalizeEngineProfile(save.engineProfile),
  );
  const [notice, setNotice] = useState('');
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? '' : cur)), 3000);
  };

  const applyPreset = (id: Exclude<CustomEnginePresetId, 'CUSTOM'>) => {
    const preset = CUSTOM_ENGINE_PRESETS[id];
    const next: CustomEngineProfile = {
      ...preset,
      updatedAt: Date.now(),
    };
    setDraft(next);
    const updatedSave = updateSaveEngineProfile(save, next);
    onSaveChange(updatedSave);
    flash(isAr ? `تم تفعيل محرك: ${preset.nameAr}` : `Engine active: ${preset.name}`);
  };

  const updateParam = (key: NumericEngineKey, value: number) => {
    setDraft((prev) => ({
      ...prev,
      id: 'CUSTOM',
      name: 'Custom ProPitch Engine',
      nameAr: 'محرك كارتون فوتبول المخصص',
      [key]: Number(value.toFixed(2)),
      updatedAt: Date.now(),
    }));
  };

  const handleSaveProfile = () => {
    const updatedSave = updateSaveEngineProfile(save, draft);
    setDraft(updatedSave.engineProfile ?? draft);
    onSaveChange(updatedSave);
    flash(isAr ? 'تم حفظ إعدادات المحرك في بيانات اللعبة' : 'Engine profile saved to game data');
  };

  const handleReset = () => {
    const def = createDefaultEngineProfile();
    setDraft(def);
    onSaveChange(updateSaveEngineProfile(save, def));
    flash(isAr ? 'تمت استعادة الإعدادات الافتراضية' : 'Restored default engine tuning');
  };

  const handleExportJson = async () => {
    const payload = JSON.stringify(draft, null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      flash(isAr ? 'تم نسخ ملف بيانات المحرك (JSON)' : 'Copied engine profile JSON');
    } catch {
      setImportText(payload);
      setShowImport(true);
    }
  };

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(importText) as Partial<CustomEngineProfile>;
      const normalized = normalizeEngineProfile(parsed);
      setDraft(normalized);
      onSaveChange(updateSaveEngineProfile(save, normalized));
      setShowImport(false);
      flash(isAr ? 'تم استيراد بيانات المحرك وتفعيلها' : 'Imported and saved engine data');
    } catch {
      flash(isAr ? 'صيغة JSON غير صالحة' : 'Invalid JSON format');
    }
  };

  const boundAnimsCount = (save.customAnimations ?? []).filter((a) => Boolean(a.boundState)).length;

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#08101c] text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10 bg-[#0b1626] safe-pad-x safe-pad-t shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center justify-center w-10 h-10 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 cursor-pointer shrink-0"
            aria-label={isAr ? 'رجوع' : 'Back'}
          >
            <BackIcon className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2 truncate">
              <Cpu className="w-5 h-5 text-cyan-400 shrink-0" />
              <span>{isAr ? 'محرك اللعبة المخصص (ProPitch Engine)' : 'Custom Football Engine'}</span>
            </h1>
            <div className="text-xs text-slate-400 truncate tabular-nums">
              {isAr ? draft.nameAr : draft.name} · {(save.customAnimations ?? []).length}{' '}
              {isAr ? 'حركة محفوظة' : 'saved animations'} ({boundAnimsCount} {isAr ? 'مربوطة بالمباراة' : 'bound'})
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAnimationStudio}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-amber-400/40 bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Film className="w-4 h-4" />
            <span>{isAr ? 'برنامج الأنيميشن' : 'Animation Studio'}</span>
          </button>
          <button
            type="button"
            onClick={handleSaveProfile}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#071122] text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>{isAr ? 'حفظ في بيانات اللعبة' : 'Save to Game Data'}</span>
          </button>
        </div>
      </header>

      {notice && (
        <div className="px-4 py-2 text-center text-xs font-bold bg-cyan-950/75 border-b border-cyan-400/30 text-cyan-200">
          {notice}
        </div>
      )}

      <main className="flex-1 overflow-y-auto pitch-scroll p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-6 safe-pad-b">
        {/* Preset Engines */}
        <section className="space-y-3">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-amber-400" />
            <span>{isAr ? 'أنوية المحرك الجاهزة (تطبق فوراً في المباريات)' : 'Engine Kernel Presets'}</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(Object.keys(CUSTOM_ENGINE_PRESETS) as Array<Exclude<CustomEnginePresetId, 'CUSTOM'>>).map(
              (presetKey) => {
                const p = CUSTOM_ENGINE_PRESETS[presetKey];
                const active = draft.id === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => applyPreset(presetKey)}
                    className={`min-h-[84px] p-4 rounded-xl border text-start transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#13294b] border-cyan-300 text-white'
                        : 'bg-[#0e1b2f] border-white/10 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    <div className="text-sm font-extrabold">{isAr ? p.nameAr : p.name}</div>
                    <div className="text-xs text-slate-400 mt-1 tabular-nums">
                      Shot {p.shotPowerScale}x · Pass {p.passSpeedScale}x · GK {p.gkReflexScale}x
                    </div>
                  </button>
                );
              },
            )}
          </div>
        </section>

        {/* Live Tuning Controls */}
        <section className="rounded-2xl border border-white/10 bg-[#0e1b2f] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-white">
                {isAr ? 'ضبط معادلات الفيزياء واللعب والأنيميشن' : 'Physics, Gameplay & Animation Parameters'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isAr
                  ? 'كل تعديل يتم حفظه داخل SaveData ومزامنته مع السحابة وتشغيله مباشرة داخل المحرك ثلاثي الأبعاد.'
                  : 'Every parameter persists in SaveData, syncs with Cloud Save, and drives FootballEngine in real matches.'}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleExportJson}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#08101c] hover:bg-white/10 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isAr ? 'نسخ JSON' : 'Export JSON'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowImport((v) => !v)}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#08101c] hover:bg-white/10 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isAr ? 'استيراد JSON' : 'Import JSON'}</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#08101c] hover:bg-white/10 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'إعادة ضبط' : 'Reset'}</span>
              </button>
            </div>
          </div>

          {showImport && (
            <div className="p-4 rounded-xl bg-[#08101c] border border-cyan-400/25 space-y-2.5">
              <textarea
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='{"shotPowerScale": 1.15, "passSpeedScale": 1.08}'
                className="w-full p-3 rounded-lg bg-[#050b14] border border-white/15 text-xs font-mono text-cyan-200 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={handleImportJson}
                className="min-h-[40px] px-4 py-1.5 rounded-lg bg-cyan-400 text-[#071122] font-black text-xs cursor-pointer"
              >
                {isAr ? 'تطبيق البيانات المستوردة' : 'Apply Imported Profile'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PARAM_SPECS.map((spec) => {
              const val = draft[spec.key];
              return (
                <div
                  key={spec.key}
                  className="p-3.5 rounded-xl bg-[#08101c] border border-white/10 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-200">
                      {isAr ? spec.ar : spec.en}
                    </span>
                    <span className="text-xs font-black font-mono text-cyan-300 tabular-nums">
                      {val.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={spec.min}
                    max={spec.max}
                    step={spec.step}
                    value={val}
                    onChange={(e) => updateParam(spec.key, Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-[10px] text-slate-500 tabular-nums">
                    <span>{spec.min.toFixed(2)}x</span>
                    <span>{spec.group}</span>
                    <span>{spec.max.toFixed(2)}x</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
