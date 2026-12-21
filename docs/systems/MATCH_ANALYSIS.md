# System 10 — Match Analysis & Cinematic Replay

- **Status:** `BACKLOG`
- **Completed Foundation:** Typed `GameplayEvent` streams in both TS (`GameplayContext`) and C++20 (`engine/football/SimulationWorld` via thread-safe `EventBus`).
- **Target Architecture (`engine/replay/`, Phase 13):** Fixed-rate non-intrusive frame ring buffer, goal replay extractor, slow-motion & free/cinematic cameras, timeline scrubbing, real-event-derived heat maps, passing/shooting maps, defensive analysis, player ratings, and post-match review.
