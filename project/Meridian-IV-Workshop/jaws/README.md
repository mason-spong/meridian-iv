# Meridian IV · Socketed bench mount

**Use the new 01 bed and matching clamps together.** The sockets are part of this bed casting. Earlier smooth beds and older portable jaws do not provide this fit. The [optional joint sample](../sample/14-Joint.3mf) checks the fit before committing to the full frames. See the [restraint study](../restraint/README.md) for the bench tests.

![Right socket in section with the jaw entering and seated](Joint.png)

## Compass inlay

![Compass and pinstripe ends](../images/Seal.jpg)

Both faces use a 20.3 mm gold ring concentric with the rounded head. The two 1.4 mm gold lines follow the narrower upright and end with 0.7 mm radii. The foot and screw seat keep their original dimensions. See [the first and last sliced faces](../images/Proof.png).

## What carries the load

Each frame has a 28 mm wide bridge with an 8 mm minimum neck and a 12 mm deep stepped end. Its 28 × 19 mm flat sits on an 8 mm bed floor. The center of the foot lies directly above the screw and cup. The 3.4 mm front lip resists outward slip while the side walls register the frame. The bridge clears the lip by 0.6 mm when seated. The lower foot and lip both have edge relief, so the usable straight bearing height against the lip is about 3.1 mm.

The screw pulls the foot downward and pushes the loose cup up. The cup contacts the underside of the desk. The print has nominally 0.4 mm of clearance per wall in each plan direction. Keep the jaw down on its floor when tightening. The socket locates a seated jaw but allows it to lift free when released.

## Table and access

Choose a rigid, flat surface with a square, unobstructed edge, **15–45 mm thick**. Keep the front of the bed 6 mm behind the edge. Check both ends. The cup axis is 21 mm in from the edge and the rim of the cup clears it by 11 mm. The upright has 4 mm of horizontal clearance to the table. Leave at least 42 mm clear beneath the edge for the hardware and additional room for fingers. Allow at least 115 mm of free drop below the table underside for fitting and more to turn the wheels. Avoid aprons, rounded edges, glass, hollow panels, compressible mats and vulnerable finishes. Check for marks on scrap first.

| Table | Wheel bottom below tabletop | Grip shoulder to frame | Cup underside to nut |
| ---: | ---: | ---: | ---: |
| 15 mm | 116 mm | 10.8 mm | 41 mm |
| 18 mm | 119 mm | 13.8 mm | 38 mm |
| 25 mm | 126 mm | 20.8 mm | 31 mm |
| 32 mm | 133 mm | 27.8 mm | 24 mm |
| 38 mm | 139 mm | 33.8 mm | 18 mm |
| 45 mm | 146 mm | 40.8 mm | 11 mm |

Dimensions above are at first contact. The open position adds 6 mm to the wheel drop and grip gap and removes 6 mm from the cup-to-nut gap. [View three table sections](Benches.svg).

## Fit and installation

1. With the machine stopped, clean each socket and the frame feet. Stand the bed on a flat surface. Test the loose inserts 104 and 114 at the left and right stations. Lift each by its fluted front lip, move it toward you and set it aside. These are gravity-held display covers. Store them separately before carrying the machine.
2. Hand-test each wheel screw in its square nut. Back it out. Slide the gold nut into the lower jaw from the side with its wide seat down, then engage the screw from below. As seen from underneath, clockwise raises the screw by 3 mm per turn. Keep the nut centered and dry. Stop if threads stick or the screw rubs the frame.
3. Set the small black cup, socket down, over the tip **before** bringing the frame to the bench. Keep the frame upright and support the loose cup. Leave a clear opening between upper foot and cup equal to the desk thickness **plus 14 mm**. This includes the 8 mm bed floor and 6 mm of fitting clearance.
4. Center the jaw visually on the pocket. Slide it in from the front with the foot about 4.5 mm above its final seat. Aim to keep the cup 1.5 mm below the desk underside. At this height there is 1.1 mm over the retaining lip and 1.9 mm under shaft 41 on the right. Lower the jaw vertically into the seat. The top face of the foot should sit level with the bed. Do not lever on the shaft or use the screw to pull a misaligned foot into place.
5. Hold each jaw down as you bring its cup into contact with the underside. Check the cup is flat. Take up the slack alternately with fingertips. **Stop at the first stable setting.** The thread converts a fraction of a turn into significant load. Avoid extensions and power tools.
6. Check for rocking, rear lift, finish damage, bowing and slide drag. Dry-run the full crank and feed travel without a workpiece or cutting edge. Repeat after a few minutes. Release immediately if a thread slips, the cup tilts, layers split, or the bed shifts. This mount is intended for the hand-cranked wax demonstrator only.
7. Release both jaws after use. Support each cup. Back off two turns from first contact, lift the jaw 4.5 mm and withdraw it straight toward you by at least 36 mm. Refit the covers if desired.

## Files and checks

- [Print manifest](print.json) keeps all color bodies of each numbered part in registration. Group each number before positioning. The frames print on one cheek, the wheel screws on the grip ends and the cups on their faces. Keep mating surfaces clean and check first-layer expansion.
- [Installed parts](assembly.json) show a 25 mm table setting. [Display covers](covers.json) replace each four-part clamp when unmounted.
- [Rigid clearance checks](clearance.json) reread the printed and installed STL solids. They include both seats and covers, all other assembled parts, 5° rotation steps, selected slide extremes and 121 desk thicknesses at 0.25 mm intervals. The entry path is sampled every 1 mm horizontally and 0.25 mm vertically. Deliberate 0.6 mm offsets in each horizontal direction and a 0.1 mm overtravel downward must collide. This checks that the walls and floor actually locate the foot. The nominal planar contact is 532 mm² per seat. The report estimates area via 0.005 mm penetration, which also includes a sliver of the chamfer.
- Nominal clearances come from rigid geometry. Shrinkage, extrusion error, creep, surface friction, layer adhesion, actual loads and desk damage require physical checks. Print one set and test its fit before relying on the pair.

Run `jaws.py`, `check_jaws.py`, `joint.py` and `section_jaws.py` in that order with the Meridian-IV source directory as the first argument. Use the original project Python environment with Pillow and Shapely. The clearance test also reads the Workshop handles and shuttle assemblies. These scripts regenerate files beside themselves.
