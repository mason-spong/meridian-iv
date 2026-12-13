# Reviewing Meridian № 04

**Unprinted, unassembled, physically untested.** The purpose of this release is to demonstrate the software and invite design review.

## Show walkthrough

1. Open the Demo ZIP locally and extract it. Open Meridian IV.html. The drawing transitions into a rendered machine. The prototype status opens an explanation.
2. Drag to orbit. Click Crank, watch the spindle, then click it again. Use the help panel to try a simulated cut.
3. Select Explode. Pause and scrub the disassembly. Select one component for its materials, nozzle and layer settings.
4. Open Print plates. Choose a plate, move down a few layers and play the build. These paths are from a slicer. A toolpath does not establish successful printing.
5. For a longer walkthrough, extract the Workshop ZIP and open Workshop.html. Its prototype menu includes the illustrated build guide, source download, print projects and making-of.

## What the checks establish

The renderer uses archived mesh coordinates and slice data. Automated tests compare removed volume to simulated shavings, exercise changes of direction, sample chip motion and run long passes. The static site test opens the prototype notice, checks controls, starts the spindle and steps a plate. None of these tests measures real friction, backlash, temperature, material strength or cutting loads.

The making-of uses selected excerpts. The print plate shown in the viewer is an illustration. See [print status](PRINT-STATUS.txt) for archived slicer diagnostics and [component credits](../THIRD-PARTY.md) for dependencies.
