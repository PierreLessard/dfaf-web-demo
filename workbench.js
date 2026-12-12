import { mountMechanics } from './mechanics.js?v=9e40e442e4';
import { identities } from './identity.js?v=9e40e442e4';

// One exterior, console and set of shortcuts for every instrument in the workshop.
const $ = id => document.getElementById(id);

const models = [
  ['dfam', 'index.html'],
  ['lab', 'collection.html?model=lab'],
  ['mother', 'collection.html?model=mother'],
  ['sub', 'collection.html?model=sub']
];

export function mountWorkbench(model) {
  const links = models
    .map(([id, url]) => `<a href="${url}"${id === model ? ' aria-current="page"' : ''}>${identities[id]}</a>`)
    .join('');
  document.querySelector('.bench-notes').innerHTML = `
    <div class="shortcuts">
      <span><kbd>Space</kbd> Run</span><span><kbd>T</kbd> Trigger</span><span><kbd>A</kbd> Advance</span>${model === 'mother'
        ? '<span><kbd>Z</kbd>–<kbd>,</kbd> Play</span><span><kbd>←</kbd><kbd>→</kbd> Octave</span>' : ''}
    </div>
    <label class="mechanics"><input type="checkbox" id="mechanics"> Key sounds</label>
    <nav class="instrument-nav" aria-label="Instruments">${links}</nav>`;
  const mechanics = $('mechanics');
  mountMechanics(mechanics);
  // Return Space to transport after a pointer click, including label clicks.
  // Tab navigation keeps the checkbox's native keyboard behaviour.
  mechanics.addEventListener('click', () => {
    if (!mechanics.matches(':focus-visible')) mechanics.blur();
  });
  document.querySelector('.console-top').innerHTML = `
    <section class="patch-module" aria-labelledby="patch-module-title">
      <h2 id="patch-module-title">Starting patch</h2>
      <div class="patch-lcd" aria-live="polite" aria-atomic="true"><span id="patch-name"></span><span id="patch-detail"></span></div>
      <div class="patch-keys">
        <button id="patch-prev" type="button" aria-label="Previous patch">Prev</button>
        <button id="patch-next" type="button" aria-label="Next patch">Next</button>
        <button id="reset" type="button">Reset</button>
      </div>
    </section>
    <div class="scope">
      <div class="scope-title">
        <label class="output-view">OUTPUT / <span class="legend-scope" aria-hidden="true">SCOPE</span><input type="checkbox" id="sand-view" role="switch" aria-label="Sand plate view"><span class="legend-sand" aria-hidden="true">SAND</span></label>
        <span class="scope-status"><i id="signal-light" aria-hidden="true"></i><span id="scope-state">LIVE</span></span>
      </div>
      <div class="scope-glass" role="img" aria-label="Oscilloscope showing the synthesizer output"><canvas id="scope" width="700" height="118"></canvas><canvas id="sand" hidden title="Tap to pour fresh sand"></canvas></div>
    </div>
    <div class="bpm">
      <output id="bpm" class="sr-only" aria-label="Tempo in beats per minute"></output>
      <canvas id="tempo-display" width="144" height="68" aria-hidden="true"></canvas><span aria-hidden="true">BPM</span>
    </div>`;
}

// Prev / Next preview a starting patch on the LCD; Load applies it. Edits after
// loading show as EDITED until the patch is loaded again.
export function createPatchBrowser({ names, tempo, onLoad, describe }) {
  let loaded = 0;
  let browsed = 0;
  let edited = false;
  const reset = $('reset');

  function render() {
    const browsing = browsed !== loaded;
    const status = browsing ? 'PRESS LOAD' : edited ? 'EDITED' : 'LOADED';
    $('patch-name').textContent = names[browsed];
    $('patch-detail').textContent = `${tempo(browsed, browsing)} BPM · ${status}`;
    describe?.(reset, browsing, browsed);
  }
  function browse(direction) {
    browsed = (browsed + direction + names.length) % names.length;
    render();
  }
  function load() {
    loaded = browsed;
    edited = false;
    onLoad(loaded);
    render();
  }

  $('patch-prev').addEventListener('click', () => browse(-1));
  $('patch-next').addEventListener('click', () => browse(1));
  reset.addEventListener('click', load);

  return {
    render,
    browse,
    load,
    get loaded() { return loaded; },
    get browsing() { return browsed !== loaded; },
    edit() {
      edited = true;
      render();
    },
    cancel() {
      browsed = loaded;
      render();
    }
  };
}

// Space runs or stops wherever focus is, so it never re-presses the last
// control that was clicked. T triggers, A advances, Escape cancels.
export function bindShortcuts({ run, trigger, advance, escape }, signal) {
  const typing = event => event.target.closest?.('select, input, textarea');
  // Buttons activate on Space keyup; swallow it so only Run / Stop responds.
  document.addEventListener('keyup', event => {
    if (event.code === 'Space' && !typing(event)) event.preventDefault();
  }, { signal });
  document.addEventListener('keydown', event => {
    if (typing(event)) return;
    if (event.code === 'Space') event.preventDefault();
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (event.code === 'Space') run();
    else if (key === 't') trigger();
    else if (key === 'a') advance();
    else if (event.key === 'Escape') escape();
  }, { signal });
}
