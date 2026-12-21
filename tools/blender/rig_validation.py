"""
CARTOON FOOTBALL 0.4.0 — Rig, Bone Hierarchy, UV & Weight Validation Script
Run inside Blender:
    blender --background public/assets/players/rigs/player_base.blend \
      --python tools/blender/rig_validation.py
"""

from __future__ import annotations

import json
import sys

REQUIRED_BONES = [
    "Root",
    "Pelvis",
    "Spine",
    "Chest",
    "Neck",
    "Head",
    "Shoulder_L",
    "UpperArm_L",
    "Forearm_L",
    "Hand_L",
    "Shoulder_R",
    "UpperArm_R",
    "Forearm_R",
    "Hand_R",
    "Thigh_L",
    "Calf_L",
    "Foot_L",
    "Toe_L",
    "Thigh_R",
    "Calf_R",
    "Foot_R",
    "Toe_R",
]


def main() -> None:
    try:
        import bpy  # type: ignore
    except ImportError:
        sys.stderr.write("ERROR: Run this script inside Blender (bpy module not available).\n")
        sys.exit(2)

    rig = bpy.data.objects.get("CF_PlayerRig")
    issues: list[str] = []

    if rig is None or rig.type != "ARMATURE":
        issues.append("Missing armature object 'CF_PlayerRig'")
        present_bones: list[str] = []
    else:
        present_bones = [b.name for b in rig.data.bones]
        for req in REQUIRED_BONES:
            if req not in present_bones:
                issues.append(f"Missing required bone: {req}")

    mesh_count = 0
    unweighted_meshes: list[str] = []
    missing_uv_meshes: list[str] = []
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        mesh_count += 1
        if len(obj.vertex_groups) == 0:
            unweighted_meshes.append(obj.name)
        if len(obj.data.uv_layers) == 0:
            missing_uv_meshes.append(obj.name)

    report = {
        "valid": len(issues) == 0 and len(unweighted_meshes) == 0,
        "boneCount": len(present_bones),
        "meshCount": mesh_count,
        "issues": issues,
        "unweightedMeshes": unweighted_meshes,
        "missingUvMeshes": missing_uv_meshes,
    }
    print(json.dumps(report, indent=2))
    if not report["valid"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
