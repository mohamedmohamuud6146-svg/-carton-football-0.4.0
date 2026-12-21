# CARTOON FOOTBALL STUDIO — Live Ops & Management Desktop App

## 1. Purpose & Launch (`npm run studio:electron` or `?admin=1`)
Dedicated management mode (`src/components/AdminControlApp.tsx`) built for game operators, tournament admins, and live-ops managers without mixing admin tools into player gameplay HUDs.

## 2. Current Live Capabilities
- **Live Config & Multipliers (`useLiveConfig.ts`):** Real-time Coin/GP multipliers, GK save cap balancing, pack discount percentages, default match weather, and maintenance notices.
- **Live Events & Gift Drops:** Create timed events, custom player/coach packs (`CustomPackConfig`), and global gift drops (`LiveGiftDrop`) pushed live to connected game clients.
- **Live Broadcast Ticker:** Push real-time bilingual announcements (`announcementAr` / `announcementEn`) directly onto active player screens.

## 3. Planned Phase 6 Desktop Studio Expansion
- Visual Players/Teams/Leagues/Stadiums database editor with schema validation (`tonyfoundation.com` JSON/PostgreSQL export).
- Tournament bracket builder, patch manifest publisher (`/public/patches/`), and live telemetry inspection dashboard.
