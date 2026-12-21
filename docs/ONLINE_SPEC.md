# Online Football World & Server Specification

## 1. Current Live Implementation (`server.ts`, `friendMatchClient.ts`)
- **HTTP + WebSocket Server (`server.ts`):** Express serves SPA + API routes on port 3000 with an attached WebSocket hub (`ws`) supporting:
  - Room creation/joining via short room codes (`OnlineRoomInfo`) + public room discovery.
  - Real-time match input relay (`RemoteGuestInput`) and host state synchronization (`homeScore`, `awayScore`, `clockSeconds`, `phase`).
  - Live match emotes (`OnlineEmoteEvent`) and ping latency measurement (`onlinePingMs`).
  - Wireless Mobile Gamepad pairing (`useRemoteMobilePads.ts` + QR code pairing for P1/P2 mobile controllers).
- **Cloud Profiles & Leaderboards (`src/firebase.ts`, `cloudSync.ts`, `LeaderboardModal.tsx`):** Google Sign-In cloud save sync and match result reporting.

## 2. Planned PC Authoritative & PostgreSQL Expansion (Phase 7)
- Migrate room persistence, seasonal ELO ratings, match history, and club accounts to **Node.js + PostgreSQL** (`docs/MASTER_ARCHITECTURE.md`), upgrading WebSocket rooms to server-authoritative fixed-step verification using `src/game/simulation/`.
- Add anti-cheat input rate limiting, disconnect forfeit/grace timers, and spectator broadcast support.
