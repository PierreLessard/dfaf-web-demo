# DFAF Percussion Workshop

DFAF, the Drummer From Another Father: https://dfaf.plessard.dev/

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
