# CARTOON FOOTBALL 0.4.0 — Manager Career System Registry

Statuses: `BACKLOG` | `PLANNED` | `IN_PROGRESS` | `TESTING` | `COMPLETED`

| Feature / System | Phase | Status | Source Files | Dependencies | Test Coverage | Known Limitations |
|---|---|---|---|---|---|---|
| Existing Project & Tool Audit | Phase 1 | `COMPLETED` | `GAMEPLAY_BASELINE.md`, `PLAYER_CHARACTER_PIPELINE.md` | None | Verified via CLI | Blender/MakeHuman/AccuRIG unavailable in container |
| Career Data Schema & Types | Phase 1 | `COMPLETED` | `src/types/managerCareer.ts` | `src/types/game.ts` | `tests/managerCareer/storageAndSchema.test.ts` | None |
| Seed Clubs, Config & Competitions | Phase 1 | `COMPLETED` | `src/data/managerCareer/clubs.ts`, `careerConfig.ts`, `competitions.ts` | `managerCareer.ts` | `storageAndSchema.test.ts` | 8 fictional Tier-1 clubs seeded; expand in Phase 2/7 |
| Multi-Slot Versioned Save Storage | Phase 1 | `COMPLETED` | `src/services/managerCareer/careerStorage.ts` | `managerCareer.ts` | `storageAndSchema.test.ts` (5 tests PASS) | localStorage only (browser) |
| Duplicate Fixture Result Guard | Phase 1 | `COMPLETED` | `src/services/managerCareer/careerStorage.ts` | `managerCareer.ts` | `storageAndSchema.test.ts` | Wired to UI in Phase 2 |
| Career Creation & Setup UI | Phase 2 | `PLANNED` | `src/components/managerCareer/ManagerCareerSetup.tsx` (pending) | `careerService.ts` | None yet | Pending Phase 2 |
| Club Selection & Dashboard UI | Phase 2 | `PLANNED` | `ManagerCareerHome.tsx`, `ManagerCareerDashboard.tsx` (pending) | `careerStorage.ts` | None yet | Pending Phase 2 |
| Calendar & Deterministic League Sim | Phase 2 | `PLANNED` | `calendarService.ts`, `leagueSimulation.ts` (pending) | `DeterministicRng` | None yet | Pending Phase 2 |
| Squad, Formations & Engine Matchday Hook | Phase 3 | `PLANNED` | `ManagerCareerSquad.tsx`, `ManagerCareerTactics.tsx`, `ManagerCareerMatchday.tsx` | `FootballEngine` | None yet | Pending Phase 3 |
| Transfer Market & Negotiations | Phase 4 | `PLANNED` | `transferService.ts`, `ManagerCareerTransfers.tsx` | `financeService.ts` | None yet | Pending Phase 4 |
| Scouting System | Phase 4 | `PLANNED` | `scoutingService.ts`, `ManagerCareerScouting.tsx` | `careerStorage.ts` | None yet | Pending Phase 4 |
| Training, Fitness & Youth Academy | Phase 5 | `PLANNED` | `trainingService.ts`, `youthProfiles.ts`, `ManagerCareerTraining.tsx`, `ManagerCareerAcademy.tsx` | `staff` | None yet | Pending Phase 5 |
| Staff, Finances, Board & Press | Phase 6 | `PLANNED` | `financeService.ts`, `boardService.ts`, respective UI views | `careerStorage.ts` | None yet | Pending Phase 6 |
| Season End, Promotion/Relegation & Jobs | Phase 7 | `PLANNED` | `seasonService.ts`, `ManagerCareerHistory.tsx` | `leagueSimulation.ts` | None yet | Pending Phase 7 |
| Blender Character & Rig Pipeline Scripts | Phase 8 | `COMPLETED` | `tools/blender/*.py`, `tools/blender/README.md` | Local Blender 3.6+/4.x | `python3 -m py_compile` PASS | `.glb` export pending local Blender run |
| Three.js GLTFLoader Runtime Integration | Phase 9 | `BACKLOG` | `src/game/models.ts`, `src/game/engine.ts` | Exported `.glb` assets | None yet | Awaits Phase 8 GLB assets |
| Full Regression & Release Candidate | Phase 10 | `BACKLOG` | All test suites | Phases 1–9 | None yet | Pending earlier phases |
