# System 01 — Advanced Tactical Football AI

- **Status:** `PLANNED`
- **Target Modules:** `src/game/simulation/TeamTacticsSystem.ts`, `FootballAISystem.ts`, `GoalkeeperSystem.ts` · `engine/tactical_ai/`, `engine/football_ai/`, `engine/goalkeeper/`
- **Existing Baseline:** `src/game/playerAI.ts`, `src/game/defensiveAI.ts`, `src/game/tacticsSystem.ts` (preserved in 0.4.0 runtime).
- **Known Legacy Bugs to Fix:** `GB-001` (unused `_runDecision` cadence flag in `engine.ts:7702`), `GB-002` (hardcoded `distNearestMate: 10` at `engine.ts:7751`).
- **Contract Dependencies:** `TeamTacticalState`, `PlayerAttributes`, `SimulationWorld::FindNearestTeammate/Opponent` (sent-off filtered).
- **Planned Scope:** Role-based attacking runs (support, overlap, underlap, diagonal, space creation), defensive cover/pressing/offside trap, 11v11 & 5v5 formations, dynamic score/time/fatigue mentality shifts, anti-swarming guarantees.
