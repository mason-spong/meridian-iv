# Meridian № 04

[Workshop](#explore) · [Design conversations](conversations/Transcript.md) · [Film source](film/README.md) · [MIT](LICENSE)

**Unprinted digital prototype**

This hand-cranked wax lathe has never been printed, assembled or physically tested. All images show a simulation. The design has no demonstrated cutting performance, dimensional accuracy, service life or safe operating envelope.

![Rendered navy and brass miniature lathe with a wax blank and two bench clamps](project/Meridian-IV-Workshop/images/Meridian.jpg)

## Explore

- **Find the files.** Open the repository’s Releases tab for the downloadable packages. During private review the release is a draft visible to maintainers. You can also [build from source](docs/REBUILD.md).
- **Try the lathe.** Extract the Demo ZIP and open Meridian IV.html in a WebGL browser. No server or account is required. Drag to orbit, tap Crank to turn and use the question mark for the first simulated pass.
- **Inspect the design.** Extract the Workshop ZIP and open Guide.html. Select **Unprinted prototype** in the packaged viewer for the guide, project story and downloads.
- **Read the [design conversations](conversations/Transcript.md).** Thirty exchanges about the machine, the simulator and the film. See the [chapter notes](conversations/README.md) for engineering context.
- **Review the [manufacturing plan](docs/PRINT-STATUS.txt).** The nine editable H3C projects include three trials. Plate 14 is an optional joint sample. Recheck profiles and slice locally. No machine job is supplied.
- **Reproduce the [digital release](docs/REBUILD.md).** The full checkout contains source, design snapshots, calibration assumptions and renderer inputs. See [checksums](docs/SHA256SUMS) and [review notes](docs/REVIEW.md).
- **[Make the film](film/README.md).** Inspect the camera, render a proof, rebuild the score or export a 68-second study using the simulator.
- **Stage the website.** See [hosting and local checks](docs/HOSTING.md) for the CDN and versioned GitHub downloads.

## Inside the machine

| Question | Start here |
| --- | --- |
| How is the machine modeled? | [Base geometry](project/Meridian-IV/core.py), [feed](project/Meridian-IV/feed.py), [bench jaws](project/Meridian-IV-Workshop/jaws/jaws.py), [carriage pointer](project/Meridian-IV-Workshop/source/pointer.py) |
| What changes the wax? | [Mechanics](project/Meridian-IV-Workshop/source/engine.js) and [curl formation](project/Meridian-IV-Workshop/source/chips.js) |
| How does the viewer work? | [Original renderer](project/Meridian-IV/viewer), [current assembly](project/Meridian-IV-Workshop/source/shop.js), [print shading](project/Meridian-IV-Workshop/source/filament.py), [opening](project/Meridian-IV-Workshop/source/opening.js) |
| What happens in the exploded view? | [Disassembly](project/Meridian-IV-Workshop/source/release.js), [transfer](project/Meridian-IV-Workshop/source/transfer.js), [sliced preview](project/Meridian-IV-Workshop/source/trays.js) |
| What has actually been checked? | [Simulation report](project/Meridian-IV-Workshop/reports/Playtest.md), [tall-part estimate](project/Meridian-IV-Workshop/reports/print-stability.json), [print manifest](project/Meridian-IV-Workshop/reports/build-plan.json) |

Development notes from earlier revisions are retained as references. The current Workshop guide supersedes them. The [MIT License](LICENSE) covers the original work, including the design files and film scripts. See [print and reuse permissions](docs/RIGHTS.md) and [third-party notices](THIRD-PARTY.md).
