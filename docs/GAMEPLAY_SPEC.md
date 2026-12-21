# Gameplay Specification — Hybrid PES + EA FC Quality

## 1. Design Philosophy
Hybrid gameplay uniting **PES / eFootball** deliberate ball weight, first-touch inertia, and manual tactical space control with **EA FC** snappy responsiveness, skill chains, and clear stat differentiation.

## 2. Core Gameplay Subsystems (`src/game/` & `src/game/simulation/`)
1. **Movement & Stamina (`PlayerMovementSystem.ts`, `dribblingEngine.ts`):**
   - Momentum-based acceleration/deceleration, body turn lean, sprint-speed curves scaled by `PAC`/`ACC`, and authentic stamina drain separating high-`STA` athletes from fatigued late-match legs.
2. **First Touch & Ball Control (`BallControlSystem.ts`, `BallContactSystem.ts`):**
   - High/bouncing ball trapping, directional first-touch knock-ons, close-control shielding (`KeyG` / `LT`), and foot-to-ball contact physics.
3. **Passing & Crossing (`PassingSystem.ts`):**
   - `MANUAL` / `BALANCED` / `ASSISTED` directional pass assist, weighted through-balls into stride, driven ground passes, and whipped/lofted crosses.
4. **Shooting System (`ShootingSystem.ts`, `engine.ts`):**
   - Power-charged shots with body-alignment penalty when back-to-goal, Finesse curl, Low Driven, Chip/Lob, Power Shot, Acrobatic Volleys/Bicycle Kicks, and **Blitz Curler** steep topspin dip.
5. **Defending & Goalkeeping (`CollisionTackleSystem.ts`, `GoalkeeperSystem.ts`):**
   - Match-up contain ring, shoulder challenges, standing pokes, sliding tackles with foul/card evaluation, offside trap, and shot-angle bisecting GK AI + manual GK rush (`KeyY`).
6. **Set Pieces & Match Rules (`rules.ts`, `engine.ts`):**
   - Free kicks (wall, curl/elevation control, direct aim), corners, penalties (Panenka/power/corner), throw-ins, Law 7 stoppage time, and live VAR offside/goal margin checks.
