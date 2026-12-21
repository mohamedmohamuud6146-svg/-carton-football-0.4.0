# System 06 — Player Development & Personality

- **Status:** `IN_PROGRESS`
- **Completed & Verified:** Shared 10-stat `PlayerAttributes` contract (`src/types/game.ts` & `engine/football/SharedContracts.hpp`) + C++20 `engine/football/PlayerDevelopment.{hpp,cpp}` (training XP, potential cap, age decline, injury recovery, chemistry links, personality decision bias — tested in `make -C engine test`).
- **Existing Helpers:** `src/game/playerPersonality.ts`, `src/game/rules.ts` (`buildPlayerPersonality`), `src/utils/chemistry.ts`, `src/utils/playerForm.ts`.
- **Pending Scope:** Long-term growth/potential curves, age decline, injury recovery, match XP, chemistry link effects on passing/positioning, signature running/shooting/dribbling identities.
