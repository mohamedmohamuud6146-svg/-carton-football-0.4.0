# CARTOON FOOTBALL 0.4.0 — Manager Career Design

## Core Vision
An independent multi-season football management career mode integrated alongside the existing CARTOON FOOTBALL modes (`My Team`, `Cups`, `Packs`, `Store`, `Training`, `Multiplayer`) without overwriting existing saves or replacing `FootballEngine`.

## Save Isolation Architecture
- Legacy My Team save: `propitch_3d_save_v1` (preserved untouched)
- Legacy mini career save: `propitch_career_mode_v1` (preserved untouched)
- New Manager Career store: `propitch_manager_career_slots_v1` (`MANAGER_CAREER_SCHEMA_VERSION = 1`, up to `6` slots, corruption quarantine backup, JSON export/import, confirmed deletion)

## Key Subsystems Designed (Schema Complete)
- Manager creation (bilingual names, appearance, reputation, licenses, personality, difficulty settings, 5 starting scenarios)
- Original fictional clubs (8 seeded Tier-1 clubs in `src/data/managerCareer/clubs.ts`) — expandable to full multi-tier pyramids
- Squad hierarchy (first team / reserve / youth, condition, fitness, injuries, morale, personality, complaints, contracts)
- Tactics (9 formations, mentality, block style, approach, transitions, sliders, 11 individual instructions)
- Transfers & negotiation rounds, clauses, loans, free agents, pre-contracts
- Scouting with uncertainty (`scoutingKnowledgePct`) & youth academy
- Staff management (12 roles) & weekly training calendar (12 session types)
- Club finances, FFP cap, debt flag, board objectives, fan satisfaction, news inbox, job offers
- Competition calendar, standings, duplicate-fixture guard (`completedFixtureIds`), and multi-season history

## Match Integration Policy
- Played matches launch the **existing** `FootballEngine` (11v11) with a fixture identifier.
- Quick Sim & Tactical Sim use deterministic seeded resolution inside future `leagueSimulation.ts` (Phase 2).
- `recordFixtureResultOnce` guarantees no fixture can ever be recorded twice.
