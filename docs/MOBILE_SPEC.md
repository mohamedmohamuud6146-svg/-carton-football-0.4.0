# CARTOON FOOTBALL — Mobile Edition Specification

## 1. Design Philosophy (Hybrid PES eFootball Mobile + EA FC Mobile)
- **Portrait Menus, Landscape Matches**: All lobby, squad, tactics, packs, store, cups, and career screens render naturally in both portrait (`375px–430px`) and landscape viewports without rotation lockouts. Entering a 3D match gently prompts for fullscreen landscape while keeping a dismissible `"Continue in Portrait"` option.
- **Zero Scrollbar Clipping & Safe-Area Compliance**: Uses `100dvh`, `env(safe-area-inset-*)`, snap-scrolling carousels (`MainMenu`), flexible matchup headers (`MatchHubScreen`), and 44px+ minimum interactive touch zones.

## 2. Touch Controls & Ergonomics
- **Floating Left Thumbstick (`floatingJoystick: true`)**: Bottom-left 44vw × 190–220px touch capture pad dynamically anchors the joystick center wherever the player's left thumb lands, with `calibrateAnalogInput` deadzone smoothing. Fixed anchor mode remains selectable in Settings.
- **4-Button Contextual Diamond (`MatchHUD.tsx`)**:
  - Attacking: `DASH` (×2 Double Touch), `THRU` (↑ swipe = Cross), `SHOOT` (↑ Lob, ← Power Shot, → Fake Shot, ↓ Finesse/Curl), `PASS` (↑ swipe = Lofted Switch).
  - Defending: `MATCH` (+ 2nd defender press), `SWITCH`, `TACKLE`, `PRESS`, plus contextual `GK RUSH`, `TIFO`, `FAKE`, `DT`, `SKILL`.
- **Interactive Controls Layout Editor (`ControlsLayoutEditor.tsx` & `src/game/controlsLayout.ts`)**: Per-widget drag offset, scale (`0.70–1.40`), and opacity (`0.35–1.00`) persisted in `localStorage`.

## 3. Mobile Settings, Haptics & Thermal Saver
- **Mobile Studio Card (`SettingsModal.tsx`)**: Surfaces Joystick Mode (Floating vs Fixed), Touch Haptics toggle (`src/utils/haptics.ts`), and Battery/Thermal Saver (`graphicsQuality: 'SMOOTH'`), while auto-collapsing desktop keyboard/multi-monitor panels on touch phones.
- **Device Detection (`src/hooks/useDeviceProfile.ts`)**: `classifyDeviceProfile` preserves mobile/tablet touch detection across high-DPI Android landscape screens and promotes to touch controls immediately on live `pointerType === 'touch'`.

## 4. PWA & Android Readiness
- **`public/manifest.webmanifest`**: Configured with `"display": "standalone"`, `"display_override": ["standalone", "fullscreen"]`, `"orientation": "any"`, and maskable PNG icons.
- **Offline Support (`public/sw.js`, `src/hooks/useOnlineStatus.ts`)**: Offline local matches and career saves work without network access; header displays an unobtrusive offline indicator when disconnected.
- **Capacitor Android (`capacitor.config.ts`)**: Web build (`dist/`) integrates directly for native Android `.apk`/`.aab` packaging.
