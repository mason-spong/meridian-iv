# 03 · What comes off the wax

> “It just looks like we’re deforming the mesh and then spawning a chip.”

The surface model tracks the wax around the spindle in 144 sectors, sampled every 0.05 mm along its length. An advancing cutter can touch a high spot, miss a low spot, then meet material again as the stock turns. The change in swept volume supplies the ribbon at the cutting edge.

A ribbon stays attached while material is being removed. After release, the simulation estimates drag and torque at seven points along the curl. The same shape can rest on the carriage, get nudged by another shaving and tumble when its support moves away.

The roughly 36 mm drop took only four clearly visible frames in one early 60 fps run. Giving detached curls their own slower clock brought that example to twelve. This is a deliberate visual compromise. It leaves the cutting clock alone, and it means the viewer cannot measure a real shaving’s fall time.

A long-cut test made two simulated passes along 54 mm of stock. The test counted the shavings drawn as their supports moved during disassembly. It checked that the viewer kept up with the pile. It did not establish that a printed cutting edge can shear wax.
