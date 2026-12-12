# DFAM parity review

Reviewed December 6, 2026 against the existing DFAM/DFAF implementation and the live preview. Scope: compare the new Mother-32, Subharmonicon and Labyrinth interfaces with the established DFAM surface, then fix the regressions. This is a comparison of the available implementation, not a reconstruction of earlier conversations.

## Findings and corrections

| Area | DFAM baseline | Problem in the first collection version | Correction |
| --- | --- | --- | --- |
| Outside interface | Small keyboard hints; the instrument is the main surface | Workshop masthead, large model heading, descriptive copy, manual link, footer toolbar, instructions and disclaimer | Removed the added surrounding UI. All four now share the same compact shortcuts and instrument navigation. Reference material remains in repository documentation. |
| Case construction | Wooden cheeks surround the entire console and panel | New cases contained only the synth panel; controls sat outside | The starting-patch display, scope, BPM, synth panel and signature now sit inside one case using the original case/material styles. |
| Top console | LCD starting patch, Prev/Next/Load/Reset, live scope and segmented BPM | Missing scope and BPM; a generic dropdown replaced the patch module | One `workbench.js` component builds the same console for all four; one `displays.js` module renders the scope and tempo. |
| Preset browsing | Prev/Next previews a name; Load applies it; Reset restores the loaded patch | Dropdown selection changed the instrument immediately | Matched DFAM's separate browsing/loaded state, including PRESS LOAD, LOADED and EDITED indicators and Escape to cancel browsing. |
| Knob reset | Double-click restores the currently loaded patch value | Double-click always restored the first preset's value | Reset now reads the loaded patch, including Slow motion and Bright machinery. |
| Knob gestures | Rotary mouse dragging from the rim; vertical center/touch dragging; Shift fine adjustment | Vertical-only dragging | Restored the same gesture distinction, fine adjustment and pointer cancellation cleanup. |
| Keyboard transport | Space runs/stops even after another control is focused; T triggers; A advances | Focused buttons/sliders prevented shortcuts | Unified the shortcut behavior and prevented accidental Space reactivation of the previously focused control. |
| Patching | Input-first or output-first selection; click connected input to remove | Only output-first connections worked | Both directions now work, selected sockets are highlighted, and Clear is inside the panel. |
| Lettering | Purpose-built panel labels, separate from moving hardware | A masked PDF drawing doubled as live lettering; masking cut text and left parts of the original hardware visible | Replaced the runtime PDF artwork with short, independently positioned panel labels. Manual-measured control centers are retained. |
| Scale and decoration | Consistent hardware rendering, restrained section rules | Oversized controls and hand-added rectangles crossed lettering; old drawing rings remained under rendered knobs | Reduced the new control sizes, restored the shared knob scale renderer, removed the rectangles and masked artwork, and retained a quiet patchbay divider. |
| Button and socket text | Labels fit their assigned spaces | Long labels wrapped awkwardly; dense sections collided | Added explicit short panel legends and widths; moved Subharmonicon wave labels clear of adjacent controls. Accessible names retain the longer descriptions. |
| Signature | Model and type engraved inside the case | External heading duplicated the panel name | Kept model identity in the same bottom signature treatment as DFAM. |
| Small screens | Responsive top console; readable controls | The entire new case, including its surrounding UI, imposed desktop dimensions | The shared console fits the viewport. On phones each model-specific panel folds into its sections, stacked in one column; nothing scrolls horizontally. |
| Asset loading | Shared local hardware and textures | Each new view also fetched a roughly 3 MB PDF-derived SVG | Live panels no longer request those SVGs. The extraction script and reference drawings remain research artifacts, not runtime dependencies. |

## Verification

- Browser checks on the deployed site at 1280 × 800 and 390 × 844.
- All three new panels: zero measured text-range intersections between panel labels/legends; no overflowing printed-key text, patch-name overflow or page-wide horizontal overflow at the checked widths.
- Visually inspected the console, panel, signature and folded narrow-screen layout.
- Verified audio-driven scope signal and sequence indicators for the three new engines; verified the shared DFAM console and transport after extracting the display code.
- Verified preset browsing does not alter cutoff until Load; loading Slow motion applies its 40% cutoff and new tempo. Space stops playback while Load/Reset retains focus.
- Verified an input-first Mother-32 connection and Clear.
- Dependency-free engine checks: audio generation, stop/mute behavior, finite bounded output, routing, rhythm assignment, Labyrinth sequence rotation and length all pass.
- Mechanical detector reviewed: material washes, scan lines, hardware bevels and illuminated LEDs are intentional features of the preserved DFAM design. Its default body-color warning does not describe the actual panel text, which inherits panel ink. Very small hardware legends remain a limitation of dense hardware layouts, especially on narrow screens; this is not a claim of full accessibility conformance.

## Deliberate differences

The synth control arrangement, sequencer topology, patchbay labels and instrument name remain model-specific. On narrow screens dense panels fold at the gaps between their sections, so each section keeps its physical arrangement rather than being rearranged into unrelated controls. This pass does not add hardware MIDI support or claim exact analog emulation. Touch behavior was reviewed in code; browser viewport checks do not constitute physical-device touch testing.

## Follow-up fidelity audit

The December 6 sound, hardware-detail, fictional-branding, loading and overflow pass is documented in [FIDELITY.md](FIDELITY.md). It supersedes earlier notes about generic button styling and the original audio approximation. The shared DFAF console remains the UI reference.
