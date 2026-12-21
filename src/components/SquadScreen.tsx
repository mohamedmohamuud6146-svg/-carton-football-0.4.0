import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpCircle,
  Coins,
  Grid,
  Lock,
  RefreshCw,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Star,
  Target,
  X,
} from 'lucide-react';
import { COACH_CATALOG, getCoachById } from '../data/coaches';
import { HOME_KIT, getEffectivePlayer, getPlayerById } from '../data/players';
import { getPlayerPortrait } from '../data/playerPortraits';
import {
  getEffectiveFormationSlots,
  inferPositionFromPitchCoords,
  TACTIC_STYLE_DEFAULTS,
} from '../game/tacticsSystem';
import { getConditionMeta, getFormSeed, shuffleFormSeed } from '../utils/playerForm';
import {
  FORMATION_11_IDS,
  FORMATIONS_11,
  type CustomFormationSlotOverride,
  type Formation11Id,
  type GameSettings,
  type IndividualInstructionId,
  type PlayerProfile,
  type Rarity,
  type SaveData,
  type TacticStyle,
} from '../types/game';
import { computeTeamChemistry, getPesDetailedStats } from '../utils/chemistry';
import { trainPlayer } from '../utils/storage';
import pitchTacticsBg from '../assets/images/efootball_pitch_tactics_1797683396693.jpg';

const SUPER_DREAM_TEAM_IDS = [
  'p_gk_legend',
  'p_lb_legend',
  'p_cb_legend',
  'p_cb_1',
  'p_rb_1',
  'p_cdm_epic',
  'p_cm_epic',
  'p_cm_1',
  'p_lw_1',
  'p_st_icon',
  'p_rw_legend',
];

const INSTRUCTION_OPTIONS: Array<{ id: IndividualInstructionId; ar: string; en: string }> = [
  { id: 'DEFAULT', ar: 'افتراضي (حسب المركز)', en: 'Default (Role)' },
  { id: 'ATTACKING_FB', ar: 'ظهير هجومي', en: 'Attacking Fullback' },
  { id: 'DEFENSIVE_FB', ar: 'ظهير دفاعي', en: 'Defensive Fullback' },
  { id: 'DEEP_PLAYMAKER', ar: 'صانع ألعاب متأخر', en: 'Deep-Lying Playmaker' },
  { id: 'BOX_TO_BOX', ar: 'بوكس تو بوكس', en: 'Box-to-Box' },
  { id: 'ANCHOR_MAN', ar: 'لاعب ارتكاز ثابت', en: 'Anchor Man' },
  { id: 'TARGET_MAN', ar: 'رأس حربة محطة', en: 'Target Man' },
  { id: 'POACHER', ar: 'قناص منطقة الجزاء', en: 'Poacher' },
  { id: 'FALSE_NINE', ar: 'مهاجم وهمي', en: 'False Nine' },
  { id: 'CREATIVE_PLAYMAKER', ar: 'صانع ألعاب مبدع', en: 'Creative Playmaker' },
  { id: 'ROAMING_FLANK', ar: 'جناح حر (يدخل للعمق)', en: 'Roaming Flank' },
  { id: 'HOLE_PLAYER', ar: 'لاعب متسلل للعمق', en: 'Hole Player' },
  { id: 'DESTROYER', ar: 'مدمر هجمات', en: 'Destroyer' },
];

const TACTIC_STYLES: Array<{ id: TacticStyle; ar: string; en: string }> = [
  { id: 'BALANCED', ar: 'متوازن', en: 'Balanced' },
  { id: 'HIGH_PRESS', ar: 'ضغط عالٍ', en: 'High Press' },
  { id: 'COUNTER', ar: 'مرتدات سريعة', en: 'Quick Counter' },
  { id: 'TIKI_TAKA', ar: 'استحواذ (تيكي تاكا)', en: 'Possession' },
];

interface SquadScreenProps {
  save: SaveData;
  onSaveChange: (next: SaveData) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onBack: () => void;
}

const RARITY_RING: Record<Rarity, string> = {
  STANDARD: 'border-slate-300/70',
  ELITE: 'border-sky-300',
  EPIC: 'border-emerald-300',
  LEGEND: 'border-amber-300',
};

const RARITY_TEXT: Record<Rarity, string> = {
  STANDARD: 'text-slate-300',
  ELITE: 'text-sky-300',
  EPIC: 'text-emerald-300',
  LEGEND: 'text-amber-300',
};

function slotCoordsToPct(nx: number, nz: number): { leftPct: number; bottomPct: number } {
  const bottomPct = Math.max(9, Math.min(89, 12 + (nx + 0.95) * 80));
  const leftPct = Math.max(8, Math.min(92, 50 + nz * 48));
  return { leftPct, bottomPct };
}

function pctToSlotCoords(leftPct: number, bottomPct: number): { nx: number; nz: number } {
  const nx = Math.max(-0.84, Math.min(-0.02, (bottomPct - 12) / 80 - 0.95));
  const nz = Math.max(-0.86, Math.min(0.86, (leftPct - 50) / 48));
  return { nx: Number(nx.toFixed(3)), nz: Number(nz.toFixed(3)) };
}

/** Compact circular PES-style player badge shown on the interactive tactical pitch */
function CompactPitchNode({
  player,
  role,
  isAr,
  selected,
  dropTarget,
  isDragging,
  isCustomized,
  roleTags,
  formSeed,
  chemScore,
  instructionLabel,
  onPointerDown,
  onClick,
  onDragOver,
  onDragLeave,
  onDrop,
  registerSlotEl,
}: {
  player: PlayerProfile;
  role: string;
  isAr: boolean;
  selected: boolean;
  dropTarget: boolean;
  isDragging: boolean;
  isCustomized: boolean;
  roleTags: string[];
  formSeed: number;
  chemScore: number;
  instructionLabel?: string;
  onPointerDown: (e: React.PointerEvent) => void;
  onClick: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  registerSlotEl: (el: HTMLButtonElement | null) => void;
}) {
  const shortName = isAr
    ? player.nameAr.split(' ').slice(-1)[0]
    : player.shirtName || player.name.split(' ').slice(-1)[0];
  const portrait = getPlayerPortrait(player.id);
  const cond = getConditionMeta(player.id, player.rarity, formSeed);

  return (
    <button
      ref={registerSlotEl}
      type="button"
      onPointerDown={onPointerDown}
      onClick={onClick}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`group flex flex-col items-center select-none touch-none focus:outline-none ${
        isDragging
          ? 'scale-120 z-30 cursor-grabbing drop-shadow-[0_10px_20px_rgba(56,189,248,0.65)]'
          : dropTarget
          ? 'scale-115 z-20 cursor-pointer'
          : selected
          ? 'scale-110 z-10 cursor-grab'
          : 'hover:scale-105 cursor-grab'
      } transition-transform`}
    >
      <div
        className={`relative w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 flex items-center justify-center shadow-lg transition-all overflow-visible ${
          dropTarget
            ? 'border-emerald-300 ring-4 ring-emerald-400/60 bg-emerald-900/90'
            : isDragging
            ? 'border-cyan-200 ring-4 ring-cyan-400/50'
            : selected
            ? 'border-cyan-300 ring-2 ring-cyan-300/70'
            : isCustomized
            ? 'border-[#d4af37]'
            : RARITY_RING[player.rarity]
        }`}
        style={
          dropTarget
            ? undefined
            : {
                background: `radial-gradient(circle at 30% 25%, ${HOME_KIT.primary} 0%, #091338 100%)`,
              }
        }
      >
        {portrait ? (
          <div className="w-full h-full rounded-full overflow-hidden pointer-events-none">
            <img
              src={portrait.src}
              alt={player.name}
              draggable={false}
              style={{ transform: `scale(${portrait.zoom ?? 1.08})` }}
              className="w-full h-full object-cover object-top"
            />
          </div>
        ) : (
          <span className="text-xs sm:text-sm font-black text-white tabular-nums drop-shadow pointer-events-none">
            {player.number}
          </span>
        )}
        <span className="absolute -bottom-1 -end-1 px-1 rounded bg-[#040a24] border border-white/25 text-[9px] font-black text-amber-300 tabular-nums leading-tight pointer-events-none">
          {player.ovr}
        </span>
        <span className="absolute -top-1 -start-1 px-1 rounded bg-[#040a24] border border-white/20 text-[8px] font-extrabold text-cyan-200 leading-tight pointer-events-none">
          {role}
        </span>
        <span
          className="absolute -top-1 -end-1 flex h-4 w-4 items-center justify-center rounded-full border text-[9px] font-black leading-none shadow pointer-events-none"
          style={{ color: cond.color, backgroundColor: '#050b18', borderColor: cond.border }}
          title={isAr ? cond.labelAr : cond.labelEn}
        >
          {cond.arrow}
        </span>
        {roleTags.length > 0 && (
          <span className="absolute -bottom-1 -start-1 px-1 rounded bg-[#d4af37] text-[#040c24] text-[7px] font-black leading-tight pointer-events-none">
            {roleTags.join('/')}
          </span>
        )}
      </div>

      <span
        className={`mt-1 px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-bold max-w-[84px] truncate leading-none flex items-center gap-1 pointer-events-none ${
          dropTarget
            ? 'bg-emerald-400 text-[#041028]'
            : selected
            ? 'bg-cyan-400 text-[#041028]'
            : 'bg-[#040a24]/90 text-white'
        }`}
      >
        <span
          className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
          style={{
            backgroundColor: chemScore >= 90 ? '#4ade80' : chemScore >= 75 ? '#facc15' : '#fb7185',
          }}
        />
        <span className="truncate">{shortName}</span>
      </span>

      {instructionLabel && (
        <span className="mt-0.5 px-1 rounded bg-[#040a24]/85 text-[7px] font-bold text-[#e7ca6a] max-w-[84px] truncate leading-tight pointer-events-none">
          {instructionLabel}
        </span>
      )}
    </button>
  );
}

type InspectorTab = 'PLAYER' | 'TACTICS' | 'SET_PIECES';

export function SquadScreen({ save, onSaveChange, onUpdateSettings, onBack }: SquadScreenProps) {
  const isAr = save.settings.language === 'ar';
  const activeIds = save.lineup11Ids;
  const activeFormationId: Formation11Id = FORMATIONS_11[save.settings.formation11]
    ? save.settings.formation11
    : '4-3-3';
  const baseSlots = FORMATIONS_11[activeFormationId];
  const savedOverrides = save.settings.customFormationPositions?.[activeFormationId] ?? [];

  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('PLAYER');
  const [showSubsDrawer, setShowSubsDrawer] = useState<boolean>(false);
  const [showInspector, setShowInspector] = useState<boolean>(false);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showDreamModal, setShowDreamModal] = useState<boolean>(false);
  const [message, setMessage] = useState<string>('');
  const [draggingReserveId, setDraggingReserveId] = useState<string | null>(null);
  const [draggingPitchIdx, setDraggingPitchIdx] = useState<number | null>(null);
  const [dragPreviewCoords, setDragPreviewCoords] = useState<{ nx: number; nz: number } | null>(null);
  const [hoverSlotIdx, setHoverSlotIdx] = useState<number | null>(null);
  const [selectedReserveId, setSelectedReserveId] = useState<string | null>(null);
  const [touchGhostPos, setTouchGhostPos] = useState<{ x: number; y: number } | null>(null);
  const [formSeed, setFormSeed] = useState<number>(() => getFormSeed());

  const pitchRef = useRef<HTMLDivElement | null>(null);
  const slotElsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const pitchDragMovedRef = useRef<boolean>(false);

  const formationSlots = useMemo(() => {
    const resolved = getEffectiveFormationSlots({
      formation11: activeFormationId,
      customFormationPositions: save.settings.customFormationPositions,
    });
    if (draggingPitchIdx !== null && dragPreviewCoords) {
      return resolved.map((slot, idx) =>
        idx === draggingPitchIdx
          ? {
              role: inferPositionFromPitchCoords(dragPreviewCoords.nx, dragPreviewCoords.nz, idx === 0 && slot.role === 'GK'),
              nx: dragPreviewCoords.nx,
              nz: dragPreviewCoords.nz,
            }
          : slot,
      );
    }
    return resolved;
  }, [activeFormationId, save.settings.customFormationPositions, draggingPitchIdx, dragPreviewCoords]);

  const hasCustomPositions = savedOverrides.some((ov) => Boolean(ov));

  const activePlayers = activeIds.map((id) =>
    getEffectivePlayer(getPlayerById(id), save.playerLevels[id] ?? 1),
  );
  const chemReport = computeTeamChemistry(activePlayers, formationSlots, save.settings.coachId);
  const avgOvr =
    activePlayers.reduce((sum, pl) => sum + pl.ovr, 0) / Math.max(1, activePlayers.length) +
    chemReport.ovrBonus * 0.85;
  const collectiveStrength = Math.round(
    avgOvr * 34.5 + activePlayers.length * 12 + chemReport.score * 0.8,
  );

  const selectedPlayerId = activeIds[selectedSlot] ?? activeIds[0];
  const selectedPlayer = getEffectivePlayer(
    getPlayerById(selectedPlayerId),
    save.playerLevels[selectedPlayerId] ?? 1,
  );
  const pesStats = getPesDetailedStats(selectedPlayer, chemReport.ovrBonus);

  const reserves = save.ownedPlayerIds
    .filter((id) => !activeIds.includes(id))
    .map((id) => getEffectivePlayer(getPlayerById(id), save.playerLevels[id] ?? 1))
    .sort((a, b) => b.ovr - a.ovr);

  const draggingPlayer = draggingReserveId
    ? reserves.find((r) => r.id === draggingReserveId) ?? null
    : null;

  const curStyle: TacticStyle = save.settings.tacticStyle ?? 'BALANCED';
  const styleDef = TACTIC_STYLE_DEFAULTS[curStyle];
  const lineHeight = save.settings.tacticLineHeight ?? styleDef.defensiveLineHeight;
  const teamWidth = save.settings.tacticWidth ?? styleDef.teamWidth;
  const compactness = save.settings.tacticCompactness ?? styleDef.compactness ?? 55;
  const aggression = save.settings.tacticAggression ?? styleDef.aggression ?? 52;
  const pressingMode = save.settings.tacticPressing ?? styleDef.pressingMode;
  const buildUp = save.settings.tacticBuildUp ?? styleDef.buildUp;
  const chanceCreation = save.settings.tacticChanceCreation ?? styleDef.chanceCreation;
  const fullbackJoin = save.settings.tacticFullbackJoin ?? styleDef.fullbackJoinAttack;
  const cdmDrop = save.settings.tacticCdmDrop ?? styleDef.cdmDropBetweenCBs;

  const flashMsg = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage((cur) => (cur === text ? '' : cur)), 2800);
  };

  const swapIntoSlot = (slotIdx: number, reserveId: string) => {
    const reserve = reserves.find((r) => r.id === reserveId);
    const nextLineup = [...activeIds];
    nextLineup[slotIdx] = reserveId;
    const nextSave: SaveData = { ...save, lineup11Ids: nextLineup };
    onSaveChange(nextSave);
    setSelectedSlot(slotIdx);
    setSelectedReserveId(null);
    setDraggingReserveId(null);
    setHoverSlotIdx(null);
    setTouchGhostPos(null);
    flashMsg(
      reserve
        ? isAr
          ? `تم دخول ${reserve.nameAr}`
          : `Swapped in ${reserve.name}`
        : isAr
        ? 'تم التبديل بنجاح'
        : 'Player swapped',
    );
  };

  const swapTwoPitchSlots = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    const nextLineup = [...activeIds];
    const tmp = nextLineup[fromIdx];
    nextLineup[fromIdx] = nextLineup[toIdx];
    nextLineup[toIdx] = tmp;
    onSaveChange({ ...save, lineup11Ids: nextLineup });
    setSelectedSlot(toIdx);
    const pA = activePlayers[fromIdx];
    const pB = activePlayers[toIdx];
    flashMsg(
      isAr
        ? `تم تبديل مركز ${pA?.nameAr.split(' ').slice(-1)[0] ?? ''} مع ${pB?.nameAr.split(' ').slice(-1)[0] ?? ''}`
        : `Swapped ${pA?.shirtName ?? ''} & ${pB?.shirtName ?? ''}`,
    );
  };

  const persistCustomSlotPos = (slotIdx: number, nx: number, nz: number) => {
    const isGk = slotIdx === 0 && baseSlots[0]?.role === 'GK';
    if (isGk) return;
    const role = inferPositionFromPitchCoords(nx, nz, false);
    const nextAll = { ...(save.settings.customFormationPositions ?? {}) };
    const arr: Array<CustomFormationSlotOverride | null> = baseSlots.map((_, i) => savedOverrides[i] ?? null);
    arr[slotIdx] = { role, nx, nz };
    nextAll[activeFormationId] = arr;
    onUpdateSettings({ customFormationPositions: nextAll });
    flashMsg(
      isAr
        ? `تم حفظ موقع ${activePlayers[slotIdx]?.nameAr.split(' ').slice(-1)[0] ?? ''} (${role})`
        : `Moved ${activePlayers[slotIdx]?.shirtName ?? ''} to ${role}`,
    );
  };

  const resetCustomPositions = () => {
    const nextAll = { ...(save.settings.customFormationPositions ?? {}) };
    delete nextAll[activeFormationId];
    onUpdateSettings({ customFormationPositions: nextAll });
    flashMsg(
      isAr
        ? `تم إعادة ضبط تشكيلة ${activeFormationId}`
        : `Reset ${activeFormationId} positions`,
    );
  };

  const setPlayerInstruction = (playerId: string, inst: IndividualInstructionId) => {
    const next = { ...(save.settings.individualInstructions ?? {}) };
    if (inst === 'DEFAULT') delete next[playerId];
    else next[playerId] = inst;
    onUpdateSettings({ individualInstructions: next });
  };

  const getRoleTags = (playerId: string): string[] => {
    const tags: string[] = [];
    if (save.settings.captainId === playerId) tags.push('C');
    if (save.settings.cornerTakerId === playerId) tags.push('CK');
    if (save.settings.freeKickTakerId === playerId) tags.push('FK');
    if (save.settings.penaltyTakerId === playerId) tags.push('PK');
    return tags;
  };

  const handleTrain = () => {
    const res = trainPlayer(save, selectedPlayer.id);
    if (!res.ok) {
      flashMsg(
        selectedPlayer.level >= 9
          ? isAr
            ? 'اللاعب وصل للحد الأقصى'
            : 'Max level reached'
          : isAr
          ? 'الكوينز غير كافية للتطوير'
          : 'Not enough coins to train',
      );
      return;
    }
    onSaveChange(res.nextSave);
    flashMsg(isAr ? 'تم تطوير اللاعب (+1 OVR)' : 'Player upgraded (+1 OVR)');
  };

  const findSlotAtPoint = (clientX: number, clientY: number, excludeIdx?: number): number | null => {
    for (let i = 0; i < slotElsRef.current.length; i++) {
      if (i === excludeIdx) continue;
      const el = slotElsRef.current[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const pad = 12;
      if (
        clientX >= rect.left - pad &&
        clientX <= rect.right + pad &&
        clientY >= rect.top - pad &&
        clientY <= rect.bottom + pad
      ) {
        return i;
      }
    }
    return null;
  };

  // Drag ANY pitch player to reposition freely OR drop onto another pitch player to swap!
  const handlePitchNodePointerDown = (e: React.PointerEvent, idx: number) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (selectedReserveId) return; // let click complete reserve swap

    const startX = e.clientX;
    const startY = e.clientY;
    pitchDragMovedRef.current = false;
    const isGk = idx === 0 && baseSlots[0]?.role === 'GK';

    const onMove = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (dist > 6) pitchDragMovedRef.current = true;
      if (!pitchDragMovedRef.current) return;

      const hit = findSlotAtPoint(ev.clientX, ev.clientY, idx);
      setHoverSlotIdx(hit);
      setDraggingPitchIdx(idx);

      if (!isGk && pitchRef.current) {
        const rect = pitchRef.current.getBoundingClientRect();
        const leftPct = ((ev.clientX - rect.left) / rect.width) * 100;
        const bottomPct = ((rect.bottom - ev.clientY) / rect.height) * 100;
        setDragPreviewCoords(pctToSlotCoords(leftPct, bottomPct));
      }
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);

      if (pitchDragMovedRef.current) {
        const hit = findSlotAtPoint(ev.clientX, ev.clientY, idx);
        if (hit !== null) {
          swapTwoPitchSlots(idx, hit);
        } else if (!isGk && pitchRef.current) {
          const rect = pitchRef.current.getBoundingClientRect();
          const leftPct = ((ev.clientX - rect.left) / rect.width) * 100;
          const bottomPct = ((rect.bottom - ev.clientY) / rect.height) * 100;
          const { nx, nz } = pctToSlotCoords(leftPct, bottomPct);
          persistCustomSlotPos(idx, nx, nz);
        }
      }

      setDraggingPitchIdx(null);
      setDragPreviewCoords(null);
      setHoverSlotIdx(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleReservePointerDown = (e: React.PointerEvent, reserveId: string) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    setDraggingReserveId(reserveId);
    setTouchGhostPos({ x: e.clientX, y: e.clientY });

    const onMove = (ev: PointerEvent) => {
      setTouchGhostPos({ x: ev.clientX, y: ev.clientY });
      const hit = findSlotAtPoint(ev.clientX, ev.clientY);
      setHoverSlotIdx(hit);
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      const hit = findSlotAtPoint(ev.clientX, ev.clientY);
      if (hit !== null) {
        swapIntoSlot(hit, reserveId);
      } else {
        setDraggingReserveId(null);
        setHoverSlotIdx(null);
        setTouchGhostPos(null);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const trainCost =
    180 + (selectedPlayer.level - 1) * 140 + (selectedPlayer.rarity === 'LEGEND' ? 120 : 0);

  return (
    <div className="fixed inset-0 z-30 flex flex-col text-white bg-[#030b1f] overflow-hidden">
      {/* Compact Top Header */}
      <header className="relative z-20 flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 py-2.5 safe-pad-x safe-pad-t border-b border-white/12 bg-[#040c24]/94 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold border border-white/20 rounded-lg hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{isAr ? 'رجوع' : 'Back'}</span>
          </button>
          <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-extrabold whitespace-nowrap">
            <span>{isAr ? 'خطة الفريق' : 'Game Plan'}</span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="text-amber-300 tabular-nums">{collectiveStrength}</span>
            <span className="hidden md:inline text-white/25" aria-hidden="true">·</span>
            <span className="hidden md:inline text-emerald-300 text-xs tabular-nums">
              {isAr ? `تناغم ${chemReport.score}` : `Chem ${chemReport.score}`}
            </span>
          </div>
        </div>

        {/* 10 PES/eFootball Formation Selector + Reset */}
        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={activeFormationId}
            aria-label={isAr ? 'اختيار التشكيل' : 'Select Formation'}
            onChange={(e) => {
              const nextForm = e.target.value as Formation11Id;
              onUpdateSettings({ formation11: nextForm });
              flashMsg(isAr ? `تم اختيار خطة ${nextForm}` : `Formation switched to ${nextForm}`);
            }}
            className="px-2.5 py-1.5 bg-[#071540] border border-cyan-400/40 rounded-lg text-xs font-extrabold text-cyan-200 cursor-pointer outline-none"
          >
            {FORMATION_11_IDS.map((f) => (
              <option key={f} value={f} className="bg-[#040c24] text-white">
                {f}
              </option>
            ))}
          </select>

          {hasCustomPositions && (
            <button
              type="button"
              onClick={resetCustomPositions}
              title={isAr ? 'إعادة ضبط المواقع المخصصة' : 'Reset Custom Positions'}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#d4af37]/50 bg-[#1a1810] text-[#e7ca6a] hover:bg-[#d4af37]/20 text-[11px] font-bold cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">{isAr ? 'إعادة' : 'Reset'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            title={isAr ? 'إظهار/إخفاء شبكة التمركز' : 'Toggle Tactical Grid'}
            className={`hidden sm:flex items-center justify-center w-8 h-8 rounded-lg border cursor-pointer ${
              showGrid
                ? 'bg-cyan-400/20 border-cyan-300/60 text-cyan-200'
                : 'bg-[#071540] border-white/15 text-blue-200'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              const nextOwned = Array.from(new Set([...save.ownedPlayerIds, ...SUPER_DREAM_TEAM_IDS]));
              const nextLevels = { ...save.playerLevels };
              SUPER_DREAM_TEAM_IDS.forEach((id) => {
                if (!nextLevels[id]) nextLevels[id] = 9;
              });
              onSaveChange({
                ...save,
                ownedPlayerIds: nextOwned,
                playerLevels: nextLevels,
                lineup11Ids: [...SUPER_DREAM_TEAM_IDS],
              });
              setShowDreamModal(true);
              flashMsg(isAr ? 'تم تفعيل فريق الأحلام الخارق!' : 'Super Dream Team activated!');
            }}
            className={`hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-extrabold text-[11px] cursor-pointer ${
              SUPER_DREAM_TEAM_IDS.every((id) => save.lineup11Ids.includes(id))
                ? 'bg-amber-400 border-amber-200 text-[#040c24]'
                : 'bg-amber-500/20 border-amber-400/50 text-amber-200 hover:bg-amber-500/30'
            }`}
          >
            <Star className="w-3.5 h-3.5 fill-current" />
            <span>{isAr ? 'الأحلام' : 'Dream XI'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setFormSeed(shuffleFormSeed());
              flashMsg(isAr ? 'تم تحديث حالات اللاعبين' : 'Matchday form arrows updated');
            }}
            title={isAr ? 'تحديث حالات اللاعبين' : 'Refresh Form Arrows'}
            className="flex items-center justify-center w-8 h-8 rounded-lg border border-cyan-400/35 bg-[#071540] text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <div className="hidden lg:flex items-center gap-1 text-xs font-extrabold text-amber-300 tabular-nums me-1">
            <Coins className="w-3.5 h-3.5" />
            <span>{save.coins.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowSubsDrawer((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer whitespace-nowrap ${
              showSubsDrawer
                ? 'bg-emerald-400 border-emerald-200 text-[#041028]'
                : 'bg-[#071540] border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/20'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span className="hidden sm:inline">{isAr ? 'البدلاء' : 'Subs'}</span>
            <span className="text-[10px] tabular-nums opacity-85">({reserves.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer whitespace-nowrap ${
              showInspector
                ? 'bg-cyan-400 border-cyan-200 text-[#040c24]'
                : 'bg-[#071540] border-white/20 text-cyan-200 hover:bg-white/10'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden md:inline">{isAr ? 'التكتيك' : 'Tactics'}</span>
          </button>
        </div>
      </header>

      {/* Main Full-Bleed Drag-and-Drop Stadium Pitch Workspace */}
      <div ref={pitchRef} className="relative flex-1 overflow-hidden">
        <img
          src={pitchTacticsBg}
          alt="Stadium Pitch"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-70 pointer-events-none select-none"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(4, 18, 12, 0.42) 0%, rgba(5, 36, 22, 0.24) 50%, rgba(3, 14, 18, 0.64) 100%)',
          }}
        />

        {/* Crisp Pitch Lines */}
        <div className="absolute inset-4 sm:inset-6 border-2 border-white/45 rounded-sm pointer-events-none" />
        <div className="absolute left-4 right-4 sm:left-6 sm:right-6 top-1/2 h-0.5 bg-white/40 pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-white/40 pointer-events-none" />
        <div className="absolute left-1/2 -translate-x-1/2 bottom-4 sm:bottom-6 w-48 sm:w-64 h-16 sm:h-20 border-2 border-b-0 border-white/45 pointer-events-none" />
        <div className="absolute left-1/2 -translate-x-1/2 top-4 sm:top-6 w-48 sm:w-64 h-16 sm:h-20 border-2 border-t-0 border-white/45 pointer-events-none" />

        {/* Tactical Positioning Grid Overlay */}
        {showGrid && (
          <div className="absolute inset-4 sm:inset-6 pointer-events-none opacity-20">
            <div className="absolute inset-y-0 left-1/3 border-l border-dashed border-white" />
            <div className="absolute inset-y-0 left-2/3 border-l border-dashed border-white" />
            <div className="absolute inset-x-0 top-1/4 border-t border-dashed border-white" />
            <div className="absolute inset-x-0 top-3/4 border-t border-dashed border-white" />
          </div>
        )}

        {/* Drag / Status Hint Bar */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-lg bg-[#040c24]/92 border border-cyan-300/45 text-[11px] font-bold text-cyan-100 shadow-lg whitespace-nowrap pointer-events-none">
          {draggingPitchIdx !== null && dragPreviewCoords
            ? isAr
              ? `المركز الجديد: ${inferPositionFromPitchCoords(dragPreviewCoords.nx, dragPreviewCoords.nz, draggingPitchIdx === 0)} · أفلت للتثبيت أو فوق لاعب للتبديل`
              : `New Role: ${inferPositionFromPitchCoords(dragPreviewCoords.nx, dragPreviewCoords.nz, draggingPitchIdx === 0)} · Drop to place or onto player to swap`
            : draggingReserveId
            ? isAr
              ? 'أفلت البديل على أي لاعب داخل الملعب للتبديل'
              : 'Drop reserve onto any pitch player to swap'
            : selectedReserveId
            ? isAr
              ? 'اضغط على أي لاعب داخل الملعب لإتمام التبديل'
              : 'Tap any pitch player to complete swap'
            : message
            ? message
            : isAr
            ? 'اسحب أي لاعب لتغيير موقعه أو للتبديل مع زميله'
            : 'Drag any player to reposition on the pitch or swap slots'}
        </div>

        {/* SVG Chemistry Link-Up Lines + Custom Position Displacement Trails */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 z-[5] w-full h-full"
          aria-hidden="true"
        >
          {/* Dashed trails showing customized offset from base preset */}
          {formationSlots.map((slot, idx) => {
            const base = baseSlots[idx];
            if (!base) return null;
            const moved = Math.hypot(slot.nx - base.nx, slot.nz - base.nz) > 0.025;
            if (!moved) return null;
            const pBase = slotCoordsToPct(base.nx, base.nz);
            const pCur = slotCoordsToPct(slot.nx, slot.nz);
            return (
              <g key={`trail_${idx}`}>
                <line
                  x1={pBase.leftPct}
                  y1={100 - pBase.bottomPct}
                  x2={pCur.leftPct}
                  y2={100 - pCur.bottomPct}
                  stroke="#d4af37"
                  strokeWidth={0.45}
                  strokeDasharray="1.2 1.2"
                  strokeOpacity={0.85}
                  vectorEffect="non-scaling-stroke"
                />
                <circle
                  cx={pBase.leftPct}
                  cy={100 - pBase.bottomPct}
                  r={0.8}
                  fill="#d4af37"
                  fillOpacity={0.5}
                />
              </g>
            );
          })}

          {chemReport.links.map((lk) => {
            const sA = formationSlots[lk.from];
            const sB = formationSlots[lk.to];
            if (!sA || !sB) return null;
            const pA = slotCoordsToPct(sA.nx, sA.nz);
            const pB = slotCoordsToPct(sB.nx, sB.nz);
            const stroke =
              lk.strength === 'STRONG'
                ? lk.reason === 'LEGEND'
                  ? '#fbbf24'
                  : '#34d399'
                : lk.strength === 'MEDIUM'
                ? '#38bdf8'
                : 'rgba(248,113,113,0.45)';
            return (
              <line
                key={`${lk.from}-${lk.to}`}
                x1={pA.leftPct}
                y1={100 - pA.bottomPct}
                x2={pB.leftPct}
                y2={100 - pB.bottomPct}
                stroke={stroke}
                strokeWidth={lk.strength === 'STRONG' ? 0.55 : lk.strength === 'MEDIUM' ? 0.38 : 0.25}
                strokeDasharray={lk.strength === 'WEAK' ? '1.2 1.2' : undefined}
                strokeOpacity={lk.strength === 'STRONG' ? 0.9 : 0.65}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>

        {/* Interactive Draggable Formation Players */}
        <div className="relative z-10 w-full h-full">
          {formationSlots.map((slot, idx) => {
            const pid = activeIds[idx] ?? activeIds[0];
            const pl = getEffectivePlayer(getPlayerById(pid), save.playerLevels[pid] ?? 1);
            const { leftPct, bottomPct } = slotCoordsToPct(slot.nx, slot.nz);
            const isDrop =
              hoverSlotIdx === idx || (Boolean(selectedReserveId) && !draggingReserveId);
            const isCustom = Boolean(savedOverrides[idx]);
            const instId = save.settings.individualInstructions?.[pl.id];
            const instMeta =
              instId && instId !== 'DEFAULT'
                ? INSTRUCTION_OPTIONS.find((o) => o.id === instId)
                : undefined;

            return (
              <div
                key={`slot_${idx}`}
                style={{ left: `${leftPct}%`, bottom: `${bottomPct}%` }}
                className={`absolute -translate-x-1/2 translate-y-1/2 ${
                  draggingPitchIdx === idx ? 'z-30' : ''
                }`}
              >
                <CompactPitchNode
                  player={pl}
                  role={slot.role}
                  isAr={isAr}
                  selected={idx === selectedSlot}
                  dropTarget={isDrop}
                  isDragging={draggingPitchIdx === idx}
                  isCustomized={isCustom}
                  roleTags={getRoleTags(pl.id)}
                  formSeed={formSeed}
                  chemScore={chemReport.playerChemistry[idx] ?? 75}
                  instructionLabel={instMeta ? (isAr ? instMeta.ar.split(' ')[0] : instMeta.en.split(' ')[0]) : undefined}
                  registerSlotEl={(el) => {
                    slotElsRef.current[idx] = el;
                  }}
                  onPointerDown={(e) => handlePitchNodePointerDown(e, idx)}
                  onClick={() => {
                    if (pitchDragMovedRef.current) {
                      pitchDragMovedRef.current = false;
                      return;
                    }
                    if (selectedReserveId) {
                      swapIntoSlot(idx, selectedReserveId);
                      return;
                    }
                    setSelectedSlot(idx);
                    setInspectorTab('PLAYER');
                    setShowInspector(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setHoverSlotIdx(idx);
                  }}
                  onDragLeave={() => {
                    setHoverSlotIdx((cur) => (cur === idx ? null : cur));
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const droppedId = e.dataTransfer.getData('text/plain') || draggingReserveId;
                    if (droppedId) swapIntoSlot(idx, droppedId);
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* Bottom-Corner Selected Player Quick Bar */}
        {!showInspector && !showSubsDrawer && (
          <div className="fixed bottom-4 start-4 z-20 flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#040c24]/92 border border-white/15 backdrop-blur-md">
            <div>
              <div className="text-xs font-extrabold text-white">
                {isAr ? selectedPlayer.nameAr : selectedPlayer.name}
              </div>
              <div className="text-[10px] text-cyan-200 font-bold tabular-nums">
                {formationSlots[selectedSlot]?.role ?? selectedPlayer.position} · OVR {selectedPlayer.ovr} · LV.{selectedPlayer.level}/9
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setInspectorTab('PLAYER');
                setShowInspector(true);
              }}
              className="px-2.5 py-1 rounded-md bg-cyan-400 text-[#040c24] text-[10px] font-black cursor-pointer"
            >
              {isAr ? 'التعليمات' : 'Edit'}
            </button>
          </div>
        )}

        {/* Drag-and-Drop Substitutions Bench Drawer */}
        {showSubsDrawer && (
          <aside className="fixed bottom-0 inset-x-0 z-30 bg-[#040c24]/96 border-t border-emerald-400/50 backdrop-blur-lg shadow-2xl px-4 py-3 safe-pad-b">
            <div className="max-w-5xl mx-auto">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-emerald-300">
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>
                    {isAr
                      ? 'اسحب أي لاعب احتياطي إلى التشكيلة أو اضغط للتبديل'
                      : 'Drag any reserve onto the pitch or tap to swap'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowSubsDrawer(false);
                    setSelectedReserveId(null);
                  }}
                  aria-label="Close bench"
                  className="p-1.5 rounded-lg border border-white/15 hover:bg-white/10 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {reserves.map((r) => {
                  const activePick = selectedReserveId === r.id;
                  return (
                    <div
                      key={r.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', r.id);
                        setDraggingReserveId(r.id);
                      }}
                      onDragEnd={() => {
                        setDraggingReserveId(null);
                        setHoverSlotIdx(null);
                      }}
                      onPointerDown={(e) => handleReservePointerDown(e, r.id)}
                      onClick={() => setSelectedReserveId((cur) => (cur === r.id ? null : r.id))}
                      className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl border select-none touch-none cursor-grab active:cursor-grabbing transition-colors ${
                        activePick
                          ? 'bg-emerald-500/25 border-emerald-300'
                          : 'bg-[#091847] border-white/15 hover:border-cyan-300/60'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-[11px] font-black text-white tabular-nums ${RARITY_RING[r.rarity]}`}
                        style={{ backgroundColor: '#0c1f5c' }}
                      >
                        {r.number}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white whitespace-nowrap max-w-[96px] truncate">
                          {isAr ? r.nameAr : r.name}
                        </div>
                        <div className={`text-[10px] font-bold tabular-nums ${RARITY_TEXT[r.rarity]}`}>
                          {r.position} · {r.ovr}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {reserves.length === 0 && (
                  <div className="text-xs text-blue-200/75 py-3">
                    {isAr ? 'افتح باكات لإضافة لاعبين احتياطيين.' : 'Open packs to add reserve players.'}
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}

        {/* Upgraded 3-Tab Tactics / Player / Set-Pieces Inspector Drawer */}
        {showInspector && (
          <aside className="fixed top-14 bottom-0 end-0 z-30 w-full max-w-sm bg-[#040c24]/97 border-s border-white/15 backdrop-blur-xl overflow-y-auto pitch-scroll flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'PLAYER', ar: 'اللاعب', en: 'Player' },
                    { id: 'TACTICS', ar: 'التكتيك', en: 'Tactics' },
                    { id: 'SET_PIECES', ar: 'الثابتة', en: 'Roles' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setInspectorTab(t.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                      inspectorTab === t.id
                        ? 'bg-cyan-400 text-[#040c24]'
                        : 'text-blue-200 hover:bg-white/10'
                    }`}
                  >
                    {isAr ? t.ar : t.en}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowInspector(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg border border-white/15 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex flex-col gap-4">
              {inspectorTab === 'PLAYER' && (
                <>
                  <div className="border-b border-white/10 pb-2.5">
                    <div className={`text-[10px] font-extrabold ${RARITY_TEXT[selectedPlayer.rarity]}`}>
                      {formationSlots[selectedSlot]?.role ?? selectedPlayer.position} · #{selectedPlayer.number} · {selectedPlayer.rarity}
                    </div>
                    <h3 className="text-base font-extrabold text-white">
                      {isAr ? selectedPlayer.nameAr : selectedPlayer.name}
                    </h3>
                    <div className="text-[11px] text-blue-200 tabular-nums">
                      {selectedPlayer.club} · OVR {selectedPlayer.ovr} · LV.{selectedPlayer.level}/9 · {selectedPlayer.preferredFoot}
                    </div>
                  </div>

                  {/* Individual Player Instruction (wired live to FootballEngine!) */}
                  <label className="flex flex-col gap-1 text-xs">
                    <span className="font-extrabold text-[#e7ca6a]">
                      {isAr ? 'التعليمات الفردية داخل الملعب' : 'Individual Instruction'}
                    </span>
                    <select
                      value={save.settings.individualInstructions?.[selectedPlayer.id] ?? 'DEFAULT'}
                      onChange={(e) =>
                        setPlayerInstruction(
                          selectedPlayer.id,
                          e.target.value as IndividualInstructionId,
                        )
                      }
                      className="px-3 py-2 rounded-lg bg-[#08153b] border border-[#d4af37]/40 text-xs font-bold text-white outline-none"
                    >
                      {INSTRUCTION_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {isAr ? opt.ar : opt.en}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Quick Role Assignment Toggles */}
                  <div className="grid grid-cols-4 gap-1.5 text-[10px] font-black">
                    {(
                      [
                        { key: 'captainId', label: 'C', title: isAr ? 'الكابتن' : 'Captain' },
                        { key: 'cornerTakerId', label: 'CK', title: isAr ? 'الركنيات' : 'Corners' },
                        { key: 'freeKickTakerId', label: 'FK', title: isAr ? 'الحرة' : 'Free Kick' },
                        { key: 'penaltyTakerId', label: 'PK', title: isAr ? 'الجزاء' : 'Penalty' },
                      ] as const
                    ).map((roleBtn) => {
                      const active = save.settings[roleBtn.key] === selectedPlayer.id;
                      return (
                        <button
                          key={roleBtn.key}
                          type="button"
                          title={roleBtn.title}
                          onClick={() => onUpdateSettings({ [roleBtn.key]: selectedPlayer.id })}
                          className={`py-1.5 rounded-lg border cursor-pointer ${
                            active
                              ? 'bg-[#d4af37] border-[#e8cb6e] text-[#040c24]'
                              : 'bg-[#08153b] border-white/15 text-blue-100 hover:border-[#d4af37]/50'
                          }`}
                        >
                          {roleBtn.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                    {pesStats.slice(0, 10).map((st) => (
                      <div
                        key={st.key}
                        className="flex items-center justify-between py-0.5 border-b border-white/5"
                      >
                        <span className="text-blue-100/85 truncate">{isAr ? st.labelAr : st.labelEn}</span>
                        <span className="font-black text-amber-300 tabular-nums">{st.value}</span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleTrain}
                    disabled={selectedPlayer.level >= 9 || save.coins < trainCost}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#040c24] font-extrabold text-xs cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowUpCircle className="w-4 h-4" />
                    <span>
                      {selectedPlayer.level >= 9
                        ? isAr
                          ? 'الحد الأقصى'
                          : 'Max Level'
                        : isAr
                        ? `تطوير +1 OVR (${trainCost})`
                        : `Train +1 OVR (${trainCost})`}
                    </span>
                  </button>
                </>
              )}

              {inspectorTab === 'TACTICS' && (
                <div className="flex flex-col gap-3.5 text-xs">
                  <div className="flex flex-col gap-1.5">
                    <span className="font-extrabold text-cyan-300">
                      {isAr ? 'أسلوب اللعب الرئيسي' : 'Team Playstyle'}
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {TACTIC_STYLES.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => onUpdateSettings({ tacticStyle: st.id })}
                          className={`py-2 px-2 rounded-lg border text-[11px] font-bold cursor-pointer ${
                            curStyle === st.id
                              ? 'bg-cyan-400 text-[#040c24] border-cyan-200'
                              : 'bg-[#08153b] text-blue-100 border-white/15'
                          }`}
                        >
                          {isAr ? st.ar : st.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between tabular-nums text-blue-100">
                      <span>{isAr ? 'ارتفاع خط الدفاع' : 'Defensive Line Height'}</span>
                      <span className="font-bold text-amber-300">{lineHeight}</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={90}
                      value={lineHeight}
                      onChange={(e) => onUpdateSettings({ tacticLineHeight: Number(e.target.value) })}
                      className="accent-cyan-400"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between tabular-nums text-blue-100">
                      <span>{isAr ? 'عرض الهجوم' : 'Team Width'}</span>
                      <span className="font-bold text-amber-300">{teamWidth}</span>
                    </div>
                    <input
                      type="range"
                      min={25}
                      max={90}
                      value={teamWidth}
                      onChange={(e) => onUpdateSettings({ tacticWidth: Number(e.target.value) })}
                      className="accent-cyan-400"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between tabular-nums text-blue-100">
                      <span>{isAr ? 'التقارب الدفاعي' : 'Compactness'}</span>
                      <span className="font-bold text-amber-300">{compactness}</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={90}
                      value={compactness}
                      onChange={(e) => onUpdateSettings({ tacticCompactness: Number(e.target.value) })}
                      className="accent-cyan-400"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between tabular-nums text-blue-100">
                      <span>{isAr ? 'شدة الضغط / العدوانية' : 'Pressing Aggression'}</span>
                      <span className="font-bold text-amber-300">{aggression}</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={90}
                      value={aggression}
                      onChange={(e) => onUpdateSettings({ tacticAggression: Number(e.target.value) })}
                      className="accent-cyan-400"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-blue-100">{isAr ? 'أسلوب الضغط' : 'Pressing Mode'}</span>
                    <select
                      value={pressingMode}
                      onChange={(e) =>
                        onUpdateSettings({
                          tacticPressing: e.target.value as GameSettings['tacticPressing'],
                        })
                      }
                      className="px-2.5 py-2 rounded-lg bg-[#08153b] border border-white/15 text-xs font-bold text-white"
                    >
                      <option value="DROP_BACK">{isAr ? 'تراجع دفاعي' : 'Drop Back'}</option>
                      <option value="BALANCED">{isAr ? 'متوازن' : 'Balanced'}</option>
                      <option value="PRESS_HEAVY_TOUCH">{isAr ? 'ضغط عند اللمسة الثقيلة' : 'Press Heavy Touch'}</option>
                      <option value="CONSTANT_PRESS">{isAr ? 'ضغط مستمر' : 'Constant Press'}</option>
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-blue-100 text-[11px]">{isAr ? 'البناء' : 'Build Up'}</span>
                      <select
                        value={buildUp}
                        onChange={(e) =>
                          onUpdateSettings({
                            tacticBuildUp: e.target.value as GameSettings['tacticBuildUp'],
                          })
                        }
                        className="px-2 py-1.5 rounded-lg bg-[#08153b] border border-white/15 text-[11px] font-bold text-white"
                      >
                        <option value="POSSESSION">{isAr ? 'استحواذ' : 'Possession'}</option>
                        <option value="BALANCED">{isAr ? 'متوازن' : 'Balanced'}</option>
                        <option value="LONG_DIRECT">{isAr ? 'مباشر' : 'Long Direct'}</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-blue-100 text-[11px]">{isAr ? 'صناعة الفرص' : 'Attack'}</span>
                      <select
                        value={chanceCreation}
                        onChange={(e) =>
                          onUpdateSettings({
                            tacticChanceCreation: e.target.value as GameSettings['tacticChanceCreation'],
                          })
                        }
                        className="px-2 py-1.5 rounded-lg bg-[#08153b] border border-white/15 text-[11px] font-bold text-white"
                      >
                        <option value="PATIENT">{isAr ? 'بناء هادئ' : 'Patient'}</option>
                        <option value="DIRECT_PASSES">{isAr ? 'تمريرات مباشرة' : 'Direct Passes'}</option>
                        <option value="FORWARD_RUNS">{isAr ? 'انطلاقات للعمق' : 'Forward Runs'}</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-col gap-2 pt-1">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-blue-100">{isAr ? 'تقدم الأظهرة للهجوم' : 'Fullbacks Join Attack'}</span>
                      <input
                        type="checkbox"
                        checked={fullbackJoin}
                        onChange={(e) => onUpdateSettings({ tacticFullbackJoin: e.target.checked })}
                        className="accent-cyan-400 w-4 h-4"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-blue-100">{isAr ? 'نزول الارتكاز بين قلبي الدفاع' : 'CDM Drops Between CBs'}</span>
                      <input
                        type="checkbox"
                        checked={cdmDrop}
                        onChange={(e) => onUpdateSettings({ tacticCdmDrop: e.target.checked })}
                        className="accent-cyan-400 w-4 h-4"
                      />
                    </label>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-cyan-300">
                      <Shield className="w-3.5 h-3.5" />
                      <span>{isAr ? 'المدرب' : 'Manager'}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {COACH_CATALOG.map((c) => {
                        const ownedCoaches = save.ownedCoachIds ?? ['coach_counter'];
                        const owned = ownedCoaches.includes(c.id);
                        const active = save.settings.coachId === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              if (!owned) {
                                flashMsg(
                                  isAr
                                    ? `وقّع مع ${c.nameAr} بالـ GP من قسم الباكات`
                                    : `Sign ${c.name} with GP in Packs`,
                                );
                                return;
                              }
                              onUpdateSettings({ coachId: c.id });
                            }}
                            className={`relative p-2 rounded-lg border text-start cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#132a78] border-cyan-300'
                                : owned
                                ? 'bg-[#08123b] border-white/15 hover:border-white/30'
                                : 'bg-[#060d28]/70 border-white/8 opacity-65'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <div className="text-[11px] font-extrabold text-white truncate">
                                {isAr ? c.nameAr : c.name}
                              </div>
                              {!owned && <Lock className="w-3 h-3 text-amber-300 shrink-0" />}
                            </div>
                            <div className="text-[9px] font-bold truncate" style={{ color: owned ? c.accent : '#94a3b8' }}>
                              {owned
                                ? isAr
                                  ? c.tacticLabelAr
                                  : c.tacticLabel
                                : `${c.gpCost.toLocaleString()} GP`}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="text-[10px] text-blue-200/80">
                      {isAr
                        ? getCoachById(save.settings.coachId).descriptionAr
                        : getCoachById(save.settings.coachId).descriptionEn}
                    </div>
                  </div>
                </div>
              )}

              {inspectorTab === 'SET_PIECES' && (
                <div className="flex flex-col gap-3 text-xs">
                  <div className="flex items-center gap-1.5 font-extrabold text-[#e7ca6a]">
                    <Target className="w-4 h-4" />
                    <span>{isAr ? 'الكابتن ومنفذو الكرات الثابتة' : 'Captain & Set-Piece Takers'}</span>
                  </div>
                  {(
                    [
                      { key: 'captainId', ar: 'الكابتن', en: 'Captain' },
                      { key: 'cornerTakerId', ar: 'منفذ الركنيات', en: 'Corner Kick Taker' },
                      { key: 'freeKickTakerId', ar: 'منفذ الضربات الحرة', en: 'Free Kick Taker' },
                      { key: 'penaltyTakerId', ar: 'منفذ ركلات الجزاء', en: 'Penalty Taker' },
                    ] as const
                  ).map((item) => (
                    <label key={item.key} className="flex flex-col gap-1">
                      <span className="text-blue-200 font-bold">{isAr ? item.ar : item.en}</span>
                      <select
                        value={save.settings[item.key] ?? ''}
                        onChange={(e) => onUpdateSettings({ [item.key]: e.target.value || undefined })}
                        className="px-3 py-2 rounded-lg bg-[#08153b] border border-white/15 text-xs font-bold text-white"
                      >
                        <option value="">{isAr ? 'تلقائي (الأفضل تقييماً)' : 'Auto (Best Rated)'}</option>
                        {activePlayers.map((pl) => (
                          <option key={pl.id} value={pl.id}>
                            #{pl.number} {isAr ? pl.nameAr : pl.name} ({pl.position} · {pl.ovr})
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Touch/Pointer Drag Ghost Badge for Reserves */}
        {draggingPlayer && touchGhostPos && (
          <div
            className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            style={{ left: touchGhostPos.x, top: touchGhostPos.y }}
          >
            <div className="w-11 h-11 rounded-full border-2 border-emerald-300 bg-emerald-900/95 flex items-center justify-center text-xs font-black text-white shadow-2xl">
              {draggingPlayer.number}
            </div>
            <span className="mt-1 px-1.5 py-0.5 rounded bg-emerald-400 text-[#041028] text-[9px] font-black whitespace-nowrap">
              {isAr ? draggingPlayer.nameAr : draggingPlayer.name}
            </span>
          </div>
        )}

        {/* Super Dream Team Modal — Now wired to REAL persisted GameSettings */}
        {showDreamModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
            <div className="w-full max-w-2xl bg-[#06102e] border-2 border-amber-400/60 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-amber-950/80 via-[#0a1842] to-amber-950/80 border-b border-amber-400/30">
                <div>
                  <h2 className="text-lg font-black text-amber-300">
                    {isAr ? 'مركز فريق الأحلام والتكتيك الفعلي' : 'Dream Team & Live Tactics Hub'}
                  </h2>
                  <p className="text-xs text-blue-200">
                    {isAr ? 'جميع التعديلات هنا تُحفظ وتُطبق فوراً داخل المباراة' : 'All settings here save and apply directly inside live matches'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDreamModal(false)}
                  className="p-2 rounded-xl border border-white/20 hover:bg-white/10 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto pitch-scroll flex flex-col gap-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#040c24] border border-white/15 flex flex-col gap-1.5">
                    <label className="font-bold text-blue-200">{isAr ? 'أسلوب اللعب' : 'Playstyle'}</label>
                    <select
                      value={curStyle}
                      onChange={(e) => onUpdateSettings({ tacticStyle: e.target.value as TacticStyle })}
                      className="bg-[#091847] border border-cyan-400/40 rounded-lg px-3 py-2 text-white font-bold"
                    >
                      {TACTIC_STYLES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {isAr ? st.ar : st.en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="p-3 rounded-xl bg-[#040c24] border border-white/15 flex flex-col gap-1.5">
                    <label className="font-bold text-blue-200">{isAr ? 'أسلوب الضغط' : 'Pressing Mode'}</label>
                    <select
                      value={pressingMode}
                      onChange={(e) =>
                        onUpdateSettings({ tacticPressing: e.target.value as GameSettings['tacticPressing'] })
                      }
                      className="bg-[#091847] border border-cyan-400/40 rounded-lg px-3 py-2 text-white font-bold"
                    >
                      <option value="DROP_BACK">{isAr ? 'تراجع دفاعي' : 'Drop Back'}</option>
                      <option value="BALANCED">{isAr ? 'متوازن' : 'Balanced'}</option>
                      <option value="PRESS_HEAVY_TOUCH">{isAr ? 'ضغط عند اللمسة الثقيلة' : 'Press Heavy Touch'}</option>
                      <option value="CONSTANT_PRESS">{isAr ? 'ضغط مستمر' : 'Constant Press'}</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                      <Activity className="w-4 h-4" />
                      <span>{isAr ? 'تناغم التشكيلة الحالية' : 'Current Squad Chemistry'}</span>
                    </h3>
                    <span className="text-xs font-black text-amber-300 tabular-nums">
                      {chemReport.score}/100 (+{chemReport.ovrBonus} OVR)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto no-scrollbar">
                    {activePlayers.map((pl, idx) => {
                      const chemVal = chemReport.playerChemistry[idx] ?? 90;
                      return (
                        <div key={pl.id} className="p-2.5 rounded-xl bg-[#040c24] border border-white/10 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-white truncate">{isAr ? pl.nameAr : pl.name}</div>
                            <div className="text-[10px] text-cyan-300 font-bold tabular-nums">
                              {formationSlots[idx]?.role ?? pl.position} · OVR {pl.ovr}
                            </div>
                          </div>
                          <span className="text-xs font-black text-emerald-300 tabular-nums shrink-0">{chemVal}%</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      const nextLevels = { ...save.playerLevels };
                      SUPER_DREAM_TEAM_IDS.forEach((id) => {
                        nextLevels[id] = 9;
                      });
                      onSaveChange({ ...save, playerLevels: nextLevels });
                      flashMsg(isAr ? 'تم ترقية نجوم فريق الأحلام!' : 'Dream Team upgraded to max level!');
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-500 text-[#040c24] font-black text-xs cursor-pointer"
                  >
                    {isAr ? 'ترقية فورية' : 'Max Level All'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDreamModal(false)}
                    className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#040c24] font-black text-xs cursor-pointer"
                  >
                    {isAr ? 'حفظ وإغلاق' : 'Done'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
