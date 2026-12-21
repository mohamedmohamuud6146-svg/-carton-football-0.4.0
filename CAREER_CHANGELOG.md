# CARTOON FOOTBALL 0.4.0 — Manager Career & Character Pipeline Changelog

## Expansion Phase 1 — Audit, Architecture, Safe Save System & Blender Pipeline Scripts
### Verified Environment
- `blender`: NOT FOUND
- `python3`: FOUND (`3.11.2`)
- `makehuman` / `accurig` / `gltfpack`: NOT FOUND

### New Files
- `src/types/managerCareer.ts` — Full Manager Career data schema (`MANAGER_CAREER_SCHEMA_VERSION = 1`)
- `src/data/managerCareer/careerConfig.ts` — 9 formations, difficulty modifiers, body presets, default tactics & training
- `src/data/managerCareer/clubs.ts` — 8 original fictional clubs across varied ambitions/finances
- `src/data/managerCareer/competitions.ts` — Seed league & domestic cup definitions
- `src/services/managerCareer/careerStorage.ts` & `index.ts` — Isolated multi-slot versioned storage (`propitch_manager_career_slots_v1`) with corruption recovery, delete confirmation, export/import, and duplicate fixture guard
- `tools/blender/create_player_base.py`, `create_player_variations.py`, `rig_validation.py`, `animation_export.py`, `batch_export_glb.py`, `README.md`
- `public/assets/players/{models,textures,animations,rigs}/README.md`
- `tests/managerCareer/storageAndSchema.test.ts`
- Documentation: `MANAGER_CAREER_DESIGN.md`, `MANAGER_CAREER_SYSTEM_REGISTRY.md`, `MANAGER_CAREER_DATA_SCHEMA.md`, `MANAGER_CAREER_TEST_REPORT.md`, `PLAYER_CHARACTER_PIPELINE.md`, `PLAYER_MODEL_CATALOG.md`, `FOOTBALL_ANIMATION_CATALOG.md`, `ASSET_LICENSE_REGISTER.md`, `CAREER_CHANGELOG.md`

### Files Modified
- **None** — Zero existing game files, saves (`propitch_3d_save_v1`, `propitch_career_mode_v1`), `FootballEngine`, menus, or assets were modified.

### Verification
- `npm run lint`: PASS
- `npm run build`: PASS
- `npm test`: **14/14 files, 86/86 tests PASS**
- `python3 -m py_compile tools/blender/*.py`: **PASS (`PY_COMPILE_OK`)**
