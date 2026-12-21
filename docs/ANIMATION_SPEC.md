# Animation Engine Specification

## 1. Live Procedural + Clip-Driven State Machine (`src/game/animationSystem.ts` & `animationLibrary.ts`)
Over **90 active gameplay, goalkeeper, referee, and reaction states**, all dynamically driven by live match events, speed, turn rate, ball contact surface, and player posture:
- **Locomotion:** `IDLE`, `WALK`, `JOG`, `RUN_FAST`, `SPRINT`, `SHARP_TURN`, `SIDE_STEP`, `BACKPEDAL`, `STUMBLE_RECOVER`.
- **Dribbling & Touch:** `DRIB_CLOSE`, `DRIB_NORMAL`, `DRIB_SPRINT`, `DRIB_LONG_TOUCH`, `DRIB_SHIELD`, `TOUCH_INSIDE`, `TOUCH_OUTSIDE`, `TOUCH_TRAP_HIGH`, `TOUCH_TRAP_BOUNCE`.
- **16+ Skill Moves:** Step Over, Double Step Over, Body Feint, Ball Roll, Drag Back, Roulette, La Croqueta, Elastico, Reverse Elastico, Nutmeg, Heel-to-Heel, Fake Shot, Fake Pass, Stop & Go, V-Cut, L-Cut, McGeady Spin, Rainbow Flick.
- **Shooting & Passing:** Normal, Finesse, Trivela, Power Shot, Half Volley, Sliding Shot, Scissor Kick, Bicycle Kick, Header, Diving Header, Short/Long/Through/Backheel/Chip Pass.
- **Goalkeeper & Referee:** Dive High/Low Left/Right, Tip Over Bar, Parry, Cross Claim, 1v1 Spread, Goal Kick, Get Up, Rebound Recovery, Referee Whistle/Card/Goal/Offside/Linesman Flag.

## 2. Physics Coupling & Retargeting
- **Root Motion & Foot Planting:** `computeRootMotionDelta()` and `computeFootPlantingLocks()` prevent foot sliding.
- **glTF 2.0 Retargeting (`animationLibrary.ts`):** `buildThreeAnimationClip()` and `importAndRetargetGLTFAnimations()` cleanly map procedural clips or external `.glb/.gltf` character animations onto the articulated skeleton.
