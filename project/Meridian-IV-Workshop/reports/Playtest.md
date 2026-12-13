# Meridian IV playtest

**Digital checks only. This prototype has never been printed, assembled or physically tested.** Open [Workshop.html](../Workshop.html) in a WebGL browser. The demo runs by itself. Open **?** for the first cut. The separate [build guide](../Guide.html) covers the physical prototype and print checks.

[![Meridian IV with clamp shoulders seated at the front of the maple bench](../images/Meridian.jpg)](../Workshop.html)

## What we tried

| Scenario | Result |
| --- | --- |
| Opening | [Cold loads and return visits](Arrival.md) covered the single file and the static web package. The drawing and the live camera aligned within 0.02 CSS pixels in the final six cases. |
| Fresh start | A first-time reviewer followed the ring instructions. The simulated Ø26 mm stock measured 25.800 mm after a complete 0.10 mm radial cut. |
| Deep grooves | [36 plunges](rake.txt) with three waxes at six spindle speeds and two frame rates. No resting chips on the cutting face in the 1.41–1.46 mm window. At very low speeds a curl could rest until a fresh shaving reached it. |
| Flight | [Nine frame and speed combinations](chip-flight.txt) covered 20, 30 and 60 fps at 1×, 3× and 6×. The first curl spent 12 frames in the open gap at 60 fps and 1×. The spindle and stock matched the reference run. |
| Long cuts | Two 54 mm passes left 1,622 resting shavings. Disassembly released all of them. Chrome showed up to 1,537 at once with matching mesh counts at every sampled frame. The separate engine test reached 1,622 simultaneously. |
| Changing direction | Tested reverse cuts, live feed reversal, backlash, side contact, overload, withdrawal and restart. A half-millimeter hollow wall separated after a complete circumferential cut. |
| Practice projects | All 18 combinations of three goals, three diameters and two feed fits completed with amber wax using known control inputs. |
| Stress test | 57,600 seeded control changes across 36 combinations of size, wax, play and core passed the motion, surface and recovery checks. |
| Desktop and touch | Checked wheel and rim drags, two-finger takeover, locks, parking and fitting the key, plate selection, layer controls, orientation changes and saved mute. Repeated tap targets stayed in place at five viewport sizes. |
| Camera and motion | 960 tabletop views in perspective and parallel projection. Assembly framing checked forward and back at 201 positions in each of seven views. The centered assembly clearance study sampled 401 poses with 7,682 solid checks. |
| Rendering | In local headless Chrome at 1280 × 800 and pixel ratio 1, both 80-frame camera runs measured 60 fps with a 16.8 ms 95th percentile frame interval. These were orbit and cutter-view camera tests. A heavy pile, a slower GPU or a phone can behave differently. |
| Audio | Tested 1×, 3× and 6× playback. Recorded an idle and muted silence check, steady cranking, a cut, feed motion and both assembly directions. [Listen to the stereo capture](Workshop.wav). |
| Delivery | Copied the standalone file into a scratch folder. Opened offline, exported a PNG, turned the crank and opened Print plates with zero remote requests. Checked the local guide links and images. |

## Feed and key storage

The new bed carries key 55 on an open stand. The [hand checks](../handles/verify.json) sample six insertion phases, the parked key during carriage travel and the upper arc of the bare wheel. The [release check](release.json) samples 401 key poses and 401 disassembly positions. The rear gib slides beyond the stand before turning out. These rigid geometry tests do not cover a full hand or guarantee printed fit.

## What changed during review

- Moving shavings can grow beyond the old 256-piece drawing limit. Reverse shavings start at the correct edge of the uncut material.
- A steady spindle no longer repeats the same scratch every four seconds. Its mechanical pulse still follows shaft angle.
- Feed arrows stay put when the alignment hint changes. Wheel alignment uses screw rotation even inside backlash. Key, depth and measurement controls reflect whether they are available.
- Narrow layouts keep the inspector, plate labels and touch targets separated. On very short screens, lists scroll and secondary layer shortcuts may be hidden.
- Daylight reflections, maple grain, layer ridges and cut wax respond to the camera and light. Shadows reuse the light maps when only the camera moves.

## Limits

This is a simulation of an unprinted design. Cutting force, wax fracture, sound and appearance are estimates. The stock uses 144 angular sectors at 0.05 mm axial intervals and a single modeled turning insert. Chips use simplified contact bodies and a finite pool. The oldest settled shavings are recycled during long sessions. The clearance study samples a reference pose and cannot guarantee every pose. Phone checks used Chromium touch emulation. Physical phones, printer behavior, measured material color and real cutting loads remain unverified.

See [test output](rehearsal.txt), [assembly motion](release.json), [lock motion](lock.json) and [reproduction notes](../source/README.md).

The saddle index was checked at −28, 0 and +28 mm in the viewer. A 12° feed reversal at zero moved the screw 0.10 mm while the carriage and pointer stayed at zero. See [geometry and slice checks](pointer.json).

## Clamp and plate transfer

The installed key travels to its own 00-Check coordinates from either the stand or feed wheel. The two poses share one printed key. The clamped setup has 65 moving parts, and the cover configuration has 59. Plate 00 shows the key and spare blunt insert only. Times for 00 still include its other samples. The raw wax blank has no print destination.

The clamp face screen found three separate gold regions on each face of both frames. Each region had at least 96% overlap by intersection over union with the CAD profile. The motion replay checked the 3MF endpoints, reversed mid-flight, returned from an empty layer preview and closed during phone-sized travel. The camera can show parts overlapping in projection. The [launch](launch.json) and [route](routes.json) checks use 3D coordinates.
