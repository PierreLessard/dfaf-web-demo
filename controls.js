// Input handling shared by every instrument's rendered hardware.
export const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

// Mouse drags around a knob's rim turn it; drags from the center and touch
// drags move vertically. Shift gives fine adjustment, arrows step, Page keys
// take ten steps, and a double-click restores `reset()`.
export function bindKnob(element, { get, set, reset, min = 0, max = 1, step = .01 }) {
  const range = max - min;
  let drag = null;

  element.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    element.focus({ preventScroll: true });
    element.setPointerCapture(event.pointerId);
    const rect = element.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const x = event.clientX - cx;
    const y = event.clientY - cy;
    drag = {
      id: event.pointerId, cx, cy, y: event.clientY, value: get(), angle: Math.atan2(y, x),
      rotary: event.pointerType === 'mouse' && Math.hypot(x, y) > rect.width * .29
    };
  });
  element.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (drag.rotary) {
      const angle = Math.atan2(event.clientY - drag.cy, event.clientX - drag.cx);
      const turn = Math.atan2(Math.sin(angle - drag.angle), Math.cos(angle - drag.angle));
      drag.angle = angle;
      drag.value += turn / (1.5 * Math.PI) * range / (event.shiftKey ? 5 : 1);
    } else {
      drag.value += (drag.y - event.clientY) / (event.shiftKey ? 850 : 150) * range;
      drag.y = event.clientY;
    }
    drag.value = clamp(drag.value, min, max);
    set(drag.value);
  });
  const release = () => { drag = null; };
  element.addEventListener('lostpointercapture', release);
  element.addEventListener('pointercancel', release);
  if (reset) element.addEventListener('dblclick', () => set(reset()));

  element.addEventListener('keydown', event => {
    const value = get();
    const target = {
      ArrowUp: value + step, ArrowRight: value + step,
      ArrowDown: value - step, ArrowLeft: value - step,
      PageUp: value + step * 10, PageDown: value - step * 10,
      Home: min, End: max
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    set(clamp(target, min, max));
  });
}

// Show a key travelling into the panel for keyboard shortcuts and clicks alike.
export function press(key) {
  if (!key || key.disabled) return;
  key.classList.add('depressed');
  clearTimeout(key.releaseTimer);
  key.releaseTimer = setTimeout(() => key.classList.remove('depressed'), 150);
}

// Audio starts on the first Play or Trigger gesture. `build` receives the new
// context and returns the voice node; a failed start can be retried.
export function lazyAudio(build) {
  let context;
  let ready;
  return {
    async start() {
      ready ??= (async () => {
        context = new AudioContext({ latencyHint: 'interactive' });
        // Resume while the gesture is still active; the worklet loads meanwhile.
        const resumed = context.resume();
        const node = await build(context);
        await resumed;
        return node;
      })();
      try {
        const node = await ready;
        if (context.state !== 'running') await context.resume();
        return node;
      } catch (error) {
        ready = null;
        await context?.close();
        throw error;
      }
    },
    close() {
      context?.close();
    }
  };
}
