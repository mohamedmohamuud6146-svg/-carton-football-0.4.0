# CARTOON FOOTBALL 0.4.0 — Manager Career Data Schema

## Storage Key & Versioning
- **Storage Key**: `propitch_manager_career_slots_v1`
- **Schema Version**: `1` (`MANAGER_CAREER_SCHEMA_VERSION`)
- **Max Slots**: `6` (`MAX_CAREER_SLOTS`)
- **Envelope**: `ManagerCareerStoreEnvelope`
  - `schemaVersion: number`
  - `slots: Record<string, ManagerCareerRecord>`
  - `corruptedBackups: Array<{ timestamp, rawSnippet, reason }>` (max 5 retained)

## Isolation Guarantees
- Does **not** read, modify, or delete `propitch_3d_save_v1` (My Team / Packs / Store).
- Does **not** read, modify, or delete `propitch_career_mode_v1` (existing mini career mode).

## Core Record Structure (`src/types/managerCareer.ts`)
- `manager`: `ManagerProfile` (bilingual name, nationality, appearance, reputation, experience, license, identity, personality, 10 attributes, contract)
- `clubs[]`: `CareerClub` (finances, FFP limit, debt policy, facilities, stadium, kit colors, rivalries, ambition)
- `competitions[]`: `CareerCompetition` (standings rows, promotion/relegation spots)
- `players[]`: `CareerPlayer` (condition, personality, contract, clauses, loans, unit, role, body build preset, season stats, scoutingKnowledgePct, optional `modelAssetId`)
- `fixtures[]`: `CareerFixture` + `completedFixtureIds[]` (duplicate result guard)
- `negotiations[]`: `TransferNegotiation` (type, status, fee, wage, installments, agent fee, signing bonus, sell-on %, release clause, round)
- `scoutingAssignments[]`, `shortlistPlayerIds[]`, `staff[]`, `weeklyTraining[]`
- `activeTactics` & `savedTactics[]`: `CareerTacticalPreset` (9 formations, team sliders, 11 individual instructions)
- `objectives[]`, `newsInbox[]`, `jobOffers[]`, `history[]`, `trophies[]`, `careerStats`
