// Shared visual language: the seven-segment tempo readout and the triggered scope.
import { createSandPlate } from './sand.js?v=9e40e442e4';

const $ = id => document.getElementById(id);

// Segments a–g per digit, and each segment's outline in a 22 × 32 cell.
const digits = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
const segments = Object.entries({
  a: '4,1 17,1 19,3 17,5 4,5 2,3', b: '18,6 20,4 22,6 22,14 20,16 18,14',
  c: '18,19 20,17 22,19 22,27 20,29 18,27', d: '4,28 17,28 19,30 17,32 4,32 2,30',
  e: '0,19 2,17 4,19 4,27 2,29 0,27', f: '0,6 2,4 4,6 4,14 2,16 0,14',
  g: '4,15 17,15 19,17 17,19 4,19 2,17'
}).map(([name, points]) => [name, points.split(' ').map(point => point.split(',').map(Number))]);

function drawTempo(value) {
  $('bpm').value = value;
  const context = $('tempo-display').getContext('2d');
  if (!context) return;
  context.setTransform(2, 0, 0, 2, 0, 0);
  context.clearRect(0, 0, 72, 34);
  context.shadowColor = '#f5652a';
  [...String(value).padStart(3, ' ')].forEach((digit, index) => {
    for (const [name, points] of segments) {
      const on = digit !== ' ' && digits[Number(digit)].includes(name);
      context.fillStyle = on ? '#ff9852' : '#322521';
      context.shadowBlur = on ? 2.2 : 0;
      context.beginPath();
      for (const [x, y] of points) context.lineTo(x + index * 25, y + 1);
      context.closePath();
      context.fill();
    }
  });
}

// Rising zero crossing after the signal has dipped below -h (ignores noise near zero).
function rising(samples, from, to, h) {
  let armed = false;
  for (let i = from; i < to; i++) {
    if (samples[i] < -h) armed = true;
    else if (armed && samples[i] < 0 && samples[i + 1] >= 0) return i;
  }
  return -1;
}

function drawGraticule(graphics, width, height) {
  graphics.strokeStyle = '#7181713f';
  graphics.lineWidth = 1;
  graphics.setLineDash([3, 4]);
  graphics.beginPath();
  for (let x = width / 10; x < width; x += width / 10) {
    if (x === width / 2) continue;
    graphics.moveTo(x, 0);
    graphics.lineTo(x, height);
  }
  for (let y = height / 6; y < height - 1; y += height / 6) {
    if (Math.abs(y - height / 2) < 1) continue;
    graphics.moveTo(0, y);
    graphics.lineTo(width, y);
  }
  graphics.stroke();
  graphics.setLineDash([]);
  graphics.strokeStyle = '#84988663';
  graphics.beginPath();
  graphics.moveTo(width / 2, 0);
  graphics.lineTo(width / 2, height);
  graphics.moveTo(0, height / 2);
  graphics.lineTo(width, height / 2);
  for (let x = width / 50; x < width; x += width / 50) {
    graphics.moveTo(x, height / 2 - 3);
    graphics.lineTo(x, height / 2 + 3);
  }
  graphics.stroke();
}

// With autoScale, a slow peak follower scales quiet voices to DFAF's trace
// height and the timebase fits about three cycles.
export function createDisplays({ autoScale = false } = {}) {
  const canvas = $('scope');
  const graphics = canvas.getContext('2d');
  const scope = canvas.closest('.scope');
  const glass = scope.querySelector('.scope-glass');
  const view = $('sand-view');
  const plate = createSandPlate($('sand'));
  let analyser;
  let samples;
  let frame;
  let envelope = 0;
  let timebase = 0;
  let sand = false;

  function drawTrace() {
    const { width, height } = canvas;
    graphics.clearRect(0, 0, width, height);
    drawGraticule(graphics, width, height);
    let offset = 0;
    let step = 2;
    if (samples && autoScale) {
      const h = envelope * .05, n = samples.length;
      offset = Math.max(0, rising(samples, 0, n / 2, h));
      const second = rising(samples, offset + 8, n - 2, h);
      const third = second < 0 ? -1 : rising(samples, second + 8, n - 2, h);
      const period = third > 0 ? (third - offset) / 2 : second > 0 ? second - offset : 0;
      const target = Math.min(n - offset - 2, Math.max(width * 1.2, period ? period * 3 : width * 2));
      timebase = timebase ? timebase * .8 + target * .2 : target;
      step = Math.min(timebase, n - offset - 2) / width;
    } else if (samples) {
      while (offset < 470 && !(samples[offset] < 0 && samples[offset + 1] >= 0)) offset++;
    }
    const gain = autoScale ? Math.min(10, Math.max(1, .6 / Math.max(envelope, 1e-3))) : 1;
    graphics.beginPath();
    graphics.strokeStyle = '#bbd5b1';
    graphics.lineWidth = 1.55;
    graphics.shadowBlur = 4;
    graphics.shadowColor = '#83b181';
    for (let x = 0; x < width; x++) {
      const value = samples ? samples[offset + Math.round(x * step)] : 0;
      graphics.lineTo(x, Math.min(height - 1, Math.max(1, height / 2 - value * gain * height * .74)));
    }
    graphics.stroke();
    graphics.shadowBlur = 0;
  }

  // One animation frame reads the output once and feeds whichever view is showing.
  function draw(now) {
    if (samples) {
      analyser.getFloatTimeDomainData(samples);
      let peak = 0;
      for (let i = 0; i < samples.length; i += 8) peak = Math.max(peak, Math.abs(samples[i]));
      $('signal-light').style.setProperty('--signal', Math.min(1, peak * 4));
      envelope = Math.max(peak, envelope * .995);
    }
    if (sand) plate.step(samples, analyser, now);
    else drawTrace();
    if (samples) frame = requestAnimationFrame(draw);
  }

  // The output window shows either the scope trace or the sand plate.
  function show(next) {
    sand = next;
    view.checked = next;
    $('sand').hidden = !next;
    glass.setAttribute('aria-label', next
      ? 'Simulated sand plate, shaken by the synthesizer output into Chladni figures'
      : 'Oscilloscope showing the synthesizer output');
    if (next) {
      // The sand shares the scope's screen and graticule, without the trace.
      graphics.clearRect(0, 0, canvas.width, canvas.height);
      drawGraticule(graphics, canvas.width, canvas.height);
      plate.pour();
    } else {
      drawTrace();
    }
  }
  let saved = null;
  try { saved = localStorage.getItem('output-view'); } catch {}
  show(saved === 'sand');
  view.addEventListener('change', () => {
    show(view.checked);
    try { localStorage.setItem('output-view', view.checked ? 'sand' : 'scope'); } catch {}
    // Return Space to transport after a pointer click.
    if (!view.matches(':focus-visible')) view.blur();
  });
  // Tapping the glass knocks the plate and scatters the sand again.
  $('sand').addEventListener('click', () => plate.pour());

  return {
    drawTempo,
    connect(next) {
      analyser = next;
      analyser.fftSize = autoScale ? 8192 : 2048;
      samples = new Float32Array(analyser.fftSize);
      envelope = 0;
      timebase = 0;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    },
    dispose() {
      cancelAnimationFrame(frame);
      plate.dispose();
    }
  };
}
