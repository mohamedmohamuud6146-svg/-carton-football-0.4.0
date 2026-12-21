"""
CARTOON FOOTBALL 0.4.0 — Player Body Build Variations (Shared Skeleton)
Run inside Blender:
    blender --background public/assets/players/rigs/player_base.blend \
      --python tools/blender/create_player_variations.py -- \
      --out-dir public/assets/players/models
"""

from __future__ import annotations

import argparse
import os
import sys

BODY_PRESETS = {
    "SLIM": {"shoulder": 0.90, "waist": 0.88, "height": 1.00, "muscle": 0.88},
    "ATHLETIC": {"shoulder": 1.02, "waist": 0.94, "height": 1.01, "muscle": 1.04},
    "LEAN": {"shoulder": 0.94, "waist": 0.90, "height": 1.02, "muscle": 0.93},
    "AVERAGE": {"shoulder": 1.00, "waist": 1.00, "height": 1.00, "muscle": 1.00},
    "STRONG": {"shoulder": 1.08, "waist": 1.05, "height": 1.01, "muscle": 1.12},
    "MUSCULAR": {"shoulder": 1.12, "waist": 0.98, "height": 1.00, "muscle": 1.18},
    "TALL": {"shoulder": 0.98, "waist": 0.96, "height": 1.07, "muscle": 0.98},
    "SHORT": {"shoulder": 1.02, "waist": 1.00, "height": 0.92, "muscle": 1.02},
    "GK_BUILD": {"shoulder": 1.09, "waist": 1.00, "height": 1.06, "muscle": 1.08},
}


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    argv = argv[argv.index("--") + 1 :] if "--" in argv else []
    parser = argparse.ArgumentParser(description="Generate body variation GLBs on shared skeleton")
    parser.add_argument("--out-dir", default="public/assets/players/models")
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
        sys.stderr.write("ERROR: CF_PlayerRig armature not found in input .blend.\n")
        sys.exit(1)

    for preset_name, cfg in BODY_PRESETS.items():
        rig.scale = (cfg["shoulder"], cfg["muscle"], cfg["height"])
        bpy.context.view_layer.update()
        out_path = os.path.join(args.out_dir, f"player_{preset_name.lower()}.glb")
        bpy.ops.export_scene.gltf(
            filepath=os.path.abspath(out_path),
            export_format="GLB",
            use_selection=False,
            export_yup=True,
            export_apply=True,
        )
        print(f"Exported {preset_name} -> {out_path}")


if __name__ == "__main__":
    main()
