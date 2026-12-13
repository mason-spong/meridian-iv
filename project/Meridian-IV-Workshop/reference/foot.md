# Meridian IV first-layer fit check

**Check the seating surfaces before reading the dials.** A small flare can tilt a stock or lift the saddle at one end. The model predicts contact at just 0.01 mm of extra spread per edge on several of these surfaces. This is a sensitivity test. It does not establish the actual flare, fit or stiffness of a print.

**These are uncompensated geometry results.** A separate slicer trial uses 0.10 mm elephant-foot compensation on plates 00, 02, 03, 04 and 05. See the main field book for the final settings. An offset in the slicer does not guarantee the same correction in a printed edge. Check a trial fit before committing to the full set.

## Where to inspect first

| Assembly | First sampled spread with overlap, mm per edge | Inspection and fit |
| --- | --- | --- |
| Stock feet 10 and 20 on bed 01 | 0.01 | Check the outer ends of both soles at X6 and X286 on a flat surface. Remove any raised lip locally. Confirm both feet sit flat before tightening. |
| Saddle 40 on rail 01 and gib 52 | 0.01 at the rail, zero on the tapered gib contact | Inspect the **right-hand** rail opening at X163. A ridge over the top lands can lift the saddle. Check the gib pocket on the same end. Check the stepped **left-hand** end of 52 against the rail too, which first overlaps at 0.125. |
| Cross gib 66 against guide 44 and slide 60 | 0.01 at slide 60, 0.15 at guide 44 | Inspect the front opening of the gib pocket on **60**, around Y−137. Both bottom edges of 66 have 0.32 mm of relief tapering out over 0.40 mm. This helps at the inclined face of 44. It leaves the pocket entrance on 60 sensitive to spread. |
| Spindle 11 and arbor 12 | Zero on the sloping seat, 0.025 at mid-height | Inspect the bore lip at X87. The nominal radial difference at the cone is 0.02 mm. A ridge can stop the arbor short. Check concentric seating without altering the main cone or thread flanks. |
| Guide keys 45 and 46 | 0.075 at saddle 40, 0.10 at guide 44 | Inspect the first-layer edges of the keys and the right-hand entrances. Fit alternately. Check the guide stays flat. |

Withdrawing gib 52 an extra 3 mm did not eliminate the high spot at the entrance of saddle 40. Withdrawing 66 by a further 5 mm and shifting it 0.05 mm toward +X improved clearance at the inclined face, yet the slide entrance still caught at 0.01 mm. Check for a lip there before tightening any taper. Verify smooth movement at both ends of travel.

## Threads, thrust faces and index

The four front-facing female thread starts on 60, 64, 68 and 69 first overlap the centered screw 62 at 0.175 mm of growth. All four stay clear through 0.20 mm when tested only at mid-height. The difference is the slope of the helix over a 0.20 mm course. With the opposing flanks biased 0.245 mm axially, the flat course already touches at zero growth. The same effect appears at 14, 20 and 23 with the hub or quill threads biased toward contact. Check each thread start for a turned-in lip. Run the screws by hand before locking. Set the locks by feel and verify free travel again after release.

The fork 63 clears the screw and nut in the sampled insertion positions. With the fork seated 3 mm to the left and only 0.01 mm of end clearance, the right end of 63 first overlaps nut 68 at 0.025 mm spread. Check the front edge of the fork before taking up endplay. Pointer 67 first catches slide 60 at 0.075 mm spread in the reference position. Leaving it 2 mm farther out moved this to 0.125 mm. With the pointer 2 mm farther in, it drops to 0.01 mm.

No first-layer overlap above the reporting limits appeared on the 40/41 or 41/53 thread pairs in the sampled feed travel or six-tooth adjustment. Part 41 prints on its wheel face. The printed end of 40 is relieved around the screw, and the printed mouth of 53 is countersunk. Check the full threads independently. A clear first layer cannot establish running clearance along the shaft.

## Reproduce the screen

Run `python3 foot.py` in the source folder. The script reads the assembly STLs and the print rotations in `manifest.json`. The starting fork 54 and gib 66 are both 0.20 mm back along Y. Gib 66 is shifted 0.002 mm toward +X to center the 0.004 mm lateral clearance. It checks all 1,431 pairs of 54 components in the installed position, then selected pairs during travel, seating and adjustment. Results are in `foot.json`.

The test expands the mid-height perimeter of the first layer in the plane of the print bed, including expansion into holes. Tested amounts per edge are 0, 0.01, 0.025, 0.05, 0.075, 0.10, 0.125, 0.15, 0.175 and 0.20 mm. Each footprint is extruded 0.20 mm, or 0.10 mm for insert 61, then returned to its installed orientation. Each pair reports the largest overlap of either course with the opposite ideal part or of the two courses with each other. A second check compares each footprint with the opposite mesh at mid-height only.

A zero-spread hit can arise from representing a slope with a flat course. The reporting floors are 0.0002 mm³ for volume and 0.0005 mm² for area. Values describe the first sampled hits. Actual printer limits and compensation settings require a test print. No bead curvature, slicer compensation, later-layer steps, compression or wear is modeled.
