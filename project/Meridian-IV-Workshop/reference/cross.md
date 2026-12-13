# Meridian IV • Cross slide

All distances are in millimetres. Directions are given while facing dial 62. Right is +X. Infeed is +Y, away from the operator. The spindle centre is at Y = 0 and Z = 100.

## What turns and what travels

- 44 carries a downward tapered dovetail at its front end. The gold fork 63 fits across this dovetail and captures the neck of screw 62. The rear cone bears against the fork when cutting pressure pushes the tool outward. The opposing white thrust nut 68 sets end play. Gold nut 69 locks the adjustment.
- Screw 62 and nuts 68 and 69 turn together on the Y axis at X = 146, Z = 34 in the centred assembly. The female thread in the front leg of 60 moves the slide in either direction. A separate lock 64 tightens against the **rear** of that leg to load the same thread flank used on infeed.
- Slide 60 carries tool 61, lock 64, key 65, gib 66 and index 67. The whole assembly also moves with the saddle along X.
- One counterclockwise turn advances 2.50. There are 25 divisions. One interval corresponds to 0.10 nominal radial movement or 0.20 diameter change. Long marks are 0.50 apart radially. Treat the gold mark as a reference and note the actual reading at contact. The scale repeats every revolution.
- The model covers −2.20 to +2.00 relative to a nominal Ø26 blank, with the tip at Y = −13 at zero. This range is an operating limit. There are no calibrated end stops at those values.

## Assembly

1. Check the matching 12-long trial screw and nut by hand. Inspect the mating faces on 44, 60, 63 and 66 for first-layer flares or loose strings. Confirm 44 is fixed to the saddle with its keys. Start with the insert out.
2. With 60 off the machine, pass the narrow end of 66 into its front side channel. Leave about 4–6 projecting toward you initially. The short end gives room for loosening, up to 13 total projection. Test clearance to the dial at full withdrawal. The inclined face mates with the side of 44.
3. Thread dial 62 through the front leg of 60 from the operator side. Allow about 17 between the back of the wheel and the front of the leg. From the projecting cone end, thread on **64 first, then 69, then 68**. Leave 64 near 60 and a little room to insert the fork between 68 and the cone. The narrow neck and bulb pass through all three nuts.
4. Slide this unit onto 44 from the front. The rear cone must pass below the downward dovetail. Center the carriage. The right bearing can block 63 near the right end of travel. Slide 63 from the right toward the left, with its open slot toward the screw and the larger recess at the back. Its top groove engages the dovetail as the fork straddles the neck. Stop at a firm hand fit and check free rotation. In ideal geometry the right end finishes approximately 3 to the right of the narrower downward dovetail. Actual fit sets the position. Check that it stays seated.
5. Pull the wheel lightly toward you to seat the cone. Turn white nut 68 clockwise until it just touches 63, then back it off about a quarter turn as a starting point. Hold 68 and snug 69 clockwise against it. Check end play again with the nuts locked. Repeat in smaller increments until there is minimal axial play and free rotation through a full turn. A binding wheel needs more clearance. Test axial restraint in both directions.
6. Ease 66 farther inward to remove side rock while retaining smooth travel. The taper takes up 0.10 per 5 of insertion. Fit 67 from the front, narrow mounting end first, with the point over the rim. The marked centreline reads the top of the dial. Verify tip clearance at both ends of travel.
7. Prove motion and clamping with the blunt trial insert. Fit the selected insert in its V with the heel against the stop and snug draw key 65. Verify seating before taking a cut.

## Set depth

On the Workshop slide, first move [selector 140](../shuttle/Selector.md) left to its free detent. Follow the selector instructions for live infeed. The stopped procedure below applies with the teeth clear.

With the spindle stopped, hold 62 and release rear lock 64 **clockwise** about half a turn. Keep the lock from following the wheel while adjusting. Finish each setting by turning 62 **counterclockwise**, with a light outward bias on the wheel so the rear cone stays seated. For a reversal withdraw far enough to take up lost motion before approaching again. The nominal unjammed screw clearance alone gives about 0.51 axial lash. Recheck contact from the same direction.

Hold the dial angle steady. Turn 64 **counterclockwise** against the rear of 60 until finger snug, then let go and recheck the reading and tool position. If locking changes the setting, check thrust play, fork seating, thread fit and gib adjustment before continuing. Use modest finger force on the printed parts. Release the lock before turning the dial.

## Reproduce the checks

Run `python3 cross_test.py` in the source folder. It exports only to `build/cross/`, checks the cross slide material meshes, and writes `build/cross/results.json`. The tool insert uses the production blade when available.

The solid-intersection tests cover 43 nominal positions at 0.10 intervals, 22 released-lock positions, 17 slide insertion positions, 16 fork positions and 13 index positions. The 43 near-contact positions additionally seat the fork 3 to the left and the index 2 inward, leave 0.02 at the cone and 0.01 at the front race, and bias the mating thread flanks by ±0.245. The calculated one-sided axial allowance is 0.25 × 0.7375 / 0.73 ≈ 0.253.

At centre with the screw and rear lock fixed in the near-contact model, deliberately shifting 60 outward by 0.05 caused 5.72 mm³ of interference with 62. Shifting inward by 0.05 caused 20.31 mm³ with 64. Moving the screw stack ±0.50 from the nominal pose interfered with the fork at the expected thrust faces. These probes check the rigid load path. Printed fit, stiffness, creep, lock friction and achievable depth repeatability require bench measurement.
