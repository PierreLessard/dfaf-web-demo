# Synth

Browser-playable synthesizers, live at https://synth.plessard.dev/

The collection opens with DFAF, the Drummer From Another Father.

<img width="1462" height="752" alt="image" src="https://github.com/user-attachments/assets/c346f8be-d3e7-4b16-b7ab-5ced8963778d" />

A browser-playable instrument inspired by the Moog DFAM. Start a local server from the project directory:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000 and press **Run**. The demo uses native browser modules and Web Audio. AudioWorklet requires localhost or HTTPS.

- Use **Prev** and **Next** to browse the on-panel patch display, then press **Load**. **Reset** restores the current starting patch.
- Drag around a knob’s rim with a mouse, drag vertically from its center or on a touchscreen, or focus it and use the arrow keys. Click a switch to move it to the next position. Double-click a knob to restore its value in the selected starting patch.
- Use **Advance** while stopped to select a step without playing it, then use **Trigger** to audition it.
- Connect any output (orange) to an input. Click a connected input to remove its cable. Try **Pitch → VCF Mod** or **VCO 2 → Ext Audio**. Use **Noise / VCF Mod** to set how strongly noise or the signal patched into **VCF Mod** moves the filter.
- Use **Space** for Run / Stop, **T** to trigger, and **A** to advance.

The browser engine models the two oscillators, FM, hard sync, three velocity-sensitive envelopes, resonant filtering and internal patching. It uses a practical 10–360 BPM range on the panel, with additional modulation through the Tempo input. The sound is a digital approximation, and the patch sockets route signals within the browser.

Surface maps from [Concrete Floor 02](https://polyhaven.com/a/concrete_floor_02) by Poly Haven, [Wood 066](https://ambientcg.com/view?id=Wood066) and [Metal 012](https://ambientcg.com/view?id=Metal012) by ambientCG, all CC0.

## Desktop collection

The instrument navigation now includes **Mother-32**, **Subharmonicon**, and **Labyrinth**. Open `collection.html?model=mother`, `collection.html?model=sub`, or `collection.html?model=lab` on the same local server. Each has a separate panel map and audio architecture, three starting patches, keyboard-accessible controls, and internal patching. On phones the faceplate folds at the gaps between its sections, which stack into one column like DFAF; each section keeps its hardware arrangement.

Original manual links, panel page references, extraction instructions, and emulation limits are documented in [MANUALS.md](MANUALS.md). Audio starts only after a Play or Trigger gesture. Headphones or speakers are required; no hardware MIDI connection is needed.

Run the dependency-free engine checks with:

```sh
node scripts/test-collection.mjs
```

All four instruments share the DFAM-style starting-patch LCD, live scope (which switches to a sand plate that draws Chladni figures from the output), tempo display and minimal exterior. See [UI_REVIEW.md](UI_REVIEW.md) for the comparison, corrected regressions and verification limits.

## Fidelity checks

The additional demos use the fictional names Father-32, Undertone, and Wanderer. See [FIDELITY.md](FIDELITY.md) for the reference-driven audit and sound-calibration limits. Run `node scripts/test-collection.mjs` and `node scripts/audio-reference-check.mjs /tmp/moog-audio` for integration checks and reproducible audio measurements.

## Development

No build step: the pages load native modules directly.

| File | Role |
| --- | --- |
| `app.js`, `synth.js` | DFAF page and its audio worklet |
| `collection.js`, `collection-voice.js` | Father-32, Undertone and Wanderer page and their shared worklet |
| `workbench.js` | Shared console, patch browser and keyboard shortcuts |
| `controls.js` | Knob gestures, key presses and lazy audio start |
| `instruments.js`, `panel-labels.js`, `panel-geometry.js` | Collection panel maps, printing and silk-screen vectors |
| `patches.js` | Starting patches for every instrument |
| `models.js`, `cables.js`, `displays.js`, `sand.js` | Rendered hardware, patch leads, scope, sand plate and tempo display |
| `router.js`, `sw.js` | Switches instruments in place; offline cache for repeat visits |

After changing any site file, run `node scripts/stamp-version.mjs` so every URL carries the same content-derived `?v=` and browsers never mix stale and fresh modules.

Two control atlases are rendered with Blender in one shared studio (`scripts/studio.py`: camera, light and scale) and finished offline, so browsers draw them as-is. `hardware.webp` holds the knobs, switches, jacks and plugs drawn on canvas; `parts.webp` holds the keys, lenses, MIDI socket, collared jacks and console keys used as CSS sprites. `render_parts.py` prints the `--kx`/`--ky` footprint scales the stylesheets use.

```sh
blender -b -P scripts/render_hardware.py -- studio.hdr assets/hardware.webp
blender -b -P scripts/render_parts.py -- studio.hdr assets/parts.webp
```

Every image ships as AVIF, about half the bytes, with a WebP fallback: the stylesheets list the WebP and then an `image-set()` that prefers AVIF, and `models.js` falls back to WebP if AVIF fails to decode. The render scripts write both atlas formats when `avifenc` (libavif) is installed, using SSIM tuning so the fine satin grain survives. The textures were encoded from their originals with `avifenc -s 4 -a tune=ssim` at `-q 45 -y 420` (concrete) and `-q 60 -y 444` (walnut, brushed metal).

`sw.js` caches every versioned file, so repeat visits and instrument switches load without the network; pages stay network-first, so a deploy shows on the next load. Hovering an instrument tab fetches that page and its modules ahead of the click.


Key sounds use Kenney’s [Interface Sounds](https://opengameart.org/content/interface-sounds)
(CC0). The 24 kHz mono sprite contains three 60 ms segments from switch_002,
switch_001 (second strike), and click_003, with damped resonances layered in.
The Key sounds switch mutes this separate mechanical track across instruments.
