# PC Platform Specification — Windows PC Edition

## 1. Runtime & Launcher (`electron/main.cjs` & `electron/preload.cjs`)
- **Single-Instance Lock:** `app.requestSingleInstanceLock()` prevents duplicate processes from competing for save files.
- **Process Sandboxing:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. All desktop capabilities flow strictly through `window.cartoonFootballDesktop` in `preload.cjs`.
- **Dual Launch Targets:**
  - Player Game Client: `electron electron/main.cjs` (`CARTOON FOOTBALL — ULTIMATE PC EDITION`)
  - Desktop Football Studio: `npm run studio:electron` (`--studio` loads `?admin=1`)

## 2. Display, Ultrawide & Multi-Monitor Management
- **Display Modes:** `WINDOWED` (centered resizable 1366×820+), `BORDERLESS` (work-area desktop fullscreen), `FULLSCREEN` (exclusive monitor bounds + fullscreen).
- **Multi-Monitor Support:** `screen.getAllDisplays()` enumerates display indices, resolutions, DPI scale factors, and refresh rates; `monitorIndex` targets any connected monitor cleanly.
- **Browser Fallback:** Outside Electron, `applyDisplaySettings()` maps `FULLSCREEN` safely to `document.documentElement.requestFullscreen()`.

## 3. Storage, Atomic Saves & Crash Recovery
- **Save Location:** Confined strictly inside `app.getPath('userData')/saves/<key>.json` with path-traversal validation (`resolveConfinedSavePath`).
- **Atomic Writes:** Writes to `<key>.json.tmp` and swaps via `fs.renameSync` to prevent half-written corrupted saves during power loss.
- **Crash Recovery:**
  - On startup, `checkAndMarkSessionStart()` checks `session.lock` (`config/session.lock` in Electron or `cf_pc_session_marker_v1` in browser).
  - If the previous session terminated unexpectedly, `App.tsx` verifies `loadDesktopBackup('main_save')`, restores newer progress if needed, and displays a non-blocking recovery confirmation.
  - On clean shutdown (`before-quit`, `beforeunload`, `pagehide`), `markSessionCleanExit()` clears the active lock.

## 4. Focus & Blur Management
- `mainWindow.on('blur')` and browser `visibilitychange` emit focus changes to `onWindowFocusChange`.
- When `pc.pauseOnFocusLost === true` and the match is offline (not `REMOTE_LAN`), `engine.setPaused(true)` pauses simulation immediately when the user switches windows (`Alt+Tab`).

## 5. PC Input, Profiles & Force Feedback
- **Keyboard Profiles:** `DEFAULT` (WASD), `PES_CLASSIC` (Arrows + X/D/W/A), `EA_FC` (Arrows + S/Space/W/A), plus per-action `CUSTOM` click-to-remap stored in `SaveData.settings.pc.keyBindings`.
- **Controller Calibration:** Auto-detects `XBOX`, `PLAYSTATION` (DualSense/DualShock), `NINTENDO`, and `GENERIC` gamepads; applies adjustable deadzone (`0.05..0.40`) and non-linear sensitivity curve (`0.50..1.50`) via `calibrateStickAxis()`.
- **Dual-Rumble Haptics:** `triggerGamepadRumble()` activates `gamepad.vibrationActuator.playEffect('dual-rumble', ...)` on goals, post/crossbar strikes, power/Blitz shots, and slide tackles when `vibrationEnabled` is active.
