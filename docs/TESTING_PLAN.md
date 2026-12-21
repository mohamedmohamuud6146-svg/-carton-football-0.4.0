# Testing & Quality Assurance Pipeline

## 1. Mandatory 5-Stage Verification Pipeline
Every phase change must pass these gates before acceptance:
1. **Static Analysis & Types:** `npm run lint` (`tsc --noEmit`) — zero TypeScript errors.
2. **Unit Tests (Vitest):** Pure math, physics, AI decisions, PC config/calibration/telemetry, and career economy logic.
3. **Simulation & Integration Tests (Vitest):** Multi-minute simulation ticks verifying offside, goal/corner/throw-in state transitions, stamina bounds, and save persistence.
4. **Production Build Verification:** `npm run build` (`vite build`) succeeds with zero unresolved imports or asset errors.
5. **E2E Desktop & Browser Flows (Playwright target in Phase 8):** Keyboard, gamepad, display settings, Career save persistence, and online room handshake.

## 2. Current Automated Test Suites
- `tests/unit/pcFoundation.test.ts` — PC graphics presets, stick calibration curves, controller brand detection, keyboard presets, frame-time telemetry (`p95`, auto-downgrade), session crash recovery markers.
- `src/__tests__/advancedAnimationExpansion.test.ts` — 90+ animation states, foot locking, root motion, glTF clip builder & retargeting.
- `src/__tests__/ballPhysics.test.ts` & `src/__tests__/physicsAndRules.test.ts` — Magnus spin, bounce restitution, wet/snow pitch physics, FIFA rules.
- `src/__tests__/dribblingEngine.test.ts` & `src/__tests__/tacticalAi.test.ts` — Dribbling inertia, skill cooldowns, tactical AI line heights.
- `tests/managerCareer/` — Career fixtures, standings, transfers, and multi-slot persistence.

## 3. Commands
```bash
npm run lint        # TypeScript check
npm test            # Run all Vitest suites
npm run build       # Production client bundle
```
