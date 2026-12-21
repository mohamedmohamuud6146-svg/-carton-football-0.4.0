# CARTOON FOOTBALL 0.4.0 — Gameplay Baseline (Phase 0)

## Runtime & Stack Verified
- **Framework**: React 19 + TypeScript + Three.js (`^0.187.0`) + Vite (`^8.3.0`)
- **Test Runner**: Vitest (`^5.1.2`)
- **Server**: Express + WebSocket (`tsx server.ts`) on port `3000`
- **Simulation Timestep**: Fixed `1/60s` (`private readonly fixedDt = 1 / 60;` in `src/game/engine.ts:652`)

## Source File Inventory (Line Counts)
| File | Lines | Role |
|---|---:|---|
| `src/game/engine.ts` | 10,330 | Monolithic gameplay, physics, AI, camera, HUD snapshot & Three.js render engine |
| `src/game/models.ts` | 1,913 | Procedural player & stadium 3D rigs |
| `src/game/textures.ts` | 1,179 | Procedural canvas textures |
| `src/game/animationSystem.ts` | 1,163 | Procedural skeletal animation poses |
| `src/game/sound.ts` | 854 | Procedural Web Audio SFX |
| `src/types/game.ts` | 796 | Shared game types, pitch presets, ball constants |
| `src/game/dribblingEngine.ts` | 746 | Dribbling & 26+ skill move definitions/solvers |
| `src/game/commentary.ts` | 719 | Arabic commentary trigger engine |
| `src/game/playerAI.ts` | 650 | Individual AI brains & role decision tree |
| `src/game/defensiveAI.ts` | 620 | Defensive line planning |
| `src/game/aerialAndContact.ts` | 605 | Aerial duel & contact solvers |
| `src/game/playerPersonality.ts` | 565 | Player personality traits |
| `src/game/arcadeSystems.ts` | 559 | Arcade match effects |
| `src/game/physicsAdapter.ts` | 542 | Physics adapter helpers |
| `src/game/movementPhysics.ts` | 394 | Biomechanical locomotion solver |
| `src/game/tacticsSystem.ts` | 224 | Tactical team setups |
| `src/game/rules.ts` | 121 | Personality builder & Law 11 offside evaluator |
| `src/components/GameCanvas.tsx` | 50 | `FootballEngine` React mount boundary |
| `src/components/MatchHUD.tsx` | 2,227 | In-match controls & broadcast HUD |
| `src/hooks/useGamepad.ts` | 181 | Hardware gamepad polling |
| `src/hooks/useRemoteMobilePads.ts` | 270 | Wireless mobile gamepad WebSocket input |

## Preserved Public Contract (`GameCanvas.tsx` → `FootballEngine`)
- `new FootballEngine(el, save, onSnapshot, onMatchFinish)`
- `engine.updateSave(save)`
- `engine.dispose()`
- All existing screens, HUD, stadium, player rigs, teams, kits, rules, training, LAN multiplayer, and saves remain untouched during Phases 0 & 1.

## Baseline Non-Determinism (`Math.random()` Audit)
- `src/game/engine.ts`: **77** calls
- `src/game/playerAI.ts`: **32** calls
- `src/game/models.ts`: **20** calls
- `src/game/textures.ts`: **19** calls
- `src/game/stadiumEntrances.ts`: **13** calls
- `src/game/sound.ts`: **4** calls
- `src/game/dribblingEngine.ts`: **2** calls
- `src/game/careerEngine.ts`: **1** call
- `src/game/commentary.ts`: **1** call

## Baseline Verification (Pre-Rebuild)
- `npm run lint` (`tsc --noEmit`): **PASS**
- `npm run build` (`vite build`): **PASS**
- `npm test` (`vitest run`): **10/10 test files, 71/71 tests PASS** (2.70s)
- Existing 22-player 600-frame benchmark (`physicsDribblingAnimation.test.ts`): `total=234.39ms avgFrame=0.3907ms`
