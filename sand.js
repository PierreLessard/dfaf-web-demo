// The output window's second view: a simulated sand plate drawn on the scope's
// phosphor screen. Grains are kicked in proportion to how far their spot on
// the plate moves, so they leave the vibrating areas and gather on the nodal
// lines, the parts that stay still (Chladni figures). The pitch picks the
// standing wave and the loudness sets how hard the plate shakes. In silence
// the sand stays where it is.
//
// The simulation runs on a grid of CSS pixels. The screen shows it as coarse
// phosphor dots: each dot glows with the number of grains on it, with a soft
// halo around the brightest lines.

const DOT = 2;         // CSS pixels per screen dot
const FULL = 7;        // Grains on a dot for full brightness
const LEVELS = 1024;   // Size of the brightness lookups

// Pairs of plate modes with nearly the same frequency on a w : h strip.
// Together they make the closed cells and lattices of a Chladni figure, which a
// single mode would draw as plain stripes. A mode's frequency grows with
// (n/w)² + (m/h)², so pairs are matched on n² + aspect²·m².
function modesFor(aspect) {
  const all = [];
  for (let m1 = 0; m1 < 3; m1++) {
    for (let m2 = m1 + 1; m2 <= 3; m2++) {
      for (let n2 = 0; n2 <= aspect * 1.6; n2++) {
        const n1 = Math.round(Math.sqrt(n2 * n2 + aspect * aspect * (m2 * m2 - m1 * m1)));
        if (n1 > aspect * 2.6 || n1 === n2) continue;
        all.push({ n1, m1, n2, m2, k: n1 * n1 + aspect * aspect * m1 * m1 });
      }
    }
  }
  all.sort((a, b) => a.k - b.k);
  // Eighteen figures, evenly spread from simple to intricate. Finer ones would
  // be too small to read in a window this shallow.
  const picked = [];
  for (let i = 0; i < 18; i++) picked.push(all[Math.round(i * (all.length - 1) / 17)]);
  return picked.map((mode, i) => ({ ...mode, sign: i % 2 ? 1 : -1 }));
}

export function createSandPlate(canvas) {
  const graphics = canvas.getContext('2d');

  // Brightness of a dot for its grain count, and of the halo for its blurred
  // count (×16), looked up rather than computed.
  const core = new Float32Array(LEVELS);
  const halo = new Float32Array(LEVELS);
  for (let i = 0; i < LEVELS; i++) {
    // Loose sand reads as a faint speckle; only gathered sand glows.
    core[i] = Math.min(1, i / FULL) ** 1.7;
    halo[i] = Math.min(1, Math.max(0, i / 16 - 2.5) / FULL) * .5;
  }

  let width = 0;       // Simulation grid, in CSS pixels
  let height = 0;
  let w = 0;           // Screen size, in dots
  let h = 0;
  let grains = 0;
  let x;
  let y;
  let amplitude;       // |standing wave| per grid cell, 0–1
  let modes = [];
  let mode = null;
  let count;
  let blurred;
  let heap;
  let image;
  let pixels;
  let rng = 0x9e3779b9;
  const random = () => {
    rng ^= rng << 13;
    rng ^= rng >>> 17;
    rng ^= rng << 5;
    return (rng >>> 0) / 4294967296;
  };

  function pour() {
    for (let i = 0; i < grains; i++) {
      x[i] = random() * width;
      y[i] = random() * height;
    }
    render();
  }

  function setMode(next) {
    if (next === mode) return;
    mode = next;
    // The field is separable, so cosine rows build the whole grid.
    const cx1 = new Float32Array(width);
    const cx2 = new Float32Array(width);
    for (let i = 0; i < width; i++) {
      cx1[i] = Math.cos(next.n1 * Math.PI * (i + .5) / width);
      cx2[i] = Math.cos(next.n2 * Math.PI * (i + .5) / width);
    }
    for (let j = 0; j < height; j++) {
      const cy1 = Math.cos(next.m1 * Math.PI * (j + .5) / height);
      const cy2 = next.sign * Math.cos(next.m2 * Math.PI * (j + .5) / height);
      for (let i = 0; i < width; i++) amplitude[j * width + i] = Math.abs(cx1[i] * cy1 + cx2[i] * cy2) / 2;
    }
  }

  function resize() {
    const nextWidth = Math.round(canvas.clientWidth);
    const nextHeight = Math.round(canvas.clientHeight);
    if (!nextWidth || !nextHeight || (nextWidth === width && nextHeight === height)) return;
    const old = { x, y, width, height, grains };
    width = nextWidth;
    height = nextHeight;
    w = Math.ceil(width / DOT);
    h = Math.ceil(height / DOT);
    canvas.width = w;
    canvas.height = h;
    // About one grain for every two square pixels of plate.
    grains = Math.round(width * height * .5);
    x = new Float32Array(grains);
    y = new Float32Array(grains);
    amplitude = new Float32Array(width * height);
    count = new Uint16Array(w * h);
    blurred = new Uint16Array(w * h);
    heap = new Uint16Array(w * h);
    image = graphics.createImageData(w, h);
    pixels = new Uint32Array(image.data.buffer);
    modes = modesFor(width / height);
    mode = null;
    setMode(modes[4]);
    if (old.grains) {
      // Keep the figure through a resize by stretching it onto the new plate.
      for (let i = 0; i < grains; i++) {
        const from = i % old.grains;
        x[i] = old.x[from] / old.width * width;
        y[i] = old.y[from] / old.height * height;
      }
      render();
    } else {
      pour();
    }
  }

  // A table of jitter, read from a new place each pass, costs less than
  // drawing three random numbers per grain.
  const noise = new Float32Array(1 << 16);
  for (let i = 0; i < noise.length; i++) noise[i] = random() - .5;

  function shake(level) {
    const kick = 2.6 * level;
    const pull = .14 * level;
    const right = width - 1;
    const bottom = height - 1;
    const mask = noise.length - 1;
    let n = random() * noise.length | 0;
    for (let i = 0; i < grains; i++) {
      let u = x[i];
      let v = y[i];
      const col = u | 0;
      const row = v | 0;
      const at = row * width + col;
      const a = amplitude[at];
      // Grains already resting on a still line barely move; leave them be.
      if (a < .03) continue;
      // Vibrating spots throw grains about.
      const jump = kick * a * (.85 + noise[n = (n + 1) & mask]);
      u += noise[n = (n + 1) & mask] * jump;
      v += noise[n = (n + 1) & mask] * jump;
      // A slide down the vibration's slope settles the lines sooner.
      const du = amplitude[col < right ? at + 1 : at] - amplitude[col ? at - 1 : at];
      const dv = amplitude[row < bottom ? at + width : at] - amplitude[row ? at - width : at];
      u -= (du > 0 ? pull : du < 0 ? -pull : 0) * a;
      v -= (dv > 0 ? pull : dv < 0 ? -pull : 0) * a;
      // The window frame keeps grains on the plate.
      u = u < 0 ? -u : u >= width ? 2 * width - u - .01 : u;
      v = v < 0 ? -v : v >= height ? 2 * height - v - .01 : v;
      x[i] = u < 0 ? 0 : u >= width ? width - .01 : u;
      y[i] = v < 0 ? 0 : v >= height ? height - .01 : v;
    }
  }

  function render() {
    if (!pixels) return;
    count.fill(0);
    for (let i = 0; i < grains; i++) count[(y[i] / DOT | 0) * w + (x[i] / DOT | 0)]++;
    // A 1-2-1 blur in both directions spreads each line's glow (×16).
    const last = w - 1;
    for (let row = 0; row < h; row++) {
      const o = row * w;
      blurred[o] = 3 * count[o] + count[o + 1];
      for (let col = 1; col < last; col++) blurred[o + col] = count[o + col - 1] + 2 * count[o + col] + count[o + col + 1];
      blurred[o + last] = count[o + last - 1] + 3 * count[o + last];
    }
    for (let col = 0; col < w; col++) {
      let above = blurred[col];
      for (let row = 0; row < h; row++) {
        const at = row * w + col;
        const here = blurred[at];
        heap[at] = above + 2 * here + (row < h - 1 ? blurred[at + w] : here);
        above = here;
      }
    }
    for (let at = 0; at < pixels.length; at++) {
      const c = count[at];
      const d = heap[at];
      if (!d) {
        pixels[at] = 0;
        continue;
      }
      // Busy dots burn pale like the trace; the halo is the phosphor's green.
      const lit = core[c < LEVELS ? c : LEVELS - 1];
      const glow = halo[d < LEVELS ? d : LEVELS - 1];
      const a = lit > glow ? lit : glow;
      const r = 131 + 95 * lit;
      const g = 177 + 68 * lit;
      const b = 129 + 89 * lit;
      pixels[at] = (a * 255 << 24 | b << 16 | g << 8 | r) >>> 0;
    }
    graphics.putImageData(image, 0, 0);
  }

  let spectrum;
  let level = 0;
  let loudest = 0;
  let pitch = 0;
  let candidate = null;
  let since = 0;

  // Called from the display's animation frame with this frame's waveform.
  function step(samples, analyser, now) {
    if (!pixels || !samples) return;
    let sum = 0;
    for (let i = 0; i < samples.length; i += 4) sum += samples[i] * samples[i];
    const rms = Math.sqrt(sum / (samples.length / 4));
    // A slow peak follower scales quiet voices up to DFAF's shake, the way the
    // scope's auto-scale does for the trace.
    loudest = Math.max(rms, loudest * .998);
    const drive = loudest > .004 ? rms / loudest * 1.25 : 0;
    level = Math.max(Math.min(1, drive), level * .9);
    if (level < .01) return;
    // The strongest partial between 40 Hz and 2.5 kHz, refined between bins.
    if (spectrum?.length !== analyser.frequencyBinCount) spectrum = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(spectrum);
    const hzPerBin = analyser.context.sampleRate / analyser.fftSize;
    let peak = Math.ceil(40 / hzPerBin);
    for (let i = peak, end = 2500 / hzPerBin; i < end; i++) if (spectrum[i] > spectrum[peak]) peak = i;
    const [l, c, r] = [spectrum[peak - 1], spectrum[peak], spectrum[peak + 1]];
    const offset = (l - r) / (2 * (l - 2 * c + r)) || 0;
    const hz = (peak + Math.max(-.5, Math.min(.5, offset))) * hzPerBin;
    pitch = pitch ? pitch * .97 + Math.log2(hz) * .03 : Math.log2(hz);
    // 40 Hz to 2.5 kHz (log2 5.32 to 11.29) spread over the figures.
    const index = Math.round((pitch - 5.32) / 5.97 * (modes.length - 1));
    const next = modes[Math.max(0, Math.min(modes.length - 1, index))];
    // A new figure needs the pitch to hold for a moment, so drum hits and
    // glides don't flicker between patterns.
    if (next !== candidate) {
      candidate = next;
      since = now;
    } else if (now - since > 450) {
      setMode(next);
    }
    shake(level);
    shake(level);
    render();
  }

  const sizer = new ResizeObserver(resize);
  sizer.observe(canvas);

  return {
    step,
    pour,
    dispose() {
      sizer.disconnect();
    }
  };
}
