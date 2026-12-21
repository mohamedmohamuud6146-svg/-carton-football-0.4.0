import { useEffect, useState } from 'react';
import { Maximize2, RotateCw, Smartphone } from 'lucide-react';
import { useDeviceProfile } from '../hooks/useDeviceProfile';

interface OrientationGuardProps {
  isAr: boolean;
  inMatch?: boolean;
}

export async function requestFullscreenLandscape(): Promise<void> {
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen().catch(() => {});
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen().catch(() => {});
      }
    }
  } catch {
    // ignore
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation?.lock) {
      await orientation.lock('landscape').catch(() => {});
    }
  } catch {
    // ignore
  }
}

export function OrientationGuard({ isAr, inMatch = false }: OrientationGuardProps) {
  const device = useDeviceProfile();
  const [dismissedInMatch, setDismissedInMatch] = useState(false);

  // Reset manual portrait override when returning to menus or rotating to landscape
  useEffect(() => {
    if (!inMatch || device.isLandscape) {
      setDismissedInMatch(false);
    }
  }, [inMatch, device.isLandscape]);

  // Attempt automatic landscape lock when entering fullscreen on mobile during a match
  useEffect(() => {
    const onFsChange = () => {
      if (document.fullscreenElement && device.isMobile && inMatch) {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        };
        orientation?.lock?.('landscape')?.catch(() => {});
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [device.isMobile, inMatch]);

  // Menus work natively in portrait AND landscape; only prompt during an active 3D match
  const showRotateOverlay =
    inMatch && (device.isMobile || device.isTablet) && !device.isLandscape && !dismissedInMatch;
  if (!showRotateOverlay) return null;

  return (
    <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center p-6 text-center bg-[#030820]/96 text-white">
      <div className="w-16 h-16 rounded-2xl border border-cyan-300/40 bg-cyan-500/15 flex items-center justify-center mb-4">
        <RotateCw className="w-8 h-8 text-cyan-300 animate-spin" style={{ animationDuration: '3.2s' }} />
      </div>
      <h2 className="text-lg font-extrabold text-white mb-1.5">
        {isAr ? 'أدر الهاتف بالعرض لأفضل رؤية للملعب' : 'Rotate to Landscape for Best Pitch View'}
      </h2>
      <p className="text-xs text-slate-300 max-w-xs mb-5 leading-relaxed">
        {isAr
          ? 'القوائم تعمل بالطول، والمباراة مصممة للشاشة العرضية مع أزرار اللمس.'
          : 'Menus work in portrait; matches feel best in fullscreen landscape with touch controls.'}
      </p>
      <div className="flex flex-col gap-2.5 w-full max-w-xs">
        <button
          type="button"
          onClick={() => void requestFullscreenLandscape()}
          className="flex items-center justify-center gap-2 w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#030a24] font-black text-xs cursor-pointer"
        >
          <Maximize2 className="w-4 h-4 shrink-0" />
          <span>{isAr ? 'ملء الشاشة بالعرض' : 'Enter Fullscreen Landscape'}</span>
        </button>
        <button
          type="button"
          onClick={() => setDismissedInMatch(true)}
          className="flex items-center justify-center gap-2 w-full min-h-[44px] px-5 py-2 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-slate-200 font-bold text-xs cursor-pointer"
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>{isAr ? 'متابعة اللعب عمودياً' : 'Continue in Portrait'}</span>
        </button>
      </div>
    </div>
  );
}
