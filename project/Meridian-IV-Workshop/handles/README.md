# Meridian IV • The hand controls

Use the two-socket wheel 13, spindle pin 120, barrel 121 and counterpoise 125 as a matched set. They replace the original one-socket wheel 13 and parts 15 and 16. The spindle sleeve turns freely on pin 120. The front depth dial stays plain for small changes.

## Left hand • Turning the wax

1. Stop the machine, withdraw the cutter and unload the work. Fit the new wheel in the usual position with its chapter ring facing out. Set and lock 14 and 17 on the spindle before fitting either attachment. Check end play.
2. Slip the narrow blue-grey neck of 121 toward the threaded end of 120. The broad navy barrel sits beside the pin’s gold end. From the left, hold the wheel still and screw 120 clockwise into either socket until the shoulder is gently seated. Use the knurled end. The sleeve must turn freely with slight axial play.
3. Hold the wheel still and screw the compass weight 125 clockwise into the opposite socket. The short weight is fixed. Its star can stop at any angle. Let the shoulder set the angle. Do not force the thread to line up the star. Keep fingers out of the narrow space between the weight and the hub.
4. Check both attachments for a flush seat, free travel and secure threads. Make removable witness marks across the fixed pin and wheel and across the counterpoise and wheel. Rotate the assembly slowly by hand through several turns with the cutter clear. Recheck the marks and spindle setting. Stop for movement, drag, whitening, cracks, looseness or spontaneous swing.
5. Grip the navy waist between the two gold bands and turn clockwise as viewed from the left. The blue-grey neck puts the hand beyond the hub. Hold the handle until all motion stops. Check the witness marks again after the first few turns and cuts. A binding sleeve can loosen a pin. Use hand power only.

The spindle-side projection increases by 26.8 mm. The thread, wheel stop and 41 mm crank radius stay unchanged. Allow additional room on the left for the operator’s hand.

## Right hand • Feeding along the bed

1. Park key 55 on the raised stand. Lower its five-sided window over the tab, with the two round pins toward the back. The open sides leave the deck accessible for brushing. The key lifts straight up.
2. Use the upper part of the knurled rim of wheel 41. Roll it in short strokes, repositioning your hand at the top. As viewed from the right, counterclockwise moves the tool toward the headstock. A full revolution moves the carriage 3 mm after backlash.
3. For a fixed position, stop and align the wheel at the pointer. Slip the key into the lower pair of holes. Remove it before moving the feed. See the [feed instructions](../reference/feed.md).

For rings the right hand moves to the front depth dial. The upper tailstock wheel only sets the work support at rest. Keep all workholding secure throughout.

## Print intent

Parts 120, 121 and 125 use the 0.4 mm tool, 0.20 mm layers, six walls and 95% infill in the balance study. Keep the shipped print orientations. The assembled mesh files are in machine coordinates. Each part’s colored print regions must be loaded and moved together. The revised 13 uses the original wheel orientation and its own plate settings. Check the actual Studio profile and resolve all diagnostics before printing. Inspect first-layer lips, the grip bore, the key window, wheel threads and the two shoulders. Check that all thread starts are clean. Start dry.

The control plate and revised spindle plate passed the 1 mm sampled wall-over-air screen with maxima of 0.49 mm and 0.36 mm respectively. Studio still logged warnings and an error for each. Inspect bridges, material mapping, supports, adhesion and unload behavior separately. These checks cover a local slice. They cannot establish printed fit.

## Design checks

| Feature | CAD or model result |
|---|---|
| Left sleeve | 0.33 mm radial clearance on the two lands, 0.80 mm total nominal axial freedom |
| Feed rim | Ø18 mm and Ø22 mm fingertip proxies sampled across the upper 120° of wheel 41. Minimum modeled table gap 41.05 mm |
| Key stand | 96.45 mm² bearing area. Pin tips 1 mm above the bed. The window guides the key over a 5.4 mm high tab |
| Counterpoise | Minimum 10.05 mm hub gap and 43.9 mm height above the tabletop at its lowest envelope |
| Outboard grip | The Ø18 mm inward pad overlapped hub hardware at 49 of 360 sampled angles at the old midpoint. At the new waist it cleared every sampled angle |
| Travel | 113 saddle positions at each of three cross-slide positions, with independent full wheel sweeps and both table clamps present |

[Geometry and load results](verify.json) include screw-in paths, sleeve fit, key engagement, sampled fingertip positions and seat areas. The geometric checks use the original machine with the upgraded 13 and both clamp frames, plus the new attachments. The original slide envelope was used for the travel sweep. Check final assembly tolerances physically. The hand model covers spherical pads in selected placements. Palms, joints, accidental grips and different hand sizes can still interfere.

At a representative tangential force of 0.42 N the longer left pin sees about 22 N·mm at the wheel face. The simple solid circular root stress is 0.35 MPa. At an illustrative 3 N it reaches 2.51 MPa. Pin deflection calculations approximate only the overhanging journal with an assumed elastic modulus of 1,500 MPa. Printed layer strength, the thread notch, tightening stress, shoulder contact, dynamic loads, wear and creep require inspection and physical tests. These values provide no rated load.

## Static balance

The counterpoise offsets the longer grip’s gravitational moment. I integrated positive moving model extrusions using each local slice’s filament diameter and density, excluding purge tower and stationary moves. The [deposition estimate](deposition.json) gives 25.71 g for 120 and 121 together and 25.82 g for 125. At a 41 mm orbit the model predicts about 10.34 N·mm without the weight and 0.04 N·mm with it, including the wheel’s small first moment. Actual mass, material and print variation can dominate this small residual. For perspective a 1 g mismatch contributes 0.40 N·mm.

The mass centers are about 20 mm apart along the shaft. A residual couple around 0.83 N·mm at one revolution per second remains even with nearly equal masses. Only static balance is addressed. Check that the crank stays still when released.

## Reproduction

Run from this folder with the original Meridian IV Python dependencies and the paths to the original source and matching clamp folder. Generated files stay beside the scripts. The optional last command accepts the existing local Studio slice files for this exact plate layout. No executable toolpath is generated here.

```sh
python3 handles.py /path/to/Meridian-IV
python3 wheel.py /path/to/Meridian-IV
python3 verify.py /path/to/Meridian-IV /path/to/jaws
python3 deposition.py /path/to/13-Controls/plate_1.gcode /path/to/03-Spindle/plate_1.gcode
```

Both this folder and its wheel subfolder contain separate assembly and print manifests. Their part centers in print orientation lie at XY zero. The final plates supply the bed coordinates.
