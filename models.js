// Cycles renders share one camera and studio exposure, finished offline by
// scripts/finish_atlas.py. Only the indicator inlays and scales are drawn live.
// Each atlas ships as AVIF (less than half the bytes) with a WebP fallback for
// browsers that cannot decode it. The pages preload the AVIF.
function atlasImage(avif, webp) {
  const image = new Image();
  image.src = avif;
  const ready = image.decode().catch(() => {
    image.src = webp;
    return image.decode();
  });
  return [image, ready];
}
const asset = path => new URL(path, import.meta.url).href;
const [atlas, atlasDecoded] = atlasImage(
  asset('./assets/hardware.avif?v=029519a622'), asset('./assets/hardware.webp?v=029519a622'));
let loaded = false;
const atlasReady = atlasDecoded.then(() => { loaded = true; });
// The collection keys, lenses and console keys are CSS sprites from the parts atlas.
const [, partsReady] = atlasImage(
  asset('./assets/parts.avif?v=029519a622'), asset('./assets/parts.webp?v=029519a622'));
export const hardwareReady = Promise.all([atlasReady, partsReady]);

const cell = 192;
const radians = Math.PI / 180;
const cameraCos = Math.cos(15 * radians);

function surface(canvas, width, height = width) {
  if (!width || !height) return null;
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  const w = Math.round(width * ratio);
  const h = Math.round(height * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return ctx;
}

function piece(ctx, col, row, x, y, size) {
  ctx.drawImage(atlas, col * cell, row * cell, cell, cell, x, y, size, size);
}

function scale(ctx, size, coarse) {
  const x = size * .5;
  const y = size * .539;
  const divisions = coarse ? 6 : 36;
  ctx.strokeStyle = '#d9d6c9';
  ctx.lineWidth = Math.max(.75, size * .015);
  ctx.beginPath();
  if (coarse) ctx.ellipse(x, y, size * .453, size * .453 * cameraCos, 0, 0, 2 * Math.PI);
  for (let tick = 0; tick <= divisions; tick++) {
    const a = (-135 + tick / divisions * 270) * radians;
    const long = tick % 6 === 0 || coarse;
    const outer = size * (coarse ? .453 : long ? .492 : .459);
    const inner = size * (coarse ? .35 : .382);
    ctx.moveTo(x + Math.sin(a) * inner, y - Math.cos(a) * inner * cameraCos);
    ctx.lineTo(x + Math.sin(a) * outer, y - Math.cos(a) * outer * cameraCos);
  }
  ctx.stroke();
}

function inlay(ctx, size, angle, trim) {
  const a = angle * radians;
  const r = (trim ? .242 : .281) * size;
  const x = size * .5 + r * Math.sin(a);
  const y = size * .477 - r * Math.cos(a) * cameraCos;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, cameraCos);
  ctx.rotate(a);
  ctx.fillStyle = '#dcd8ca';
  if (trim) {
    ctx.beginPath();
    ctx.roundRect(-size * .033, -size * .041, size * .066, size * .126, size * .007);
    ctx.fill();
  } else {
    // A flat painted dot: no outline, just a faint edge where it sits in
    // the knurled skirt.
    ctx.beginPath();
    ctx.arc(0, size * .004, size * .025, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, size * .023, 0, 2 * Math.PI);
    ctx.fillStyle = '#d8d4c6';
    ctx.fill();
  }
  ctx.restore();
}

export function drawCap(canvas, angle, kind, showScale = true) {
  // Size nothing until the atlas has decoded; the first real draw sizes the canvas.
  if (!loaded) return false;
  const size = canvas.clientWidth;
  const ctx = surface(canvas, size);
  if (!ctx) return false;
  const trim = kind === 'trim';
  if (!trim && showScale) scale(ctx, size, kind === 'coarse');
  const phases = trim ? 4 : 8;
  const interval = trim ? 15 : 45;
  const frame = Math.round(angle / interval * phases);
  const col = (frame % phases + phases) % phases;
  const zoom = trim ? 1.15 : 1;
  const start = size * (1 - zoom) / 2;
  piece(ctx, col, trim ? 1 : 0, start, start, size * zoom);
  inlay(ctx, size, angle, trim);
  return true;
}

export function drawToggle(canvas, position) {
  if (!loaded) return false;
  const size = canvas.clientWidth;
  const ctx = surface(canvas, size);
  if (!ctx) return false;
  piece(ctx, 5 + Math.sign(position), 1, 0, 0, size);
  return true;
}
