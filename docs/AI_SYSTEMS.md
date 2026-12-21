# AI & Tactical Systems Specification

## 1. Architectural Split
- **Production Match AI:** `src/game/playerAI.ts`, `src/game/defensiveAI.ts`, `src/game/tacticalSetup.ts`, integrated in `src/game/engine.ts`.
- **Headless Simulation AI:** `src/game/simulation/FootballAISystem.ts`, `TeamTacticsSystem.ts`, `GoalkeeperSystem.ts`.

## 2. Individual Player AI Personality (`PlayerAIPersonality`)
Every player computes personalized decision weights from attributes and `PlayingStyle`:
- `riskTaking`, `passBias`, `shootRange`, `pressTendency`, `runFrequency`, `composure`, `sweeperRadius`, `widthBias`.

## 3. Team Tactics & Drag-and-Drop Formation Editor (`SquadScreen.tsx`)
- 10 authentic 11v11 formations (`4-3-3`, `4-2-3-1`, `4-4-2`, `3-5-2`, etc.) with live **drag-and-drop pitch positioning** (`customFormationPositions`) overriding slot `(nx, nz)` coordinates in matches.
- 13 individual player instructions (`ATTACKING_FB`, `ANCHOR_MAN`, `FALSE_NINE`, `HOLE_PLAYER`, `ROAMING_FLANK`, `DESTROYER`, etc.) plus dynamic defensive line height, width, pressing intensity, and build-up sliders.

## 4. Difficulty Scaling (`BEGINNER` → `LEGEND`)
Scales AI reaction latency, pass vision horizon, pressing trigger distance, shot selection quality, and GK anticipation without unrealistic rubber-banding cheats.
