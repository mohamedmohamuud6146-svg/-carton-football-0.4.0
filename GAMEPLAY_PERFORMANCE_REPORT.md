# CARTOON FOOTBALL 0.4.0 — Gameplay Performance Report

## Measured Baselines (Executed via Vitest)

| Benchmark | Run | Total Time | Average / Frame | Budget (60 Hz) | Status |
|---|---|---:|---:|---:|---|
| Legacy 22-player 600-frame benchmark (`physicsDribblingAnimation.test.ts`) | Phase 0 (pre-change) | 234.39 ms | 0.3907 ms | 16.67 ms | PASS (2.3% budget) |
| Legacy 22-player 600-frame benchmark (`physicsDribblingAnimation.test.ts`) | Phase 1 (post-change) | 323.34 ms | 0.5389 ms | 16.67 ms | PASS (3.2% budget) |
| Full test suite (`10` files / `71` tests) | Phase 0 | 2.70 s | — | — | PASS |
| Full test suite (`13` files / `81` tests) | Phase 1 | 2.94 s | — | — | PASS |

## Phase 1 Simulation Coordinator Notes
- Per-system timing instrumentation (`SystemTimingMetric`) is built directly into `SimulationCoordinator.stepFixed()` and `getLastMetrics()` so every upcoming phase (Phases 2–8) can measure exact CPU cost per subsystem per tick.
- `GameplayContext` maintains a `Map<string, PlayerSimulationState>` for O(1) player lookups instead of repeated array scans.
- `SimulationClock` enforces `maxFrameDt = 0.05s` and `maxStepsPerFrame = 8` to prevent frame-stall spirals.
