# Manager Career & Club Economy Specification

## 1. Multi-Slot Manager Career (`src/services/managerCareer/` & `ManagerCareerScreen.tsx`)
- Supports multiple isolated career save slots with real-time desktop atomic backup (`backupSaveToDesktop`).
- **Season Simulation:** Full league tables, round-by-round fixture calendars, opponent AI strength simulation (`leagueSimulator.ts`), financial wage/transfer budget tracking, transfer market negotiations, and seamless **Play in 3D** vs **Quick Sim** fixture resolution (`applyPlayedFixtureToCareer`).
- **Squad Management (`SquadScreen.tsx`):** Drag-and-drop tactical pitch positioning, captain/set-piece takers (`cornerTakerId`, `freeKickTakerId`, `penaltyTakerId`), chemistry rating, and player level progression.

## 2. My Club, Packs & Economy (`src/utils/storage.ts`, `PacksScreen.tsx`, `StoreScreen.tsx`)
- Dual currency (`Coins` + `GP`), 50,500+ global player pool (`megaCatalog.ts`) blended with curated superstars (`players.ts`).
- **Atomic Pack Opening (`openPackAtomic`):** Duplicate refund logic, guaranteed 12-pack pity counter (`PACK_PITY_THRESHOLD`), coach signing packs (`openCoachPackAtomic`), and 7-day escalating daily login streaks (`claimDailyReward`).
