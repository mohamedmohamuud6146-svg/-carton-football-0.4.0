# Cartoon Football 0.4.0 — Blender Character Production Pipeline

> **Environment Status (Verified)**: Blender, MakeHuman, AccuRIG, and `gltfpack` are **NOT installed** in this Linux build container. Python `3.11.2` IS available and all 5 scripts below have been syntax-verified via `python3 -m py_compile`. No `.blend` or `.glb` assets have been exported yet.

## Prerequisites (Local Workstation)
1. Install **Blender 3.6 LTS or 4.x** (`https://www.blender.org/download/`).
2. Optional: Install **MakeHuman** / **MB-Lab** for base mesh prototyping, then stylize proportions in Blender to match Cartoon Football's art direction.
3. Optional: **AccuRIG** for auto-rig testing against the standard 22-bone `CF_PlayerRig` hierarchy.
4. Optional: `gltfpack` or Draco compression for final mobile `.glb` optimization.

## Execution Order
```bash
# 1. Build base stylized player + 22-bone standard skeleton
blender --background --python tools/blender/create_player_base.py -- --out public/assets/players/rigs/player_base.blend

# 2. Validate skeleton hierarchy, weights, and UVs
blender --background public/assets/players/rigs/player_base.blend --python tools/blender/rig_validation.py

# 3. Export all 9 body preset GLBs sharing the standard rig
blender --background public/assets/players/rigs/player_base.blend --python tools/blender/create_player_variations.py -- --out-dir public/assets/players/models

# 4. Export football animation clips (once actions are authored/retargeted)
blender --background public/assets/players/rigs/player_base.blend --python tools/blender/animation_export.py -- --out-dir public/assets/players/animations

# 5. Batch export additional .blend files to GLB
blender --background --python tools/blender/batch_export_glb.py -- --src-dir public/assets/players/rigs --out-dir public/assets/players/models
```
