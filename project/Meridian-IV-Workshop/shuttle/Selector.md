# Meridian IV · No. 140 thumb selector

The two navy guides and the small index ridge are part of revised slide 60. The gold selector slides 4 mm across the guides, with two spring detents. It stays on the machine during normal use. The gold threaded collar 64 still sets the lock. Leave thrust nuts 68 and 69 alone.

| Position facing the dial | Effect | Use |
|---|---|---|
| 140 left | Teeth clear collar 64 | Set or lock depth with the crank stopped. Use locked depth for longitudinal cuts. |
| 140 right | Teeth restrain the already released collar | Experimental one-way dial infeed after bench checks. |

**The slider alone cannot lock depth.** The selector keeps collar 64 from rotating. The screw can still move the tool and the unjammed thread has approximately 0.51 mm nominal play on reversal. Keep the work and cutting insert secure.

## Fit before use

Use the revised 60 and a single 140. Omit the earlier removable clip. When using raw STLs, import the four 60 material meshes together in their shared coordinates. Load 140 as a separate object and arrange it separately on the plate. Use the supplied flat print orientation. The selector has an 8 mm constant section, with the long arm parallel to the build plate. The two guides close with pitched 45° roofs along the print direction of 60.

The optional [guide sample](Guide-trial-N.stl) duplicates the deck, two tunnels and detent. Pair it with a spare gold 140 to screen fit before printing 60. The sample omits the collar and thread. Use plate 11 for this dry test. Check first-layer flare on both teeth, the arm and the corners of the detents. Inspect the guide roofs and the thin tip of the ramp. Clear strings and debris. Keep the slides, teeth and spring seats clean and dry.

1. With the spindle stopped and the tool clear, start with the blunt insert or the slide alone. Leave 64 seated. Feed the narrow end of 140 from the left through both guides. The two short teeth face right toward the collar. The ribbed vertical pad stays on the left.
2. Lift the projecting end slightly so it clears the raised index ridge on the right. Seat the first pocket when the ridge aligns. A small gap of about 4 mm remains between the selector body and the left side of 60. The teeth should be clear. Stop on a tight fit, cracking, whitening or permanent set. Never force the arm through the guides.
3. To engage live infeed, hold 62 and turn 64 clockwise from the front until there is a measured gap of 1.5–2 mm between 64 and the slide leg. Ensure clearance to 69 as well. Align two flutes on the left of the collar to the teeth. Each flute interval is 22.5°, or 0.156 mm thread advance. Use the actual gaps rather than a fixed turn count.
4. Press the ribbed pad right through one detent. Support the slide against the pressure. The spring should settle into its second pocket and both teeth should seat in the grooves. If they miss, return 140 left and correct the collar angle. Never tighten 64 against the engaged selector.
5. To return to locked depth, stop fully. Hold 62 at its setting. Press the projecting right end of 140 left through one detent and verify both teeth clear. Turn 64 counterclockwise against the leg until finger snug, then recheck tool position. Do not move 140 or handle the collar with the spindle turning.

Use short fingertip strokes at the right or lower-right side of 64. The upper quadrant is crowded. In the [reach check](reach.json), 18 and 22 mm round fingertip proxies cleared all 324 selector access samples and all sampled collar contacts from 45° below horizontal through 10° above. Higher contact angles caused 117 of 342 collar tests to touch the slide or gib. Hands, simultaneous grips and actual forces remain to be checked.

## Qualification

With no work installed and the blunt insert fitted, cycle the detent and check its retention. Verify ten gentle changes with no whitening, loose fit or skipped stop. Check the entire intended dial stroke and repeat both collar gaps. Mark the nut and slide so rotation is visible. Keep the dial under light inward control and test for slide movement with gentle alternating loads at rest. Reject the live mode if any tooth rides out, the collar rotates, the selector shifts or the slide jumps. A handoff can move the tool. Check position with an independent indicator before relying on it. If the mechanism fails any check, retain only the standard stopped adjustment with unobstructed 64 and verified locking. Qualify the original bearing, insert and wax setup before any cutting trial.

## Engineering evidence

The [mesh checks](verification.json) cover 1,720 sampled configurations with 4 intentional collision controls. The revision adds about 681 mm³ to 60 above its deck and removes no original material. The selector has 0.20 mm minimum nominal clearance against 60, about 0.30 mm at a centered flute and over 3 mm to the parked collar when retracted. Slight clocking errors matter. The centered geometry is an ideal fit.

The guides restrain rotation of the spring root, and the two pockets pass over a common ridge. The nominal lift at the ridge is 0.80 mm while switching and about 1.15 mm for initial assembly before any guide play. An idealized 18.9 × 8 × 2.6 mm beam at 2 GPa gives about 0.33–0.87% peak strain for a switch with 0.50–0 mm of free motion. Assembly gives 0.71–1.26% under the same assumptions. These are screening estimates. The computed forces are vertical beam loads, not the force at the thumb. Real modulus, friction, corners, layer quality, wear and fatigue affect the feel. Guide clearance allows some rigid tilt and excessive clearance can defeat the detent. The simulations impose flex and cannot establish that the printed spring survives or retains the collar under load.

To regenerate in a scratch copy, run each script with Python 3.12, the original Meridian IV dependencies and the path to the base Meridian-IV folder as its argument. Run shuttle.py, verify.py, reach.py and coupon.py in that order. The raw layout meshes retain print orientation. Use the arranged plate for production review.
