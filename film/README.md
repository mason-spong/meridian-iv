# Shooting Meridian

A 68-second film made with the workshop renderer. The spindle and the sound run from the same virtual controls. Try the reversal at 15.625 s. The screw changes direction first, then the carriage starts moving after 0.20 mm of simulated play.

![The cutter and a shaving in the workshop](../project/Meridian-IV-Workshop/images/MacroWax.jpg)

## Start with a proof

Use Python 3.13, Node.js, Playwright, a WebGL-capable Chromium browser, FFmpeg with libx264, ffprobe and curl. The reference platform is macOS. From the repository root, follow the [digital build](../docs/REBUILD.md) to populate dist, or place the release's Meridian-IV-Workshop.zip in dist. Verify its digest against docs/SHA256SUMS. Then run these commands from the repository root with a virtual environment active.

```sh
cd film
python -m pip install -r requirements.txt
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
python film.py proof --width 640
```

The proof renders 31 JPEGs into out/proof. It skips exposures and advances the intervening physics. Set CHROME_BIN to use a compatible installed Chrome instead of the bundled Chromium. The credits use “Designer” by default. Set DIRECTOR locally to customize that field.

## Make a movie

```sh
python film.py all --width 640
```

This script renders a new performance of the film using the current simulator. The first run fetches 63 [CC0 string samples](https://github.com/sgossner/VSCO-2-CE) from a pinned revision and checks their SHA-256 hashes. The rest is local. The output is out/Meridian-study.mp4, 24 fps with 48 kHz stereo. The last eight seconds are silent. The script overwrites generated files. Keep enough space for 1,632 JPEGs. Use 3840 for UHD after checking the proof.

| Stage | What to change |
| --- | --- |
| [Lens and exposure](camera/lens.js) | The shader reads the depth buffer to model defocus. Camera keys specify target, field width, angles and aperture. |
| [Opening](camera/opening.js) and [loading](camera/mount.js) | Macro sampling, the staged blank and the tailstock sequence. |
| [Cut](camera/cut.js) | The 240 Hz simulation runs through the edit. Watch the key lift, the reversal and the unfinished plunge. A check rejects regrowth of cut material. |
| [Assembly](camera/assembly.js) | The cut surface passes into the exploded view. The plate cursor follows the music as layers descend and rebuild. |
| [Edit](render.cjs) and [credits](camera/credits.js) | Frame ranges, source offsets, motion samples, typography and timing. |
| [Score](score/escapement.py) and [arrangement](score/arrange.py) | Escapement combines string recordings and synthesized percussion, air, metal and bass. The small DSP rack is included. |
| [Cutting audio](sound/contacts.cjs) and [assembly effects](sound/foley.py) | Offline Web Audio records simulated events. Python synthesizes body resonances, impacts, slides and room response. |
| [Mix](mix.py) and [export](film.py) | Edit handles, ducking, contact timing, peak control, Rec. 709 encoding and stream checks. |

To iterate, use the stages separately. Run `python film.py music` to regenerate score/score.wav, `python film.py audio` to rebuild the score and final mix, `python film.py frames --width 640` for picture and `python film.py encode` to combine them. After an export, check the reversal, plate motion and credits.

## What differs from the original

The released film was edited across multiple simulator versions. This reconstruction consolidates those takes into one script. It uses a fresh cut surface during disassembly and recalculates contacts and sound. Timing and the written score are preserved. Expect differences in individual shavings, effects, camera samples and font rendering. The distribution excludes the finished video, personal photographs, private session files and the sample library. The standalone film recipe needs no separate Lake Studio checkout. All machining is simulated.
