# Rebuild the digital release

Use a clean checkout, including the entire project directory. Do not run the older CAD or Studio generator scripts in place first. The release builder creates an isolated temporary tree. No Bambu Studio, printer, account or internet access is needed during the build once dependencies are installed.

## Reference environment

The review build uses 64-bit macOS, CPython 3.13.5, zlib 1.2.12 and the pinned packages in requirements.txt. The base geometry packer uses clang++ with C++17 when available and otherwise has a Python fallback. Compression libraries, floating point rounding and exporter versions can change byte identity on other systems. SHA256SUMS is the reference for this edition. Use an empty dist directory when comparing outputs.

From the repository root with Python 3.13 and pip installed, run the following.

```sh
python3.13 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python tools/build.py --verify
.venv/bin/python tools/privacy.py .
```

Alternatively use uv with the pinned interpreter and the same requirements file.

```sh
uv venv --python 3.13.5
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python tools/build.py --verify
```

Add `--test` to run the additional simulation checks with Node installed. The review used Node 25.8.2. A source change that intentionally changes the output requires a fresh build without `--verify` and review of the new checksums. The build writes only the five deliverables and a checksum file to dist.

## Browser checks

Use a disposable folder with Playwright 1.62.1 available to Node, a Chrome or Chromium executable selected by CHROME_BIN and the extracted Web ZIP in a subfolder named host. Run tools/smoke.cjs by absolute path from that folder. For example, in a clean checkout with npm available, from the repository root use the following.

```sh
npm install --no-save --no-package-lock playwright@1.62.1
npx playwright install chromium
mkdir -p dist/check/host
unzip -oq dist/Meridian-IV-Web.zip -d dist/check/host
(cd dist/check && node ../../tools/smoke.cjs)
```

The test server binds to loopback only. To inspect the private web version manually, serve the extracted directory locally with `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/check/host` and visit http://127.0.0.1:8000/index.html. The Demo and Workshop editions open directly from disk.

## Scope

1. The base viewer reads the archived binary STL solids, assembly manifest and verified finish maps. The lab stage derives its intermediate page from that viewer and the keeper geometry. Both intermediate HTML files are rebuilt from source.
2. The current stage composes the Workshop controls, rendering, sound, mechanics, explosion routes and recorded layers. Its plate artwork is local. The assembled GLB is exported anew from the current solids.
3. The build verifies the SHA-256 of every selected editable 3MF against its project record and repackages the originals in the intended order. The paired plates replace four originals. It also checks for embedded G-code files, printer mismatch and archive corruption.
4. The demo, complete Workshop, Web, print set and assembly are packaged with fixed ZIP metadata. The source download inside the viewer is a compact reading copy. Use this full checkout to build.

The editable 3MFs, geometry snapshots, engraving, documentation media, rig routes and recorded slice maps are versioned source inputs. This build does not reproduce a proprietary slicer run, reconstruct every earlier design experiment, or perform a physical test. The historical scripts for changing CAD and slicing may use macOS fonts, installed Studio profiles, generated intermediate files and local tools. A change to geometry calls for new slices, measurements and review. Never use the earlier scripts as a release build command.

For private screening, run tools/privacy.py with an extra `--deny` file outside the checkout containing one sensitive literal per line. The checker reads archives, PDF text, structured image metadata and printable binary strings. It is a screening tool. Review images, wording and distribution permissions manually.

## Phone layout and plate visibility

With the same Playwright installation, extract Meridian-IV-Workshop.zip and run the following from a scratch directory. Replace the two paths with the local checkout and extracted Workshop paths. Use the Chromium executable above, or install the Playwright WebKit browser and set WEBKIT=1.

```sh
node /path/to/checkout/tools/mobile.cjs /path/to/Meridian-IV-Workshop/Workshop.html
WEBKIT=1 node /path/to/checkout/tools/mobile.cjs /path/to/Meridian-IV-Workshop/Workshop.html
```

The checks cover title and close control separation, focus, overflow, expanded sections, scrolling and dismissal in all five dialogs. The plate test checks three elevations, an empty build and return to the bench. Run the extracted Workshop's source/ui-check.cjs separately for the full toolbar, controls, menus and parts layout sweep. These are browser tests with simulated touch and viewport sizes.
