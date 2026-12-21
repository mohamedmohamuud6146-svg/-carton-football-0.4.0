# CARTOON FOOTBALL 0.4.0 — Gameplay Rebuild Architecture

## Phase 1 Foundation (`src/game/simulation/`)
All new simulation modules are strictly decoupled from Three.js, DOM APIs, and `FootballEngine`.

### Core Modules Created
1. **`src/game/simulation/types.ts`**
   - Shared constants: `FIXED_SIM_DT = 1/60`, `DEFAULT_MAX_FRAME_DT = 0.05`
   - Typed kinematics & state: `PlayerSimulationState`, `BallSimulationState`, `TeamTacticalState`
   - Normalized input command: `NormalizedPlayerCommand`
   - Typed event union: `GameplayEvent` (`POSSESSION_CHANGED`, `BALL_TOUCHED`, `PASS_EXECUTED`, `SHOT_EXECUTED`, `SKILL_EXECUTED`, `TACKLE_ATTEMPTED`, `FOUL_CALLED`, `GOAL_SCORED`, `PHASE_CHANGED`, `CLOCK_HALF_ENDED`)
   - Explicit 13-system deterministic execution order: `SIMULATION_PIPELINE_ORDER`
2. **`src/game/simulation/SimulationRng.ts`**
   - `DeterministicRng` (Mulberry32) implementing `SimulationRng` for repeatable tests and headless match simulation.
3. **`src/game/simulation/SimulationClock.ts`**
   - Fixed-timestep accumulator preserving `1/60s` simulation ticks across 30/60/120/144 Hz refresh rates, with frame delta spike clamping, `timeScale`, `maxStepsPerFrame`, and interpolation `alpha`.
4. **`src/game/simulation/GameplayContext.ts`**
   - Authoritative match state container with O(1) player lookup, typed command map, event buffering/draining, real spatial queries (`findNearestTeammate`, `findNearestOpponent`), and atomic `transitionPossession(...)` tracking history and enforcing ownership invariants.
5. **`src/game/simulation/SimulationCoordinator.ts`**
   - Sorts and executes registered `ISimulationSystem` modules in canonical `SIMULATION_PIPELINE_ORDER`.
   - Supports per-system enable/disable toggles for safe phased cutover from legacy `FootballEngine`.
   - Captures per-system step duration metrics and dispatches drained events to listeners.
6. **`src/game/simulation/systems.ts`**
   - Phase 1 scaffold classes implementing `ISimulationSystem` (`implemented = false`) for all 13 target systems.
7. **`src/game/simulation/index.ts`**
   - Barrel exports for clean consumption.

## Canonical Pipeline Execution Order
1. `player_input` (Phase 2)
2. `team_tactics` (Phase 7)
3. `football_ai` (Phase 7)
4. `goalkeeper` (Phase 7)
5. `player_movement` (Phase 2)
6. `dribbling_skill` (Phase 5)
7. `passing` (Phase 4)
8. `shooting` (Phase 4)
9. `collision_tackle` (Phase 6)
10. `ball_contact` (Phase 3)
11. `ball_control` (Phase 3)
12. `ball_physics` (Phase 3)
13. `player_animation` (Phase 8)

## Strangler / Facade Integration Strategy
- `FootballEngine` remains the active runtime facade and Three.js renderer bridge while each phase implements, tests, and validates its replacement system independently inside `src/game/simulation/`.
- No legacy system is swapped out until its replacement passes dedicated simulation, integration, and regression tests.
