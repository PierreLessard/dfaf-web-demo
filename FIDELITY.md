# Fidelity audit — December 6, 2026

The reference is the physical instrument, with DFAF setting the standard for the shared workshop UI. The demos are now called **Father-32**, **Undertone**, and **Wanderer**. Original model names remain in research documentation so references can be checked.

## Evidence and comparison method

Use the [official manuals and exact PDF panel pages](MANUALS.md) for control centers, signal flow, polarity, voltage ranges, timing, normalization, and switch behavior. These are owner manuals and block diagrams, not service schematics. Do not infer component-level accuracy from them.

Check the manual's blank sheets against frontal product photographs: annotated manual rectangles are sometimes explanatory overlays, not printed lines. Photo references used for materials and panel details:

- [Mother-32 front panel](https://www.polynominal.com/moog-mother32/assets/images/moog-mother32-1430x661.jpg)
- [Subharmonicon top panel](https://media.guitarcenter.com/is/image/MMGS7/L76526000000000-04-2000x2000.jpg)
- [Labyrinth top panel](https://www.recordcase.de/media/58/b6/70/1749821221/Moog-Labyrinth-top-view.jpg)

`instruments.js` holds measured centers and separate hardware dimensions; `panel-geometry.js` holds printed rules and ticks. This separates hardware placement from typography. Compare reference and render at the same panel width, aligning jack centers first; inspect knob diameter, switch orientation, button aspect ratio, print clearance, and each LED's state separately. This pass used visual comparison and DOM text-rectangle collision checks, not a numerical image-difference certification. Perspective, photographic lighting, and the deliberately different branding make raw pixel differences misleading.

For sound, isolate one signal-path feature at a time. `scripts/audio-reference-check.mjs` renders the actual worklet deterministically and measures pitch, RMS differences, spectral brightness, filter response, phase direction, trigger velocity, and patch normalization. `scripts/test-collection.mjs` exercises transport, silence, finite output, routing, and sequencing for all three instruments.

```sh
node scripts/test-collection.mjs
node scripts/audio-reference-check.mjs /tmp/moog-audio
```

The second command writes six-second default-patch WAVs and measurements for repeatable comparison. These are synthesized test recordings, not hardware recordings.

## Audio findings and repairs

| Area | Previous problem | Current implementation |
| --- | --- | --- |
| Wanderer FM | Exponential pitch modulation could not reverse phase | Signed linear through-zero FM |
| Envelope amounts | Centered controls still applied positive modulation | Bipolar pitch/filter/folder amounts; center is neutral |
| Wavefolder | Clean setting already distorted the source | Zero fold and centered bias pass through cleanly |
| Utility mixer | Added an unrelated signal to the main voice | Independent patchbay utility, ring normalled to input 1 |
| Noise tone | Acted largely as loudness | Continuous low-to-high spectral coloration |
| Trigger mix | Selected a lane using a threshold | Continuous lane velocity blend; both full at center |
| Envelopes | Confused sequencer lanes with envelope generators | Two physical envelopes with independent decays |
| VCA inputs | Multiplied the envelope even when patched | External control replaces the normalled envelope on each Wanderer VCA |
| Generative sequences | Pitch edits substituted for bit flips | Separate on/off bits and pitch voltages; inactive bits hold CV |
| Length / buffer | Length jumped from eight to one; buffer behavior was wrong | Length decrements; hold Buffer saves, tap restores |
| Playhead | UI and bit-edit target could disagree | Displayed step retained separately from next clock position |
| Undertone dividers | Clockwise movement increased division | Counterclockwise ÷16 through clockwise ÷1 |
| Oscillator range | Incorrect base frequency and span | Undertone C4–C8; Father tuning spans two octaves |
| Pitch assignments | Unassigned lanes still affected pitch | Only selected destinations receive sequence modulation |
| Sub assignment | Applied independent suboscillator pitch | Changes integer division while tracking parent oscillator |
| Mixed waveform | Missing sub-controlled pulse behavior | Main pulse, saw subs, PWM normalized from sub 1 |
| Filter envelope | Positive-only amount | Bipolar amount with neutral midpoint |
| Envelope mode | Simplified to a drone switch | Off, triggered, and held states; attack protection |
| Father sustain | Held indefinitely during transport | Holds only while the gate is high |
| Father high-pass | Input minus low-pass shortcut | Four-pole high-pass response |
| Keyboard | Upper notes selected banks instead of auditioning notes | Chromatic audition; Shift selects banks; octave applied once |
| Stop | Abrupt muting | Envelope tail finishes naturally |
| Digital artifacts | Unsmooth parameters and naive discontinuities | Parameter smoothing, BLEP saw/pulse, 2× internal rate, DC removal |
| Starting patches | Multiple strong modulations obscured the basic voice | Restrained defaults; stronger folding/FM in the third Wanderer patch |

Measured checks: clean Wanderer oscillator 220.031 Hz for a 220 Hz target; utility-mixer change produces zero main-output difference; centered attenuverters produce zero difference when EG1 decay changes; zero-fold pass-through error is zero. Undertone range endpoints are 261.626 and 4186.009 Hz; Father's tuning ratio is 4:1. Wanderer filter endpoint tests reject the expected bands. All twelve reference checks pass, plus the three-model integration suite.

## Visual and shared-UI findings and repairs

- All models use the same minimal workbench component: starting-patch LCD, Prev/Next and Load/Reset, scope, BPM, and compact instrument navigation.
- Button dimensions now distinguish rectangular ivory keys, tiny black round sequencer buttons, red transport buttons, and ivory round triggers. Pressed state no longer paints every control orange.
- Undertone assignment and envelope keys use red/pink illumination; sequencer LEDs use red and Wanderer playheads use green.
- Knob dimensions distinguish main controls and trims; switching order maps physical top/middle/bottom positions to behavior.
- Added missing oscillator, assignment, modulation, and order rules and radial trim markings. Avoided copying explanatory section boxes from manual illustrations.
- Added mode and octave indicators and compact mode legends. Removed text collisions around the rhythm heading and order switch.
- The panel reserves its space while artwork and fonts load, then reveals the complete panel. An asset failure offers Reload inside the reserved panel.
- Versioned runtime imports avoid showing a mixture of old and new assets after publishing.
- Browser checks cover 1280×800 and 390×844. Text is measured by actual text ranges, not broad label containers. The dense panel scrolls horizontally within its case on phones; the document itself does not overflow.
- DFAF's sound engine and hardware layout remain the reference; shared navigation adopts the fictional names.

## What is not yet established

This is a substantially corrected architectural approximation, **not a verified exact analog recreation**. The wavefolder transfer curve, ladder saturation, resonance, control tapers, noise spectrum, analog tolerances, and high-FM aliasing need calibrated hardware captures. Two-times processing and BLEP do not eliminate all aliasing. The output compressor also affects high-level dynamics. Secondary firmware menus, MIDI, and some generative quantization/buffer details remain simplified.

A proper hardware A/B needs dry, level-matched recordings with exact patch sheets: clean oscillator at several pitches; FM ratio/index sweeps; folder bias/fold sweeps; filter cutoff/resonance sweeps; envelope time/velocity sweeps; and matching clock/sequence patterns. Align pitch and gain before comparing spectra and envelope curves; then compare complete musical patches blind. Marketing demos alone cannot prove a match because their gain, processing, knob calibration, and random sequence state are unknown.

Located reference demonstrations for that comparison: [Moog Labyrinth general voice path](https://www.youtube.com/watch?v=SLK42lBY1i0), [Mother-32 low-pass self oscillation](https://www.youtube.com/watch?v=KiqAqyJeG_4), and [high-pass self oscillation](https://www.youtube.com/watch?v=knIFtpLBKtc). These were found as references; their audio was not auditioned or used as measured calibration in this pass.
