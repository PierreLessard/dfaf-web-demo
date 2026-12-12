// Silk-screen rules, scales and waveform symbols, drawn as vectors in the panel's
// manual coordinate space. Measured from the manual sheets and checked against
// frontal product photos; no source branding is copied.
const svgNamespace = 'http://www.w3.org/2000/svg';
const waveOutlines = {
  pulse: 'M-4 2H-2V-2H2V2H4',
  saw: 'M-4 2V-2L4 2',
  triangle: 'M-4 2L0 -2L4 2',
  sine: 'M-4 0c1.3 -3.3 2.7 -3.3 4 0s2.7 3.3 4 0',
  folded: 'M-4 2l2 -4 2 3 2 -3 2 4'
};

const element = (name, attributes = {}) => {
  const node = document.createElementNS(svgNamespace, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
};

// A small inline waveform glyph that follows a printed caption.
export function frequencyMark(shape) {
  const svg = element('svg', { viewBox: '-5 -4 10 8' });
  svg.classList.add('frequency-mark');
  svg.append(element('path', { d: waveOutlines[shape] }));
  return svg;
}

// A circle as two arcs, for stroked scale rings.
const ring = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const tick = (x, y, angle, inner, outer) => {
  const dx = Math.sin(angle), dy = -Math.cos(angle);
  return `M${x + dx * inner} ${y + dy * inner}L${x + dx * outer} ${y + dy * outer}`;
};

const panelArt = {
  mother({ waveform }) {
    waveform(206, 158, 'pulse');
    waveform(206, 191, 'saw');
    waveform(354, 306, 'pulse');
    waveform(354, 339, 'triangle');
  },
  sub({ waveform, path }) {
    for (const x of [294, 534]) {
      waveform(x, 180, 'pulse');
      waveform(x, 212, 'saw');
      const side = x === 294 ? -1 : 1;
      waveform(x + side * 18 - 5, 196, 'pulse');
      waveform(x + side * 18 + 5, 196, 'saw');
    }
    // Silk-screen brackets have a gap for their titles and end at the cap centers.
    path('M279 136H389 M441 136H550 M279 136V148H291V136 M538 136V148H550V136');
    path('M415 144V164 M415 231V277 M415 363V427');
    for (const x of [343, 486]) path(`M${x - 16} 290H${x - 48}V307H${x + 48}V290H${x + 16}`);
    // Sub-oscillator divider scales: a ring with sixteen detents.
    for (const x of [307, 379, 450, 522]) {
      const y = 262.6, radius = 21.1;
      path(ring(x, y, radius));
      for (let i = 0; i < 16; i++) path(tick(x, y, (-135 + i * 18) * Math.PI / 180, 19.65, radius), 'tick');
    }
    for (const x of [102, 150.5, 199, 247.5]) path(`M${x} 313V322 M${x} 342V347`);
    // Sequencer step scales.
    for (let lane = 0; lane < 2; lane++) {
      for (let i = 0; i < 4; i++) {
        const x = 102 + i * 48.5, y = 172 + lane * 65;
        for (let t = 0; t <= 10; t++) path(tick(x, y, (-135 + t * 27) * Math.PI / 180, 13, 17), 'tick');
      }
    }
    // Rhythm divider scales.
    for (const x of [102, 150.5, 199, 247.5]) {
      const y = 300;
      path(ring(x, y, 17));
      for (let t = 0; t < 16; t++) path(tick(x, y, t * Math.PI / 8, 12, 17), 'tick');
    }
  },
  lab({ waveform, path }) {
    // Horizontal modulation lines start at the arrow and end at the next trim.
    for (const y of [173, 270]) {
      path(`M153 ${y}H167 M191 ${y}H212 M153 ${y}l3 -2m-3 2 3 2`);
      path(`M399 ${y}H412 M436 ${y}H457 M399 ${y}l3 -2m-3 2 3 2`);
    }
    path('M460 211H469V234H460 M252 318H269 M297 318H314 M252 318l3 -2m-3 2 3 2 M314 318l-3 -2m3 2 -3 2 M704 380H710');
    waveform(344, 205, 'triangle');
    waveform(384, 205, 'folded');
  }
};

export function addPanelGeometry(host, model, top) {
  const svg = element('svg', { viewBox: `72 ${top} 774 304`, 'aria-hidden': 'true' });
  svg.classList.add('panel-print');
  panelArt[model]({
    path(d, kind = 'rule') {
      svg.append(element('path', { d, class: kind }));
    },
    waveform(x, y, shape) {
      const mark = element('g', { transform: `translate(${x} ${y})` });
      mark.append(element('path', { d: waveOutlines[shape] }));
      svg.append(mark);
    }
  });
  host.prepend(svg);
}
