# CARTOON FOOTBALL 0.4.0 — Football Animation Catalog

All clip IDs below are wired into `tools/blender/animation_export.py` (`CANONICAL_CLIPS`) and await Blender authoring/retargeting and runtime `AnimationMixer` integration in Phase 9.

Statuses: `BACKLOG` | `PLANNED` | `IN_PROGRESS` | `TESTING` | `COMPLETED`

| Category | Clips Defined | Status | Runtime Fallback |
|---|---|---|---|
| Locomotion | `loco_idle`, `loco_walk`, `loco_jog`, `loco_run`, `loco_sprint`, `loco_jockey`, `turn_90_l`, `turn_90_r`, `turn_180` | `PLANNED` | Procedural `animationSystem.ts` |
| Ball Control | `dribble_close`, `dribble_sprint` | `PLANNED` | Procedural `animationSystem.ts` |
| Passing | `pass_short`, `pass_long`, `pass_cross` | `PLANNED` | Procedural `animationSystem.ts` |
| Shooting | `shot_normal`, `shot_power`, `shot_finesse`, `shot_chip`, `shot_volley`, `shot_header` | `PLANNED` | Procedural `animationSystem.ts` |
| Skills | `skill_double_touch`, `skill_step_over`, `skill_roulette`, `skill_elastico` | `PLANNED` | Procedural `animationSystem.ts` |
| Defending | `def_standing_tackle`, `def_sliding_tackle`, `def_shoulder_challenge` | `PLANNED` | Procedural `animationSystem.ts` |
| Goalkeeper | `gk_stance`, `gk_dive_low_l`, `gk_dive_low_r`, `gk_dive_high_l`, `gk_dive_high_r`, `gk_catch`, `gk_punch` | `PLANNED` | Procedural `animationSystem.ts` |
| Celebrations | `celeb_knee_slide`, `celeb_fist_pump` | `PLANNED` | Procedural `animationSystem.ts` |
| Manager Touchline | Bench / instructions / press gestures | `BACKLOG` | Not yet modeled |
