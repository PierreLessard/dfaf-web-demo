# Instrument references

Panel placement is measured from the original manufacturer PDFs. PDF page numbers below are one-based file pages, which can differ from the printed page numbers.

| Instrument | Official manual | Panel reference | Signal-path reference |
| --- | --- | --- | --- |
| Mother-32 | [Moog / inMusic PDF](https://cdn.inmusicbrands.com/Moog/Mother32/Mother_32_Users_Manual.pdf) | PDF pages 7–8 (annotated panel), 68 (blank patch sheet) | Oscillator, filter, modulation, sequencer and patchbay chapters |
| Subharmonicon | [Moog / inMusic PDF](https://cdn.inmusicbrands.com/Moog/Subharmonicon/Subharmonicon_Manual%20AMZ.pdf) | PDF page 8 (panel overview), 49 (blank patch sheet) | Oscillators, shared oscillator parameters, mixer, envelopes and polyrhythm chapters |
| Labyrinth | [Moog / inMusic PDF](https://cdn.inmusicbrands.com/Moog/Labyrinth/LABYRINTH-MANUAL%201.pdf) | PDF pages 8–9 (annotated panel), 54 (blank patch sheet) | Parallel voices, dual generative sequencers, wavefolder, filter and signal-flow chapters |

Retrieved December 6, 2026. These are owner manuals with panel and signal-flow diagrams, not component-level service schematics. The browser sound engines approximate the documented architecture; they are not circuit simulations or hardware firmware emulators.

The reference vectors in `assets/panels/` are derived from the blank panel drawings in these manuals. The live interface now uses independently positioned labels in `panel-labels.js`, retaining the manual-measured control centers in `instruments.js`; it does not load the reference vectors. Moog names, logos and original panel artwork belong to their respective owners. This is an independent study, not an official Moog product. Manual PDFs are linked rather than bundled.

## Rebuilding the panel vectors

Install PyMuPDF in a development environment. Save the PDFs as `mother.pdf`, `sub.pdf`, and `lab.pdf` in a temporary reference directory. Export the coordinate maps into that directory:

```sh
node --input-type=module -e "import {instruments} from './instruments.js'; console.log(JSON.stringify(instruments))" > /tmp/moog-reference/maps.json
python scripts/extract_panels.py /tmp/moog-reference
```

The extraction script preserves source vectors for reference and comparison. Its masked drawings are no longer used as live panel lettering. Coordinates in `instruments.js` use a 918-pixel-wide rendering of the PDF. The shared panel viewport is 774 × 304 units; the wood cheeks sit outside it.

## Demo scope

- Mother-32: saw/pulse oscillator, pulse width, glide, noise mix, modulation, resonant low/high-pass filtering, envelope, 32-step playback, keyboard audition and Shift-enabled step entry.
- Subharmonicon: two oscillators plus four integer-divided suboscillators, six-channel mix, two four-step sequences, four assignable rhythm dividers, envelope/filter controls and selectable tuning approximations.
- Labyrinth: sine/triangle oscillators, FM, ring modulation, noise, wavefolding, a two-pole state-variable filter, signal-order and blend controls, and two mutable eight-step sequences.
- All three: playable presets, drag/keyboard knobs, switches, internal patch cables, transport, and horizontal panel scrolling on small screens.

Hardware MIDI, hardware preset banks, secondary button-combination menus, exact analog voltage calibration, and component-level behavior are outside this demo. Labyrinth's buffer, corruption and quantization behavior is simplified. Printed parameter scales identify the hardware's controls; browser control values are normalized approximations.

See [FIDELITY.md](FIDELITY.md) for the expanded sound/visual audit, measured checks, fictional identities, and remaining calibration limits.
