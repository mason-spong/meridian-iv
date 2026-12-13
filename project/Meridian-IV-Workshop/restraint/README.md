# Meridian IV bench restraint

**The main unknown is whether both anchors stay evenly seated on a real desk.** The 28 × 19 mm shoulders provide 532 mm² of nominal contact each. The load runs directly through an 8 mm bed floor into the desk. The front lip retains the joint. This calculation gives the lip and side walls no credit for holding a loose assembly.

## What to check first

These are proposed prototype acceptance tests. No force, torque or service life has been certified.

1. Test a matching scrap surface with a square edge. Check each intended tabletop separately. To qualify the whole range, repeat at 15, 25 and 45 mm. On a clean flat surface, check the bare bed for rocking first. Reject a setup with visible rocking or a 0.10 mm gap under a loaded corner.
2. Fit both cups and seat the shoulders fully. Verify both cups bear flat under the desk. Tighten alternately with fingertips. Keep friction faces clean and dry. Mark both wheels against the frames, and both bed ends against the desk with removable tape.
3. With the work removed and cutter clear, turn the spindle slowly for 20 revolutions. Exercise feed and depth separately through their usable ranges. Check for binding before and after seating the anchors. A change in drag is a reason to investigate bed distortion.
4. For a measured check, use a spring scale to apply a gentle 1 N horizontal pull in both fore-and-aft directions at spindle height on the stationary headstock. Check both ends for heading change. Accept only if there is no lift, no lasting slip, no marks shifting by 0.10 mm or more, no cup movement and no new drag. This static pull checks gross motion. It does not reproduce simultaneous hand loads.
5. Recheck after 5, 15 and 30 minutes and after the first light wax pass. Stop on any loosening, damage, whitening, surface dents or need to continually retighten. Release the clamps after use. A stuck tool is a reason to stop turning.

## What the calculations show

This 65-part model includes both clamps, the smaller nuts and the parked key. It weighs an estimated 1.495 kg. Recheck the mass and balance of the assembled print. At 25 mm desk thickness the estimated center of mass is (139, −27, 32) mm in assembly coordinates. Gravity presses each overhanging clamp down by about 1.39 N with a 32 N·mm moment around its cup. If the cup reaction stays centered, that moment moves the pressure center toward the front edge.

| Retained cup force per side | Pressure center shift on a 9.5 mm half-seat | Friction coefficient sufficient in the light case | Sufficient in the firmer case |
|---:|---:|---:|---:|
| 10 N | 2.83 mm | 0.041 | 0.093 |
| 5 N | 5.05 mm | 0.057 | 0.130 |
| 2.5 N | 8.29 mm | 0.072 | 0.161 |

The light case applies 0.42 N tangentially at the 41 mm crank and 0.30 N at either feed control. The firmer case applies 1 N and 0.50 N. These are illustrative forces. Friction values round up from the sampled equilibrium solutions. Actual surface friction is unknown. Below about 2 N the pad alone cannot balance the estimated hanging moment with a centered cup. Rows with a released anchor are diagnostic limits of the whole-body model. The local joint can lose contact first.

- **Rocking.** The light case at 10 N per side retains 1.37 N at the least loaded support and 341 N·mm of tipping reserve. A 0.10 mm diagonal height error at an assumed 100 N/mm per corner can unload one support. A 3 N spindle shove with 1 N at the other hand takes the pressure center about 4 mm past the modeled front support line in some phases. Moving that support 10 mm forward restores about 6 mm of margin but can still unload a corner. This sensitivity is why flatness matters. The support lines represent effective reactions within the base footprint.
- **Movement.** With a hypothetical 200 N/mm combined lateral stiffness, the light case predicts up to 0.043 mrad yaw and 0.010 mm horizontal movement at the left grip axis. At 100 N/mm normal stiffness per corner the fore-and-aft difference in settlement changes by up to 0.011 mm. These numbers scale inversely with stiffness while all contacts stick and stay seated. They do not predict cutter accuracy.
- **Frame.** A 10 N opening load with effective modulus 1.2 GPa gives about 0.059 mm of elastic opening. The modeled pad-to-nut tilt is 2.78 mrad, about 0.053 mm across the pad, so the full pad may not share pressure evenly. The larger shoulder helps local load transfer. Frame flex remains significant.
- **Preload.** At a 25 mm desk and a hypothetical 500 N/mm combined contact stiffness, 0.041 mm of settling could halve an initial 10 N. The series spring model includes the frame, screw core, shoulder floor and contacts. The printed screw advances 3 mm per turn. A 30° turn beyond first touch advances 0.25 mm and could exceed 30 N in that example. **Do not use angle as a tightening specification.** The loss cases bound sensitivity to settlement or relaxation. No time-dependent material properties were measured.

## Reproducing the screen

Run `python loads.py` beside `inputs.json` with NumPy. It writes `restraint.json` and `sweep.csv`. The model uses assembled GLB volume centroids and model extrusion estimates, including 328.10 g for the bed. It uses component plate masses for the paired jobs. Covers, test pieces and wax are excluded. The feed hand acts on the 25 mm radius at x = 300 mm. The sweep includes the full circumference for sensitivity, although the recommended hand position is on the upper arc. The sweep includes an 80% total mass case and ±5 mm centroid shifts.

The script balances all six force and moment components with compression-only supports at x = 24 and 268 mm, y = −57 and 43 mm, z = 0. It also varies front support position, warp and left/right preload. A rigid bed bears on equal normal springs. Tangential stiffness follows normal reaction, and horizontal translation plus yaw balance both force and moment. The maximum local shear-to-normal ratio gives a sufficient static friction coefficient. No credit is taken for cup friction. The two controls are sampled independently every 10°, with a 5° check on nominal cases. Travel endpoints bound carriage position. The 1,327,104 sampled combinations include sensitivity and repeat checks. A negative support margin indicates that this chosen reaction footprint cannot carry the load. Internal cutting forces cancel in whole-machine equilibrium. Impact, hand bracing, spindle acceleration and actual contact compliance remain unmeasured.

Run `python frame.py PATH_TO_JAWS` with NumPy, SciPy, Shapely, trimesh and manifold3d. Supply the folder containing `installed/100-Anchor-*.stl` and `installed/101-Shoe-nut-*.stl`. The frame calculation integrates actual thickness across the color meshes at 0.25 mm intervals, uses bilinear plane-stress elements with Poisson ratio 0.33 and applies balanced upper-seat and nut loads. It isolates the preload increment. The gravity eccentricity screen is separate. The 1, 0.5 and 0.25 mm meshes give 0.0595, 0.0591 and 0.0590 mm opening. At 0.25 mm, the 99th percentile von Mises stress is about 0.26 MPa. Peak stress near the neck is mesh dependent. The model omits 3D contact, individual print paths, layer adhesion, thread failure, wear and creep. `frame.json` records mesh hashes and sensitivity cases. The physical checks above remain essential.
