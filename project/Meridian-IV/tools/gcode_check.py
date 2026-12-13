# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "matplotlib"]
# ///
"""Toolpath check for Bambu Studio by-layer slices (relative E, absolute XY).

The fast verifier between the slicer and a real print (DESIGN_RULES checklist step 8). It reads the G-code
and reports:
  * lines printed over air: the longest stretches where less than MIN_REST mm of a line's width rests on the
    layer below, for walls and for everything else (bridges are listed apart: they span air on purpose),
  * "Overhang wall" and "Bridge" moves (how much, and where),
  * tools used, tool swaps and which layers each tool prints, the prime tower,
  * where the outer-wall seam lands, and which layers are ironed.

Verdict and exit code:
  0 PASS   no sampled wall run spans more than --max-air mm over air
  1 FAIL   a wall line does (look at the listed positions before printing)
  2 ERROR  input unsupported, incomplete, or no upper walls in scope.

Coordinates are plate coordinates (mm). Use --box to limit the over-air report to one feature of the part.

Run: uv run --python 3.12 tools/gcode_check.py <plate_1.gcode | sliced.3mf | .gcode.3mf>
         [--plate N] [--json report.json] [--max-air 1.0] [--box xmin,xmax,ymin,ymax[,zmin,zmax]] [--png out.png] [--step 0.1]
Proven on projects/scraper-cap (v3, 2026-12-09), where the per-project version lives with its fin-specific checks.
"""
import argparse
import hashlib
import io
import json
import math
import re
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

NOT_PART = ("Brim", "Prime tower", "Custom", "Flush", "Skirt", "Ironing", "Support", "Support interface",
            "Support transition")
WALLS = ("Outer wall", "Inner wall", "Overhang wall")
INFILL = ("Sparse infill", "Internal solid infill", "Gap infill", "Internal Bridge", "Top surface",
          "Bottom surface", "Solid infill", "Floating vertical shell")
MIN_REST = 0.1   # a line is "over air" where less than this much of its width overlaps the nearest line below


def die(msg):
    print(f"ERROR: {msg}")
    sys.exit(2)


def open_gcode(path, plate=None):
    """For multi-plate archives require the actual Studio plate number."""
    path = Path(path)
    if path.suffix.lower() != ".3mf":
        if plate is not None:
            die("--plate needs a sliced 3MF")
        return path.open(encoding="utf-8", newline=""), path.name
    with zipfile.ZipFile(path) as archive:
        names = sorted(n for n in archive.namelist() if n.lower().endswith(".gcode"))
        if not names:
            die(f"{path.name} has no G-code. Slice the project in Studio first.")
        if plate is not None:
            names = [n for n in names if Path(n).name == f"plate_{plate}.gcode"]
        if len(names) != 1:
            die("select one available plate with --plate N (one-based). "
                f"Matched {len(names)} G-code files")
        name = names[0]
        # ZipExtFile keeps the archive alive after the ZipFile context exits.
        reader = io.TextIOWrapper(archive.open(name), encoding="utf-8", newline="")
        return reader, f"{path.name}:{name}"


SETTINGS = set("""
printer_model printer_settings_id print_settings_id curr_bed_type layer_height
initial_layer_print_height initial_layer_line_width initial_layer_infill_line_width
initial_layer_speed elefant_foot_compensation textured_plate_temp_initial_layer
textured_plate_temp wall_generator wall_loops seam_position outer_wall_speed
enable_support enable_prime_tower enable_mixed_color_sublayer minimum_sparse_infill_area
sparse_infill_density filament_type filament_colour filament_diameter filament_nozzle_map
filament_is_mixed extruder_nozzle_volume_type print_sequence brim_type
""".split())


def inspect_lines(fh, meta):
    """Collect only selected header fields. Hash the original bytes as the parser reads them."""
    digest = hashlib.sha256()
    md5 = hashlib.md5(usedforsecurity=False)
    settings = meta["settings"] = {}
    start = end = False
    for line in fh:
        data = line.encode("utf-8")
        digest.update(data)
        md5.update(data)
        if line.startswith("; "):
            if not start and " = " in line:
                key, val = line[2:].split(" = ", 1)
                if key in SETTINGS:
                    settings[key] = val.strip()
            elif line.startswith("; BambuStudio "):
                meta["studio"] = line.split()[2]
            elif line.startswith("; total layer number:"):
                meta["declared_layers"] = int(line.split(":")[1])
            elif line.startswith("; model printing time:") and "total estimated time:" in line:
                meta["time"] = line.split("total estimated time:")[1].strip()
            elif line.startswith("; total filament weight [g]"):
                meta["grams"] = round(sum(map(float, line.split(":")[1].split(","))), 2)
            elif line.startswith("; EXECUTABLE_BLOCK_START"):
                start = True
            elif line.startswith("; EXECUTABLE_BLOCK_END"):
                end = True

        yield line
    if start and not end:
        die("incomplete slice, missing EXECUTABLE_BLOCK_END")
    if settings.get("print_sequence", "by layer") != "by layer":
        die("sequential object printing is outside the layer check")
    meta["gcode_sha256"] = digest.hexdigest()
    meta["md5"] = md5.hexdigest()


def parse(fh):
    segs = defaultdict(list)     # z -> [(x0, y0, x1, y1, feature, width, tool, path id)]
    seam = defaultdict(list)     # z -> outer-wall path start points
    per_feature = Counter()
    tool_seq = []                # tool of each part path, in print order
    x = y = z = 0.0
    feat, width, tool, path, extruding = "", 0.0, 0, 0, False
    markers = 0
    rel_e, rel_xy = False, False
    coords = re.compile(r"([XYZIJEPR])([-+]?\d*\.?\d+)")
    known = set(NOT_PART + WALLS + INFILL + ("Bridge",))

    def add(ax, ay, bx, by):
        nonlocal extruding, path
        if feat == "Custom":
            return
        if feat not in known:
            die(f"unknown extrusion feature {feat!r} at Z {z}")
        if not rel_e or rel_xy:
            die(f"need M83 relative extrusion and absolute XY at Z {z}")
        if z <= 0 or not math.isfinite(width) or width <= 0:
            die("missing or invalid Z_HEIGHT or LINE_WIDTH before extrusion")
        if not extruding:
            path += 1
            if feat == "Outer wall":
                seam[z].append((ax, ay))
            if feat not in NOT_PART:
                tool_seq.append(tool)
        extruding = True
        segs[z].append((ax, ay, bx, by, feat, width, tool, path))
        per_feature[feat] += math.hypot(bx - ax, by - ay)

    for line in fh:
        line = line.strip()
        if line.startswith("; FEATURE: "):
            feat, extruding = line[11:].strip(), False
            markers += 1
        elif line.startswith("; LINE_WIDTH: "):
            width = float(line[14:])
        elif line.startswith("; Z_HEIGHT: "):
            new_z = round(float(line[12:]), 3)
            if not math.isfinite(new_z) or new_z <= z:
                die("need increasing, positive Z_HEIGHT markers (by-layer slice)")
            z, extruding = new_z, False
            segs[z] = []  # Keep layers with no model lines.
        elif line.startswith(("M82", "M83", "G90", "G91", "G92")):
            code = line.partition(";")[0].split()
            if code[0] in ("M82", "M83"):
                rel_e = code[0] == "M83"
            elif code[0] in ("G90", "G91"):
                rel_xy = code[0] == "G91"
            elif code[0] == "G92" and any(v.startswith(("X", "Y")) for v in code[1:]):
                die("XY coordinate reset is unsupported")
        elif re.match(r"T\d+\s*(;.*)?$", line):
            tool = int(re.match(r"T(\d+)", line).group(1))
            extruding = False
        elif line.startswith(("G1 ", "G0 ", "G2 ", "G3 ")):
            m = {k: float(v) for k, v in coords.findall(line.partition(";")[0])}
            if rel_xy:
                nx, ny = x + m.get("X", 0), y + m.get("Y", 0)
            else:
                nx, ny = m.get("X", x), m.get("Y", y)
            arc = line.startswith(("G2 ", "G3 "))
            if m.get("E", 0) > 0 and arc and feat != "Custom":
                if not ("I" in m or "J" in m) or "R" in m or m.get("P", 1) != 1:
                    die("unsupported arc, need single-turn I/J center offsets")
                cx, cy = x + m.get("I", 0.0), y + m.get("J", 0.0)
                r = math.hypot(x - cx, y - cy)
                if not r or abs(math.hypot(nx - cx, ny - cy) - r) > 0.05:
                    die("invalid arc radius")
                a0, a1 = math.atan2(y - cy, x - cx), math.atan2(ny - cy, nx - cx)
                cw = line.startswith("G2")
                sweep = (a0 - a1) % (2 * math.pi) if cw else (a1 - a0) % (2 * math.pi)
                sweep = sweep or 2 * math.pi
                n = max(math.ceil(r * sweep / 0.25), math.ceil(sweep / 0.2), 2)
                px, py = x, y
                for k in range(1, n + 1):
                    a = a0 - sweep * k / n if cw else a0 + sweep * k / n
                    qx, qy = cx + r * math.cos(a), cy + r * math.sin(a)
                    if k == n:
                        qx, qy = nx, ny
                    add(px, py, qx, qy)
                    px, py = qx, qy
            elif m.get("E", 0) > 0 and (nx != x or ny != y):
                add(x, y, nx, ny)
            elif nx != x or ny != y or m.get("E", 0) < 0:
                extruding = False
            x, y = nx, ny
    if markers == 0:
        die("no '; FEATURE:' markers: not a Bambu Studio / Orca G-code, or the slice failed")
    if not segs or not any(per_feature[f] for f in WALLS):
        die("no recognized wall extrusion to evaluate")
    return segs, seam, per_feature, tool_seq


def layer_points(rows, step, feats):
    """Midpoints with actual sampled arc length, including short Arachne segments."""
    lines = [(x, y, u, v, w, feats.index(f), pid)
             for x, y, u, v, f, w, tool, pid in rows if f not in NOT_PART]
    if not lines:
        return np.empty((0, 6))
    a = np.asarray(lines, dtype=float)
    delta = a[:, 2:4] - a[:, :2]
    length = np.hypot(*delta.T)
    count = np.maximum(np.ceil(length / step).astype(int), 1)
    i = np.repeat(np.arange(len(a)), count)
    t = (np.arange(len(i)) - (count.cumsum() - count)[i] + 0.5) / count[i]
    return np.column_stack((a[i, :2] + delta[i] * t[:, None], a[i, 4:], (length/count)[i]))


def unsupported(a, b):
    if b is None:
        return np.zeros(len(a), bool)  # first nominal layer, on the bed
    if not len(b):
        return np.ones(len(a), bool)
    tree = cKDTree(b[:, :2])
    d, j = tree.query(a[:, :2])
    air = d > (b[j, 2] + a[:, 2]) / 2 - MIN_REST
    # A wider, slightly more distant line may reach past the closest centerline.
    radius = (b[:, 2].max() + a[:, 2]) / 2 - MIN_REST
    for i in np.flatnonzero(air & (d <= radius)):
        candidates = tree.query_ball_point(a[i, :2], radius[i])
        offsets = b[candidates, :2] - a[i, :2]
        if np.any(np.hypot(*offsets.T) <= (b[candidates, 2] + a[i, 2]) / 2 - MIN_REST):
            air[i] = False
    return air


def runs(a, mask, step, feats):
    """Never join two runs across a supported sample or a travel."""
    sel = np.flatnonzero(mask)
    if not len(sel):
        return []
    breaks = np.flatnonzero((np.diff(sel) != 1) | (np.diff(a[sel, 4]) != 0)) + 1
    out = []
    for group in np.split(sel, breaks):
        mid = group[len(group)//2]
        out.append((round(float(a[group, 5].sum()), 8), a[mid, 0], a[mid, 1], feats[int(a[mid, 3])]))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("gcode")
    ap.add_argument("--max-air", type=float, default=1.0, help="longest wall stretch over air that still passes, mm")
    ap.add_argument("--box", help="xmin,xmax,ymin,ymax[,zmin,zmax]: limit the over-air report to this region")
    ap.add_argument("--png", help="write a plot of the over-air points")
    ap.add_argument("--step", type=float, default=0.1, help="sampling step along each line, mm")
    ap.add_argument("--plate", type=int, help="Studio plate number in a sliced 3MF")
    ap.add_argument("--json", type=Path, help="save a reproducible wall report for this exact G-code")
    a = ap.parse_args()
    if not (0 < a.step <= 0.5) or not math.isfinite(a.max_air) or a.max_air < 0:
        ap.error("need 0 < step <= 0.5 and a finite nonnegative max-air")
    for target in (a.json, a.png):
        if target and Path(target).resolve() == Path(a.gcode).resolve():
            ap.error("output would overwrite input")

    fh, label = open_gcode(a.gcode, a.plate)
    meta = {"source": label, "scope": "nominal layer wall overlap only", "step_mm": a.step,
            "min_rest_mm": MIN_REST, "max_air_mm": a.max_air}
    with fh:
        segs, seam, per_feature, tool_seq = parse(inspect_lines(fh, meta))
    zs = sorted(segs)
    if len(zs) != meta.get("declared_layers", len(zs)):
        die(f"expected {meta['declared_layers']} layers, saw {len(zs)}")
    md5 = meta.pop("md5")
    if Path(a.gcode).suffix.lower() == ".3mf":
        with zipfile.ZipFile(a.gcode) as archive:
            key = label.split(":", 1)[1] + ".md5"
            if key in archive.namelist() and archive.read(key).decode().strip().lower() != md5:
                die("embedded G-code checksum mismatch")
    print(f"G-code SHA-256 {meta['gcode_sha256']}")
    print(f"{label}: {len(zs)} layers, Z {zs[0]} .. {zs[-1]}")
    print("features by extruded length (mm):", {k: round(v) for k, v in per_feature.most_common()})

    feats = sorted(per_feature)
    box = [float(v) for v in a.box.split(",")] if a.box else None

    if box is not None and (len(box) not in (4, 6) or not all(math.isfinite(v) for v in box)
                            or any(lo > hi for lo, hi in zip(box[::2], box[1::2]))):
        ap.error("need ordered finite x,y and optional z ranges")
    meta["box"] = box

    def in_box(p, zz):
        if not box:
            return np.ones(len(p), bool)
        m = (p[:, 0] >= box[0]) & (p[:, 0] <= box[1]) & (p[:, 1] >= box[2]) & (p[:, 1] <= box[3])
        if len(box) == 6 and not (box[4] <= zz <= box[5]):
            m[:] = False
        return m

    allruns, plots = [], []
    previous, wall_samples = None, 0
    wall_ids = [feats.index(f) for f in WALLS if f in feats]
    for layer, zz in enumerate(zs, 1):
        p = layer_points(segs[zz], a.step, feats)
        selected = in_box(p, zz)
        wall = np.isin(p[:, 3], wall_ids)
        if layer > 1:
            wall_samples += np.count_nonzero(selected & wall)
        mask = unsupported(p, previous) & selected
        if layer == 2 and np.any(wall & mask) and len(previous):
            points = p[wall & mask]
            d, j = cKDTree(previous[:, :2]).query(points[:, :2])
            rest = float(np.min((previous[j, 2] + points[:, 2]) / 2 - d))
            meta["layer2_nearest_overlap_mm"] = round(rest, 4)
            print(f"Layer 2 worst flagged wall overlap with nearest centerline {rest:+.3f} mm "
                  "(negative means a gap, wider neighbors may help)")
        allruns.extend((ln, zz, round(float(x), 2), round(float(y), 2), f)
                       for ln, x, y, f in runs(p, mask, a.step, feats))
        if a.png and mask.any():
            plots.append((zz, p[mask, :2], wall[mask]))
        previous = p
    if not wall_samples:
        die("no upper layer wall samples inside selection")
    allruns.sort(reverse=True)
    walls = [r for r in allruns if r[4] in WALLS]
    other = [r for r in allruns if r[4] not in WALLS and r[4] != "Bridge" and r[4] not in INFILL]
    infill = [r for r in allruns if r[4] in INFILL]

    print(f"\nover air (less than {MIN_REST} mm of the line's width on the layer below)"
          + (f", inside box {box}" if box else "") + ":")
    print("  walls (the skin and every face; these decide the verdict):")
    for r in walls[:8] or [(0, "-", "-", "-", "none")]:
        print(f"    {r[0]:.2f} mm at Z {r[1]}, x {r[2]}, y {r[3]}  {r[4]}")
    if other:
        print("  other part lines (not walls, bridges or infill):")
        for r in other[:5]:
            print(f"    {r[0]:.2f} mm at Z {r[1]}, x {r[2]}, y {r[3]}  {r[4]}")
    if infill:
        print(f"  infill and shells over sparse infill (normal inside a part): longest {infill[0][0]:.2f} mm at Z {infill[0][1]}")

    bridges = [r for r in allruns if r[4] in ("Bridge", "Internal Bridge")]
    if bridges:
        print(f"  longest sampled bridge run over air {bridges[0][0]:.2f} mm at Z {bridges[0][1]}")
    for fname in ("Overhang wall", "Bridge"):
        zl = [zz for zz in zs if any(s[4] == fname for s in segs[zz])]
        where = Counter()
        for zz in zl:
            for s in segs[zz]:
                if s[4] == fname:
                    where[(zz, round((s[0] + s[2]) / 2), round((s[1] + s[3]) / 2))] += math.hypot(s[2] - s[0], s[3] - s[1])
        print(f"{fname}: {per_feature[fname]:.0f} mm on {len(zl)} layers" + (f" (Z {min(zl)} .. {max(zl)})" if zl else ""))
        for (zz, xx, yy), ln in where.most_common(5):
            print(f"    Z {zz}, around x {xx}, y {yy}: {ln:.1f} mm summed by midpoint")

    tools = sorted({s[6] for zz in zs for s in segs[zz] if s[4] not in NOT_PART})
    swaps = sum(1 for i in range(1, len(tool_seq)) if tool_seq[i] != tool_seq[i - 1])
    print(f"tools printing the part: {['T%d' % t for t in tools]}, {swaps} tool swaps")
    meta["tool_layers"] = {}
    for t in tools:
            zt = sorted({zz for zz in zs for s in segs[zz] if s[6] == t and s[4] not in NOT_PART})
            print(f"    T{t}: {len(zt)} layers, Z {zt[0]} .. {zt[-1]}")
    tower = [zz for zz in zs if any(s[4] == "Prime tower" for s in segs[zz])]
    print(f"prime tower: {len(tower)} layers" + (f" (Z {min(tower)} .. {max(tower)})" if tower else ""))

    cl = Counter()
    for zz in zs:
        if seam[zz]:
            cl[tuple(round(v) for v in seam[zz][0])] += 1
    print("first outer-wall start per layer, rounded to 1 mm (where the seam lands): "
          + ", ".join(f"({x}, {y}): {n}" for (x, y), n in cl.most_common(5)))
    iron = [zz for zz in zs if any(s[4] == "Ironing" for s in segs[zz])]
    print(f"ironing on layers: {iron or 'none'}")

    if a.png:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(16, 8))
        for zz, p, wall in plots:
            for mm, c in ((wall, "red"), (~wall, "orange")):
                ax1.scatter(p[mm, 0], p[mm, 1], s=2, color=c)
                ax2.scatter(p[mm, 0], np.full(mm.sum(), zz), s=2, color=c)
        ax1.set_title("over air, plan view (red = walls, orange = other)")
        ax2.set_title("over air, side view (x against print Z)")
        for ax in (ax1, ax2):
            ax.set_aspect("equal")
        fig.tight_layout()
        fig.savefig(a.png, dpi=70)
        print("wrote", a.png)

    worst = walls[0][0] if walls else 0.0
    bad = [r for r in walls if r[0] > a.max_air]
    notes = []
    cfg = meta["settings"]
    if cfg.get("printer_model") == "Bambu Lab H3C" and cfg.get("curr_bed_type") == "Textured PEI Plate":
        for key, ref in (("initial_layer_line_width", 0.5), ("initial_layer_infill_line_width", 0.6)):
            if key in cfg and not cfg[key].endswith("%") and float(cfg[key]) < ref:
                notes.append(f"{key} {cfg[key]} mm below local 0.20 Standard reference {ref}. Check adhesion.")
    if any(f.startswith("Support") for f in feats):
        notes.append("Supports excluded from overlap. Inspect interface and Z clearance in Studio.")
    if "1" in cfg.get("filament_is_mixed", "").split(","):
        notes.append("Mixed colors. Check actual sublayer heights, order and visible swatches separately.")
    if "TPU" in cfg.get("filament_type", ""):
        notes.append("TPU. Confirm drying, routing, first two layers after restart and mechanical capture.")
    if cfg.get("printer_model") != "Bambu Lab H3C":
        notes.append("No confirmed H3C profile in header. Check machine, tool rack and plate.")
    if box:
        notes.append("Local selection only. Check the whole plate before handoff.")
    if len(tools) > 1 and not tower:
        notes.append("Multi-tool part without a tower. Check first lines after changes.")
    if bridges:
        notes.append("Review bridge anchoring and span. Bridges do not decide the wall result.")
    meta.update(layers=len(zs), wall_result="FAIL" if bad else "PASS", longest_wall_mm=worst,
                wall_failures=len(bad), worst_walls=walls[:10], longest_bridge=bridges[:1],
                run_fields=["mm", "z", "x", "y", "feature"], part_tools=tools,
                part_tool_transitions=swaps, tower_layers=len(tower), review=notes,
                feature_mm={k: round(v, 2) for k, v in per_feature.items()})
    meta["checker_sha256"] = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
    if a.json:
        a.json.write_text(json.dumps(meta, indent=2, allow_nan=False) + "\n")
    print("Scope: wall overlap only. Inspect adhesion, dimensions, material and finish separately.")
    for note in notes:
        print("REVIEW:", note)
    if bad:
        print(f"FAIL: {len(bad)} wall stretches over air longer than {a.max_air} mm. "
              "Fix the geometry or support it. Do not raise the limit to pass.")
        for group, title in (([r for r in bad if r[1] == zs[1]], "layer 2 (check F1)"),
                             ([r for r in bad if r[1] != zs[1]], "above layer 2")):
            if group:
                r = group[0]
                print(f"  {title}: {len(group)}, longest {r[0]:.2f} mm at Z {r[1]}, x {r[2]}, y {r[3]} ({r[4]})")
        sys.exit(1)
    print(f"PASS: longest wall stretch over air {worst:.2f} mm (limit {a.max_air} mm)")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, zipfile.BadZipFile, EOFError) as exc:
        die(str(exc))
