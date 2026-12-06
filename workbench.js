import { identities } from './identity.js?v=20261206d';
// One exterior and console for every instrument in the workshop.
const $ = id => document.getElementById(id);
export function mountWorkbench(model, initialName, initialTempo) {
  const models = [['dfam',identities.dfam,'index.html'],['mother',identities.mother,'collection.html?model=mother'],['sub',identities.sub,'collection.html?model=sub'],['lab',identities.lab,'collection.html?model=lab']];
  const header = document.querySelector('.bench-notes');
  header.innerHTML = `<div class="shortcuts"><span><kbd>Space</kbd> <span id="run-shortcut-label">Run</span></span><span><kbd>T</kbd> Trigger</span><span><kbd>A</kbd> Advance</span></div><nav class="instrument-nav" aria-label="Instruments">${models.map(([id,label,url])=>`<a href="${url}"${id===model?' aria-current="page"':''}>${label}</a>`).join('')}</nav>`;
  document.querySelector('.console-top').innerHTML = `
    <section class="patch-module" aria-labelledby="patch-module-title">
      <h2 id="patch-module-title">Starting patch</h2>
      <div class="patch-lcd" aria-live="polite" aria-atomic="true"><span id="patch-name">${initialName}</span><span id="patch-detail">${initialTempo} BPM · LOADED</span></div>
      <div class="patch-keys"><button id="patch-prev" type="button" aria-label="Previous patch">Prev</button><button id="patch-next" type="button" aria-label="Next patch">Next</button><button id="reset" type="button">Reset</button></div>
    </section>
    <div class="scope" role="img" aria-label="Oscilloscope showing the synthesizer output">
      <div class="scope-title"><span>OUTPUT / SCOPE</span><span class="scope-status"><i id="signal-light" aria-hidden="true"></i><span id="scope-state">STANDBY</span></span></div>
      <div class="scope-glass"><canvas id="scope" width="700" height="118"></canvas></div>
    </div>
    <div class="bpm"><output id="bpm" class="sr-only" aria-label="Tempo in beats per minute">${initialTempo}</output><canvas id="tempo-display" width="144" height="68" aria-hidden="true"></canvas><span aria-hidden="true">BPM</span></div>`;
}
