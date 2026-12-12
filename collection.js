import { hold, letGo, press } from './mechanics.js?v=9e40e442e4';
import { collectionPatches } from './patches.js?v=9e40e442e4';
import { bindShortcuts, createPatchBrowser, mountWorkbench } from './workbench.js?v=9e40e442e4';
import { createDisplays } from './displays.js?v=9e40e442e4';
import {
  caption, dialLegends, keyCapText, panelExtras, printPosition, screwColumns, switchLegends
} from './panel-labels.js?v=9e40e442e4';
import { addPanelGeometry, frequencyMark } from './panel-geometry.js?v=9e40e442e4';
import {
  formatValue, hardwareSpec, initialState, instruments, switchOrder, tempoBpm
} from './instruments.js?v=9e40e442e4';
import { drawCap, drawToggle, hardwareReady } from './models.js?v=9e40e442e4';
import { drawLeads } from './cables.js?v=9e40e442e4';
import { bindKnob, clamp, lazyAudio } from './controls.js?v=9e40e442e4';

// Father-32, Undertone and Wanderer share this page: a manual-measured panel
// map, rendered hardware, and one audio worklet per instrument.
const $ = id => document.getElementById(id);
const requested = new URLSearchParams(location.search).get('model');
const model = Object.hasOwn(instruments, requested) ? requested : 'mother';
const config = instruments[model];
const presets = collectionPatches[model];
const life = new AbortController();
const { signal } = life;

const state = initialState(model);
const defaults = structuredClone(state);
const routes = {};
const controlRenders = new Map();
const keyRenders = [];
const sockets = new Map();
const leds = [];
const defaultBits = [[1, 0, 1, 1, 0, 1, 0, 1], [1, 0, 0, 1, 0, 1, 1, 0]];
let latestBits = defaultBits;
let latestSteps = [0, 0];
let motherPage = 0;
let lfoLamp;
let node;
let running = false;
let selected = null;
let octave = 0;
let pendingRun = false;

const patchState = index => ({ ...defaults, ...presets[index].values });

// Console ---------------------------------------------------------------------

mountWorkbench(model);
const displays = createDisplays({ autoScale: true });
const browser = createPatchBrowser({
  names: presets.map(preset => preset.name),
  tempo: (index, browsing) => tempoBpm(model, browsing ? patchState(index).tempo : state.tempo),
  describe(button) {
    button.textContent = 'Load patch';
    button.title = 'Load the selected starting patch';
  },
  onLoad: loadPatch
});

const clearCables = document.createElement('button');
clearCables.type = 'button';
clearCables.id = 'clear-cables';
clearCables.disabled = true;
clearCables.textContent = 'Clear cables';
$('patch-module-title').after(clearCables);

$('scope-state').classList.add('sr-only');
$('scope-state').textContent = 'LOADING';
document.documentElement.dataset.instrument = model;
$('model-name').textContent = config.name;
$('signature-name').textContent = config.name;
$('signature-caption').textContent = config.signature;

const panel = $('panel');
const hardware = $('hardware');
panel.setAttribute('aria-busy', 'true');
panel.setAttribute('aria-label', `${config.name} synthesizer`);
addPanelGeometry(panel, model, config.top);
const utility = document.createElement('div');
utility.className = 'panel-utilities';
utility.innerHTML = '<h2>In / <span>Out</span></h2>';
hardware.append(utility);

const status = text => { $('value').textContent = text; };
const send = () => node?.port.postMessage({ type: 'settings', state, routes });
const valueText = control => formatValue(model, control, state[control.id]);

// Panel layout ----------------------------------------------------------------
// Positions are in the manual's 774 × 304 panel space, placed as percentages.

const percentX = x => `${(x - 72) / 774 * 100}%`;
const percentY = y => `${(y - config.top) / 304 * 100}%`;
const percentWidth = width => `${width / 774 * 100}%`;

// Each part's x, so the phone layout can sort parts into faceplate sections.
const columns = new WeakMap([[utility, 772]]);

function place(element, x, y, diameter) {
  columns.set(element, x);
  element.style.left = percentX(x);
  element.style.top = percentY(y);
  if (diameter) element.style.setProperty('--diameter', percentWidth(diameter));
}

function label(text, x, y, width, classes = 'panel-label') {
  const element = document.createElement('span');
  element.className = classes;
  element.textContent = text;
  element.setAttribute('aria-hidden', 'true');
  place(element, x, y);
  element.style.width = percentWidth(width);
  hardware.append(element);
  return element;
}

function hardwareCanvas() {
  const canvas = document.createElement('canvas');
  canvas.className = 'hardware-model';
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

const screws = screwColumns[model];
for (const x of screws.top ?? screws) {
  const screw = document.createElement('i');
  screw.className = 'panel-screw faceplate-screw';
  screw.setAttribute('aria-hidden', 'true');
  place(screw, x, config.top + 1);
  hardware.append(screw);
}
for (const x of screws.bottom ?? screws) {
  const screw = document.createElement('i');
  screw.className = 'panel-screw faceplate-screw';
  screw.setAttribute('aria-hidden', 'true');
  screw.style.left = percentX(x);
  $('signature-name').parentElement.append(screw);
}

const extras = panelExtras[model];
for (const heading of extras.headings) label(...heading);

// Printed captions and legends for one control.
function printControl(control, spec) {
  const [x, y] = printPosition(model, control, spec);
  if (control.type === 'knob') {
    const classes = control.kind === 'trim' ? 'panel-label trim-title'
      : model === 'sub' && control.id.startsWith('level') ? 'panel-label dial-title level-title'
      : 'panel-label dial-title';
    const title = label(caption(model, control), x, y, 90, classes);
    if (model === 'lab' && (control.id === 'frequency' || control.id === 'modFrequency')) {
      const print = document.createElement('span');
      print.className = 'wave-caption';
      print.textContent = title.textContent;
      print.append(frequencyMark(control.id === 'frequency' ? 'sine' : 'triangle'));
      title.replaceChildren(print);
    }
    dialLegends[model][control.id]?.forEach((text, i) => {
      const side = i === 0 ? -1 : 1;
      label(text, control.x + side * spec.width * .36, control.y + spec.width * .46, 40, 'panel-legend below dial-legend');
    });
  } else if (control.type === 'switch') {
    const [upper, lower] = switchLegends(model, control);
    label(caption(model, control), x, y, 70);
    if (upper) label(upper, control.x, control.y - 13, 42, 'panel-legend');
    if (lower) label(lower, control.x, control.y + 14, 42, 'panel-legend below');
  } else if (model !== 'sub') {
    label(caption(model, control), x, y, 60, model === 'lab' ? 'panel-label key-legend' : 'panel-label below key-legend');
  }
}

// Knobs hold 0–1; switches hold an option index.
function setValue(control, value) {
  state[control.id] = control.type === 'knob' ? clamp(value) : value;
  browser.edit();
  send();
  controlRenders.get(control.id)();
  if (control.id === 'tempo') displays.drawTempo(tempoBpm(model, state.tempo));
  status(`${control.label} · ${valueText(control)}`);
}

function knobControl(control, element) {
  element.classList.add('knob');
  element.setAttribute('role', 'slider');
  element.setAttribute('aria-valuemin', '0');
  element.setAttribute('aria-valuemax', '100');
  const canvas = hardwareCanvas();
  element.append(canvas);
  // Undertone's sub dividers have their own printed scale.
  const scale = model !== 'sub' || !control.id.startsWith('div');
  controlRenders.set(control.id, () => {
    drawCap(canvas, -135 + state[control.id] * 270, control.kind, scale);
    element.setAttribute('aria-valuenow', Math.round(state[control.id] * 100));
    element.setAttribute('aria-valuetext', valueText(control));
    element.title = `${control.label}: ${valueText(control)}`;
  });
  bindKnob(element, {
    get: () => state[control.id],
    set: value => setValue(control, value),
    reset: () => patchState(browser.loaded)[control.id]
  });
}

function switchControl(control, element, spec) {
  const order = switchOrder[model][control.id];
  element.classList.add('toggle');
  element.style.width = percentWidth(spec.width);
  const canvas = hardwareCanvas();
  element.append(canvas);
  controlRenders.set(control.id, () => {
    drawToggle(canvas, order.indexOf(state[control.id]) / (order.length - 1) * 2 - 1);
    element.title = `${control.label}: ${valueText(control)}`;
    element.setAttribute('aria-label', `${control.label}: ${valueText(control)}`);
  });
  element.addEventListener('click', () => {
    setValue(control, order[(order.indexOf(state[control.id]) + 1) % order.length]);
  });
}

const illuminatedKey = id => model === 'sub' && (id.startsWith('assign') || id.startsWith('pitchAssign') || id === 'run' || id === 'eg');

function keyControl(control, element, spec) {
  const { id } = control;
  element.classList.add('panel-key');
  if (model === 'lab') element.classList.add('round-key');
  if (spec.skin === 'red' || spec.skin === 'ivory-round') element.classList.add('big-round');
  element.style.width = percentWidth(spec.width);
  element.style.height = `${spec.height / 304 * 100}%`;
  element.title = control.label;
  const cap = document.createElement('span');
  cap.className = 'key-cap';
  cap.setAttribute('aria-hidden', 'true');
  element.append(cap);
  if (model === 'sub') {
    cap.textContent = keyCapText(id);
    element.classList.add('printed-key');
    if (spec.width < spec.height * 1.2) element.classList.add('square-key');
  }
  if (model === 'mother' && id.startsWith('oct')) {
    element.classList.add('octave-key');
    if (id === 'octUp') element.classList.add('right');
  }

  // Wanderer's Buffer saves the sequence and Undertone's EG holds the envelope
  // when pressed for a second; a short press keeps its normal action.
  let held = false;
  if ((model === 'lab' && id === 'buffer0') || (model === 'sub' && id === 'eg')) {
    let holdTimer;
    element.addEventListener('pointerdown', () => {
      held = false;
      holdTimer = setTimeout(async () => {
        held = true;
        try {
          const voice = await engine.start();
          if (id === 'buffer0') {
            voice.port.postMessage({ type: 'saveBuffer' });
            status('Sequence buffer saved');
          } else {
            state.eg = 2;
            send();
            voice.port.postMessage({ type: 'trigger' });
            renderStatus();
          }
          element.classList.add('held');
        } catch {
          audioFailed();
        }
      }, 1000);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
      element.addEventListener(type, () => {
        clearTimeout(holdTimer);
        element.classList.remove('held');
      });
    }
  }
  element.addEventListener('click', () => {
    if (!held) action(id);
    held = false;
  });

  keyRenders.push(() => {
    const on = id === 'run' ? running : Boolean(state[id]);
    element.setAttribute('aria-pressed', on);
    element.classList.toggle('is-lit', illuminatedKey(id) && on);
    if (id === 'advance' || id === 'advance1') element.disabled = running;
  });
}

for (const control of config.controls) {
  const spec = hardwareSpec(model, control);
  printControl(control, spec);
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'replica-control';
  element.dataset.control = control.id;
  element.dataset.skin = spec.skin;
  element.setAttribute('aria-label', control.label);
  place(element, control.x, control.y, spec.width);
  if (control.type === 'knob') knobControl(control, element);
  else if (control.type === 'switch') switchControl(control, element, spec);
  else keyControl(control, element, spec);
  hardware.append(element);
}

if (extras.midiPort) {
  const midi = document.createElement('div');
  midi.className = 'midi-port';
  midi.setAttribute('aria-hidden', 'true');
  place(midi, ...extras.midiPort);
  hardware.append(midi);
}
for (const [x, y, kind, lane, index] of extras.leds) {
  const led = document.createElement('i');
  led.className = 'sequence-led';
  led.dataset.kind = kind;
  led.setAttribute('aria-hidden', 'true');
  place(led, x, y);
  hardware.append(led);
  leds.push({ led, kind, lane, index });
  if (kind === 'lfo') lfoLamp = led;
}
for (const extra of extras.labels) label(...extra);

// Indicators and keys follow the transport and the engine's sequencer reports.
function ledState({ kind, lane, index }) {
  switch (kind) {
    case 'range': return [state.range === index];
    case 'quantize': return [state.quantize === index];
    case 'chain': return [Boolean(state.chain)];
    case 'run': return [running];
    case 'shift': return [Boolean(state.shift)];
    case 'lfo': case 'midi': return [false];
    // The selected octave shows red; while running, the playing page shows green.
    case 'octave': return index === octave + 3 ? [true] : [running && index === motherPage, 'green'];
  }
  if (model === 'mother') return [running && latestSteps[0] === index];
  if (model === 'lab') return index === latestSteps[lane] ? [true, 'green'] : [Boolean(latestBits[lane]?.[index])];
  return [latestSteps[lane] === index];
}

function renderStatus() {
  keyRenders.forEach(render => render());
  for (const entry of leds) {
    const [on, color = 'red'] = ledState(entry);
    entry.led.classList.toggle('lit', on);
    entry.led.dataset.color = color;
  }
}

function renderAll() {
  controlRenders.forEach(render => render());
  displays.drawTempo(tempoBpm(model, state.tempo));
  renderStatus();
}

// Patch bay -------------------------------------------------------------------

const collaredJacks = new Set(['GATE', 'RUN/STOP', 'RESET', 'HOLD']);

function showSelection() {
  sockets.forEach((socket, key) => socket.element.setAttribute('aria-pressed', key === selected));
}

function clearRoutes() {
  for (const key of Object.keys(routes)) delete routes[key];
  selected = null;
  showSelection();
}

// Connect in either order; selecting a connected input with nothing selected unplugs it.
function selectJack(key, jack) {
  const previous = sockets.get(selected);
  if (previous && previous.output !== jack.output) {
    const input = jack.output ? selected : key;
    const output = jack.output ? key : selected;
    routes[input] = output;
    selected = null;
    browser.edit();
    status(`${sockets.get(output).label} → ${sockets.get(input).label}`);
  } else if (!selected && routes[key]) {
    delete routes[key];
    browser.edit();
    status(`${jack.label} disconnected`);
  } else {
    selected = selected === key ? null : key;
    status(selected ? `Select an ${jack.output ? 'input' : 'output'} for ${jack.label}.` : 'Selection cleared');
  }
  showSelection();
  send();
  drawCables();
}

for (const jack of config.jacks) {
  const direction = jack.output ? 'output' : 'input';
  label(jack.label, jack.x, jack.y - 12, 33, 'panel-label socket-label' + (jack.output ? ' output' : ''));
  const key = (jack.output ? 'out:' : 'in:') + jack.label;
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'replica-control jack';
  element.innerHTML = '<span class="socket"></span>';
  element.setAttribute('aria-label', `${jack.label} ${direction}`);
  element.setAttribute('aria-pressed', 'false');
  element.title = `${jack.label} · ${direction}`;
  place(element, jack.x, jack.y);
  if (model === 'mother' && !jack.output && collaredJacks.has(jack.label)) element.classList.add('collared-jack');
  if (jack.label.includes('MIDI')) {
    element.disabled = true;
    element.title = 'Hardware MIDI is not emulated';
  }
  element.addEventListener('click', () => selectJack(key, jack));
  sockets.set(key, { ...jack, element });
  hardware.append(element);
}

function drawCables() {
  const bounds = panel.getBoundingClientRect();
  const point = socket => {
    const band = sectionAt(socket.x);
    return {
      x: (socket.x - 72 - band.shift) / frame.width * bounds.width,
      y: (socket.y - config.top + band.top) / frame.height * bounds.height
    };
  };
  const leads = Object.entries(routes).map(([input, output], i) => ({
    from: point(sockets.get(output)),
    to: point(sockets.get(input)),
    tint: i % 5
  }));
  drawLeads($('leads'), bounds.width, bounds.height, leads);
  clearCables.disabled = !leads.length && !selected;
}

clearCables.addEventListener('click', () => {
  clearRoutes();
  browser.edit();
  send();
  drawCables();
  status('Cables cleared');
});

// Audio and transport ---------------------------------------------------------

function transportState() {
  $('scope-state').textContent = running ? 'LIVE' : 'STANDBY';
}

function audioFailed(error) {
  if (error) console.error(error);
  status('Audio could not start. Press Run to retry.');
  $('scope-state').textContent = 'OFFLINE';
}

function resetPatchSequence() {
  node?.port.postMessage({ type: 'resetPatch', sequence: presets[browser.loaded].sequence });
}

function onEngineMessage(data) {
  if (data.lfoLevel !== undefined) {
    lfoLamp?.style.setProperty('--emission', data.lfoLevel);
    return;
  }
  if (data.page !== undefined) motherPage = data.page;
  if (data.steps) latestSteps = data.steps;
  if (data.bits) latestBits = data.bits;
  if (data.running !== undefined) {
    running = data.running;
    transportState();
  }
  if (data.chain !== undefined) state.chain = data.chain;
  renderStatus();
}

const engine = lazyAudio(async context => {
  await context.audioWorklet.addModule(new URL('./collection-voice.js?v=9e40e442e4', import.meta.url));
  node = new AudioWorkletNode(context, 'desktop-voice', { outputChannelCount: [1], processorOptions: { model } });
  node.onprocessorerror = () => {
    running = false;
    status('Audio engine stopped unexpectedly. Reload to restart.');
    $('scope-state').textContent = 'OFFLINE';
    renderStatus();
  };
  const analyser = context.createAnalyser();
  node.connect(analyser).connect(context.destination);
  displays.connect(analyser);
  node.port.onmessage = ({ data }) => onEngineMessage(data);
  send();
  resetPatchSequence();
  return node;
});

const keyLabel = id => config.controls.find(control => control.id === id)?.label ?? id;

async function action(id, shortcut = false) {
  if (shortcut) press(hardware.querySelector(`.panel-key[data-control="${id}"]`));
  try {
    if (id === 'run') {
      if (pendingRun) return;
      pendingRun = true;
      try {
        const voice = await engine.start();
        running = !running;
        voice.port.postMessage({ type: running ? 'run' : 'stop' });
        transportState();
        renderStatus();
      } finally {
        pendingRun = false;
      }
      return;
    }
    if (['trigger', 'advance', 'advance1', 'reset'].includes(id)) {
      if (id.startsWith('advance') && running) return;
      const voice = await engine.start();
      voice.port.postMessage({ type: id === 'advance1' ? 'advance' : id });
      status(id === 'reset' ? 'Sequence returned to start' : id === 'advance' ? 'Sequence advanced' : 'Triggered');
      return;
    }
    if (id.startsWith('note')) {
      const voice = await engine.start();
      const note = Number(id.slice(4));
      voice.port.postMessage({ type: 'note', note: [0, 2, 4, 5, 7, 9, 11, 12][note] });
      status(`Playing ${['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'][note]}`);
      return;
    }
    if (id === 'octDown' || id === 'octUp') {
      octave = clamp(octave + (id === 'octUp' ? 1 : -1), -3, 3);
      node?.port.postMessage({ type: 'octave', octave });
      status(`Octave ${octave >= 0 ? '+' : ''}${octave}`);
      return;
    }
    if (id === 'pattern') {
      browser.browse(1);
      return;
    }

    // Everything below edits the patch.
    if (id === 'shift') {
      state.shift = 1 - state.shift;
      status('Shift ' + (state.shift ? 'on' : 'off'));
    } else if (id.startsWith('bank')) {
      // Father-32's upper keys: with Shift, choose a 32-step bank or set the end;
      // without it, play the sharps.
      const bank = Number(id.slice(4));
      const voice = await engine.start();
      voice.port.postMessage(state.shift ? { type: 'bank', bank } : { type: 'note', note: [1, 3, 6, 8, 10][bank] });
      status(state.shift ? (bank < 4 ? `Sequence bank ${bank + 1}` : 'Sequence end set') : 'Playing keyboard note');
    } else if (id === 'range' || id === 'quantize') {
      state[id] = (state[id] + 1) % (id === 'range' ? 3 : 5);
      status(`${id === 'range' ? 'Octave range' : 'Quantization'} mode ${state[id] + 1}`);
    } else if (/^(buffer|length|rotate|flip)/.test(id)) {
      const voice = await engine.start();
      voice.port.postMessage({ type: id });
      status(keyLabel(id));
    } else {
      state[id] = state[id] ? 0 : 1;
      status(`${keyLabel(id)}: ${state[id] ? 'on' : 'off'}`);
    }
    browser.edit();
    send();
    renderStatus();
  } catch (error) {
    audioFailed(error);
  }
}

// Patches, shortcuts and lifecycle --------------------------------------------

function loadPatch(index) {
  Object.assign(state, patchState(index));
  latestBits = presets[index].sequence?.bits ?? defaultBits;
  latestSteps = [0, 0];
  motherPage = 0;
  clearRoutes();
  send();
  resetPatchSequence();
  renderAll();
  drawCables();
  status('Starting patch loaded');
}

bindShortcuts({
  run: () => action('run', true),
  trigger: () => action('trigger', true),
  advance: () => action('advance', true),
  escape() {
    browser.cancel();
    selected = null;
    showSelection();
    drawCables();
  }
}, signal);

// Father-32 plays from the computer keyboard: the bottom letter row is one
// octave laid out like a piano (Z = C, S = C#, ... , comma = high C) and the
// arrow keys shift the octave. Keys hold their note until released; the most
// recent key still held sounds, so trills and slides play legato.
if (model === 'mother') {
  const pianoKeys = ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM', 'Comma'];
  const naturals = [0, 2, 4, 5, 7, 9, 11, 12];
  const sharps = [1, 3, 6, 8, 10];
  const panelKey = note => hardware.querySelector(`.panel-key[data-control="${
    naturals.includes(note) ? `note${naturals.indexOf(note)}` : `bank${sharps.indexOf(note)}`}"]`);
  const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B', 'C'];
  const held = [];
  const ignore = event => event.ctrlKey || event.metaKey || event.altKey
    || event.target.closest?.('select, input, textarea');

  const play = async (note, legato = false) => {
    try {
      const voice = await engine.start();
      voice.port.postMessage({ type: 'note', note, held: true, legato });
      status(`Playing ${names[note]}`);
    } catch (error) {
      audioFailed(error);
    }
  };
  const release = code => {
    const index = held.indexOf(code);
    if (index < 0) return;
    held.splice(index, 1);
    letGo(panelKey(pianoKeys.indexOf(code)));
    if (held.length) play(pianoKeys.indexOf(held.at(-1)), true);
    else node?.port.postMessage({ type: 'noteOff' });
  };

  document.addEventListener('keydown', event => {
    if (ignore(event)) return;
    const note = pianoKeys.indexOf(event.code);
    if (note >= 0) {
      event.preventDefault();
      if (event.repeat || held.includes(event.code)) return;
      held.push(event.code);
      hold(panelKey(note));
      play(note);
    } else if ((event.code === 'ArrowLeft' || event.code === 'ArrowRight')
      && !event.target.closest?.('[aria-valuenow]')) {
      // Arrows still turn a focused knob; otherwise they are the octave keys.
      event.preventDefault();
      if (!event.repeat) action(event.code === 'ArrowRight' ? 'octUp' : 'octDown', true);
    }
  }, { signal });
  document.addEventListener('keyup', event => release(event.code), { signal });
  // A key released while the window is in the background never sends keyup.
  window.addEventListener('blur', () => [...held].forEach(release), { signal });
}

// Phone layout ------------------------------------------------------------------
// On a phone the faceplate folds at the gaps between its sections, which stack
// into one column like DFAF's. Each section keeps the whole faceplate's
// coordinate frame (and so its percentages and type sizes) and is shifted into
// place, so a part sits exactly where it does on the full panel.

const sections = {
  mother: [72, 387, 693, 846],  // Oscillator and LFO · filter, envelope and steps · patch bay
  lab: [72, 328, 561, 846],     // Oscillators · wavefolder, filter and bits · mixer and patch bay
  sub: [72, 266, 562, 846]      // Sequencers · oscillators · filter, amplifier and patch bay
};
const SECTION_GAP = 18;
const SECTION_MARGIN = 8;   // Breathing room either side of the widest section
const phone = matchMedia('(max-width: 680px)');
const silkscreen = panel.querySelector('.panel-print');
silkscreen.remove();
const parts = [...hardware.children];
let bands = [];
let frame = { width: 774, height: 304 };
const sectionAt = x => bands.findLast(band => x >= band.start) ?? bands[0];

function layoutPanel() {
  const cuts = phone.matches ? sections[model] : [72, 846];
  const count = cuts.length - 1;
  const width = count > 1
    ? Math.max(...cuts.slice(1).map((end, i) => end - cuts[i])) + SECTION_MARGIN
    : 774;
  const height = count * 304 + (count - 1) * SECTION_GAP;
  frame = { width, height };
  panel.style.aspectRatio = `${width} / ${height}`;
  document.documentElement.classList.toggle('panel-folded', count > 1);
  hardware.replaceChildren();
  bands = cuts.slice(1).map((end, i) => {
    const start = cuts[i];
    // How far the faceplate frame moves left to centre this section.
    const shift = start - 72 - (width - (end - start)) / 2;
    const top = i * (304 + SECTION_GAP);
    const element = document.createElement('div');
    element.className = 'panel-band';
    Object.assign(element.style, {
      left: `${-shift / width * 100}%`,
      top: `${top / height * 100}%`,
      width: `${774 / width * 100}%`,
      height: `${304 / height * 100}%`
    });
    const print = silkscreen.cloneNode(true);
    print.setAttribute('viewBox', `${start} ${config.top} ${end - start} 304`);
    print.style.left = percentX(start);
    print.style.width = percentWidth(end - start);
    element.append(print);
    if (i) {
      const rule = document.createElement('i');
      rule.className = 'panel-fold';
      rule.setAttribute('aria-hidden', 'true');
      rule.style.top = `${(top - SECTION_GAP / 2) / height * 100}%`;
      hardware.append(rule);
    }
    hardware.append(element);
    return { element, start, shift, top };
  });
  for (const part of parts) sectionAt(columns.get(part) ?? 72).element.append(part);
}
layoutPanel();
phone.addEventListener('change', () => {
  layoutPanel();
  renderAll();
  drawCables();
}, { signal });

const resize = new ResizeObserver(() => {
  controlRenders.forEach(render => render());
  drawCables();
});
resize.observe(panel);

Promise.all([hardwareReady, document.fonts.ready]).then(() => {
  if (signal.aborted) return;
  document.documentElement.classList.add('hardware-loaded');
  renderAll();
  panel.setAttribute('aria-busy', 'false');
  document.documentElement.classList.add('panel-ready');
  transportState();
}).catch(() => {
  if (signal.aborted) return;
  status('Hardware artwork failed to load. Reload to retry.');
  $('scope-state').textContent = 'RELOAD';
  document.documentElement.classList.add('panel-failed');
});

browser.load();

function unmount() {
  if (signal.aborted) return;
  life.abort();
  resize.disconnect();
  displays.dispose();
  if (node) {
    node.port.onmessage = null;
    node.onprocessorerror = null;
  }
  engine.close();
}
window.addEventListener('pagehide', unmount, { signal });
window.addEventListener('instrument:unmount', unmount, { signal });
