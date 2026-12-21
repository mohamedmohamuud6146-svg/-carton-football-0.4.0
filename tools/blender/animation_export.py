"""
CARTOON FOOTBALL 0.4.0 — Football Animation Clip Exporter (GLB)
Run inside Blender:
    blender --background public/assets/players/rigs/player_base.blend \
      --python tools/blender/animation_export.py -- \
      --out-dir public/assets/players/animations
"""

from __future__ import annotations

import argparse
import json
import os
import sys

CANONICAL_CLIPS = [
    "loco_idle",
    "loco_walk",
    "loco_jog",
    "loco_run",
    "loco_sprint",
    "loco_jockey",
    "turn_90_l",
    "turn_90_r",
    "turn_180",
    "dribble_close",
    "dribble_sprint",
    "pass_short",
    "pass_long",
    "pass_cross",
    "shot_normal",
    "shot_power",
    "shot_finesse",
    "shot_chip",
    "shot_volley",
    "shot_header",
    "skill_double_touch",
    "skill_step_over",
    "skill_roulette",
    "skill_elastico",
    "def_standing_tackle",
    "def_sliding_tackle",
    "def_shoulder_challenge",
    "gk_stance",
    "gk_dive_low_l",
    "gk_dive_low_r",
    "gk_dive_high_l",
    "gk_dive_high_r",
    "gk_catch",
    "gk_punch",
    "celeb_knee_slide",
    "celeb_fist_pump",
]


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    argv = argv[argv.index("--") + 1 :] if "--" in argv else []
    parser = argparse.ArgumentParser(description="Export armature actions as animation GLBs")
    parser.add_argument("--out-dir", default="public/assets/players/animations")
    return parser.parse_args(argv)


def main() -> None:
    try:
        import bpy  # type: ignore
    except ImportError:
        sys.stderr.write("ERROR: Run this script inside Blender (bpy module not available).\n")
        sys.exit(2)

    args = parse_args()
    os.makedirs(args.out_dir, exist_ok=True)
    rig = bpy.data.objects.get("CF_PlayerRig")
    if not rig:
        sys.stderr.write("ERROR: CF_PlayerRig not found.\n")
        sys.exit(1)

    exported = []
    missing = []
    for clip_name in CANONICAL_CLIPS:
        action = bpy.data.actions.get(clip_name)
        if not action:
            missing.append(clip_name)
            continue
        rig.animation_data_create()
        rig.animation_data.action = action
        out_path = os.path.join(args.out_dir, f"{clip_name}.glb")
        bpy.ops.export_scene.gltf(
            filepath=os.path.abspath(out_path),
            export_format="GLB",
            export_animations=True,
            export_nla_strips=False,
            export_yup=True,
        )
        exported.append(clip_name)

    manifest = {"exported": exported, "missing": missing}
    with open(os.path.join(args.out_dir, "animation_manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()
