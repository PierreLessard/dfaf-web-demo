// Switch instruments in place: keep the document, swap <main>, remount the page module.
// Page modules listen for `instrument:unmount` to release audio, observers and listeners.
let mounts = 0;
let busy = null;
let queued = null;
const pageScript = doc => doc.querySelector('script[type=module][src]:not([src*="router.js"])')?.getAttribute('src');

async function go(href, push = true) {
  const url = new URL(href, location.href);
  const response = await fetch(url, { credentials: 'same-origin' });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  const next = new DOMParser().parseFromString(await response.text(), 'text/html');
  const src = pageScript(next);
  const main = next.querySelector('main');
  if (!src || !main) throw new Error('Not an instrument page');

  const swap = async () => {
    window.dispatchEvent(new Event('instrument:unmount'));
    const root = document.documentElement;
    root.classList.remove('panel-ready', 'panel-failed', 'hardware-loaded');
    delete root.dataset.instrument;
    document.title = next.title;
    document.querySelector('main').replaceWith(document.adoptNode(main));
    if (push) history.pushState({}, '', url);
    // Hold the view transition until the new panel has painted, or 1.2 s.
    const ready = new Promise(resolve => {
      const done = () => {
        clearInterval(poll);
        resolve();
      };
      const poll = setInterval(() => {
        if (root.classList.contains('panel-ready') || root.classList.contains('hardware-loaded')) done();
      }, 16);
      setTimeout(done, 1200);
    });
    const script = new URL(src, url);
    script.searchParams.set('mount', ++mounts);
    await import(script.href);
    await ready;
  };
  const motionOK = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (document.startViewTransition && motionOK) await document.startViewTransition(swap).updateCallbackDone;
  else await swap();
}

// One swap at a time; the most recent request made meanwhile runs next, so
// rapid Back presses always end on the page the address bar shows.
function navigate(href, push) {
  if (busy) {
    queued = [href, push];
    return;
  }
  busy = go(href, push)
    .catch(error => {
      console.error(error);
      location.href = href;
    })
    .finally(() => {
      busy = null;
      const next = queued;
      queued = null;
      if (next && !(next[1] && next[0] === location.href)) navigate(...next);
    });
}

document.addEventListener('click', event => {
  const link = event.target.closest('.instrument-nav a[href]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const url = new URL(link.href);
  if (url.origin !== location.origin) return;
  event.preventDefault();
  if (url.href === location.href) return;
  navigate(url.href, true);
});
window.addEventListener('popstate', () => navigate(location.href, false));
