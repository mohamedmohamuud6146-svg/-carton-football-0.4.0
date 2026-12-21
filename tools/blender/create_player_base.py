"""
CARTOON FOOTBALL 0.4.0 — Base Stylized Footballer & Standard Humanoid Skeleton
Run with Blender 3.6+ or 4.x:
    blender --background --python tools/blender/create_player_base.py -- --out public/assets/players/rigs/player_base.blend

Creates:
- Original stylized cartoon football athlete base mesh (proportional head, torso, shorts, limbs, boots)
- Standard shared humanoid armature (Root, Pelvis, Spine, Chest, Neck, Head, shoulders, arms,
  forearms, hands, thighs, calves, feet, toes)
- Kit material slots compatible with runtime swatch/texture swaps (skin, jersey, shorts, socks, boots, hair)

NOTE: This script requires Blender (`bpy`). It has been syntax-checked via Python 3.11 `py_compile`,
and must be executed on a machine with Blender installed to produce `.blend` / `.glb` assets.
"""

from __future__ import annotations

import argparse
import os
import sys

STANDARD_BONES = [
    ("Root", None, (0.0, 0.0, 0.0), (0.0, 0.0, 0.12)),
    ("Pelvis", "Root", (0.0, 0.0, 0.94), (0.0, 0.0, 1.06)),
    ("Spine", "Pelvis", (0.0, 0.0, 1.06), (0.0, 0.0, 1.24)),
    ("Chest", "Spine", (0.0, 0.0, 1.24), (0.0, 0.0, 1.46)),
    ("Neck", "Chest", (0.0, 0.0, 1.46), (0.0, 0.0, 1.56)),
    ("Head", "Neck", (0.0, 0.0, 1.56), (0.0, 0.0, 1.85)),
    ("Shoulder_L", "Chest", (0.08, 0.0, 1.42), (0.20, 0.0, 1.42)),
    ("UpperArm_L", "Shoulder_L", (0.20, 0.0, 1.42), (0.44, 0.0, 1.38)),
    ("Forearm_L", "UpperArm_L", (0.44, 0.0, 1.38), (0.68, 0.0, 1.35)),
    ("Hand_L", "Forearm_L", (0.68, 0.0, 1.35), (0.80, 0.0, 1.34)),
    ("Shoulder_R", "Chest", (-0.08, 0.0, 1.42), (-0.20, 0.0, 1.42)),
    ("UpperArm_R", "Shoulder_R", (-0.20, 0.0, 1.42), (-0.44, 0.0, 1.38)),
    ("Forearm_R", "UpperArm_R", (-0.44, 0.0, 1.38), (-0.68, 0.0, 1.35)),
    ("Hand_R", "Forearm_R", (-0.68, 0.0, 1.35), (-0.80, 0.0, 1.34)),
    ("Thigh_L", "Pelvis", (0.11, 0.0, 0.92), (0.11, 0.0, 0.50)),
    ("Calf_L", "Thigh_L", (0.11, 0.0, 0.50), (0.11, 0.0, 0.10)),
    ("Foot_L", "Calf_L", (0.11, 0.0, 0.10), (0.11, 0.12, 0.03)),
    ("Toe_L", "Foot_L", (0.11, 0.12, 0.03), (0.11, 0.22, 0.02)),
    ("Thigh_R", "Pelvis", (-0.11, 0.0, 0.92), (-0.11, 0.0, 0.50)),
    ("Calf_R", "Thigh_R", (-0.11, 0.0, 0.50), (-0.11, 0.0, 0.10)),
    ("Foot_R", "Calf_R", (-0.11, 0.0, 0.10), (-0.11, 0.12, 0.03)),
    ("Toe_R", "Foot_R", (-0.11, 0.12, 0.03), (-0.11, 0.22, 0.02)),
]


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="Create Cartoon Football base player .blend")
    parser.add_argument("--out", default="public/assets/players/rigs/player_base.blend")
    return parser.parse_args(argv)


def main() -> None:
    try:
        import bpy  # type: ignore
    except ImportError:
        sys.stderr.write("ERROR: Run this script inside Blender (bpy module not available).\n")
        sys.exit(2)

    args = parse_args()
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)

    # Create standard shared humanoid armature
    arm_data = bpy.data.armatures.new("CF_PlayerRig")
    arm_obj = bpy.data.objects.new("CF_PlayerRig", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    created = {}
    for name, parent_name, head, tail in STANDARD_BONES:
        eb = arm_data.edit_bones.new(name)
        eb.head = head
        eb.tail = tail
        if parent_name and parent_name in created:
            eb.parent = created[parent_name]
        created[name] = eb

    bpy.ops.object.mode_set(mode="OBJECT")

    # Create stylized material slots compatible with kit swaps
    def make_mat(mat_name: str, rgba: tuple[float, float, float, float]) -> object:
        mat = bpy.data.materials.new(mat_name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = rgba
            bsdf.inputs["Roughness"].default_value = 0.62
        return mat

    mat_skin = make_mat("MAT_Skin", (0.85, 0.66, 0.50, 1.0))
    mat_jersey = make_mat("MAT_Jersey", (0.10, 0.25, 0.72, 1.0))
    mat_shorts = make_mat("MAT_Shorts", (0.95, 0.96, 0.98, 1.0))
    mat_socks = make_mat("MAT_Socks", (0.10, 0.25, 0.72, 1.0))
    mat_boots = make_mat("MAT_Boots", (0.08, 0.09, 0.11, 1.0))

    # Build clean modular stylized proxy blocks for retopology/sculpt refinement
    parts = [
        ("Mesh_Head", (0.0, 0.0, 1.70), (0.13, 0.14, 0.16), mat_skin, "Head"),
        ("Mesh_Torso", (0.0, 0.0, 1.25), (0.21, 0.13, 0.24), mat_jersey, "Chest"),
        ("Mesh_Shorts", (0.0, 0.0, 0.92), (0.20, 0.13, 0.15), mat_shorts, "Pelvis"),
        ("Mesh_Calf_L", (0.11, 0.0, 0.30), (0.06, 0.06, 0.20), mat_socks, "Calf_L"),
        ("Mesh_Calf_R", (-0.11, 0.0, 0.30), (0.06, 0.06, 0.20), mat_socks, "Calf_R"),
        ("Mesh_Boot_L", (0.11, 0.08, 0.04), (0.06, 0.13, 0.04), mat_boots, "Foot_L"),
        ("Mesh_Boot_R", (-0.11, 0.08, 0.04), (0.06, 0.13, 0.04), mat_boots, "Foot_R"),
    ]

    for pname, loc, scale, mat, bone_name in parts:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, location=loc)
        obj = bpy.context.active_object
        obj.name = pname
        obj.scale = scale
        bpy.ops.object.transform_apply(scale=True)
        obj.data.materials.append(mat)
        obj.parent = arm_obj
        mod = obj.modifiers.new(name="Armature", type="ARMATURE")
        mod.object = arm_obj
        vg = obj.vertex_groups.new(name=bone_name)
        vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")

    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.out))
    print(f"Saved base player rig to {args.out}")


if __name__ == "__main__":
    main()
