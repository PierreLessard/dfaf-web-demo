import { drawCap, drawLeads, drawToggle, hardwareReady } from './models.js';
import { patches, sockets } from './patches.js';

const $ = (id) => document.getElementById(id);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const state = structuredClone(patches.warehouse);
const controls = [];
const routes = {};
const jackButtons = new Map();
let reference = 'warehouse';
let browsedPatch = reference;
let patchEdited = false;
const patchBook = {
  warehouse: {name:'Warehouse Pulse', description:'Deep kicks with a pitch-driven filter.', cables:{filterIn:'pitch'}},
  metal: {name:'Metal Works', description:'Ringing hits and hard-edged FM.', cables:{filterIn:'osc2'}},
  hats: {name:'Dust Hats', description:'Short bursts of high-pass noise.', cables:{}},
  toms: {name:'Low Orbit', description:'Rounded toms with a falling pitch.', cables:{}}
};
let selectedJack = null;
let active = 0;
let running = false;
let audio;
let audioReady;
let synth;
let analyser;
let pendingState = false;
let pendingRun = false;
const controlModels = new Map();
const modelResize = new ResizeObserver((entries) => {
  for (const {target} of entries) controlModels.get(target)?.();
});

function mountModel(host, draw) {
  const model = document.createElement('canvas');
  model.className = 'hardware-model';
  model.setAttribute('aria-hidden', 'true');
  host.prepend(model);
  const render = () => {
    if (draw(model)) host.classList.add('model-ready');
  };
  controlModels.set(host, render);
  modelResize.observe(host);
  return render;
}

function sendState() {
  if (!synth || pendingState) return;
  pendingState = true;
  requestAnimationFrame(() => {
    pendingState = false;
    synth.port.postMessage({ type: 'settings', state, routes });
  });
}

function setTransport(isRunning) {
  running = isRunning;
  $('run').setAttribute('aria-pressed', isRunning);
  const label = isRunning ? 'Stop' : 'Run';
  $('run-label').textContent = label;
  $('run').setAttribute('aria-label', label);
  $('advance').disabled = isRunning;
  $('scope-state').textContent = isRunning ? 'LIVE' : 'STANDBY';
  $('status').textContent = isRunning ? 'Sequencer running' : 'Ready to play';
}

async function startAudio() {
  if (!audioReady) {
    audioReady = (async () => {
      audio = new AudioContext({ latencyHint: 'interactive' });
      try {
        await Promise.all([audio.audioWorklet.addModule('./synth.js'), audio.resume()]);
        synth = new AudioWorkletNode(audio, 'dfam-voice', { numberOfInputs: 0, outputChannelCount: [1] });
        synth.port.postMessage({ type: 'settings', state, routes });
        synth.port.postMessage({ type: 'select', step: active });
        synth.port.onmessage = ({data}) => {
          if (data.step !== undefined) setStep(data.step);
          if (data.running !== undefined) setTransport(data.running);
        };
        analyser = audio.createAnalyser();
        analyser.fftSize = 2048;
        const limiter = audio.createDynamicsCompressor();
        limiter.threshold.value = -7;
        limiter.knee.value = 6;
        limiter.ratio.value = 12;
        limiter.attack.value = .003;
        limiter.release.value = .09;
        synth.connect(limiter).connect(analyser).connect(audio.destination);
        samples = new Float32Array(analyser.fftSize);
        requestAnimationFrame(drawScope);
      } catch (error) {
        await audio.close();
        audioReady = undefined;
        throw error;
      }
    })();
  }
  await audioReady;
  if (audio.state !== 'running') await audio.resume();
}

async function command(type) {
  const key = $(type);
  if (key && !key.disabled) {
    key.classList.add('depressed');
    clearTimeout(key.releaseTimer);
    key.releaseTimer = setTimeout(() => key.classList.remove('depressed'), 150);
  }
  if (type === 'advance' && !running) {
    setStep((active + 1) % 8);
    synth?.port.postMessage({type: 'select', step: active});
    return;
  }
  if (type === 'run' && pendingRun) return;
  if (type === 'run') pendingRun = true;
  try {
    await startAudio();
    synth.port.postMessage({type: 'settings', state, routes});
    const next = type === 'run' ? (running ? 'stop' : 'run') : type;
    synth.port.postMessage({type: next});
    if (type === 'run') setTransport(next === 'run');
  } catch (error) {
    console.error(error);
    $('status').textContent = 'Audio unavailable. Try reloading over HTTPS or localhost.';
    $('scope-state').textContent = 'OFFLINE';
  } finally {
    if (type === 'run') pendingRun = false;
  }
}

function setStep(step) {
  active = step;
  [...$('steps').children].forEach((element, index) => element.classList.toggle('active', index === step));
}

const get = (object, key, index) => index === undefined ? object[key] : object[key][index];

function change(key, index, value) {
  if (index === undefined) state[key] = value;
  else state[key][index] = value;
  renderPreset(true);
  sendState();
}

function knob(key, label, {index, name = label, min = 0, max = 1, accent = false, hide = false, format, marks = []} = {}) {
  const holder = document.createElement('div');
  holder.className = 'knob-control';
  const dial = document.createElement('div');
  dial.className = accent ? 'knob accent' : 'knob';
  dial.innerHTML = '<span class="rotor"></span>';
  let angle = -135;
  const trim = index !== undefined || ['mix1','mix2','noise'].includes(key);
  const coarse = ['tempo','freq1','freq2'].includes(key);
  const kind = trim ? 'trim' : coarse ? 'coarse' : 'knob';
  const renderModel = mountModel(dial, (model) => drawCap(model, angle, kind));
  dial.tabIndex = 0;
  dial.setAttribute('role', 'slider');
  dial.setAttribute('aria-label', name);
  dial.setAttribute('aria-valuemin', min === 0 && max === 1 ? 0 : min);
  dial.setAttribute('aria-valuemax', max === 1 ? 100 : max);
  // Legends silk-screened around the scale, as [text, value] pairs.
  for (const [text, at] of marks) {
    const a = (-135 + at * 270) * Math.PI / 180;
    const mark = document.createElement('span');
    mark.className = 'dial-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = text;
    mark.style.setProperty('--x', (Math.sin(a) * .7).toFixed(3));
    mark.style.setProperty('--y', (-Math.cos(a) * .62 + .04).toFixed(3));
    dial.append(mark);
  }
  holder.append(dial);
  if (!hide) {
    const caption = document.createElement('span');
    caption.className = 'knob-label';
    caption.textContent = label;
    holder.append(caption);
  }
  const step = max === 1 ? .01 : 1;
  function update() {
    const value = get(state, key, index);
    const valueText = format ? format(value) : max === 1 ? `${Math.round(value * 100)}%` : `${value} BPM`;
    angle = -135 + (value - min) / (max - min) * 270;
    dial.style.setProperty('--angle', `${angle}deg`);
    renderModel();
    dial.setAttribute('aria-valuenow', max === 1 ? Math.round(value * 100) : value);
    dial.setAttribute('aria-valuetext', valueText);
    dial.title = `${name} · ${valueText}`;
    if (key === 'tempo') drawTempo(value);
  }
  function set(value) {
    const next = +(Math.round(clamp(value, min, max) / step) * step).toFixed(2);
    if (next === get(state, key, index)) return;
    change(key, index, next);
    update();
  }
  let drag;
  dial.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    dial.focus({preventScroll: true});
    dial.setPointerCapture(event.pointerId);
    const rect = dial.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const x = event.clientX - centerX;
    const y = event.clientY - centerY;
    drag = {
      id: event.pointerId, centerX, centerY, y: event.clientY,
      rotary: event.pointerType === 'mouse' && Math.hypot(x, y) > rect.width * .29,
      angle: Math.atan2(y, x), value: get(state, key, index)
    };
  });
  dial.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.rotary) {
      const delta = drag.y - event.clientY;
      drag.value = clamp(drag.value + delta / (event.shiftKey ? 850 : 150) * (max - min), min, max);
      drag.y = event.clientY;
    } else {
      const angle = Math.atan2(event.clientY - drag.centerY, event.clientX - drag.centerX);
      const delta = Math.atan2(Math.sin(angle - drag.angle), Math.cos(angle - drag.angle));
      drag.angle = angle;
      drag.value = clamp(drag.value + delta / (1.5 * Math.PI) * (max - min) / (event.shiftKey ? 5 : 1), min, max);
    }
    set(drag.value);
  });
  dial.addEventListener('lostpointercapture', () => { drag = null; });
  dial.addEventListener('dblclick', () => set(get(patches[reference], key, index)));
  dial.addEventListener('keydown', (event) => {
    const value = get(state, key, index);
    const options = {ArrowUp: value + step, ArrowRight: value + step, ArrowDown: value - step,
      ArrowLeft: value - step, Home: min, End: max, PageUp: value + step * 10, PageDown: value - step * 10};
    if (!Object.hasOwn(options, event.key)) return;
    event.preventDefault();
    set(options[event.key]);
  });
  controls.push(update);
  return holder;
}

function switchControl(key, label, options, order = options.map((_, index) => index)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'switch';
  const caption = document.createElement('span');
  caption.className = 'switch-label';
  caption.textContent = label;
  const lever = document.createElement('span');
  lever.className = 'lever';
  lever.setAttribute('aria-hidden', 'true');
  let position = 0;
  const render = mountModel(lever, (model) => drawToggle(model, position));
  // These legends are printed on the panel. The bat itself indicates the setting.
  const markings = {'VCO 1 & 2':'1 & 2', 'VCO 2':'2', Triangle:'△', Square:'⊓'};
  const legend = (value, placement) => {
    const mark = document.createElement('span');
    mark.textContent = markings[value] || value;
    mark.className = 'switch-legend ' + placement;
    mark.setAttribute('aria-hidden', 'true');
    return mark;
  };
  if (order.length === 3) lever.append(legend(options[order[1]], 'middle'));

  function update() {
    position = order.indexOf(state[key]) / (order.length - 1) * 2 - 1;
    const value = options[state[key]];
    render();
    button.setAttribute('aria-label', `${label}: ${value}`);
    button.title = `${label} · ${value}`;
  }

  function move(delta) {
    const next = (order.indexOf(state[key]) + delta + order.length) % order.length;
    change(key, undefined, order[next]);
    update();
  }

  button.addEventListener('click', () => move(1));
  button.addEventListener('keydown', (event) => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 1);
  });
  controls.push(update);
  button.append(caption, legend(options[order[0]], 'upper'), lever, legend(options[order.at(-1)], 'lower'));
  return button;
}

const freq = (value) => `${Math.round(220 * 2 ** ((value - .5) * 10))} Hz`;
const bipolar = (value) => `${Math.round((value - .5) * 200)}%`;
const polarity = [['(−)', 0], ['(+)', 1]];
const wave = ['Triangle', 'Square'];
// Left oscillator bank, center mixer, right filter / amplifier bank.
const banks = [
  ['oscillator-bank', [
    [knob('pitchDecay','VCO Decay'), 1, 1, 2],
    [switchControl('pitchMode','Seq Pitch Mod',['Off','VCO 1 & 2','VCO 2'], [1,0,2]), 3, 1, 2],
    [knob('eg1','VCO 1 EG Amount',{format:bipolar, marks:polarity}), 5, 1, 2],
    [knob('freq1','VCO 1 Frequency',{format:freq}), 7, 1, 3],
    [switchControl('wave1','VCO 1 Wave',wave,[1,0]), 10, 1, 2],
    [knob('fm','1→2 FM Amount'), 1, 2, 2],
    [switchControl('sync','Hard Sync',['Off','On'], [1,0]), 3, 2, 2],
    [knob('eg2','VCO 2 EG Amount',{format:bipolar, marks:polarity}), 5, 2, 2],
    [knob('freq2','VCO 2 Frequency',{format:freq}), 7, 2, 3],
    [switchControl('wave2','VCO 2 Wave',wave,[1,0]), 10, 2, 2]
  ]],
  ['mixer-bank', [
    [knob('mix1','VCO 1 Level'), 1, 1],
    [knob('noise','Noise / Ext Level'), 1, 2],
    [knob('mix2','VCO 2 Level'), 1, 3]
  ]],
  ['filter-bank', [
    [switchControl('filterMode','VCF',['LP','HP'], [1,0]), 1, 1, 2],
    [knob('cutoff','Cutoff',{format: v => `${Math.round(23 * 2 ** (v * 9.6))} Hz`, marks:[['20Hz',0],['200Hz',.325],['20kHz',1]]}), 3, 1, 3],
    [knob('resonance','Resonance'), 6, 1, 2],
    [switchControl('attack','VCA EG',['Fast','Slow']), 8, 1, 2],
    [knob('volume','Volume'), 10, 1, 2],
    [knob('filterDecay','VCF Decay'), 1, 2, 3],
    [knob('filterEnv','VCF EG Amount',{format:bipolar, marks:polarity}), 4, 2, 3],
    [knob('noiseMod','Noise / VCF Mod'), 7, 2, 3],
    [knob('ampDecay','VCA Decay'), 10, 2, 2]
  ]]
];

for (const [className, positions] of banks) {
  const bank = document.createElement('div');
  bank.className = className;
  for (const [control, column, row, span = 1] of positions) {
    control.style.setProperty('--column', `${column} / span ${span}`);
    control.style.setProperty('--row', row);
    bank.append(control);
  }
  $('modules').append(bank);
}
$('tempo-knob').append(knob('tempo','Tempo',{min:10,max:360,accent:true}));
for (let index = 0; index < 8; index++) {
  const step = document.createElement('div');
  step.className = 'step';
  step.innerHTML = `<span class="step-number">${index + 1}</span>`;
  step.append(
    knob('pitch','Pitch',{index,hide:true,name:`Step ${index + 1} pitch`,format: (v) => `${Math.round((v - .5) * 120)} semitones`}),
    knob('velocity','Velocity',{index,hide:true,accent:true,name:`Step ${index + 1} velocity`})
  );
  step.children[1].insertAdjacentHTML('afterend', '<span class="led" aria-hidden="true"></span>');
  $('steps').append(step);
}

const cableLayer = document.querySelector('.cables');
const cableTints = new Map();
function cableTint(input) {
  if (!cableTints.has(input)) {
    const used = new Set(cableTints.values());
    const next = [0,1,2,3,4].find(tint => !used.has(tint)) ?? cableTints.size % 5;
    cableTints.set(input, next);
  }
  return cableTints.get(input);
}
const cableMotion = new Map();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let cableFrame;

function settleCable(input) {
  if (reducedMotion.matches) return;
  cableMotion.set(input, performance.now());
  if (cableFrame) return;
  const animate = (now) => {
    for (const [key, start] of cableMotion) {
      if (!routes[key] || now - start >= 680) cableMotion.delete(key);
    }
    drawCables(now);
    cableFrame = cableMotion.size ? requestAnimationFrame(animate) : undefined;
  };
  cableFrame = requestAnimationFrame(animate);
}

function drawCables(now = performance.now()) {
  const bounds = cableLayer.getBoundingClientRect();
  const point = (key) => {
    const rect = jackButtons.get(key).element.lastElementChild.getBoundingClientRect();
    return {x: rect.left - bounds.left + rect.width / 2, y: rect.top - bounds.top + rect.height / 2};
  };
  const leads = Object.entries(routes).map(([input, output]) => ({
    from: point(output),
    to: point(input),
    tint: cableTint(input),
    motion: cableMotion.has(input) ? Math.max(0, now - cableMotion.get(input)) / 1000 : null
  }));
  if (bounds.width && bounds.height) drawLeads(cableLayer, bounds.width, bounds.height, leads);
}
function renderJacks(message) {
  for (const input of cableTints.keys()) {
    if (!routes[input]) cableTints.delete(input);
  }
  for (const [key, {element}] of jackButtons) {
    const connected = Boolean(routes[key]) || Object.values(routes).includes(key);
    element.classList.toggle('connected', connected);
    element.setAttribute('aria-pressed', key === selectedJack);
    const connection = routes[key] && jackButtons.get(routes[key]).label;
    element.title = connection ? `Connected to ${connection}. Select to unplug.` : element.getAttribute('aria-label');
  }
  $('clear').disabled = !Object.keys(routes).length && !selectedJack;
  $('patch-hint').textContent = message || 'Select an output and an input.';
  drawCables();
}

for (const [key, label, output = false] of sockets) {
  const element = document.createElement('button');
  element.className = output ? 'jack output' : 'jack';
  element.setAttribute('aria-label', `${label} ${output ? 'output' : 'input'}`);
  element.innerHTML = `<span class="jack-label">${label}</span><span class="socket"></span>`;
  jackButtons.set(key,{element,label,output});
  element.addEventListener('click', () => {
    const previous = jackButtons.get(selectedJack);
    if (previous && previous.output !== output) {
      const input = output ? selectedJack : key;
      const source = output ? key : selectedJack;
      routes[input] = source;
      settleCable(input);
      changePatch(`${jackButtons.get(source).label} → ${jackButtons.get(input).label}`);
      return;
    }
    if (!selectedJack && routes[key]) {
      delete routes[key];
      changePatch(`${label} unplugged.`);
      return;
    }
    selectedJack = selectedJack === key ? null : key;
    renderJacks(selectedJack && `Select an ${output ? 'input' : 'output'} for ${label}.`);
  });
  $('jacks').append(element);
}

function changePatch(message) {
  selectedJack = null;
  renderPreset(true);
  renderJacks(message);
  sendState();
}
$('clear').addEventListener('click', () => {
  Object.keys(routes).forEach((key) => delete routes[key]);
  changePatch();
});
new ResizeObserver(() => drawCables()).observe(cableLayer);

const patchIds = Object.keys(patchBook);

function renderPreset(edited = patchEdited) {
  patchEdited = edited;
  const browsing = browsedPatch !== reference;
  const patch = patchBook[browsedPatch];
  const name = $('patch-name');
  const detail = $('patch-detail');
  const tempo = browsing ? patches[browsedPatch].tempo : state.tempo;
  const detailText = `${tempo} BPM · ${browsing ? 'PRESS LOAD' : edited ? 'EDITED' : 'LOADED'}`;
  if (name.textContent !== patch.name) name.textContent = patch.name;
  if (detail.textContent !== detailText) detail.textContent = detailText;
  $('reset').textContent = browsing ? 'Load' : 'Reset';
  $('reset').title = browsing ? patch.description : 'Restore the loaded starting patch';
}

function loadPatch() {
  reference = browsedPatch;
  Object.assign(state, structuredClone(patches[reference]));
  cableMotion.clear();
  cableTints.clear();
  Object.keys(routes).forEach((key) => delete routes[key]);
  Object.assign(routes, patchBook[reference].cables);
  selectedJack = null;
  controls.forEach((update) => update());
  renderPreset(false);
  renderJacks();
  sendState();
}

function browsePatch(direction) {
  const index = (patchIds.indexOf(browsedPatch) + direction + patchIds.length) % patchIds.length;
  browsedPatch = patchIds[index];
  renderPreset();
}

$('patch-prev').addEventListener('click', () => browsePatch(-1));
$('patch-next').addEventListener('click', () => browsePatch(1));
$('reset').addEventListener('click', loadPatch);
$('help').addEventListener('click', () => $('guide').showModal());
for (const id of ['run', 'trigger', 'advance']) {
  const button = $(id);
  button.addEventListener('click', () => command(id));
}
// Buttons activate on Space keyup; swallow it so only Run / Stop responds.
document.addEventListener('keyup', (event) => {
  if (event.code === 'Space' && !$('guide').open && !event.target.closest('select, input, textarea')) event.preventDefault();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && browsedPatch !== reference && !$('guide').open) {
    browsedPatch = reference;
    renderPreset();
    return;
  }
  if (event.code === 'Space' && event.repeat && !event.target.closest('select, input, textarea')) event.preventDefault();
  if ($('guide').open || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  // Space is the panel's Run / Stop key wherever focus is, so it never
  // re-presses the last control that was clicked.
  if (event.code === 'Space' && !event.target.closest('select, input, textarea')) {
    event.preventDefault();
    command('run');
  }
  if (event.key.toLowerCase() === 't' && !event.target.closest('select')) command('trigger');
  if (event.key.toLowerCase() === 'a' && !event.target.closest('select')) command('advance');
  if (event.key === 'Escape' && selectedJack) {
    selectedJack = null;
    renderJacks();
  }
});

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

const canvas = $('scope');
const graphics = canvas.getContext('2d');
let samples;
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
  }
  let offset = 0;
  if (samples) {
    while (offset < 470 && !(samples[offset] < 0 && samples[offset + 1] >= 0)) offset++;
  }
  graphics.beginPath();
  graphics.strokeStyle = '#bbd5b1';
  graphics.lineWidth = 1.55;
  graphics.shadowBlur = 4;
  graphics.shadowColor = '#83b181';
  for (let x = 0; x < width; x++) {
    const value = samples ? samples[offset + x * 2] : 0;
    const y = height / 2 - value * height * .74;
    if (x === 0) graphics.moveTo(x, y);
    else graphics.lineTo(x, y);
  }
  graphics.stroke();
  graphics.shadowBlur = 0;
  if (samples) requestAnimationFrame(drawScope);
}

loadPatch();
setStep(0);
drawScope();

// Repaint once the offline product renders have decoded. DOM controls also
// work during loading and retain their CSS fallback if the asset is missing.
hardwareReady.then(() => {
  document.documentElement.classList.add('hardware-loaded');
  controlModels.forEach(render => render());
  drawCables();
}).catch(() => {});
