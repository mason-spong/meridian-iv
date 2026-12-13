# Opening Meridian

[Watch the opening at 60 fps](../images/Arrival.mp4) · [Open the workshop](../Workshop.html)

The clip is a silent capture of the hosted build at 1280 × 800 with a simulated 6.5 MB/s connection and 40 ms latency. It shows the actual wait in that run and holds the last frame briefly.

## Local file

Before and after the startup changes, six fresh Chrome pages opened the standalone file with a device scale factor of one. The same first-submission mark measured when the workshop submitted its initial render. The median changed from 973 ms to 678 ms. This comparison uses one run per viewport during development. It measures rendering submission, not the end of the dissolve.

| Width in CSS pixels | Previous submission in ms | New submission in ms |
|---|---:|---:|
| 1440 | 1031 | 689 |
| 390 | 984 | 685 |
| 1024 | 991 | 670 |
| 844 | 954 | 667 |
| 640 | 962 | 675 |
| 1280 | 953 | 681 |

## Final verification

The network case used a fresh local HTTP origin throttled in Chromium to 2.6 MB/s with 70 ms latency. Files were served without extra transport compression. The remaining cases opened the standalone HTML. Each row measures the loaded drawing, time until input is enabled, cumulative layout shift and maximum disagreement between the drawing field and the projected model bounds. The fast case intentionally clicks the crank during the dissolve. Portrait and landscape phones use touch emulation.

| Case | Drawing in ms | Interactive in ms | Layout shift | Fit error in CSS pixels |
|---|---:|---:|---:|---:|
| network | 424 | 6870 | 0 | 0.013 |
| phone | 38 | 711 | 0 | 0.004 |
| landscape | 39 | 731 | 0 | 0.005 |
| quiet | 36 | 709 | 0 | 0.014 |
| tiny | 40 | 727 | 0 | 0.008 |
| fast | 39 | 716 | 0 | 0.015 |

The static package requested 16,315,375 bytes before any layer data, including 92,283 bytes of HTML. No plate layer files were fetched at startup or on entering the plate overview. A single step on the selected plate requested one file. Failure of the shape request led to a working retry. The standalone file worked with networking disabled, including PNG export, crank and plate navigation.

The face decoder now uses one reusable scratch area of at most 15,999,456 bytes in place of a full 128,940,352-byte intermediate buffer. These are buffer lengths, not total device memory. SHA-256 comparisons with the previous release matched all 108 print texture arrays, 41 kit position arrays and 110 assembled position arrays.

The results are specific to this Chrome test environment. Network speed, server settings, devices and shader compilation affect the time to first interaction. Physical phones and Safari were not tested.
