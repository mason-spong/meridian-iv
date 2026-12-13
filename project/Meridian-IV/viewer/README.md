# Meridian IV · Practice lathe

Open [Lathe.html](../Lathe.html) locally in a current WebGL browser. Everything is embedded. Drag to orbit, scroll or pinch to zoom and Shift-drag to pan. **Cut view** follows the actual edge. Select **Studio** for the original model viewer. **Operate** returns to the same piece of wax. Reloading starts fresh.

## First ring

1. Start with the amber Ø26 × 80 mm blank. Select the small brass key at the far right of the controls, or press **K**. This fits the removable key 55 against the pointer on wheel 41. It fits at long marks every 0.50 mm of wheel travel. Tap the carriage readout for a close-up.
2. The tip starts 0.10 mm clear. Tap **+** twice with the crank still. The first division reaches the original surface. The second sets a 0.10 mm radial bite. The display shows actual slide travel relative to that surface. The physical dial needs a fresh zero on every setup.
3. Press **L** or tap the open padlock to lock collar 64. Click the crank, its grip or **Space**. Look at the cut while the work turns. The bronze ring around Stop shows estimated torque demand. A complete revolution cuts the full circumference. More turns without changing the setting remove no extra wax in this ideal model.
4. Stop, then **Withdraw** or **W**. This shortcut releases the lock, backs out to a 0.10 mm gap and takes up inward play. On the real machine those are separate actions. Remove 55 before traversing. Press **M** or choose **Measure**. At the center of a complete first ring the projected diameter is 25.80 mm. Try stopping halfway and checking again on a new blank.

## A straight pass

Choose **Straight pass** under Meridian, then load fresh wax. With key 55 out and the tip clear, tap +6 on the profile. The simulated right hand takes up leftward play at the end of clear positioning. Set depth and lock as before. Crank through at least one revolution. Hold the left arrow or click the lower right feed wheel to keep turning it. Click again to release. Shift-click turns it the other way. The quicker option is to tap −6 on the profile. This asks the simulated hand to stop there. Tap the scale again to cancel. The spindle stays independent. Finish one more turn, stop and withdraw. There is no physical automatic stop.

The 1× control also offers 3× and 6× rehearsal time. The same physics steps run at all three speeds. The control does not change the rpm setting. Use **Wax reel** to add two more 0.10 mm passes and cut the four rings at ±10 and ±14 mm to the same 0.30 mm total depth. Use **Free turning** to experiment without a target. Exercises use the same stock until you load another. The goal line is bronze. The dark line is the circumferential mean. Completion requires reaching the target around the circumference without an excessive overcut. A past-target result requires fresh wax to try again.

## Controls and recovery

| Control | Action |
| --- | --- |
| Space | Crank clockwise seen from the left, or stop |
| ↑ ↓ or + − | Front dial in or out by a 0.10 mm division. Shift for half a division |
| L | Lock or release the depth collar while stopped |
| K | Fit or remove the wheel key with the tool clear |
| ← → | Tap for one feed dial division. Hold for continuous travel. Shift for rapid feed |
| W | Reset to a small clearance and approach the inward flank |
| C / R | Follow the edge or reset the camera |
| M | Inspect the stationary, cleared work at any station |
| Escape | Stop motion or dismiss the open dialog |
| ? | Operator’s notes |

If bound, read the cause. Stop, withdraw and try less fresh material. Try a half step for firmer wax. A lock or key refusal is a procedural guard. Real printed parts can strip or move if forced. The simulation assumes a secure base, pre-seated centers, a true blank, correct tool height and a sound edge. It omits workholding setup, backlash under varying loads, wax deformation during a static bite, cutting heat, vibration, tool wear and breakage. Do the actual qualification and runout checks before trusting a cut.

## Model and evidence

[Mechanics](mechanics.js) advances at 240 steps per simulated second. The 144 angular samples on each of 1,201 axial rows are attached to the rotating work. Row spacing is 0.05 mm over the middle 60 mm. The tips of the work retain their sockets. Insert 61 has a 1.06 mm flat and 0.22 mm corner radius. For each arriving sector the model compares the previous radius with the cutting envelope. Each positive radial difference h contributes h × row spacing to uncut area. The volume removed is the exact annular sector difference for those radial samples. Updates are irreversible. The [display](turning.js) rebuilds affected rows and normals. The curl is a visual cue driven by removed volume.

The crank model compares estimated demand against 0.42 N × 41 mm of hand torque. Assumed drag is 6.41 N·mm from the light thrust scenario in [the spindle study](../head_verify.json). Cutting force equals chip area times assumed specific cutting force, plus engaged width times an edge term. The three resistance scenarios use 3.5, 2.8 and 5.9 N/mm², plus 0.045, 0.035 and 0.060 N/mm respectively. The lever arm follows the chip centroid. Demand slows the simulated hand or stalls it. A separate teaching guard blocks cuts through more than 0.155 mm of virgin material at once and limits static penetration to 0.20 mm. Neither threshold is a tested capacity. The three colors are visual choices for hypothetical waxes. The Ø24 and Ø25 blanks are virtual exercises only. Use soft Ø26 × 80 mm stock on the real prototype.

Screw commands and saddle motion are separate. The screw leads are 2.50 and 3.00 mm, with 0.51 mm depth reversal and 0.20 or 1.074 mm feed reversal. Inward and leftward flanks set the references. The carriage stays within ±28 mm. Cross travel stays within −2.20 to +2.00 mm of the Ø26 design surface, so smaller blanks have less reachable depth. Normal running feed is 0.18 mm/s and varies per turn with spindle load. The real machine has no electronic guards. A screen stall cannot establish physical torque limits.

[Physics tests](../evidence/physics.txt) compare ring volume with independent integration, verify partial turns, repeat cuts, lockouts, overload and backlash, and check the 15-cut reel against its analytic profile with both feed settings. [Browser tests](../evidence/practice.txt) cover the real controls, mesh picking, goals, gauge, bind recovery, swapping stock, viewports and switching between Studio and Operate. Numerical agreement here measures the simulator against its assumptions. These are uncalibrated predictions.

## Studio

- **View → Assembly guide** isolates 12 seated groups. Turn each around. The exploded distances are illustrative. See the field book for insertion order, settings and tools.
- **View → Follow the cut** and Play show a round blank, three traverses and four rings made in three bites each. Choose a pass, step to its end or inspect the carriage with the tool clear. The example uses 61 throughout.
- Compare Print, Paths and CAD. Try the light and the camera button. Textured PEI is the design plate. Other surface choices are visual experiments.

### Reference replay

The stock is Ø26 × 80 mm. Its mesh has 112 angular sectors and a 0.025 mm grid near the cut. Each sector meets the tool at its own spindle angle. The last encounter determines the surface. The 1.06 mm flat and 0.22 mm corners sweep a wider envelope than the straight-line travel. Engagement, pauses, feed, withdrawal and return are distinct. The depth lock is shown schematically. Human actions, key 55, free play, compliance, slip, wear, chips, edge rounding and cutting force are omitted. A programmed 0.20 mm feed per spindle revolution illustrates the rhythm of two independent hands. Actual speed and feed will vary.

The maps derive from 5,490,281 nominal extrusion segments in the seven production slices, including accessory paths. The maps use the original build axis of each part. Practice adds the loose key from its actual plate mesh with a simplified material. The bed surface, optical properties, colors, gloss, seams and bead shape are approximations. Use the legend sample to judge the real material.

## Local development

Use python3 viewer/build.py for the saved maps or --cad for a geometry draft. It can compile a C++ STL reader and cache geometry under build/. Re-slice, regenerate receipts and bake maps again after a geometry change. See [the project](../README.md).

Run node viewer/physics.cjs to check mechanics. With Node, Playwright and local Chromium, run node viewer/practice.cjs, node viewer/replay.cjs and node viewer/benchmark.cjs in the project root. Set CHROME_BIN to use an installed Chrome executable. Run photo.cjs and guide.cjs from build/qa for screenshots. [Measured timings](../evidence/benchmark.txt) apply to one test device.
