"""
CARTOON FOOTBALL 0.4.0 — Batch GLB Export Pipeline
Run inside Blender:
    blender --background --python tools/blender/batch_export_glb.py -- \
      --src-dir public/assets/players/rigs --out-dir public/assets/players/models
"""

from __future__ import annotations

import argparse
import os
import sys


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    argv = argv[argv.index("--") + 1 :] if "--" in argv else []
    parser = argparse.ArgumentParser(description="Batch export .blend rigs to optimized GLB")
    parser.add_argument("--src-dir", default="public/assets/players/rigs")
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
    if not os.path.isdir(args.src_dir):
        sys.stderr.write(f"ERROR: Source dir does not exist: {args.src_dir}\n")
        sys.exit(1)

    blend_files = sorted(f for f in os.listdir(args.src_dir) if f.endswith(".blend"))
    for filename in blend_files:
        src_path = os.path.join(args.src_dir, filename)
        out_name = os.path.splitext(filename)[0] + ".glb"
        out_path = os.path.join(args.out_dir, out_name)
        bpy.ops.wm.open_mainfile(filepath=os.path.abspath(src_path))
        bpy.ops.export_scene.gltf(
            filepath=os.path.abspath(out_path),
            export_format="GLB",
            export_yup=True,
            export_texcoords=True,
            export_normals=True,
            export_materials="EXPORT",
            export_animations=True,
        )
        print(f"Batch exported: {src_path} -> {out_path}")


if __name__ == "__main__":
    main()
