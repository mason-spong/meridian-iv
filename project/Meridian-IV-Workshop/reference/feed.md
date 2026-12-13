# Longitudinal feed · Meridian IV

The right-hand screw advances **3.00 mm per revolution**. Facing the right wheel, turn clockwise to move the carriage toward the tailstock. Use the six o’clock pointer. One of the 30 spaces is 0.10 mm of ideal travel. The long marks are 0.50 mm apart. Read the **right edge of saddle 40** against the bed scale, with zero at the long center line. Stay within ±28 mm from center, with the carriage center between X118 and X174. The bearings are outside the working range. Never use them as stops.

## Read the bed scale

![Carriage at zero](../images/Pointer.jpg)

Read the straight right edge of the gold pointer from directly in front. The longest mark is zero. Each division is 1 mm, with gold every 5 mm. After reversing, watch for the pointer to move as the screw takes up play. The index prints as part of saddle 40. Check that it clears the deck and fork 63 before turning the feed screw through its travel.

## Fit the carriage on the bench

1. Check thread coupons 92 and 93 first. They share the production screw profile. The pair should run through several turns under light finger pressure. Check the thread starts, spline teeth, bearing split faces and rail for flare, strings and debris. Stop on binding, a crossed start or a cracked layer.
2. Trial-fit 40 and the rear gib 52 on the bare rail. Feed the narrow end from the right with its stepped face against the rail. Each millimetre farther left takes up 0.041 mm laterally. Work from loose toward the least rock compatible with free travel throughout the stroke. Record the setting and remove the carriage.
3. Seat guide 44 flat on 40 with its overhang facing the operator. Slide the small ends of keys 45 and 46 in from the right. At the modeled position each projects 8 mm at both ends. Advance alternately and gently. Check for lift or skew.
4. **Fit 53 before passing the screw through 40.** On the left face of 40, insert the splined end of 53 with the gold band outward. Align the pale stripe on its front tooth with the pale line on 40. Hold the nut fully home against its internal shoulder. Pass the thin end of 41 in from the right, rotating clockwise as viewed from the wheel. Support the long shaft. Let it find both threads without force. Try the full stroke off the bed.
5. To reduce thread play, remove 41 from both threads and pull 53 out of its spline. Looking from the **left** along the screw toward the wheel, rotate 53 clockwise **one tooth** so the front stripe moves down. Reseat 53, reinstall 41 and repeat the travel check. A tooth changes relative thread phase by 0.10 mm. Count from the aligned stripes. Back off one or more teeth if drag develops. Keep a running clearance. The screw retains the nut once both threads engage. Never try to turn the splined nut in place.

## Seat the shaft and set endplay

1. Keep the stocks off for insertion. Set the carriage near center, with the right edge of 40 about 36 mm from the left face of 43. Slip 42 onto the plain left journal. Lower the collar of 41 into 43 and seat cap 51 over it. Check that the split closes. Slide the supported assembly onto the bare bed from the right with both bearing feet flat. Refit 52 from the right, beginning looser than the trial setting.
2. Start bolts 47 and 48 on the left and 49 and 50 through the right cap. Align the bearing halves and feet. Snug the bolts alternately while checking for free rotation. The bolt holes have alignment clearance. Check for any foot shift before accepting the fit. Keep the left journal axially free.
3. Push fork 54 from the front into the side slot of the right bearing with the two prongs around the shaft and the ticks up. The flat face points right, toward the wheel. The sloping face rides the left wall. Start with the first tick at the front of the housing, leaving **12 mm** of fork projecting. Each further 1 mm of insertion removes 0.065 mm of nominal shaft endplay. Check push and pull with the wheel still. Make small changes and turn the wheel through the entire stroke between adjustments. Stop before drag. Fork retention depends on friction. Watch for migration, especially after reversal.
4. Recheck the rail gib and the guide keys with the cross slide fitted. If the screw bows, the fit tightens at either end or the feet move, stop. Back out the fork, realign the bearings and loosen the index setting if needed. Re-indexing requires taking the screw and carriage assembly off the bed and clearing the screw threads from both nuts.

## Removable wheel key 55

For a ring cut, lift 55 straight off its stand behind the carriage. For travel, return it pins down over the locator and turn the upper rim of wheel 41. The pins point toward the rear when parked.

With the spindle stopped and tool clear, align a long wheel mark to the six o’clock pointer. Two holes should lie at five and seven o’clock. Slide the gold key straight in from the right. The two pins engage the holes while the lower toes straddle the pointer foot. The key fits at six positions per revolution, or every 0.50 mm of nominal feed. The bottom clears the nominal bench by just 0.4 mm. Keep clamps, mat edges and chips away from this path. Use the side edges. Remove the key by pulling straight out **before turning the wheel**.

This loose accessory limits wheel rotation. Pin and foot clearances, screw endplay and nut play remain. There is no latch. Use a keyable position near the center as your new reference after fitting. Check the key stays seated and the carriage holds its position under light alternating pressure. Skip any operation that needs a fixed position if the carriage moves or the key lifts.

## Verify actual travel

For a rightward pass, approach clockwise. If you overshoot, back up until the saddle visibly retreats and approach again. With the spindle stopped and tool removed, use an independent indicator to measure saddle travel at the left, middle and right of the working range. Repeat one division and a full turn five times from each direction. Measure the lag on reversal and recheck after cycling. A reasonable trial goal is at most 0.20 mm total reversal loss, subject to free movement throughout. A printed assembly may need a looser setting.

| Rigid centered model | Thread play | Shaft endplay | Sum |
| --- | ---: | ---: | ---: |
| Stripes aligned, fork projection 12 mm | 0.674 mm | 0.400 mm | 1.074 mm |
| Six teeth clockwise from left, fork projection 7 mm | 0.072 mm | 0.075 mm | 0.147 mm |

**The second row is a sensitivity test. Begin with the first row.** With the second setting, a 0.04 mm lateral offset already produced interference. The six-tooth setting moves the center of the allowed thread phase by −0.30 mm. Five millimetres of fork advance shifts the centered shaft +0.1625 mm. At unchanged saddle position their combined phase offset is 55.5° counterclockwise viewed from the right. Reestablish your wheel reference after fitting.

Run `python3 feed_test.py` to regenerate `build/feed/feed_test.json`. The script checks sampled inserts, 113 carriage positions against the bed and supports, the centered and two near-contact thread paths at 57 positions, and key insertion at all six angles. The left nut and right saddle face have 4 and 8 mm of respective bearing clearance at their nearest limits. The pointer has at least 2.2 mm vertical clearance to the rotating wheel. The tests use rigid CAD solids and a solid bed envelope with actual rail and sockets. The key tests use the actual bed. They exclude manufacturing variation, spline clocking play, wear, friction, retention, deformation and cutting load. No physical fit, strength or accuracy has been measured.
