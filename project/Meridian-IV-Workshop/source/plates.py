"""Build editable H3C plates from the plate-coordinate STLs listed in print.json.

    python3 plates.py [plate ...] [--no-slice]

Use the Mac installation of Bambu Studio and the Print Hub preflight checker.
Each run leaves its own intermediate files and reports under build/. Nothing is sent.
"""
from argparse import ArgumentParser
from collections import defaultdict
from pathlib import Path
from tempfile import mkdtemp
from xml.etree import ElementTree as ET
import json
import math
import os
import re
import struct
import subprocess
import zipfile

HERE = Path(__file__).resolve().parent
APP = Path("/Applications/BambuStudio.app/Contents")
STUDIO = APP / "MacOS/BambuStudio"
RECIPES = APP / "Resources/filament_mixing/standard_color_recipes.json"
SYSTEM = Path.home() / "Library/Application Support/BambuStudio/system/BBL"
PRESETS = {
    "machine": "Bambu Lab H3C 0.4 nozzle",
    "process": "0.20mm Standard @BBL H3C",
    "filament": "Bambu PLA Palette @BBL H3C",
}
PALETTE = dict(W="#FFFFFF", K="#000000", N="#042F56", B="#5B6579", G="#E4BD68", S="#A6A9AA")
def material(c,fine):
    name=dict(W='Palette',K='Palette',N='Matte').get(c,'Basic')
    return f'Bambu PLA {name} @BBL H3C'+(' 0.2 nozzle' if fine else '')
def is_fine(rows):return rows[0]['plate'].endswith('-Fine')
def tools(rows):return ['W'] if is_fine(rows) else list(PALETTE)

# Two solid layers immediately underneath an inlay keep its internal walls off sparse infill.
# The project retains its uniform 0.20 mm layer height.
BACKING = {"60-Cross-slide":[(5.4,6),(7.6,8),(14.4,16.2),(50.4,51.8),(78,80),(80,82.4),(82.4,84),(87,91),(103,104),(106.8,108.2),(105.4,106),(146.6,147),(148,148.4)],"01-Bed":[(0.8,1.2),(2.2,2.6),(6.6,7.0),(17.8,18.2)]}
BACKING.update({"40-Saddle":[(32.4,32.8)]})
BACKING.update({p: [(2.6,3.0),(4.2,4.6),(26.0,28.6),(31.2,32.0),(33.8,35.0),(37.4,38.8),(41.6,42.6),(43.0,43.8),(65.0,65.4),(66.6,67.0),(68.6,69.0)] for p in ["10-Headstock","20-Tailstock"]})
BACKING["13-Handwheel"]=[(10.2,10.6)]
BACKING["96-Legend"]=[(1.4,3.8),(5.4,6.2)]
BACKING.update({p:[(23.2,24.6)] for p in ("100-Anchor","110-Anchor")})
BACKING["150-Seat"]=BACKING["01-Bed"]
BACKING["151-Crown"]=BACKING["100-Anchor"]
def studio_env(work):
    """Keep CLI window recovery state separate from any interactive Studio session."""
    local = work / "app-state"
    local.mkdir(exist_ok=True)
    return dict(os.environ, CFFIXED_USER_HOME=str(local))


def flat(kind, name):
    """Resolve the include/inherits chains Studio's CLI ignores."""
    d = json.loads((SYSTEM / kind / f"{name}.json").read_text())
    out = flat(kind, d["inherits"]) if d.get("inherits") else {}
    for inc in d.get("include", []):
        extra = flat(kind, inc)
        out.update({k: v for k, v in extra.items() if k not in ("type", "name", "from", "instantiation")})
    out.update({k: v for k, v in d.items() if k not in ("inherits", "include")})
    return out


def assemble(rows, work):
    paths = {}
    fine=is_fine(rows)
    params=dict(PRESETS)
    if fine:params.update(machine='Bambu Lab H3C 0.2 nozzle',process='0.10mm Standard @BBL H3C 0.2 nozzle')
    for kind, name in params.items():
        data = flat(kind, name)
        data["from"], data["instantiation"] = "system", "true"
        paths[kind] = work / f"{kind}.json"
        paths[kind].write_text(json.dumps(data, indent=2))
    filaments=[]
    for c in tools(rows):
        f=work / f"filament-{c}.json"
        data=flat('filament',material(c,fine))
        data.update(instantiation='true',filament_colour=[PALETTE[c]])
        data['from']='system'
        f.write_text(json.dumps(data,indent=2))
        filaments.append(str(f))
    base = work / "base.3mf"
    args = [STUDIO, "--debug", "2", "--load-settings", f"{paths['machine']};{paths['process']}",
            "--load-filaments", ";".join(filaments),
            "--assemble", "--outputdir", work, "--export-3mf", base.name]
    with (work / "assemble.log").open("wb") as log:
        proc = subprocess.run(args + [r["file"] for r in rows], stdout=log, stderr=subprocess.STDOUT,
                              env=studio_env(work))
    if proc.returncode or not base.exists():
        raise RuntimeError(f"Studio could not build the base project. See {work / 'assemble.log'}")
    with zipfile.ZipFile(base) as archive:
        return {name: archive.read(name) for name in archive.namelist()}


def bounds(path):
    """Bounding box in bed coordinates, derived independently from the STL."""
    raw = path.read_bytes()
    if len(raw) == 84 + 50 * struct.unpack_from("<I", raw, 80)[0]:
        facets = struct.iter_unpack("<12x9f2x", memoryview(raw)[84:])
        points = (tri[i:i+3] for tri in facets for i in (0, 3, 6))
    else:
        points = (list(map(float, l.split()[1:])) for l in raw.splitlines() if l.strip().startswith(b"vertex "))
    lo, hi = [math.inf] * 3, [-math.inf] * 3
    for xyz in points:
        for i in range(3):
            lo[i] = min(lo[i], xyz[i])
            hi[i] = max(hi[i], xyz[i])
    return [(a + offset, b + offset) for a, b, offset in zip(lo, hi, (165, 160, 0))]


def boxes(rows):
    parts = defaultdict(list)
    for r in rows:
        parts[r["part"]].append(bounds(r["file"]))
    result = {}
    for part, regions in parts.items():
        box = [(min(r[i][0] for r in regions), max(r[i][1] for r in regions)) for i in range(3)]
        if abs(box[2][0]) > .001 or any(a < -.001 or a >= b or b > limit + .001
                                       for (a, b), limit in zip(box, (330, 320, 325))):
            raise ValueError(f"{part} is outside the bed or floating: {box}")
        result[part] = box
    return result


def foot(plate):
    if plate.endswith("-Fine"):return "0"
    if plate.startswith(("11-","12-","13-","14-")):return "0.1"
    if plate in ("00-Check","02-Stocks","03-Spindle","04-Feed","05-Slide"):return "0.1"
    # Preserve full land on small thread starts. Use compensation only where resliced and checked.
    return "0" if plate in ("08-Takeup","00-Check","02-Stocks","03-Spindle","04-Feed","05-Slide","07-Fine") else "0.15"


def settings(files, rows, left):
    key="Metadata/project_settings.config"
    cfg=json.loads(files[key])
    fine=is_fine(rows)
    keys=tools(rows)
    slots={k:i+1 for i,k in enumerate(keys)}
    assert all(r['color'] in keys for r in rows)
    colors=[PALETTE[k] for k in keys]
    n=len(keys)
    assert cfg["printer_model"]=="Bambu Lab H3C" and cfg["layer_height"]==("0.1" if fine else "0.2")
    cfg.update(
        filament_colour=colors, filament_multi_colour=colors, filament_colour_type=["1"] * n,
        filament_settings_id=[material(k,fine) for k in keys], filament_map=["1"] * n,
        flush_volumes_vector=["140"] * (2 * n),
        flush_volumes_matrix=["0" if i == j else "140" for i in range(n) for j in range(n)],
        filament_is_mixed=["0"]*n,filament_mixed_components=[""]*n,filament_mixed_sublayer_ratios=[""]*n,
        filament_mixed_gradient=["0"] * n, filament_mixed_gradient_range=[""] * n,
        filament_mixed_gradient_curve=[""] * n, enable_mixed_color_sublayer="0",
        extruder_nozzle_stats=["Standard#8|TPU285#1"], extruder_nozzle_stats_new=["Standard#8|TPU285#1"],
        extruder_nozzle_count=["9"], extruder_nozzle_slot=[str(i) for i in range(9)],
        extruder_nozzle_diameter=["0.4"] * 8+["0.2"], extruder_nozzle_volume_type=["Standard"] * 7 + ["TPU285", "Standard"],
    )
    overrides = dict(curr_bed_type="Textured PEI Plate", enable_support="0", wall_loops="4",
                     wall_generator="arachne", sparse_infill_density="15%", outer_wall_speed="60",
                     brim_type="no_brim", enable_prime_tower="1", elefant_foot_compensation=foot(rows[0]["plate"]),
                     prime_tower_width=str(min(60, max(25, math.floor(left) - 20))),
                     wipe_tower_x=["7"], wipe_tower_y=["140"])
    if fine:
        overrides.update(sparse_infill_pattern="rectilinear",outer_wall_speed="30",enable_prime_tower="0",initial_layer_print_height="0.1",
                         initial_layer_line_width="0.24",initial_layer_infill_line_width="0.24",sparse_infill_density="95%")
    if rows[0]["plate"][:2] in ("12","13","14"):overrides.update(top_shell_layers="6",bottom_shell_layers="6",wall_loops="6",sparse_infill_density="45%",sparse_infill_pattern="gyroid")
    if rows[0]["plate"].startswith("13-"):overrides.update(sparse_infill_density="95%",sparse_infill_pattern="rectilinear")
    if rows[0]["plate"].startswith(("12-","14-")):
        overrides.update(initial_layer_line_width="0.42",initial_layer_infill_line_width="0.45",wall_transition_angle="6",wall_distribution_count="2")
    for k, v in overrides.items():
        old = cfg.get(k)
        cfg[k] = [v] * len(old) if isinstance(old, list) and not isinstance(v, list) else v
    cfg["different_settings_to_system"] = [";".join(sorted(overrides))] + [""] * (n + 1)
    cfg["inherits_group"] = [""] * (n + 2)
    files[key] = json.dumps(cfg, indent=2).encode()
    return slots


def group_objects(files, rows, plate, slots):
    """Replace the CLI's single assembly with one movable object per named part."""
    import uuid
    core = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02"
    prod = "http://schemas.microsoft.com/3dmanufacturing/production/2015/06"
    for prefix, url in [("", core), ("p", prod)]:
        ET.register_namespace(prefix, url)
    cfg_key, model_key = "Metadata/model_settings.config", "3D/3dmodel.model"
    cfg, model = ET.fromstring(files[cfg_key]), ET.fromstring(files[model_key])
    model.set("xmlns:BambuStudio", "http://schemas.bambulab.com/package/2021")
    model.find("{*}metadata[@name='Title']").text = plate
    stock = cfg.find("object")
    by_name = {v.find("metadata[@key='source_file']").get("value"): v for v in stock.findall("part")}
    if len(by_name) != len(rows) or set(by_name) != {r["file"].name for r in rows}:
        raise ValueError("Studio import mismatch. Use unique file names on each plate.")
    components = {c.get("objectid"): c for c in model.findall(".//{*}component")}
    cfg.remove(stock)
    bed = cfg.find("plate")
    bed.find("metadata[@key='plater_name']").set("value", plate)
    bed.remove(bed.find("model_instance"))
    resources, build = model.find("{*}resources"), model.find("{*}build")
    resources.remove(resources.find("{*}object"))
    build.remove(build.find("{*}item"))
    groups = defaultdict(list)
    for row in rows:
        groups[row["part"]].append(row)
    ranges = ET.Element("objects")
    for i, (name, group) in enumerate(groups.items()):
        if name in BACKING:
            # Studio indexes height modifiers by object ordinal, not the mesh resource ID.
            entry = ET.SubElement(ranges, "object", id=str(i + 1))
            for start, end in BACKING[name]:
                interval = ET.SubElement(entry, "range", min_z=str(start), max_z=str(end))
                if name=="60-Cross-slide" and start==80:ET.SubElement(interval, "option", opt_key="wall_loops").text = "14"
                ET.SubElement(interval, "option", opt_key="layer_height").text = "0.2"
                ET.SubElement(interval, "option", opt_key="sparse_infill_density").text = "100%"
        oid = str(len(rows) + 1 + i)
        obj = ET.SubElement(resources, "object", {"id": oid, f"{{{prod}}}UUID": str(uuid.uuid4()), "type": "model"})
        children = ET.SubElement(obj, "components")
        meta = ET.Element("object", id=oid)
        cfg.insert(i, meta)
        if name=="150-Seat":
            for key,val in [("wall_loops","4"),("sparse_infill_density","15%"),("elefant_foot_compensation","0.15")]:
                ET.SubElement(meta,"metadata",key=key,value=val)
        if name in ("13-Handwheel","41-Longitudinal-feed","62-Depth-dial"):
            ET.SubElement(meta,"metadata",key="elefant_foot_compensation",value="0")
        ET.SubElement(meta, "metadata", key="name", value=name)
        ET.SubElement(meta, "metadata", key="extruder", value=str(slots[group[0]["color"]]))
        stat = ET.SubElement(meta, "metadata")
        faces = 0
        for region in group:
            part = by_name[region["file"].name]
            children.append(components[part.get("id")])
            # The component already carries its original plate-coordinate translation.
            part.find("metadata[@key='matrix']").set("value", "1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1")
            faces += int(part.find("mesh_stat").get("face_count"))
            part.find("metadata[@key='extruder']").set("value", str(slots[region["color"]]))
            part.find("metadata[@key='name']").set("value", f"{name} ({region['color']})")
            meta.append(part)
        stat.set("face_count", str(faces))
        ET.SubElement(build, "item", {"objectid": oid, f"{{{prod}}}UUID": str(uuid.uuid4()),
                                      "transform": "1 0 0 0 1 0 0 0 1 165 160 0", "printable": "1"})
        inst = ET.SubElement(bed, "model_instance")
        for key, value in (("object_id", oid), ("instance_id", "0"), ("identify_id", str(100 + i))):
            ET.SubElement(inst, "metadata", key=key, value=value)
    if len(ranges):
        files["Metadata/layer_config_ranges.xml"] = ET.tostring(ranges, encoding="utf-8", xml_declaration=True)
    for key, tree in ((model_key, model), (cfg_key, cfg)):
        ET.indent(tree)
        files[key] = ET.tostring(tree, encoding="utf-8", xml_declaration=True)


def export(files, work, project):
    """Refresh the CLI's green thumbnails and normalize the object tree in Studio."""
    staging, rendered = work / "staging.3mf", work / "rendered.3mf"
    with zipfile.ZipFile(staging, "w") as archive:
        for name, data in files.items():
            if not name.endswith(".png"):
                archive.writestr(name, data)
    with (work / "render.log").open("wb") as log:
        args = [STUDIO, "--debug", "2", "--outputdir", work, "--export-3mf", rendered.name, staging]
        proc = subprocess.run(args, stdout=log, stderr=subprocess.STDOUT, env=studio_env(work))
        if proc.returncode or not rendered.exists():
            raise RuntimeError(f"Studio export failed. See {work / 'render.log'}")
    key = "Metadata/project_settings.config"
    with zipfile.ZipFile(rendered) as src, zipfile.ZipFile(project, "w", zipfile.ZIP_DEFLATED, compresslevel=5) as dst:
        for name in src.namelist():
            # Keep both rack descriptors. CLI re-export turns the older one into Standard#9.
            dst.writestr(name, files[key] if name == key else src.read(name))


def verify(work, expected, rows):
    out = work / "slice"
    result = json.loads((out / "result.json").read_text())["sliced_plates"][0]
    report = json.loads((out / "report.json").read_text())
    actual = {obj["name"]: obj["bbox"] for obj in result["objects"]}
    if actual.keys() != expected.keys():
        raise ValueError(f"Object mismatch with slice: {actual.keys() ^ expected.keys()}")
    for part, box in expected.items():
        b = actual[part]
        for (lo, hi), key, dim in zip(box, "xyz", ("width", "depth", "height")):
            if abs(b[key] - lo) > .02 or abs(b[key] + b[dim] - hi) > .02:
                raise ValueError(f"Position changed for {part}: slicer {b}, STL {box}")
    colors = "".join(tools(rows))
    used = {colors[t] for t in report["part_tools"]}
    intended = {c for r in rows for c in r["color"] if c.isalpha()}
    if used != intended:
        raise ValueError(f"Color mismatch: used {used}, expected {intended}")
    cfg = report["settings"]
    fine=is_fine(rows)
    for k, v in dict(layer_height="0.1" if fine else "0.2", wall_loops="6" if rows[0]["plate"][:2] in ("12","13","14") else "4", enable_support="0", wall_generator="arachne",
                     sparse_infill_density="95%" if fine or rows[0]["plate"].startswith("13-") else "45%" if rows[0]["plate"][:2] in ("12","14") else "15%", curr_bed_type="Textured PEI Plate", brim_type="no_brim",
                     elefant_foot_compensation=foot(rows[0]["plate"]), outer_wall_speed="30" if fine else "60").items():
        if set(cfg[k].split(",")) != {v}:
            raise ValueError(f"Unexpected sliced {k}: {cfg[k]}")
    # Tower deposition only. Ignore stationary primes, retracts and tool changes.
    extrude = re.compile(rb" E([.0-9]+)")
    tower, length, changes = False, 0, 0
    with (out / "plate_1.gcode").open("rb") as toolpath:
        for line in toolpath:
            if line.startswith(b"; FEATURE: "):
                tower = line.startswith(b"; FEATURE: Prime tower")
            elif line.startswith(b"; CP TOOLCHANGE START"):
                changes += 1
            elif tower and line.startswith((b"G1 ", b"G2 ", b"G3 ")) and (b"X" in line or b"Y" in line):
                m = extrude.search(line)
                if m:
                    length += float(m[1])
    density = float(json.loads((work / "filament.json").read_text())["filament_density"][0])
    tower_g = length * math.pi * (1.75 / 2)**2 * density / 1000
    report.update(seconds=round(result["total_predication"]), tower_g=round(tower_g, 2),
                  tower_percent=round(100 * tower_g / report["grams"], 1), toolchange_markers=changes,
                  by_color_g={colors[f["id"]-1]: round(f["total_used_g"], 2) for f in result["filaments"]},
                  boxes=actual)
    (work / "verified.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"{changes} tool changes, {tower_g:.2f} g tower ({report['tower_percent']}%), {report['by_color_g']}")


def build(plate, rows, root, checker, do_slice):
    work = Path(mkdtemp(prefix=plate + "-", dir=root / "build"))
    print(f"{plate}  {work}", flush=True)
    expected = boxes(rows)
    files = assemble(rows, work)
    slots = settings(files, rows, min(b[0][0] for b in expected.values()))
    group_objects(files, rows, plate, slots)
    project = root / "plates" / (plate + ".3mf")
    export(files, work, project)
    if not do_slice:
        return 0
    result = subprocess.run(["uv", "run", "--offline", "--python", "3.12", checker, project, work / "slice"],
                            env=studio_env(work))
    if result.returncode in (0, 1) and (work / "slice/report.json").exists():
        verify(work, expected, rows)
    return result.returncode


def main():
    ap = ArgumentParser(description=__doc__)
    ap.add_argument("plates", nargs="*")
    ap.add_argument("--manifest", type=Path, default=HERE.parent / "print.json")
    ap.add_argument("--checker", type=Path, default=HERE.parents[1] / "Meridian-IV/tools/preflight.py")
    ap.add_argument("--no-slice", action="store_true")
    args = ap.parse_args()
    root = args.manifest.resolve().parent
    for sub in ("plates", "build"):
        (root / sub).mkdir(exist_ok=True)
    groups = defaultdict(list)
    for row in json.loads(args.manifest.read_text()):
        if not re.fullmatch(r"[a-zA-Z0-9_ -]+", row["plate"]):
            raise ValueError(row["plate"])
        row["file"] = root / row["file"]
        groups[row["plate"]].append(row)
    if not args.no_slice and not args.checker.is_file():
        ap.error("Pass --checker /path/to/print-hub/tools/preflight.py")
    return max(build(plate, groups[plate], root, args.checker, not args.no_slice)
               for plate in args.plates or groups)


if __name__ == "__main__":
    raise SystemExit(main())
