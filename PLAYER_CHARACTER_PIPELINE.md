# CARTOON FOOTBALL 0.4.0 — 3D Player Character Pipeline

## Container Tool Audit (Actually Executed)
| Tool | Status | Details |
|---|---|---|
| `blender` | **NOT FOUND** | Cannot generate `.blend` or `.glb` meshes inside this container |
| `python3` | **FOUND** | `/usr/bin/python3` — Python `3.11.2` (used for `py_compile` verification) |
| `makehuman` | **NOT FOUND** | Optional base mesh tool not installed |
| `accurig` | **NOT FOUND** | Optional auto-rig tool not installed |
| `gltfpack` | **NOT FOUND** | Optional GLB optimizer not installed |

> **Honesty Statement**: Zero `.blend`, `.glb`, or retargeted animation files have been generated, downloaded, or tested at runtime in Three.js yet. Existing procedural rigs in `src/game/models.ts` (`buildPlayerRig`) remain active and untouched as the production fallback.

## Pipeline Scripts Created (Syntax-Verified with Python 3.11)
- `tools/blender/create_player_base.py` — Standard 22-bone humanoid armature (`CF_PlayerRig`) and kit material slots (`MAT_Skin`, `MAT_Jersey`, `MAT_Shorts`, `MAT_Socks`, `MAT_Boots`).
- `tools/blender/create_player_variations.py` — Exports 9 body build presets (`SLIM`, `ATHLETIC`, `LEAN`, `AVERAGE`, `STRONG`, `MUSCULAR`, `TALL`, `SHORT`, `GK_BUILD`) on the shared skeleton.
- `tools/blender/rig_validation.py` — Validates required bones, vertex groups (weights), and UV layers.
- `tools/blender/animation_export.py` — Exports canonical football animation clips as GLBs + `animation_manifest.json`.
- `tools/blender/batch_export_glb.py` — Batch exports `.blend` rigs to GLB.
- `tools/blender/README.md` — Step-by-step local Blender execution guide.

## Target Output Layout (Prepared)
- `public/assets/players/models/` (placeholder README)
- `public/assets/players/textures/` (placeholder README)
- `public/assets/players/animations/` (placeholder README)
- `public/assets/players/rigs/` (placeholder README)
