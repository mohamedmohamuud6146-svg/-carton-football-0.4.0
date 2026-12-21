# CARTOON FOOTBALL 0.4.0 — Gameplay Bugs & Technical Debt Log

Confirmed from direct source inspection of `src/game/engine.ts` during Phase 0:

| ID | Severity | Location | Issue | Planned Fix Phase | Status |
|---|---|---|---|---|---|
| GB-001 | High | `src/game/engine.ts:4191-4193`, `7702` | `runDecisions` is computed from `diff.decisionCadence` every tick, but `stepOutfieldAI(..., _runDecision: boolean)` ignores the parameter. | Phase 7 (`FootballAISystem`) | Logged (foundation `aiDecisionCooldown` added in `PlayerSimulationState`) |
| GB-002 | High | `src/game/engine.ts:7751` | Hardcoded `distNearestMate: 10` passed to `evaluateRoleOnBallDecision` instead of actual teammate distance. | Phase 7 (`FootballAISystem`) | Foundation fixed via `GameplayContext.findNearestTeammate()` |
| GB-003 | High | `src/game/engine.ts:168-246` | `SimPlayer` and `BallState` are coupled directly to Three.js `PlayerRig`, preventing pure headless simulation testing. | Phases 1–9 | Architecture decoupled in `src/game/simulation/` |
| GB-004 | Medium | `src/game/engine.ts:8316` | `handleBallControlAndTackles(_dt: number, diff)` ignores `_dt` frame timestep parameter. | Phase 3 & Phase 6 | Logged |
| GB-005 | Medium | `src/game/engine.ts` (77×), `playerAI.ts` (32×) | Gameplay outcomes rely on unseeded `Math.random()`, preventing deterministic testing and replay parity. | Phases 2–7 | Foundation fixed via `DeterministicRng` in `GameplayContext` |
| GB-006 | Medium | `src/game/engine.ts:8755-8807` | Ball ownership model couples dribbling displacement tightly to `b.owner` inside `stepBallPhysics`. | Phase 3 (`BallPhysicsSystem` / `BallControlSystem`) | Logged |
| GB-007 | Low | `vite.config.ts:22` | Vite warns that `__dirname` is unsupported under future native config loader (use `import.meta.dirname`). | Post-rebuild cleanup | Logged (non-blocking) |

## Resolved During Phase 1 Test Verification
- Fixed comment-sensitive decoupling regex in `tests/integration/engineCompatibility.test.ts`.
- Fixed `PlayerRoleGroup` literal (`'FWD'` via `getPlayerRoleGroup('ST')`) and nullable narrowing in `tests/regression/baselineChecks.test.ts`.
