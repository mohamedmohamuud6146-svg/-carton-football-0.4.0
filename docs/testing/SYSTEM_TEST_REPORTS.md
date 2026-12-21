# System Test Reports (Real Executed Runs)

All entries below reflect commands actually executed in this repository. No unrun builds, APKs, EXEs, or third-party engines are claimed as passing.

## 1. Native C++20 Engine (`make -C engine test`)
- **Compiler:** `g++ (Debian 12.2.0-14+deb12u1) 12.2.0` with `-std=c++20 -O2 -Wall -Wextra -Wpedantic -pthread`
- **Result:** **PASS — 18/18 tests passed, 0 failed, 0 compiler warnings**
- **Benchmark:** `[CPP-PERF-22P-600F] total=4.32ms avgTick=0.0072ms` (22 players, 600 ticks)
- **Verified suites:**
  - Core & Platform: `DeterministicRng`, `FixedClock`, `MemoryPool`, `JobSystem`, `Ecs`, `PlatformInfo`
  - Simulation & Gameplay: `SimulationWorld`, `PlayerMovement`, `BallControl`, `BallPhysics`, `Passing/Shooting/Skills/Tackling/Offside`, `MatchRules`, `TacticalAI`, `GoalkeeperAI`, `MatchAnalyzer`, `perf::22-player 600-tick`
  - Meta, Online & Studio: `PlayerDevelopment`, `CareerEngine`, `OnlineProtocol` (anti-cheat validation, checksums, matchmaking), `StudioContentApi` (coin-only packs, stat bounds, safe paths)

## 2. TypeScript Simulation & Regression Suite (`npm test`)
- **Result:** **PASS — 20/20 test files, 111/111 tests passed** (`3.35s`)
- **Benchmark:** `[PERF-22P-600F] total=176.02ms avgFrame=0.2934ms`
- **New suites added:** `tests/simulation/engineBridge.test.ts` (2/2 PASS), `tests/managerCareer/simulationEngine.test.ts` (3/3 PASS)

## 3. Tooling Availability Note (Honest Audit)
| Tool / Target | Available Here | Status |
|---|---|---|
| `g++ 12.2.0` (`-std=c++20`) + `make` | YES | Compiled & tested live |
| `node v22.24.0` / `vitest` / `vite` / `tsc` | YES | Compiled & tested live |
| `cmake` | NO | `engine/CMakeLists.txt` ready for local Windows/Android NDK host |
| Windows MSVC / Electron NSIS installer | NO | No `.exe` built in this container |
| Android NDK / Gradle | NO | No `.apk` built in this container |
| Jolt Physics SDK | NO | Integration target planned for Phase 4 native host |
| Blender / MakeHuman / AccuRIG | NO | Scripts syntax-checked via `python3 -m py_compile` only |
