# CARTOON FOOTBALL — ULTIMATE PC EDITION Roadmap (`tonyfoundation.com`)

Status Legend: `COMPLETED` · `IN_PROGRESS` · `PLANNED`

| Phase | Version | Milestone | Status | Key Deliverables |
|---|---|---|---|---|
| **Phase 0** | `0.0.1` | **Full Codebase Audit & Docs** | `COMPLETED` | Audited engine, 21 simulation modules, Electron wrapper, career & tests; created 14 official specification docs (`docs/`) |
| **Phase 1** | `0.1.0` | **PC Foundation** | `COMPLETED` | Electron IPC display/multi-monitor manager, Windowed/Borderless/Fullscreen, Focus auto-pause, atomic `userData` saves + crash lockfile recovery, keyboard presets + click-to-remap, Xbox/PS calibration & rumble, `LOW..ULTRA` adaptive profiles & `p95` telemetry |
| **Phase 2** | `0.2.0` | **Core Runtime Split** | `IN_PROGRESS` | Complete modular extraction from `engine.ts` (`src/game/simulation/`), unified `IRendererAdapter` & `IPhysicsWorld` seams |
| **Phase 3** | `0.3.0` | **Babylon.js Graphics Upgrade** | `PLANNED` | Babylon.js PBR stadium shaders, volumetric floodlights, HDR/ACES post-processing, 3D cloth nets behind `IRendererAdapter` |
| **Phase 4** | `0.4.0` | **Rapier Physics Upgrade** | `PLANNED` | `@dimforge/rapier3d-compat` rigid-body ball/goalpost/player collision solver coupled with existing Magnus aerodynamics |
| **Phase 5** | `0.5.0` | **Animation & Gameplay Polish** | `PLANNED` | Full glTF skeleton motion blending, physical first-touch traps, manual passing refinement & keeper parity |
| **Phase 6** | `0.6.0` | **Career & Studio Expansion** | `PLANNED` | Multi-season youth academy, scouting, expanded Windows Football Studio (`--studio`) database editor |
| **Phase 7** | `0.7.0` | **Online World & PostgreSQL** | `PLANNED` | Authoritative WebSocket rooms, PostgreSQL accounts/seasons/ELO ranked ladder, anti-cheat replay validation |
| **Phase 8** | `0.8.0` | **QA Hardening (Vitest + Playwright)** | `PLANNED` | Automated Playwright PC & web E2E suite, memory leak soak tests, deterministic replay parity |
| **Phase 9** | `0.9.0` | **Release Candidate & NSIS Installer** | `PLANNED` | Signed Windows NSIS installer (`electron-builder`), auto-update manifest, crash diagnostics bundle |
| **Phase 10** | `1.0.0` | **Live Operations & Expansion** | `PLANNED` | Seasonal live events, patch workshop, competitive leagues on `tonyfoundation.com` |
