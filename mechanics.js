// Three 60 ms strikes from Kenney's CC0 Interface Sounds, trimmed and
// layered with damped cap resonances. Keep them out of the synth analyser.
let context, samples;
let enabled = true;
try { enabled = localStorage.getItem('mechanics') !== 'off'; } catch {}

const strikes = fetch(new URL('./assets/mechanics.wav?v=029519a622', import.meta.url))
  .then(response => response.arrayBuffer()).catch(() => null);

async function strike(key, index) {
  if (!enabled) return;
  try {
    context ??= new AudioContext({ latencyHint: 'interactive' });
    if (context.state !== 'running') await context.resume();
    samples ??= strikes.then(bytes => bytes && context.decodeAudioData(bytes));
    const buffer = await samples;
    if (!buffer || !enabled) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const pitch = key.matches('.printed-key') ? .74 : key.closest('.patch-keys') ? 1.19 : .94;
    source.playbackRate.value = pitch * (.97 + Math.random() * .06);
    const gain = context.createGain();
    gain.gain.value = [ .115, .065, .14 ][index];
    source.connect(gain).connect(context.destination);
    source.start(0, index * .06, .06);
  } catch {
    // A blocked audio device must never interfere with playing the instrument.
  }
}

const keys = '.panel-key, .transport-key button, .patch-keys button, #clear-cables, #clear';
const fingers = new Map();

function down(key) {
  clearTimeout(key.releaseTimer);
  key.classList.add('depressed');
  strike(key, 0);
}

function up(key) {
  key.classList.remove('depressed');
  strike(key, 1);
}

// Hold a key down until letGo(), as a computer key held on the instrument does.
export function hold(key) {
  if (key && !key.disabled) down(key);
}

export function letGo(key) {
  if (key?.classList.contains('depressed')) up(key);
}

export function press(key) {
  if (!key || key.disabled) return;
  down(key);
  key.releaseTimer = setTimeout(() => up(key), 95);
}

function release(event) {
  const key = fingers.get(event.pointerId);
  if (!key) return;
  fingers.delete(event.pointerId);
  if (![...fingers.values()].includes(key)) up(key);
}

export function mountMechanics(toggle) {
  const update = () => { toggle.checked = enabled; };
  update();
  toggle.onchange = () => {
    enabled = toggle.checked;
    try { localStorage.setItem('mechanics', enabled ? 'on' : 'off'); } catch {}
    if (enabled) strike(toggle, 2);
  };
}

// The router replaces the instrument, while this shared module stays mounted.
document.addEventListener('pointerdown', event => {
  const key = event.target.closest(keys);
  if (event.button !== 0 || !key || key.disabled) return;
  fingers.set(event.pointerId, key);
  down(key);
});
window.addEventListener('pointerup', release, true);
window.addEventListener('pointercancel', release, true);
window.addEventListener('blur', () => {
  for (const pointerId of fingers.keys()) release({ pointerId });
});
document.addEventListener('click', event => {
  const lever = event.target.closest('.toggle, .switch');
  if (lever) strike(lever, 2);
  if (!event.detail) press(event.target.closest(keys));
});
