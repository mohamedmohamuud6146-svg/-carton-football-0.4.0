# CARTOON FOOTBALL — Native C++20 Engine Audit & Migration Plan

## 1. Current Engine Audit (Version 0.4.0)
- **Runtime stack:** React 19 + TypeScript + Three.js + Vite + Express + WebSocket (`tsx server.ts`) + Electron (`electron/main.cjs`, `--studio` mode) + Capacitor config (`capacitor.config.ts`) + Firebase Firestore.
- **Core monolith:** `src/game/engine.ts` (10,330 lines) tightly couples physics, AI, rules, and Three.js `PlayerRig`.
- **Decoupled TS simulation layer (`src/game/simulation/`):** Phases 1–4 implemented & tested headless (`SimulationRng`, `SimulationClock`, `GameplayContext`, `SimulationCoordinator`, `PlayerInputSystem`, `PlayerMovementSystem`, `BallContactSystem`, `BallControlSystem`, `BallPhysicsSystem`, `PassingSystem`, `ShootingSystem`).
- **Existing tests:** 17/17 Vitest suites, 101/101 tests passing.
- **Verified native toolchain in container:** `g++ 12.2.0` (`-std=c++20`), `make`, `python3 3.11.2`. (`cmake`, `clang++`, MSVC, Android NDK, Jolt Physics, Blender are **not** installed in this container; no Windows EXE or Android APK has been built yet.)

## 2. Preservation vs. C++20 Migration vs. TypeScript Retention

### Keep Untouched (Working Assets & Modes)
- 3D stadium, kits, pitch, portraits, player database, audio assets, HUD, menus, touch/keyboard/gamepad controls, training mode, local multiplayer, LAN WebSocket sync, Firebase saves (`propitch_3d_save_v1`, `propitch_career_mode_v1`, `propitch_manager_career_slots_v1`).

### Move to Native C++20 (`engine/`)
- Deterministic core: RNG (Mulberry32 parity), 60 Hz fixed clock, job system, memory pools, typed event bus (`engine/core/` — **DONE**).
- Platform layer: Windows / Android NDK / Linux clock, CPU count, storage paths (`engine/platform/` — **DONE**).
- Shared contracts & simulation world (`engine/football/` — **DONE**).
- Independent ball aerodynamics, Magnus curve, knuckle wobble, swept post/goal detection (`engine/ball/` — **DONE**).
- Next C++20 targets: Jolt Physics adapter (`physics/`), PBR RHI (`graphics/`, `rendering/`), animation/IK (`animation/`, `player/`), tactical AI & goalkeeper (`football_ai/`, `tactical_ai/`, `goalkeeper/`), gameplay rules (`gameplay/`), audio thread (`audio/`), stadium/crowd (`terrain/`, `stadium/`, `crowd/`), authoritative network & replay (`network/`, `replay/`).

### Keep in TypeScript
- **Windows Studio Desktop App** (`electron/main.cjs --studio`, `src/components/AdminControlApp.tsx`) communicating with the native engine via HTTP/WebSocket/IPC JSON APIs.
- **Web live-ops / content schema tooling & Firebase cloud sync** (`server.ts`, `src/services/liveConfigClient.ts`, `src/services/patchLoader.ts`, `src/services/cloudSync.ts`).
- **Legacy 0.4.0 playable web client** until native Windows/Android builds pass feature-parity acceptance tests.

## 3. New C++20 Engine Architecture (`engine/`)
- **Thread separation:** Game Thread (fixed 60 Hz ticks) · Render Thread (RHI/frame interpolation) · Physics Thread (Jolt/ball step) · AI Jobs (`core::JobSystem`) · Audio Thread (dedicated mixer).
- **Zero-copy DOD contracts:** `engine/football/SharedContracts.hpp` mirrors `src/game/simulation/types.ts` (10-stat `PlayerAttributes`, `PitchSpec`, `BallSimState`, `PlayerSimState`, `GameplayEvent`).
- **Cross-platform builds:** `engine/CMakeLists.txt` (Windows MSVC x64 / Android NDK `arm64-v8a` / Linux GCC) + `engine/Makefile` (verified live with GCC 12.2.0 `-std=c++20`).

## 4. Safe 15-Phase Incremental Migration Plan
| Phase | Scope | Status |
|---|---|---|
| Phase 1 | Audit 0.4.0, dependencies, & preservation baseline | `COMPLETED` |
| Phase 2 | C++20 `core/`, `platform/`, `football/` contracts, `ball/` physics, `testing/`, CMake + Makefile | `COMPLETED` (GCC 12.2.0 tested; CMake awaiting Windows/NDK host) |
| Phase 3 | `graphics/`, `rendering/`, `scene/`, `assets/` (Vulkan/DX12/GLES3) | `PLANNED` |
| Phase 4 | `physics/` Jolt Physics rigid bodies, player capsules, net mesh | `PLANNED` |
| Phase 5 | `player/` & `animation/` (Motion Matching, IK, foot locking, FBX/GLB) | `PLANNED` |
| Phase 6 | `gameplay/` (passing, shooting, dribbling, skills, rules, camera) | `IN_PROGRESS` (TS Phase 4 passing/shooting completed) |
| Phase 7 | `football_ai/` & `tactical_ai/` | `PLANNED` |
| Phase 8 | `goalkeeper/` & defensive systems | `PLANNED` |
| Phase 9 | Career Manager & Player Development | `IN_PROGRESS` (TS schema/multi-slot storage completed) |
| Phase 10 | `terrain/`, `stadium/`, `crowd/`, `audio/` | `BACKLOG` |
| Phase 11 | My Club & Content Studio economy | `BACKLOG` |
| Phase 12 | `network/` authoritative online (1v1/5v5/11v11) | `BACKLOG` |
| Phase 13 | `replay/` & Match Analysis | `BACKLOG` |
| Phase 14 | Windows Studio IPC/API integration (`electron/main.cjs --studio`) | `BACKLOG` |
| Phase 15 | Native Windows EXE & Android APK release + profiling | `BACKLOG` |
