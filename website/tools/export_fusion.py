"""Export the current BMO presentation assembly through Fusion Python.

Run from a Fusion Python session with the BMO D18 base assembly active.
Call export_assembly with the path to a separate export directory.
"""

import array
import json
from pathlib import Path

import adsk.core
import adsk.fusion


def export_assembly(destination):
    app = adsk.core.Application.get()
    design = adsk.fusion.Design.cast(app.activeProduct)
    if not design or not app.activeDocument.name.startswith("BMO_TAPE_LAYOUT_7IN_WAVESHARE_BASE_D18"):
        raise RuntimeError("Open the BMO D18 presentation base in Fusion first")
    destination = Path(destination)
    destination.mkdir(parents=True, exist_ok=True)
    placements = []
    for occurrence in design.rootComponent.allOccurrences:
        component = occurrence.component
        if component.meshBodies.count:
            mesh = component.meshBodies.item(0).mesh
            indices = mesh.triangleNodeIndices
        elif component.bRepBodies.count:
            calculator = component.bRepBodies.item(0).meshManager.createMeshCalculator()
            calculator.setQuality(adsk.fusion.TriangleMeshQualityOptions.NormalQualityTriangleMesh)
            mesh = calculator.calculate()
            indices = mesh.nodeIndices
        else:
            continue

        key = occurrence.name.split(":")[0]
        (destination / f"{key}.v").write_bytes(array.array("f", mesh.nodeCoordinatesAsFloat).tobytes())
        (destination / f"{key}.i").write_bytes(array.array("I", indices).tobytes())
        placements.append({
            "name": key,
            "transform": occurrence.transform2.asArray(),
            "bounds": [occurrence.boundingBox.minPoint.asArray(), occurrence.boundingBox.maxPoint.asArray()],
            "triangles": len(indices) // 3,
        })
    if len(placements) != 20:
        raise RuntimeError(f"Expected 20 Fusion occurrences, found {len(placements)}")
    (destination / "placement.json").write_text(json.dumps(placements, indent=2))
