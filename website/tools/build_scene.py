"""Assemble a presentation GLB from Fusion occurrence meshes and current STLs."""

import argparse
import json
from pathlib import Path

import numpy as np
import trimesh

from hardware_parts import add_hardware

parser = argparse.ArgumentParser()
parser.add_argument("fusion_export", type=Path)
parser.add_argument("stl_directory", type=Path)
args = parser.parse_args()
rows = json.loads((args.fusion_export / "placement.json").read_text())
stls = {p.stem: p for p in args.stl_directory.rglob("*.stl")}

palette = {
    "body": "#138c81", "front": "#16b5a2", "mount": "#6ebdba",
    "limb": "#81d8db", "black": "#172327", "red": "#f25459",
    "lettering": "#526d74",
    "green": "#278b59", "blue": "#507ce7", "yellow": "#f5d05a",
    "screen": "#77ecdc", "bezel": "#102025", "board": "#29866a",
    "lcd-pcb": "#225b91", "steel": "#bbc9d1", "gold": "#cfac61",
    "chip": "#283039", "socket": "#0d1118", "cream": "#dedcca",
    "porcelain": "#f8f8ee", "ribbon": "#b98950", "gunmetal": "#3d4d57",
    "fins": "#8798a1", "lens": "#15273f", "glass": "#274e77",
    "foam": "#303537", "magnet": "#b8c9d7",
    "ceramic": "#c7a47e", "pcb-trace": "#55a682", "silkscreen": "#d5e0cc",
    "panel-glass": "#17272b", "rubber": "#323b42", "speaker-mesh": "#5a6267",
}
metals = {"steel", "fins", "gold", "magnet"}
polished = {"lens", "glass", "panel-glass", "magnet"}
scene = trimesh.Scene()
def add(name, mesh, color, group):
    # The assembly is already +Y up and +Z forward. Convert mm into metres.
    mesh.apply_scale(.001)
    mesh.remove_unreferenced_vertices()
    material = trimesh.visual.material.PBRMaterial(
        name=color, baseColorFactor=[*bytes.fromhex(palette[color][1:]), 255],
        metallicFactor=.7 if color in metals else .02,
        roughnessFactor=.22 if color in polished else .38 if color in metals else .64,
    )
    # Keep each origin at its true assembly position for explode transforms.
    mesh.visual = trimesh.visual.TextureVisuals(material=material)
    scene.add_geometry(mesh, node_name=f"{group}--{name}", geom_name=f"{group}--{name}")


for row in rows:
    name = row["name"]
    if "FACEPLATE_ONE_PIECE" in name:
        mesh = trimesh.load_mesh(stls["02_BMO_FACEPLATE_CAMERA_D17"])
        try:
            mesh = mesh.simplify_quadric_decimation(face_count=28000)
        except ModuleNotFoundError:
            pass
        add(name, mesh, "front", "front")
        continue
    if "CAMERA_CRADLE" in name:
        mesh = trimesh.load_mesh(stls["08_CAMERA_MOUNT_BOARD_25X24_LENS_D15"])
        bounds = np.asarray(row["bounds"]) * 10
        mesh.apply_translation([*bounds.mean(axis=0)[:2], bounds[0, 2] - mesh.bounds[0, 2] + .01])
        add(name, mesh, "mount", "camera")
        continue
    buttons = {
        "BUTTON_BIG": ("BUTTON_BIG_STATIC_BLANK", "red"),
        "BUTTON_SMALL": ("BUTTON_SMALL_STATIC_BLANK", "green"),
        "BUTTON_TRIANGLE": ("BUTTON_TRIANGLE_STATIC_BLANK", "blue"),
        "DPAD": ("DPAD_STATIC_BLANK", "yellow"),
    }
    entry = next((v for k, v in buttons.items() if k in name), None)
    if entry:
        part, color = entry
        mesh = trimesh.load_mesh(stls[part])
        bounds = np.asarray(row["bounds"]) * 10
        if part == "BUTTON_TRIANGLE_STATIC_BLANK":
            # Preserve the current print part's irregular centre rather than
            # centring its outer box over the triangular aperture.
            mesh.apply_translation([29.432, -54.786, 0])
        else:
            mesh.apply_translation([*(bounds.mean(axis=0)[:2] - mesh.bounds.mean(axis=0)[:2]), 0])
        add(name, mesh, color, "front")
        continue
    vertices = np.fromfile(args.fusion_export / f"{name}.v", dtype="<f4").reshape(-1, 3)
    faces = np.fromfile(args.fusion_export / f"{name}.i", dtype="<u4").reshape(-1, 3)
    mesh = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    mesh.apply_transform(np.asarray(row["transform"]).reshape(4, 4))
    mesh.apply_scale(10)
    actual_bounds = np.asarray(row["bounds"]) * 10
    assert np.allclose(mesh.bounds, actual_bounds, atol=.12), (name, mesh.bounds, actual_bounds)
    if len(mesh.faces) > 28000:
        try:
            mesh = mesh.simplify_quadric_decimation(face_count=25000)
        except ModuleNotFoundError:
            pass
    if "ARM_" in name:
        color, group = "limb", "arm-left" if "LEFT" in name else "arm-right"
    elif "LEG_" in name:
        color, group = "limb", "leg-left" if "LEFT" in name else "leg-right"
    elif "FRONT_" in name:
        color, group = "black", "front"
    elif "SIDE_TEXT" in name:
        color, group = "lettering", "text-left" if "LEFT" in name else "text-right"
    elif "HATCH_DOOR" in name:
        color, group = "body", "rear"
    elif "DISPLAY" in name:
        color, group = "mount", "display"
    elif "SPEAKER" in name:
        color, group = "mount", "speaker"
    else:
        color, group = "body", "body"
    add(name, mesh, color, group)

add_hardware(add)
output = Path(__file__).resolve().parents[1] / "public/media/bmo-assembly.glb"
output.parent.mkdir(parents=True, exist_ok=True)
output.write_bytes(trimesh.exchange.gltf.export_glb(scene))
print(f"{len(scene.geometry)} named parts, {output.stat().st_size:,} bytes")
