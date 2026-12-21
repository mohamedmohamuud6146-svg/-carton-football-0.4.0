# System 04 — Advanced Football Physics

- **Status:** `IN_PROGRESS`
- **Completed & Verified:**
  - **TypeScript (`src/game/simulation/`):** `BallPhysicsSystem.ts`, `BallContactSystem.ts`, `BallControlSystem.ts`, `PassingSystem.ts`, `ShootingSystem.ts` — verified via Vitest (`17/17 files, 101/101 tests PASS`).
  - **Native C++20 (`engine/ball/BallPhysics.cpp`):** Gravity, quadratic drag, 3D Magnus curve, topspin/backspin dip, knuckle wobble, weather turf bounce/rolling friction (Day/Rain/Snow), swept segment-vs-circle goalpost & crossbar elastic rebound, swept anti-tunneling goal-plane crossing (`GoalScored` event), and goal-net interior damping — verified via GCC 12.2.0 (`10/10 tests PASS`).
- **Pending:** Native `engine/physics/` Jolt Physics rigid-body adapter (player capsules, shoulder challenges, net mesh springs) awaiting Jolt SDK + CMake host.
