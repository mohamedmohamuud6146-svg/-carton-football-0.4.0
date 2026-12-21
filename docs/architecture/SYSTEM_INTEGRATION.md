# System Integration & Shared Data Contracts

Single-source-of-truth contract mapping connecting the 10 professional systems across TypeScript (`src/game/simulation/`, `src/types/`) and Native C++20 (`engine/football/SharedContracts.hpp`).

## Mandatory Cross-System Links
1. **Player Attributes → AI & Locomotion:** `PlayerAttributes` (`pac, acc, sho, pas, dri, def, phy, sta, cur, pos`) drives `PlayerMovementSystem`, `PassingSystem`, `ShootingSystem`, and future `football_ai/` decisions directly.
2. **Tactical AI → Off-ball Movement:** `TeamTacticalState` (`style, mentality, defensiveLineX, pressingIntensity, widthFactor, compactnessFactor, offsideTrapActive`) feeds player home anchors and pressing triggers.
3. **Simulation State → Animation:** `PlayerAnimationSystem` strictly reads position, velocity, gait, kick/slide/dive timers, and ball touch events without mutating physics state.
4. **Physics → Touches & Shots:** Fixed 60 Hz aerodynamics (`BallPhysicsSystem` / `engine/ball/BallPhysics.cpp`) match ballistic launch solvers (`solveBallisticVerticalVelocity`, `computeMagnusCurlLaunchOffset`).
5. **Dribbling & Skills → Defender Counterplay:** Skill moves consume stamina, apply velocity impulses, and check defender angle/distance rather than teleporting the ball.
6. **Training → Growth → Gameplay:** Career/My Club progression updates the player's shared `PlayerAttributes`, immediately affecting match simulation.
7. **Personality → Decisions:** Role personality modifiers weight pass risk, shot selection, pressing commitment, and leadership composure.
8. **Match Events → Crowd & Audio:** Typed `GameplayEvent` (`GOAL_SCORED`, `SHOT_EXECUTED`, `PASS_EXECUTED`, `POSSESSION_CHANGED`, `FOUL_CALLED`) triggers crowd reactions, commentary, and audio cues without coupling logic to UI.
9. **My Club → Core Player Database:** Cards reference canonical player IDs and attributes rather than duplicating divergent gameplay stats.
10. **Online Sync → Deterministic Rules:** Both TS and C++20 share Mulberry32 `DeterministicRng` and `kFixedSimDt = 1/60s` so authoritative servers replay identical ticks.
11. **Match Analysis → Real Events:** Heat maps, pass maps, shot maps, ratings, and replay timelines consume emitted `GameplayEvent` streams and sampled world snapshots.
12. **Career Mode → Isolated Versioned Saves:** Uses dedicated `propitch_manager_career_slots_v1` storage (TS) and future platform data path (`cf::platform::GetDefaultUserDataPath()`) without colliding with legacy `propitch_3d_save_v1`.

## Parity Matrix
| Contract | TypeScript | C++20 | Parity Status |
|---|---|---|---|
| `kFixedSimDt` | `1 / 60` (`src/game/simulation/types.ts`) | `1.0 / 60.0` (`engine/core/Types.hpp`) | `COMPLETED` |
| `DeterministicRng` (Mulberry32) | `src/game/simulation/SimulationRng.ts` | `engine/core/DeterministicRng.cpp` | `COMPLETED` |
| `PlayerAttributes` (10 stats) | `PlayerProfile.attrs` | `cf::football::PlayerAttributes` | `COMPLETED` |
| `PitchSpec` (`124x80`) | `PITCH_PRESETS['11v11']` | `cf::football::PitchSpec` | `COMPLETED` |
| Atomic `TransitionPossession` | `GameplayContext` | `SimulationWorld` | `COMPLETED` |
| Free-ball aerodynamics & swept goal | `BallPhysicsSystem.ts` | `engine/ball/BallPhysics.cpp` | `COMPLETED` |
