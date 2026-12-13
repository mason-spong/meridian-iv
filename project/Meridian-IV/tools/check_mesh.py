# /// script
# requires-python = ">=3.11"
# dependencies = ["trimesh>=4", "numpy", "networkx", "scipy"]
# ///
"""Pre-flight check for a mesh before slicing.

Usage:  uv run tools/check_mesh.py path/to/model.stl [--repair]

Reports size vs. the H3C build volume, watertightness, normals, volume,
and rough filament estimate. With --repair it writes <name>_fixed.stl.
"""
import argparse
import sys
from pathlib import Path

import trimesh

BUILD_VOLUME_MM = (330, 320, 325)  # Bambu Lab H3C (X, Y, Z)
PLA_DENSITY = 1.24  # g/cm^3


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("path")
    ap.add_argument("--repair", action="store_true")
    a = ap.parse_args()

    mesh = trimesh.load(a.path, force="mesh")
    ext = mesh.bounding_box.extents
    ok = True

    print(f"File:        {a.path}")
    print(f"Triangles:   {len(mesh.faces):,}")
    print(f"Size (mm):   {ext[0]:.1f} x {ext[1]:.1f} x {ext[2]:.1f}")
    fits = all(e <= b + 1e-5 for e, b in zip(ext, BUILD_VOLUME_MM))
    print(f"Fits H3C XYZ as exported: {'yes' if fits else 'NO - reorient, scale or split'}")
    ok &= fits

    print(f"Watertight:  {'yes' if mesh.is_watertight else 'NO - holes in surface'}")
    print(f"Winding OK:  {'yes' if mesh.is_winding_consistent else 'NO - flipped normals'}")
    ok &= mesh.is_watertight and mesh.is_winding_consistent

    if mesh.is_watertight:
        print(f"Net positive volume: {'yes' if mesh.is_volume else 'NO - check orientation and degeneracy'}")
        ok &= mesh.is_volume
    if mesh.is_volume:
        cm3 = mesh.volume / 1000
        print(f"Volume:      {cm3:.1f} cm^3  (~{cm3 * PLA_DENSITY:.0f} g PLA if solid; "
              f"~{cm3 * PLA_DENSITY * 0.35:.0f} g at typical 15% infill)")
    if ext.max() < 5:
        print("Warning:     model is tiny - was it exported in meters or inches?")
        ok = False

    if a.repair:
        trimesh.repair.fix_normals(mesh)
        trimesh.repair.fill_holes(mesh)
        mesh.merge_vertices()
        out = Path(a.path).with_name(Path(a.path).stem + "_fixed.stl")
        mesh.export(out)
        print(f"Repaired ->  {out}  (watertight now: {mesh.is_watertight})")

    print("RESULT (input mesh):", "READY TO SLICE" if ok else "NEEDS ATTENTION")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
