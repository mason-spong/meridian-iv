# Meridian IV · Workshop edition

**Unprinted prototype. Never assembled or physically tested.** All demonstrations and images are simulated.

Start with [the illustrated build guide](Guide.html) or [operate the machine](Workshop.html) in a current WebGL browser. Both run locally. [Workshop.glb](Workshop.glb) shows 65 installed parts with a bare feed rim, the gold selector in its right detent and the jaws set for a 25 mm desk. Key 55 hangs from a raised stand behind the carriage. Use the upper rim of wheel 41 for short feed strokes. The holes receive the key. The GLB omits the desk and wax.

Hold Left or Right to feed by hand or tap for 0.10 mm of screw motion. Reversing takes up play. Align the wheel before fitting the key, then park it to free the feed. Choose **Recessed band** to reproduce the film on solid stock. Open **?** for the sequence. The 0.10 mm band has a 0.30 mm center groove. Both depths are radial and measured from the original surface.

The interactive demo is a single file. Share **Workshop.html** by itself. Open it in a WebGL browser. Choose **?** for the first cut, **H** to hide the on-machine controls, and the shaded circle for lighting and surface settings. The 3MF projects, GLB and build guide are separate files.

[Watch the opening](images/Arrival.mp4) · [Startup measurements](reports/Arrival.md)

[Viewer tests and limitations](reports/Playtest.md) · [Bench](images/Meridian.jpg) · [Cutting edge](images/Tooling.jpg) · [Layer detail](images/Inlay.jpg)

**Unprinted engineering prototype for hand power and soft wax only.** Use the [nine-job print set](Meridian-IV-Prints.zip) for the editable H3C projects. Use the socketed bed 01 and clamp plate 12 together. Covers 104 and 114 are optional alternatives to the clamps.  Omit old parts 15, 16 and the removable white keeper. The old field book illustrates the original assembly. Follow the Workshop guide for the controls, selector and clamps.

Choose Explode (E) to inspect the fitted parts on the bench. Tap the percentage to pause, scrub the sequence or search for a part number. Done returns to the same workpiece with the spindle stopped. Use the long grip 121. The short knob 125 balances it.

Trace a visible wheel face or roll its edge along the white arrows. On a phone, drag the bench to orbit and pinch to zoom. The speaker toggles sound. Tap a stationary wheel for signed degrees, hold Shift for fine control and use Space for steady cranking. After a reversal, Seat dial takes up play without changing depth. Withdraw clears a bind. Wax → Sweep chips clears the pile. Bench → Show flush covers demonstrates jaw removal.

Choose **Explode → Print plates** to explore seven production plates (55 h 55 min). The installed parts travel to their print positions. Tap **Parts** to reverse the move. The separate 00 view shows only the reusable index key and blunt insert. Its time includes all the fit samples in the actual job. Keep both parts. Trial 11 and optional 14 stay outside the viewer. Drag to pan, Shift-drag to orbit, scroll to zoom or select a plate by label, menu or arrows. Click a part here or in Explode for its materials, nozzle, line width, layers, wall and infill settings. Scrub the slider or press Play for the build sequence. The exposed layers use compressed Studio slice paths, lower surfaces use clipped models and finished parts show full geometry. All projects have supports off. Tower toggles the prime structure. The textured PEI appearance and transitions are illustrative.

[Listen to a short stereo capture](reports/Workshop.wav) from the viewer. The tool meets wax near 4 seconds and disassembly starts near 6 seconds. Screw movement, slide travel, spindle load, removed wax and chip impacts drive separate sounds. During Explode, turning threads and sliding fits sound while they are in contact. The sound is synthesized from the simulated motion and estimated material response.

**Print order** · Complete 00 → 11 → 07 and the fit and wax checks first. The six remaining jobs are 01, 02+05, 03+04, 06, 12 and 13. Studio estimates 59 h 06 min. The individual 02 through 05 projects remain archived as source inputs for the comparative reports. Do not print them in addition to the combined jobs.

Watch the wheel-down feed screw on 03+04 for movement above 160 mm. Check the [print-stage bending study](reports/print-stability.json) and [guide](Guide.html#paired). The first-layer footprint and assumed stiffness cannot guarantee print success.

The separate [14 joint sample](sample/14-Joint.3mf) tests unloaded fit and appearance. Review [the actual sliced marks](images/Proof.png) and the [seating diagram](jaws/Joint.png). All projects need local review and a fresh slice. Studio logged T65535 during end processing. The original fine plate also had TPU285 configuration diagnostics. Check the installed printer profile, nozzles and spool mapping, and resolve errors before sending. The preview contains compressed extrusion coordinates. No executable printer commands are included.

- [Handwheel, counterpoise and feed rim](handles/README.md)
- [Cross slide and selector](shuttle/Selector.md)
- [Clamps and bench dimensions](jaws/README.md)
- [Restraint calculations and acceptance checks](restraint/README.md)
- [Installed parts](reports/Parts.csv) and [slice ledger](reports/build-plan.json)
- [Reproduction notes](source/README.md)
