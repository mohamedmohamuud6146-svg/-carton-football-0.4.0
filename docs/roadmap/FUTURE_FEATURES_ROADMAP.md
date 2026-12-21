# CARTOON FOOTBALL — Future Features & Engine Roadmap

Status Legend: `BACKLOG` · `PLANNED` · `IN_PROGRESS` · `TESTING` · `COMPLETED`

## 10 Major Professional Game Systems
| # | System | Doc | Current Status | Notes |
|---|---|---|---|---|
| 01 | Advanced Tactical Football AI | `docs/systems/TACTICAL_AI.md` | `PLANNED` | Legacy `playerAI.ts` & `defensiveAI.ts` active; headless `TeamTacticsSystem` & `FootballAISystem` scheduled for TS Phase 7 & C++ Phase 7 |
| 02 | Professional Football Animation Engine | `docs/systems/ANIMATION_SYSTEM.md` | `PLANNED` | Procedural rigs preserved; Blender Python scripts ready; `PlayerAnimationSystem` TS Phase 8 & C++ Phase 5 |
| 03 | Advanced Dribbling & Skills | `docs/systems/DRIBBLING_SYSTEM.md` | `IN_PROGRESS` | Pure `dribblingEngine.ts` helpers + Phase 3 unattached dribble control done; Phase 5 `DribblingSkillSystem` next |
| 04 | Advanced Football Physics | `docs/systems/FOOTBALL_PHYSICS.md` | `IN_PROGRESS` | TS Phases 3–4 + C++20 `engine/ball/BallPhysics.cpp` verified (10/10); Jolt Physics rigid-body layer planned |
| 05 | Complete Football Manager Career | `docs/systems/CAREER_MANAGER.md` | `IN_PROGRESS` | Phase 1 schema, fictional clubs/competitions & multi-slot isolated storage tested; UI/sim dashboards next |
| 06 | Player Development & Personality | `docs/systems/PLAYER_DEVELOPMENT.md` | `PLANNED` | Shared 10-stat contracts in TS & C++20 done; personality/chemistry/growth curves pending Phase 6 |
| 07 | Stadium, Crowd & Atmosphere | `docs/systems/STADIUM_CROWD.md` | `BACKLOG` | Existing 3D stadium & weather lighting preserved; native C++ instanced crowd/terrain in Phase 10 |
| 08 | My Club & Football Economy | `docs/systems/MY_CLUB.md` | `BACKLOG` | Existing packs/cards/store preserved; Windows Studio API live-ops pipeline planned |
| 09 | Online Football World | `docs/systems/ONLINE_WORLD.md` | `BACKLOG` | Existing Express/WebSocket rooms & `friendMatchClient.ts` preserved; authoritative server planned |
| 10 | Match Analysis & Cinematic Replay | `docs/systems/MATCH_ANALYSIS.md` | `BACKLOG` | Typed `GameplayEvent` stream established in both TS & C++20; replay ring buffer & heat maps planned |

## Immediate Next Milestones
1. **TS Gameplay Rebuild Phase 5:** `DribblingSkillSystem.ts` (skill moves, stamina cost, cancel, cooldown, defender counterplay).
2. **TS Gameplay Rebuild Phase 6:** `CollisionTackleSystem.ts` (player separation, standing/sliding tackles, fouls, cards).
3. **C++20 Phase 2→4 Bridge:** Port `PlayerMovementSystem`, `PassingSystem`, `ShootingSystem`, and `CollisionTackleSystem` into `engine/player/` and `engine/gameplay/` (tested via `make -C engine test`).
4. **Local Host CMake Validation:** Run `cmake -S engine -B engine/build` on Windows MSVC and Android NDK once toolchain is available.
