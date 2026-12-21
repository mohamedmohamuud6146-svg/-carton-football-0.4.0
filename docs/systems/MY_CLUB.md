# System 08 — My Club & Football Economy

- **Status:** `BACKLOG`
- **Existing Baseline:** `src/components/SquadScreen.tsx`, `PacksScreen.tsx`, `StoreScreen.tsx`, `RewardsScreen.tsx`, `AdminControlApp.tsx`, `src/services/liveConfigClient.ts`, `src/services/patchLoader.ts` (preserved in 0.4.0).
- **Target Architecture:** Cards reference canonical `PlayerProfile` / `PlayerAttributes` IDs; content managed externally via Windows Studio (`electron/main.cjs --studio`) HTTP/WebSocket API without rebuilding the native executable. Zero real-money pack purchases in v1.
