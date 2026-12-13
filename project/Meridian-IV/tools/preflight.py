# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy"]
# ///
"""Slice one local Print Hub H3C project in a fresh directory, then check it. Never sends a job."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import zipfile

STUDIO = Path("/Applications/BambuStudio.app/Contents/MacOS/BambuStudio")


def compare(old, new):
    """Expose drift without treating a different hash as a diagnosis."""
    changes = {}
    for k in ("studio", "layers", "time", "grams", "part_tool_transitions", "wall_result", "longest_wall_mm",
              "checker_sha256", "step_mm", "min_rest_mm", "max_air_mm", "box"):
        if old.get(k) != new.get(k):
            changes[k] = [old.get(k), new.get(k)]
    for key in sorted(old["settings"].keys() | new["settings"].keys()):
        a, b = old["settings"].get(key), new["settings"].get(key)
        if a != b:
            changes[key] = [a, b]
    return changes


def check_rack(report):
    cfg = report["settings"]
    if cfg.get("printer_model") != "Bambu Lab H3C":
        raise ValueError("H3C profile missing from slice")
    slots = cfg.get("filament_nozzle_map", "").split(",")
    rack = cfg.get("extruder_nozzle_volume_type", "").split(",")
    diameters = cfg.get("filament_diameter", "").split(",")
    materials = cfg.get("filament_type", "").split(";")
    for tool in report["part_tools"]:
        if tool >= min(len(slots), len(diameters), len(materials)) or not slots[tool].isdigit():
            raise ValueError(f"T{tool} mapping missing")
        slot = int(slots[tool])
        if slot >= len(rack) or not rack[slot]:
            raise ValueError(f"T{tool} rack position missing")
        diameter = float(diameters[tool])
        if diameter not in (1.75, 2.85) or (diameter == 2.85) != (rack[slot] == "TPU285"):
            raise ValueError(f"T{tool} filament diameter and rack type disagree")
        print(f"T{tool} {materials[tool]} {diameter} mm, slice rack position {slot+1} ({rack[slot]})")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("project", type=Path, help="trusted local, unsliced, single-plate H3C 3MF")
    ap.add_argument("output", type=Path, help="new directory, preferably under the project's build/")
    ap.add_argument("--compare", type=Path, help="earlier report.json for the same part")
    a = ap.parse_args()
    project, out = a.project.resolve(), a.output.resolve()
    with zipfile.ZipFile(project) as z:
        if any(n.lower().endswith(".gcode") for n in z.namelist()):
            ap.error("already sliced. Run tools/gcode_check.py directly on the exported plate")
        cfg = json.loads(z.read("Metadata/project_settings.config"))
        if cfg.get("printer_model") != "Bambu Lab H3C":
            ap.error("expected a local project with an embedded H3C profile")
    baseline = json.loads(a.compare.read_text()) if a.compare else None
    out.mkdir(parents=True, exist_ok=False)
    with project.open("rb") as src:
        project_hash = hashlib.file_digest(src, "sha256").hexdigest()
    cmd = [STUDIO, "--debug", "2", "--slice", "0", "--outputdir", out, "--export-3mf", "sliced.3mf", project]
    with (out/"studio.log").open("wb") as log:
        cli = subprocess.run(cmd, stdout=log, stderr=subprocess.STDOUT)
    if cli.returncode or not (out/"result.json").exists():
        ap.error(f"Studio failed. Inspect {out/'studio.log'}")
    r = json.loads((out/"result.json").read_text())
    if r.get("return_code") != 0 or len(r.get("sliced_plates", [])) != 1:
        ap.error("need one successfully sliced plate. Inspect result.json and studio.log")
    plate = r["sliced_plates"][0]
    raw = out/"walls.json"
    result = subprocess.run([sys.executable, Path(__file__).with_name("gcode_check.py"),
                             out/"sliced.3mf", "--json", raw])
    if result.returncode not in (0, 1) or not raw.exists():
        ap.error("wall analysis incomplete")
    report = json.loads(raw.read_text())
    check_rack(report)
    report["project_sha256"] = project_hash
    report["project"] = project.name
    main_g = sum(f["main_used_g"] for f in plate["filaments"])
    total_g = sum(f["total_used_g"] for f in plate["filaments"])
    report.update(part_g=round(main_g, 2), other_g=round(total_g-main_g, 2))
    print(f"Studio estimate {report.get('time', '?')}, {main_g:.2f} g part + {total_g-main_g:.2f} g other")
    report["review"].append("Confirm Studio Preview, physical tool assignment, plate and sample results before sending.")
    if plate.get("warning_message"):
        report["review"].append(plate["warning_message"])
    log = (out/"studio.log").read_text(errors="replace")
    for severity in ("warning", "error"):
        count = log.count(f"[{severity}]")
        if count:
            report["review"].append(f"Studio logged {count} {severity} lines. Inspect studio.log.")
    if baseline:
        same = baseline["gcode_sha256"] == report["gcode_sha256"]
        report["baseline_gcode_sha256"] = baseline["gcode_sha256"]
        report["changes"] = compare(baseline, report)
        print("Identical G-code" if same else "G-code changed. Repeat affected checks.")
        for key, (before, after) in report["changes"].items():
            print(f"  {key}  {before} -> {after}")
    (out/"report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"Review {out/'report.json'}")
    for note in report["review"]:
        print(" •", note)
    return result.returncode


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, KeyError, zipfile.BadZipFile) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(2)
