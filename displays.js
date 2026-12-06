// Shared visual language: the DFAM seven-segment tempo and triggered scope.
export function createDisplays({ autoScale = false } = {}) {
const $ = id => document.getElementById(id);
const digits = ['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
const segments = {
  a: '4,1 17,1 19,3 17,5 4,5 2,3', b: '18,6 20,4 22,6 22,14 20,16 18,14',
  c: '18,19 20,17 22,19 22,27 20,29 18,27', d: '4,28 17,28 19,30 17,32 4,32 2,30',
  e: '0,19 2,17 4,19 4,27 2,29 0,27', f: '0,6 2,4 4,6 4,14 2,16 0,14',
  g: '4,15 17,15 19,17 17,19 4,19 2,17'
};
function drawTempo(value) {
  $('bpm').value = value;
  const canvas = $('tempo-display');
  const context = canvas.getContext('2d');
  if (!context) return;
  context.setTransform(2,0,0,2,0,0);
  context.clearRect(0,0,72,34);
  const valueText = String(value).padStart(3, ' ');
  [...valueText].forEach((digit, index) => {
    for (const [name, pointList] of Object.entries(segments)) {
      const on = digit !== ' ' && digits[Number(digit)].includes(name);
      context.fillStyle = on ? '#ff9852' : '#322521';
      context.shadowColor = '#f5652a';
      context.shadowBlur = on ? 2.2 : 0;
      context.beginPath();
      pointList.split(' ').forEach((point, pointIndex) => {
        const [x,y] = point.split(',').map(Number);
        if (pointIndex === 0) context.moveTo(x + index * 25,y + 1);
        else context.lineTo(x + index * 25,y + 1);
      });
      context.closePath();
      context.fill();
    }
  });
}

let analyser;
const canvas = $('scope');
const graphics = canvas.getContext('2d');
let samples;
let frame;
// Scope auto-gain: a slow peak follower scales quiet voices to DFAF's trace height.
let envelope = 0;
let timebase = 0;
// Rising zero crossing after the signal has dipped below -h (ignores noise near zero).
function rising(from, to, h) {
  let armed = false;
  for (let i = from; i < to; i++) {
    if (samples[i] < -h) armed = true;
    else if (armed && samples[i] < 0 && samples[i + 1] >= 0) return i;
  }
  return -1;
}
function drawScope() {
  const {width, height} = canvas;
  graphics.clearRect(0, 0, width, height);
  graphics.strokeStyle = '#7181713f';
  graphics.lineWidth = 1;
  graphics.setLineDash([3,4]);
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
  graphics.moveTo(width / 2,0);
  graphics.lineTo(width / 2,height);
  graphics.moveTo(0,height / 2);
  graphics.lineTo(width,height / 2);
  for (let x = width / 50; x < width; x += width / 50) {
    graphics.moveTo(x,height / 2 - 3);
    graphics.lineTo(x,height / 2 + 3);
  }
  graphics.stroke();
  if (samples) {
    analyser.getFloatTimeDomainData(samples);
    let peak = 0;
    for (let i = 0; i < samples.length; i += 8) peak = Math.max(peak, Math.abs(samples[i]));
    $('signal-light').style.setProperty('--signal', Math.min(1, peak * 4));
    envelope = Math.max(peak, envelope * .995);
  }
  let offset = 0, step = 2;
  if (samples && autoScale) {
    // Auto timebase: trigger on a rising edge and fit about three cycles.
    const h = envelope * .05, n = samples.length;
    offset = Math.max(0, rising(0, n / 2, h));
    const second = rising(offset + 8, n - 2, h), third = second < 0 ? -1 : rising(second + 8, n - 2, h);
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
    const y = Math.min(height - 1, Math.max(1, height / 2 - value * gain * height * .74));
    if (x === 0) graphics.moveTo(x, y);
    else graphics.lineTo(x, y);
  }
  graphics.stroke();
  graphics.shadowBlur = 0;
  if (samples) frame = requestAnimationFrame(drawScope);
}

drawScope();
return {drawTempo, connect(next) { analyser=next; analyser.fftSize=autoScale?8192:2048; samples=new Float32Array(analyser.fftSize); envelope = 0; timebase = 0; cancelAnimationFrame(frame); drawScope(); }, dispose() {cancelAnimationFrame(frame);} };
}
