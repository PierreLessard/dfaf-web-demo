import { press } from './mechanics.js?v=029519a622';
import { bindShortcuts, createPatchBrowser, mountWorkbench } from './workbench.js?v=029519a622';
import { createDisplays } from './displays.js?v=029519a622';
import { drawCap, drawToggle, hardwareReady } from './models.js?v=029519a622';
import { drawLeads } from './cables.js?v=029519a622';
import { dfafPatches as patches, dfafSockets } from './patches.js?v=029519a622';
import { bindKnob, clamp, lazyAudio } from './controls.js?v=029519a622';

// DFAF: the percussion voice, its eight-step sequencer and patch bay.
const $ = id => document.getElementById(id);
const life = new AbortController();
const { signal } = life;

mountWorkbench('dfam');
const displays = createDisplays();
const state = structuredClone(patches[0].values);
const routes = {};
const controls = [];
const jackButtons = new Map();
let selectedJack = null;
let activeStep = 0;
let running = false;
let synth;
let pendingState = false;
let pendingRun = false;

// Keep patch names and status available to screen readers. The visible
// LCD highlights the selected slot and underlines the loaded one.
const slots = document.createElement('div');
slots.className = 'patch-slots';
slots.setAttribute('aria-hidden', 'true');
for (const [index, patch] of patches.entries()) {
  const slot = document.createElement('span');
  slot.textContent = index + 1;
  slot.title = patch.name;
  slots.append(slot);
}
$('patch-name').classList.add('sr-only');
$('patch-detail').classList.add('sr-only');
$('patch-name').before(slots);
$('reset').textContent = 'Load';
$('reset').title = 'Load the selected starting patch';

const browser = createPatchBrowser({
  names: patches.map(patch => patch.name),
  tempo: (index, browsing) => browsing ? patches[index].values.tempo : state.tempo,
  describe(button, browsing, index) {
    for (const [i, slot] of [...slots.children].entries()) {
      slot.classList.toggle('selected', i === index);
      slot.classList.toggle('loaded', i === browser.loaded);
    }
  },
  onLoad: loadPatch
});

// Rendered hardware: each control draws its Cycles model into a canvas that
// repaints when its box changes size.
const modelRenders = new Map();
const modelResize = new ResizeObserver(entries => {
  for (const { target } of entries) modelRenders.get(target)?.();
});

function mountModel(host, draw) {
  const model = document.createElement('canvas');
  model.className = 'hardware-model';
  model.setAttribute('aria-hidden', 'true');
  host.prepend(model);
  const render = () => {
    if (draw(model)) host.classList.add('model-ready');
  };
  modelRenders.set(host, render);
  modelResize.observe(host);
  return render;
}

// Settings reach the worklet at most once per frame.
function sendState() {
  if (!synth || pendingState) return;
  pendingState = true;
  requestAnimationFrame(() => {
    pendingState = false;
    synth.port.postMessage({ type: 'settings', state, routes });
  });
}

function change(key, index, value) {
  if (index === undefined) state[key] = value;
  else state[key][index] = value;
  browser.edit();
  sendState();
}

const engine = lazyAudio(async context => {
  await context.audioWorklet.addModule(new URL('./synth.js?v=029519a622', import.meta.url));
  synth = new AudioWorkletNode(context, 'dfaf-voice', { numberOfInputs: 0, outputChannelCount: [1] });
  synth.port.postMessage({ type: 'settings', state, routes });
  synth.port.postMessage({ type: 'select', step: activeStep });
  synth.port.onmessage = ({ data }) => {
    if (data.step !== undefined) setStep(data.step);
    if (data.running !== undefined) setTransport(data.running);
  };
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -7;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = .003;
  limiter.release.value = .09;
  const analyser = context.createAnalyser();
  synth.connect(limiter).connect(analyser).connect(context.destination);
  displays.connect(analyser);
  return synth;
});

function setTransport(isRunning) {
  running = isRunning;
  $('run').setAttribute('aria-pressed', isRunning);
  $('advance').disabled = isRunning;
}

function setStep(step) {
  activeStep = step;
  [...$('steps').children].forEach((element, index) => element.classList.toggle('active', index === step));
}

async function command(type, shortcut = false) {
  if (shortcut) press($(type));
  if (type === 'advance') {
    // Advance selects the next step without playing it; Trigger auditions it.
    if (running) return;
    setStep((activeStep + 1) % 8);
    synth?.port.postMessage({ type: 'select', step: activeStep });
    return;
  }
  if (type === 'run') {
    if (pendingRun) return;
    pendingRun = true;
  }
  try {
    const voice = await engine.start();
    voice.port.postMessage({ type: 'settings', state, routes });
    const next = type === 'run' ? (running ? 'stop' : 'run') : type;
    voice.port.postMessage({ type: next });
    if (type === 'run') setTransport(next === 'run');
  } catch (error) {
    console.error(error);
    $('patch-feedback').textContent = 'Audio could not start. Press Run to retry.';
  } finally {
    if (type === 'run') pendingRun = false;
  }
}

// Controls --------------------------------------------------------------------

function knob(key, label, { index, name = label, min = 0, max = 1, accent = false, hide = false, format, marks = [] } = {}) {
  const read = source => index === undefined ? source[key] : source[key][index];
  const holder = document.createElement('div');
  holder.className = 'knob-control';
  const dial = document.createElement('div');
  dial.className = accent ? 'knob accent' : 'knob';
  dial.innerHTML = '<span class="rotor"></span>';
  dial.tabIndex = 0;
  dial.setAttribute('role', 'slider');
  dial.setAttribute('aria-label', name);
  dial.setAttribute('aria-valuemin', min === 0 && max === 1 ? 0 : min);
  dial.setAttribute('aria-valuemax', max === 1 ? 100 : max);

  let angle = -135;
  const kind = index !== undefined || ['mix1', 'mix2', 'noise'].includes(key) ? 'trim'
    : ['tempo', 'freq1', 'freq2'].includes(key) ? 'coarse' : 'knob';
  const renderModel = mountModel(dial, model => drawCap(model, angle, kind));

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
    const value = read(state);
    const valueText = format ? format(value) : max === 1 ? `${Math.round(value * 100)}%` : `${value} BPM`;
    angle = -135 + (value - min) / (max - min) * 270;
    dial.style.setProperty('--angle', `${angle}deg`);
    renderModel();
    dial.setAttribute('aria-valuenow', max === 1 ? Math.round(value * 100) : value);
    dial.setAttribute('aria-valuetext', valueText);
    if (key === 'tempo') displays.drawTempo(value);
  }
  function set(value) {
    const next = +(Math.round(clamp(value, min, max) / step) * step).toFixed(2);
    if (next === read(state)) return;
    change(key, index, next);
    update();
  }
  bindKnob(dial, { get: () => read(state), set, reset: () => read(patches[browser.loaded].values), min, max, step });
  controls.push(update);
  return holder;
}

// These legends are printed on the panel. The bat itself indicates the setting.
const switchMarkings = { 'VCO 1 & 2': '1 & 2', 'VCO 2': '2', Triangle: '△', Square: '⊓' };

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
  const render = mountModel(lever, model => drawToggle(model, position));
  const legend = (value, placement) => {
    const mark = document.createElement('span');
    mark.textContent = switchMarkings[value] || value;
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
  }
  function move(delta) {
    const next = (order.indexOf(state[key]) + delta + order.length) % order.length;
    change(key, undefined, order[next]);
    update();
  }

  button.addEventListener('click', () => move(1));
  button.addEventListener('keydown', event => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 1);
  });
  controls.push(update);
  button.append(caption, legend(options[order[0]], 'upper'), lever, legend(options[order.at(-1)], 'lower'));
  return button;
}

const freq = value => `${Math.round(220 * 2 ** ((value - .5) * 10))} Hz`;
const bipolar = value => `${Math.round((value - .5) * 200)}%`;
const polarity = [['(−)', 0], ['(+)', 1]];
const wave = ['Triangle', 'Square'];

// Left oscillator bank, center mixer, right filter / amplifier bank, each as
// [control, column, row, column span].
const banks = [
  ['oscillator-bank', [
    [knob('pitchDecay', 'VCO Decay'), 1, 1, 2],
    [switchControl('pitchMode', 'Seq Pitch Mod', ['Off', 'VCO 1 & 2', 'VCO 2'], [1, 0, 2]), 3, 1, 2],
    [knob('eg1', 'VCO 1 EG Amount', { format: bipolar, marks: polarity }), 5, 1, 2],
    [knob('freq1', 'VCO 1 Frequency', { format: freq }), 7, 1, 3],
    [switchControl('wave1', 'VCO 1 Wave', wave, [1, 0]), 10, 1, 2],
    [knob('fm', '1→2 FM Amount'), 1, 2, 2],
    [switchControl('sync', 'Hard Sync', ['Off', 'On'], [1, 0]), 3, 2, 2],
    [knob('eg2', 'VCO 2 EG Amount', { format: bipolar, marks: polarity }), 5, 2, 2],
    [knob('freq2', 'VCO 2 Frequency', { format: freq }), 7, 2, 3],
    [switchControl('wave2', 'VCO 2 Wave', wave, [1, 0]), 10, 2, 2]
  ]],
  ['mixer-bank', [
    [knob('mix1', 'VCO 1 Level'), 1, 1],
    [knob('noise', 'Noise / Ext Level'), 1, 2],
    [knob('mix2', 'VCO 2 Level'), 1, 3]
  ]],
  ['filter-bank', [
    [switchControl('filterMode', 'VCF', ['LP', 'HP'], [1, 0]), 1, 1, 2],
    [knob('cutoff', 'Cutoff', {
      format: value => `${Math.round(23 * 2 ** (value * 9.6))} Hz`,
      marks: [['20Hz', 0], ['200Hz', .325], ['20kHz', 1]]
    }), 3, 1, 3],
    [knob('resonance', 'Resonance'), 6, 1, 2],
    [switchControl('attack', 'VCA EG', ['Fast', 'Slow']), 8, 1, 2],
    [knob('volume', 'Volume'), 10, 1, 2],
    [knob('filterDecay', 'VCF Decay'), 1, 2, 3],
    [knob('filterEnv', 'VCF EG Amount', { format: bipolar, marks: polarity }), 4, 2, 3],
    [knob('noiseMod', 'Noise / VCF Mod'), 7, 2, 3],
    [knob('ampDecay', 'VCA Decay'), 10, 2, 2]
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

$('tempo-knob').append(knob('tempo', 'Tempo', { min: 10, max: 360, accent: true }));
for (let index = 0; index < 8; index++) {
  const step = document.createElement('div');
  step.className = 'step';
  step.innerHTML = `<span class="step-number">${index + 1}</span>`;
  step.append(
    knob('pitch', 'Pitch', {
      index, hide: true, name: `Step ${index + 1} pitch`,
      format: value => `${Math.round((value - .5) * 120)} semitones`
    }),
    knob('velocity', 'Velocity', { index, hide: true, accent: true, name: `Step ${index + 1} velocity` })
  );
  step.children[1].insertAdjacentHTML('afterend', '<span class="led" aria-hidden="true"></span>');
  $('steps').append(step);
}

// Patch bay -------------------------------------------------------------------

const cableLayer = document.querySelector('.cables');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const cableTints = new Map();
const cableMotion = new Map();
let cableFrame;

// Each new lead takes the first colour not already plugged in.
function cableTint(input) {
  if (!cableTints.has(input)) {
    const used = new Set(cableTints.values());
    cableTints.set(input, [0, 1, 2, 3, 4].find(tint => !used.has(tint)) ?? cableTints.size % 5);
  }
  return cableTints.get(input);
}

// A freshly plugged lead swings for a moment before it settles.
function settleCable(input) {
  if (reducedMotion.matches) return;
  cableMotion.set(input, performance.now());
  if (cableFrame) return;
  const animate = now => {
    for (const [key, start] of cableMotion) {
      if (!routes[key] || now - start >= 1400) cableMotion.delete(key);
    }
    paintCables(now);
    cableFrame = cableMotion.size ? requestAnimationFrame(animate) : undefined;
  };
  cableFrame = requestAnimationFrame(animate);
}

// Patch edits, resizes and loading can each ask for a redraw within one frame;
// paint the leads once per frame (paintCables measures every jack's layout).
// Like the knobs, nothing is painted before the hardware is ready, which
// repaints everything once.
let cableRequest = 0;
function drawCables() {
  if (!document.documentElement.classList.contains('hardware-loaded')) return;
  cableRequest ||= requestAnimationFrame(() => {
    cableRequest = 0;
    paintCables();
  });
}

function paintCables(now = performance.now()) {
  const bounds = cableLayer.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const center = key => {
    const rect = jackButtons.get(key).element.lastElementChild.getBoundingClientRect();
    return { x: rect.left - bounds.left + rect.width / 2, y: rect.top - bounds.top + rect.height / 2 };
  };
  const leads = Object.entries(routes).map(([input, output]) => ({
    from: center(output),
    to: center(input),
    tint: cableTint(input),
    motion: cableMotion.has(input) ? Math.max(0, now - cableMotion.get(input)) / 1000 : null
  }));
  drawLeads(cableLayer, bounds.width, bounds.height, leads);
}

function renderJacks(message) {
  for (const input of cableTints.keys()) {
    if (!routes[input]) cableTints.delete(input);
  }
  const outputsInUse = new Set(Object.values(routes));
  for (const [key, { element }] of jackButtons) {
    element.classList.toggle('connected', Boolean(routes[key]) || outputsInUse.has(key));
    element.setAttribute('aria-pressed', key === selectedJack);
    const connection = routes[key] && jackButtons.get(routes[key]).label;
    element.setAttribute('aria-description', connection ? `Connected to ${connection}. Select to unplug.` : '');
  }
  $('clear').disabled = !Object.keys(routes).length && !selectedJack;
  $('patch-feedback').textContent = message || '';
  drawCables();
}

function changePatch(message) {
  selectedJack = null;
  browser.edit();
  renderJacks(message);
  sendState();
}

function clearRoutes() {
  for (const key of Object.keys(routes)) delete routes[key];
}

// Connect in either order: select an output then an input, or the reverse.
// Selecting a connected input with nothing else selected unplugs it.
for (const [key, label, output = false] of dfafSockets) {
  const element = document.createElement('button');
  element.className = output ? 'jack output' : 'jack';
  element.setAttribute('aria-label', `${label} ${output ? 'output' : 'input'}`);
  element.innerHTML = `<span class="jack-label">${label}</span><span class="socket"></span>`;
  jackButtons.set(key, { element, label, output });
  element.addEventListener('click', () => {
    const previous = jackButtons.get(selectedJack);
    if (previous && previous.output !== output) {
      const input = output ? selectedJack : key;
      const source = output ? key : selectedJack;
      routes[input] = source;
      settleCable(input);
      changePatch(`${jackButtons.get(source).label} → ${jackButtons.get(input).label}`);
    } else if (!selectedJack && routes[key]) {
      delete routes[key];
      changePatch(`${label} unplugged.`);
    } else {
      selectedJack = selectedJack === key ? null : key;
      renderJacks(selectedJack && `Select an ${output ? 'input' : 'output'} for ${label}.`);
    }
  });
  $('jacks').append(element);
}

$('clear').addEventListener('click', () => {
  clearRoutes();
  changePatch();
});
const cableResize = new ResizeObserver(() => drawCables());
cableResize.observe(cableLayer);

// Patches and transport -------------------------------------------------------

function loadPatch(index) {
  Object.assign(state, structuredClone(patches[index].values));
  cableMotion.clear();
  cableTints.clear();
  clearRoutes();
  Object.assign(routes, patches[index].cables);
  selectedJack = null;
  controls.forEach(update => update());
  renderJacks();
  sendState();
}

for (const id of ['run', 'trigger', 'advance']) $(id).addEventListener('click', () => command(id));
bindShortcuts({
  run: () => command('run', true),
  trigger: () => command('trigger', true),
  advance: () => command('advance', true),
  escape() {
    if (browser.browsing) browser.cancel();
    else if (selectedJack) {
      selectedJack = null;
      renderJacks();
    }
  }
}, signal);

browser.load();
setStep(0);

// Repaint once the hardware renders have decoded and the panel fonts have
// settled, so the font swap cannot resize every control and force a second
// full repaint. DOM controls work during loading and keep their CSS fallback.
Promise.all([hardwareReady, document.fonts.ready]).then(() => {
  if (signal.aborted) return;
  document.documentElement.classList.add('hardware-loaded');
  modelRenders.forEach(render => render());
  drawCables();
}).catch(() => {});

function unmount() {
  if (signal.aborted) return;
  life.abort();
  modelResize.disconnect();
  cableResize.disconnect();
  cancelAnimationFrame(cableFrame);
  cancelAnimationFrame(cableRequest);
  displays.dispose();
  if (synth) synth.port.onmessage = null;
  engine.close();
}
window.addEventListener('pagehide', unmount, { signal });
window.addEventListener('instrument:unmount', unmount, { signal });
