# Meridian IV · Setting up the spindle and tailstock

**Bench prototype, unprinted.** The spindle runs directly on printed PLA. A light push from the work seats the front cone. A separate plain bearing guides the back. The sliding hex transmits torque, and the pair of nuts behind the wheel sets end play. The other cone lets the tail point turn with the wax. Both cones need smooth, clean surfaces.

## Assemble on the bench

Install the carriage on its way before the stocks obstruct the ends. Check the threads and journals with loose parts first. All threads here are right-handed. Clear loose strands and first-layer lips. Check the 28 mm journal and the 16.62 mm quill pilot for seam bumps. A tight spot through a single turn calls for inspection before proceeding.

1. **Spindle.** Face the gold ring of headstock 10 toward the work. Feed the small threaded end of 11 through 10 from that side. Slide wheel 13 onto the hex from the left with the scale facing out. Fit blue-grey hub nut 14 and then black jam nut 17 on the same thread.
2. **End play.** Nudge 11 left onto its cone. Advance 14 to just take up the gap at the wheel, then back it off slightly. Hold 14 and snug 17 against it. Push and pull **the shaft** and check the change in axial position. Aim initially for 0.10–0.20 mm total with free rotation. Loosen 17 before adjusting 14 and measure again after locking. With thread clearance taken up, 9° gives 0.20 mm of adjustment. Each nut alone has about 1 mm of thread play, so the angle alone cannot set the gap. A dragging wheel, tight cone or a loose nut means the setup needs attention.
3. **Crank and driver.** Use the revised two-socket wheel 13. Fit the [new crank and counterpoise](../handles/README.md) after setting thrust. Check that 121 turns independently. Thread spur arbor 12 clockwise as seen from the right into 11 until the nose taper seats lightly. Crank 13 clockwise as viewed from the left wheel. The top of the work moves toward the front of the machine.
4. **Tailstock.** Slide ring 23 over the pointed end of quill 22 and wind it toward the knob. The raised shoulder limits how far the ring can travel. Feed 22 into the right side of 20, turning clockwise from the knob end. At the illustrated position, the first raised shoulder on the shaft sits 19.6 mm from the stock face. This leaves 1.6 mm beyond the 18 mm lock ring. Slip centre 21 onto the projecting cone with its point to the left. **Support 21 whenever the wax is absent.** It pulls straight off. Thread the ring against the outside of 20 to lock.
5. **Alignment.** Face both gold rings inward. Set both stocks on the bed with their feet flat. Leave the mounting crowns finger-loose. Use the same straight bed edge as a datum at both ends of each foot and check the point heights, nominally 80 mm above the mounting surface. Align both axes parallel to the way. Tighten diagonally in small steps and check again. The mounting holes allow lateral correction. A height error calls for checking flatness and reseating the stock.

## Check before cutting

Keep the slide withdrawn. Check shaft end play after several turns. With a fixed indicator, compare the round lands of 11 and 12 while turning slowly under the same light axial seating force. Record maximum minus minimum over a full revolution. Repeat after removing and refitting 12. A change concentrated at 12 points to the detachable seat. A change on both lands points back to 11 and its bearings.

Use straight, square-ended Ø26 × 80 mm soft wax with centred end impressions for the 4 mm points and three matching 2 mm rib impressions on the drive end. Ease the ring toward the shoulder less than a tenth of a turn and retract the quill one turn, holding 21. This opens an 82 mm tip gap. Lower the blank from above between the points (the front path hits the tool), engage the drive, then cradle the blank and 21 together while advancing 22 gently. Have a helper steady the cap if needed. Reverse the handoff when unloading. A full turn moves 10 mm. Retract up to one turn outward for loading only, with 61 withdrawn and carriage centered. The working position is the illustrated 19.6 mm shoulder gap. Do not advance the quill beyond it or use shorter stock. Keep ring 23 installed. The shoulder limits further travel, but excess pressure can still split wax or bind the cones. Hold the knob still while snugging 23. Recheck the seating and free rotation after locking. Extra pressure raises drag and can deform the wax.

Check a straight blank at both ends from the same carriage-mounted reference. Rotate by hand, record the high and low readings and compare the two midpoints to screen for taper. Refit three times to separate mounting variation from a persistent alignment error. As initial bench targets, seek at most 0.10 mm total indicated runout on the driver land and at most 0.10 mm difference in midpoint readings over 68 mm on a known straight, constant-diameter sample. Wax irregularity can mask alignment. These are proposed acceptance tests. No print has passed them yet. Stop if the centre stalls, the blank slips, a lock moves or the bearings heat or shed debris.

## Geometry checks

[Verification data](head_verify.json) come from [head_verify.py](head_verify.py). Run `python head_verify.py` on a clean exported assembly. The 12 solids cleared 66 stationary pairs and 1,280 additional pair tests covering insertion, 5° rotation samples, quill travel and blank entry. The fit tests move one part at a time to first overlap above 0.000001 mm³. The previous figures use the corresponding Meridian II mesh checks.

| Isolated rigid movement | II | IV |
| --- | ---: | ---: |
| Spindle transverse, each way | 0.280 mm | 0.100 mm |
| Assembled spindle axial span with stops fixed | 0.600 mm | 0.200 mm |
| Driver tip excursion from pure tilt, each way | 0.568 mm | 0.130 mm |
| Rotation across the unloaded wheel hex | 5.89° | 4.10° |
| Quill transverse, each way | 0.503 mm | 0.180 mm |
| Unlocked quill axial span | 1.260 mm | 0.964 mm |
| Live centre transverse at the reference position, each way | 0.330 mm | 0.020 mm |

The 28.32 mm rear bore guides the 28 mm shaft. The 16.98 mm tail pilot guides the 16.62 mm quill ahead of its thread. At reference, both detachable taper joints sit 0.020 mm short of full contact to allow the polygonal meshes to rotate. The tapers take up that distance axially. **The 0.020 mm figure is a model allowance, with no expectation of that print accuracy.**

The spindle tilt test pivots about X = 41.06 mm and observes X = 110 mm. Moving the spindle 0.09 mm toward its seat lowers the isolated excursion to 0.013 mm. Pulling it 0.09 mm away raises it to 0.247 mm. An unlocked quill pivoted at X = 246 mm permits about 0.397 mm at the tail point. For the opposed-thread tests the code deliberately places the mating threads near opposing flanks with 0.01 mm nominal gaps. They demonstrate geometric take-up. The results depend on the imposed gaps and assume fixed nut angles. They cannot predict preload, creep, runout or remaining play after assembly.

**Drag sensitivity.** For uniform pressure on a 45° annulus, the sliding torque is approximately √2 × friction coefficient × axial force × mean contact radius. With an assumed coefficient of 0.2, 1 N thrust and a 0.5 N tangential cut at 13 mm radius, both cones and the cut together require about 0.315 N tangentially at the 41 mm crank. Doubling the coefficient and thrust raises that to 0.784 N. These are illustrations only. Journal drag, imperfect seats, sticking and transient loads are omitted. Friction, grip, printed wear and wax strength still require testing.

Mark axle 15 and arbor 12 against their seats. Grip drag could unwind 15. Stop if either mark moves. Check the grip spins freely before each trial.
