# Meridian № 04

**[Try the lathe in your browser](https://masonspong.com/projects/meridian/)** · [Watch the launch film](https://www.youtube.com/watch?v=0kmZ85pZ2b0) · [Design conversations](conversations/Transcript.md) · [Film source](film/README.md) · [MIT](LICENSE)

Turn the crank, cut a groove in wax, then take the lathe apart to see how it works. Tap the question mark for a walkthrough of your first cut.

**Unprinted prototype.** This hand-cranked lathe has never been printed, assembled or physically tested. All images are renders. Fit, accuracy, durability and safe operation remain unverified.

![Rendered navy and brass miniature lathe with a wax blank and two bench clamps](project/Meridian-IV-Workshop/images/Meridian.jpg)

## Explore

- **Use it offline.** Download the Demo ZIP from [Releases](https://github.com/mason-spong/meridian-iv/releases), extract it and open `Meridian IV.html` in a WebGL browser.
- **Inspect the design.** Open the [illustrated build guide](https://masonspong.com/projects/meridian/Guide.html) or download the Workshop ZIP for the guide, model and engineering reports.
- **Read the [design conversations](conversations/Transcript.md).** Follow 19 chapters of prompts, replies and expandable progress updates. Jump to [the clamp redesign](conversations/chapters/06.md), [wax and chips](conversations/chapters/10.md) or [the final cut](conversations/chapters/18.md).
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
