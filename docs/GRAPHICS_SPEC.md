# Graphics & Adaptive Ultra Specification

## 1. Philosophy: Adaptive Ultra ("أعلى جودة متاحة حسب قدرات الجهاز")
"Ultra" never forces unplayable 4K shadow cascades on entry-level GPUs. Hardware capabilities (`useDeviceProfile.ts` + WebGL renderer string + CPU cores + RAM) combine with live `PcPerformanceMonitor` telemetry to balance sharpness, lighting, and frame pacing.

## 2. PC Graphics Profiles (`src/platform/pcConfig.ts`)
| Profile | Engine Tier | PixelRatio Ceiling | Shadows | Grass Tufts | Anisotropy | Particle Scale | Target FPS |
|---|---|---|---|---|---|---|---|
| **LOW** | `SMOOTH` | `0.90x` | Off | Off | `2x` | `0.55x` | 60 |
| **MEDIUM** | `BALANCED` | `1.15x` | PCF Hard | On | `4x` | `0.85x` | 60 |
| **HIGH** | `BALANCED` | `1.50x` | PCF Soft | On | `6x` | `1.00x` | 120 |
| **ULTRA** | `ULTRA` | `2.00x` | PCF Soft | On | `8x` | `1.25x` | 144 |

## 3. Dynamic Resolution & Software GL Protection
- `DynamicFpsGovernor` scales WebGL pixel ratio smoothly between `0.78x` and the profile ceiling using exponential moving average FPS (`<44 FPS` scales down; `>56 FPS` scales up) when `pc.dynamicResolution` is enabled.
- Software renderers (`SwiftShader`, `llvmpipe`) automatically lock to `SMOOTH` (`1.0x`, fence-synced pacing) to avoid browser freezes.

## 4. Camera Suite
10 live switchable camera presets (`FIRST_PERSON`, `BROADCAST`, `PES_WIDE`, `WIDE`, `DYNAMIC`, `CLOSE`, `TACTICAL`, `GOAL_NET`, `END_TO_END`, `STADIUM_HIGH`) with dynamic shot-power FOV punch and goal-impact shake.

## 5. Planned Phase 3 Graphics Upgrade (Incremental)
- Introduce `IRendererAdapter` decoupling `FootballEngine` simulation from WebGL primitives so Babylon.js PBR stadium shaders, volumetric floodlight shafts, bloom/ACES post-processing, and cloth goal-net simulation can be enabled progressively behind a runtime toggle.
