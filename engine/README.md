# CARTOON FOOTBALL — Native C++20 Engine (`engine/`)

Modular C++20 engine architecture designed to share gameplay, physics, AI, animation, and career contracts across **Windows** and **Android** while keeping the existing **0.4.0 TypeScript / Three.js** runtime intact during staged migration.

## Implemented Foundation (Phase 2 — Verified with GCC 12.2.0 `-std=c++20`)
- `core/` — Math types (`Vec3`), Mulberry32 `DeterministicRng`, 60 Hz `FixedClock`, typed `EventBus`, `MemoryPool`, multi-threaded `JobSystem`, structured `Log`.
- `platform/` — Cross-platform OS/arch detection (Windows / Android / Linux), monotonic high-resolution clock, CPU core count, storage root paths.
- `football/` — Shared Data Contracts (`PlayerAttributes`, `PlayerProfile`, `PlayerSimState`, `BallSimState`, `PitchSpec`, `TeamTacticalState`, `GameplayEvent`) and `SimulationWorld` with O(1) lookup and atomic possession transitions.
- `ball/` — Independent unattached ball aerodynamics (gravity, quadratic drag, 3D Magnus curve, topspin/backspin dip, knuckle wobble, weather turf friction/bounce, elastic goalpost/crossbar rebounds, swept anti-tunneling goal-plane detection, net damping).
- `testing/` — Standalone C++20 test harness and unit/integration test suite.

## Planned Modules (Architecture Reserved — No Empty Stubs)
`graphics/`, `rendering/`, `physics/`, `animation/`, `audio/`, `player/`, `football_ai/`, `tactical_ai/`, `goalkeeper/`, `gameplay/`, `camera/`, `input/`, `network/`, `replay/`, `scene/`, `assets/`, `terrain/`, `stadium/`, `crowd/`, `ui/`, `performance/`, `debug/`.

## Build & Run Tests
### Linux (Make + GCC 12+)
```bash
make -C engine test
```

### Windows (CMake + Visual Studio Build Tools 2022)
```powershell
cmake -S engine -B engine/build -G "Visual Studio 17 2022" -A x64
cmake --build engine/build --config Release
ctest --test-dir engine/build -C Release --output-on-failure
```

### Android (CMake + Android NDK)
```bash
cmake -S engine -B engine/build-android \
  -DCMAKE_TOOLCHAIN_FILE=$ANDROID_NDK_HOME/build/cmake/android.toolchain.cmake \
  -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-26 \
  -DCF_BUILD_TESTS=OFF
cmake --build engine/build-android --config Release
```
