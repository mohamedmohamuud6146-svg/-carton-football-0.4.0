# Performance Budget — Windows PC Edition

## 1. Target Frame Time Budgets
| Tier | Target FPS | Mean Frame Time Budget | p95 Frame Time Budget | Simulation Step |
|---|---|---|---|---|
| **Competitive / High Refresh** | 120–144 FPS | `<= 6.9–8.3 ms` | `<= 10.5 ms` | Fixed `16.67 ms` (60Hz decoupled) |
| **Standard Desktop** | 60 FPS | `<= 12.0 ms` | `<= 16.5 ms` | Fixed `16.67 ms` |
| **Entry / Integrated GPU** | 60 FPS (Low/Dynamic) | `<= 14.5 ms` | `<= 22.0 ms` | Fixed `16.67 ms` |

## 2. Sub-System CPU & Memory Budgets (Per Frame)
- **Simulation & AI (`stepSimulation`):** `<= 2.5 ms` (zero per-tick large object allocations in hot loops; pre-allocated scratch vectors).
- **Animation & Procedural Rigs:** `<= 2.0 ms` (distance-culled bone updates when off-screen).
- **WebGL Render Pass:** `<= 8.0 ms` on mid-range desktop GPUs (`GTX 1650` / `RX 580` equivalent).
- **React HUD Snapshot Rate:** Throttled to `~9 Hz` (`0.11s` interval in `engine.ts`) so React reconciler never bottlenecks 60–144Hz rendering.
- **JS Heap Ceiling:** `< 450 MB` active during a full 11v11 stadium match; pooled burst particles & circular 150-frame replay buffer.

## 3. Automatic Protection (`PcPerformanceMonitor`)
- Tracks a rolling 120-frame window (`avgFrameTimeMs`, `p95FrameTimeMs`, `droppedFrames`, `heapMb`).
- Surfaces live telemetry directly in `SettingsModal` and `MatchHUD`.
- `recommendAdaptiveProfile()` flags profile step-down when sustained `p95` exceeds `24.5 ms` (60 FPS) or `12.5 ms` (120+ FPS).
