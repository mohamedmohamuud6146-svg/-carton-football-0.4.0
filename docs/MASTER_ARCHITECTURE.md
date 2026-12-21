# CARTOON FOOTBALL — ULTIMATE PC EDITION
## Master Architecture & Phase 0 Engineering Audit (`tonyfoundation.com`)

> **Golden Engineering Rule:**
> لن نعيد كتابة المشروع من الصفر لمجرد إضافة نسخة PC. سنفحص المحرك والملفات الموجودة، ونحتفظ بالأجزاء السليمة، ونستبدل أو نصلح الأجزاء الضعيفة تدريجياً.
> *"Ultra"* means the highest stable quality supported by the user's hardware via adaptive scaling—never locking weaker GPUs to unplayable presets.

---

## 1. Phase 0 — Complete Codebase Audit (Verified State)

### 1.1 Audited Existing Strengths (Preserved Intact)
| Layer | Audited Files | Verified Reality | Decision |
|---|---|---|---|
| **3D Match Runtime** | `src/game/engine.ts` (~10.8k lines) | Working Three.js match loop (60Hz fixed physics step), stadiums, articulated players, dynamic weather, VAR review, replays, Blitz Curler, tactical camera presets | **Preserve** while modularizing & adding PC Foundation hooks (`src/platform/`) |
| **Headless Simulation Core** | `src/game/simulation/` (21 files) | Clean, deterministic TypeScript modules (`SimulationCoordinator`, `BallPhysicsSystem`, `PlayerMovementSystem`, `PassingSystem`, `ShootingSystem`, `DribblingSkillSystem`, `CollisionTackleSystem`, `GoalkeeperSystem`, `TeamTacticsSystem`, `FootballAISystem`) | **Preserve & Expand** — ready as authoritative core for Babylon/Rapier + Node WebSocket server |
| **Animation Library** | `src/game/animationSystem.ts`, `src/game/animationLibrary.ts` | Procedural animation state machine + `THREE.AnimationClip` builder + glTF retargeting (`importAndRetargetGLTFAnimations`) | **Preserve** — shared across Three.js and future Babylon/Ozz adapters |
| **Career Mode** | `src/services/managerCareer/`, `src/components/ManagerCareerScreen.tsx` | Multi-slot manager career, league tables, fixtures, transfers, financials, 3D match launch + play/sim | **Preserve** & extend (`docs/CAREER_SPEC.md`) |
| **Desktop Packaging** | `electron/main.cjs`, `electron/preload.cjs`, `electron-builder.yml` | Single-instance lock, NSIS Windows installer, `--studio` admin mode flag | **Upgraded in Phase 1** with IPC Display/Monitor manager, atomic `userData` saves, crash marker & focus auto-pause |
| **Automated Tests** | `src/__tests__/`, `tests/` | 21+ Vitest suites covering physics, AI, offside, career, animation, and PC foundation | **Preserve & Enforce** on every phase |

### 1.2 Audited Gaps & Weaknesses (Target Fixes Across Phases 1–10)
1. **Rendering Pipeline Ceiling (`Phase 3` Target):** Currently uses Three.js `MeshStandardMaterial` + single directional shadow map without deferred PBR post-processing, contact shadows, or Babylon.js WebGPU/WebGL2 pipeline. **Plan:** Keep `FootballEngine` intact while introducing a behind-interface `IRendererAdapter` so Babylon.js + PBR + HDR post-processing can be tested side-by-side without downtime.
2. **Rigid-Body Physics (`Phase 4` Target):** Ball aerodynamics (`physicsAdapter.ts` / `BallPhysicsSystem.ts`) are deterministic and well-tested, while player-to-player & net/post collisions use custom sphere/capsule sweeps rather than Rapier rigid-body/spatial queries. **Plan:** Layer `@dimforge/rapier3d-compat` behind `IPhysicsWorld` in a deterministic fixed step.
3. **Multiplayer Persistence (`Phase 7` Target):** Currently uses `ws` room relay (`server.ts`, `friendMatchClient.ts`) without PostgreSQL persistence, ELO ranked matchmaking, or anti-cheat authoritative simulation on server. **Plan:** Keep LAN/room client working while adding PostgreSQL + authoritative WebSocket rooms.
4. **Desktop & PC Input (`Resolved in Phase 1`):** Previously lacked Display Mode controls, multi-monitor enumeration, keyboard remapping, deadzone/sensitivity calibration, gamepad rumble, crash recovery markers, and live frame-time telemetry. **Status:** Implemented in `src/platform/` + `electron/` + `SettingsModal.tsx`.

---

## 2. 12-System High-Level Architecture

```
CARTOON FOOTBALL — ULTIMATE PC EDITION
├── Windows PC Runtime (electron/ + src/platform/)
│   ├── System 1: PC Platform Foundation (Display, Multi-Monitor, Saves, Crash Recovery, Telemetry)
│   ├── System 2: PC Input & Controls (Keyboard Remap, Xbox/PS Calibration, Dual-Rumble)
│   └── System 12: Build, Packaging & Auto-Update (NSIS Windows Installer, Vitest + Playwright QA)
├── Game Runtime (src/game/ + src/platform/)
│   ├── System 3: Gameplay Systems (Movement, First Touch, Passing, Shooting, Crossing, Defense, GK)
│   ├── System 4: Physics Engine (Aerodynamics, Magnus Spin, Turf Friction, Rapier Target)
│   ├── System 5: Player AI & Tactics (Utility AI, Positioning, Formations, Tactical Sliders)
│   ├── System 6: Animation Engine (100+ States, Root Motion, IK Foot Locking, glTF Retargeting)
│   ├── System 7: Graphics Engine (Adaptive LOW/MEDIUM/HIGH/ULTRA, Dynamic Resolution, Babylon Target)
│   └── System 8: Audio Engine (Commentary, Crowd Chants, Goal Horn, Impact SFX)
├── Meta, Live & Management (src/components/ + src/services/ + server.ts)
│   ├── System 9: UI & Menus (Main Menu, Squad Drag-Drop Formation Editor, Match HUD, Settings Studio)
│   ├── System 10: Career, Economy & Studio (Manager Career, My Club, Packs, Football Studio Live Ops)
│   └── System 11: Online World (WebSocket Match Rooms, Ranked Matchmaking Target, PostgreSQL Persistence)
```

---

## 3. Reversible Incremental Migration Rules
1. **Zero Big-Bang Rewrites:** Every new subsystem sits behind typed contracts (`src/platform/`, `src/game/simulation/`).
2. **Dual-Fallback Safety:** Every Electron desktop IPC method in `src/platform/pcBridge.ts` works seamlessly in standard web browsers.
3. **Zero Dead Controls:** Every UI option in `SettingsModal.tsx` and menus connects directly to persisted settings and live engine behavior.
4. **Adaptive Quality Gate:** `PcPerformanceMonitor` + `DynamicFpsGovernor` monitor `p95` frame times and scale pixel ratio/effects before dropping below playable FPS.
