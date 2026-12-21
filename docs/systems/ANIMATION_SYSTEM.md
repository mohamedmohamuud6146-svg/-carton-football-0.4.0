# System 02 — Professional Football Animation Engine

- **Status:** `PLANNED`
- **Target Modules:** `src/game/simulation/PlayerAnimationSystem.ts` · `engine/animation/`, `engine/player/`
- **Existing Baseline:** Procedural Three.js rigs in `src/game/models.ts` + `src/game/animationSystem.ts` (preserved in 0.4.0). Blender automation scripts exist under `tools/blender/` (syntax-checked via `python3 -m py_compile`; Blender is not installed in this container, so zero `.glb` files have been generated yet).
- **Architecture Rule:** Read-only consumer of simulation state (`position`, `velocity`, `gait`, `turnType`, `kickTimer`, `slideTimer`, `diveTimer`, `animationState`, `animationPhase`) — never mutates ball or player physics.
- **Planned Scope:** Motion matching, state machine blending, foot locking/IK, root motion, procedural balance/collision reactions, height/weight/agility-differentiated locomotion, FBX/GLB clip retargeting.
