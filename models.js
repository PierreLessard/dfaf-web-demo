// Cycles renders share one camera and studio exposure. Only the moving cord and
// the continuously positioned inlays need to be drawn live.
const source = new Image();
source.src = new URL('./assets/hardware.webp', import.meta.url).href;
const atlas = document.createElement('canvas');
let loaded = false;

// Each render cell carries its own soft ground shadow, and the cell frame
// crops that shadow into a visible square on the panel. Fade it radially so
// every part casts a round shadow. Trim caps are drawn 15% larger, so their
// cells must fade out inside a smaller radius.
function fadeCellShadows() {
  const w = atlas.width;
  const h = atlas.height;
  const size = w / 8;
  const g = atlas.getContext('2d', {willReadFrequently: true});
  const image = g.getImageData(0, 0, w, h);
  const data = image.data;
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / size);
    const cy = (y % size + .5) / size - .5;
    for (let x = 0; x < w; x++) {
      const col = Math.floor(x / size);
      const trim = row === 1 && col < 4;
      const inner = trim ? .375 : .44;
      const outer = trim ? .432 : .5;
      const cx = (x % size + .5) / size - .5;
      const r = Math.hypot(cx, cy);
      if (r <= inner) continue;
      const t = Math.min(1, (r - inner) / (outer - inner));
      data[(y * w + x) * 4 + 3] *= 1 - t * t * (3 - 2 * t);
    }
  }
  g.putImageData(image, 0, 0);
}

// The renders read as polished CG: mirror-bright caps with a hard conic
// sweep, and wet streaks on the black skirts. Real DFAM knobs are bead-
// blasted phenolic with lathe-turned aluminium caps, so settle the knob cells
// to a satin finish: compress the speculars, add fine turning rings to the
// caps and a little grain everywhere.
function satinKnobs() {
  const w = atlas.width;
  const size = w / 8;
  const g = atlas.getContext('2d', {willReadFrequently: true});
  const image = g.getImageData(0, 0, w, size * 2);
  const data = image.data;
  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  let seed = 7;
  const grain = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647 - .5;
  };
  for (let y = 0; y < size * 2; y++) {
    const row = Math.floor(y / size);
    const cy = (y % size + .5) / size - .477;
    for (let x = 0; x < w; x++) {
      const col = Math.floor(x / size);
      if (row === 1 && col > 3) continue;
      const i = (y * w + x) * 4;
      if (data[i + 3] < 8) continue;
      const cx = (x % size + .5) / size - .5;
      const r = Math.hypot(cx, cy);
      const r0 = data[i], g0 = data[i + 1], b0 = data[i + 2];
      const lum = (r0 * .2126 + g0 * .7152 + b0 * .0722) / 255;
      // Cap: lower its contrast around brushed-aluminium grey, and cut the
      // lathe rings into it.
      const cap = row === 0 ? 1 - smooth(.232, .252, r) : 0;
      const turned = .6 + (lum - .6) * .58 + .018 * Math.sin(r * size * 2.6) + .012 * Math.sin(r * size * 7.3);
      // Skirt: a soft shoulder keeps form shading but drops the wet highlights.
      const knee = .14;
      const satin = lum < knee ? lum : knee + (lum - knee) * .38;
      let target = cap * Math.min(turned, .8) + (1 - cap) * satin;
      target += grain() * (cap ? .028 : .018);
      const k = lum > .002 ? Math.max(0, target) / lum : 1;
      const grey = target * 255;
      // Pull the caps slightly toward neutral grey; the skirts keep their tint.
      const mix = cap * .35;
      data[i] = Math.min(255, r0 * k * (1 - mix) + grey * mix);
      data[i + 1] = Math.min(255, g0 * k * (1 - mix) + grey * mix);
      data[i + 2] = Math.min(255, b0 * k * (1 - mix) + grey * mix);
    }
  }
  g.putImageData(image, 0, 0);
}

export const hardwareReady = source.decode().then(async () => {
  atlas.width = source.naturalWidth;
  atlas.height = source.naturalHeight;
  atlas.getContext('2d').drawImage(source, 0, 0);
  satinKnobs();
  fadeCellShadows();
  loaded = true;
  const blob = await new Promise(resolve => atlas.toBlob(resolve, 'image/png'));
  if (blob) document.documentElement.style.setProperty('--atlas', `url(${URL.createObjectURL(blob)})`);
});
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

export function drawCap(canvas, angle, kind) {
  const size = canvas.clientWidth;
  const ctx = surface(canvas, size);
  if (!ctx || !loaded) return false;
  const trim = kind === 'trim';
  if (!trim) scale(ctx, size, kind === 'coarse');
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
  const size = canvas.clientWidth;
  const ctx = surface(canvas, size);
  if (!ctx || !loaded) return false;
  piece(ctx, 5 + Math.sign(position), 1, 0, 0, size);
  return true;
}

// Each lead is a short rope simulation: fixed length, gravity, a little
// bending stiffness, and the first link pinned along the plug's strain
// relief. That gives the lopsided catenary of a real cable instead of a
// drawn curve, and the same model swings and settles after patching.
const ropes = new Map();
const GRAVITY = .42;
const DAMPING = .955;

function makeRope(from, to) {
  const span = Math.hypot(to.x - from.x, to.y - from.y);
  const length = span * 1.1 + 22 + Math.min(34, span * .12);
  const count = Math.max(14, Math.min(42, Math.round(length / 9)));
  const points = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    // Starts from a shallow hang, so a new cable drops and swings.
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t + Math.sin(Math.PI * t) * (span * .12 + 10);
    points.push({x, y, px: x, py: y});
  }
  return {points, rest: length / count, from: {...from}, to: {...to}};
}

function stepRope(rope, width, height) {
  const {points, rest} = rope;
  const n = points.length - 1;
  // Pin both plug tails. A plug faces the camera, so the strain relief only
  // nudges the cable up the screen (the 15 degree view) and lets it leave
  // in whichever direction the slack pulls.
  const lead = rest * .3;
  const pins = [
    [0, rope.from.x, rope.from.y], [1, rope.from.x, rope.from.y - lead],
    [n, rope.to.x, rope.to.y], [n - 1, rope.to.x, rope.to.y - lead]
  ];
  for (let i = 2; i < n - 1; i++) {
    const p = points[i];
    const vx = (p.x - p.px) * DAMPING;
    const vy = (p.y - p.py) * DAMPING;
    p.px = p.x; p.py = p.y;
    p.x += vx;
    p.y += vy + GRAVITY;
  }
  for (let k = 0; k < 14; k++) {
    for (const [i, x, y] of pins) { points[i].x = x; points[i].y = y; }
    for (let i = 0; i < n; i++) {
      const a = points[i], b = points[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      const f = (d - rest) / d * .5;
      a.x += dx * f; a.y += dy * f;
      b.x -= dx * f; b.y -= dy * f;
    }
    // Bending stiffness: neighbours two links apart resist folding.
    for (let i = 0; i < n - 1; i++) {
      const a = points[i], b = points[i + 2];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      const min = rest * 1.92;
      if (d >= min) continue;
      const f = (d - min) / d * .24;
      a.x += dx * f; a.y += dy * f;
      b.x -= dx * f; b.y -= dy * f;
    }
    for (const p of points) {
      p.x = Math.max(4, Math.min(width - 4, p.x));
      p.y = Math.min(height - 5, p.y);
    }
  }
  for (const [i, x, y] of pins) { points[i].x = x; points[i].y = y; }
}

function rope(key, from, to, width, height, motion) {
  let r = ropes.get(key);
  const moved = r && (Math.hypot(r.from.x - from.x, r.from.y - from.y) > .5 || Math.hypot(r.to.x - to.x, r.to.y - to.y) > .5);
  if (!r || moved) {
    r = makeRope(from, to);
    ropes.set(key, r);
    r.settled = false;
  }
  if (motion !== null && !r.settled) {
    // Animated drop: advance the simulation in real time.
    const due = Math.round(motion * 60 * 1.6);
    while ((r.steps || 0) < due) { stepRope(r, width, height); r.steps = (r.steps || 0) + 1; }
  } else if (!r.settled) {
    for (let i = r.steps || 0; i < 520; i++) stepRope(r, width, height);
    r.settled = true;
  }
  return r.points;
}

// Smooth the chain through segment midpoints and resample it, so each
// sample carries a tangent for the tube shading.
function samples(points) {
  const out = [];
  const add = (x, y) => out.push({x, y});
  add(points[0].x, points[0].y);
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1], b = points[i], c = points[i + 1];
    const s = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
    const e = {x: (b.x + c.x) / 2, y: (b.y + c.y) / 2};
    for (let t = i === 1 ? 0 : .25; t <= 1; t += .25) {
      const u = 1 - t;
      add(u * u * s.x + 2 * u * t * b.x + t * t * e.x, u * u * s.y + 2 * u * t * b.y + t * t * e.y);
    }
  }
  const last = points[points.length - 1];
  add(last.x, last.y);
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    out[i].nx = -dy / d;
    out[i].ny = dx / d;
    out[i].t = i / (out.length - 1);
  }
  return out;
}

const LIGHT = (() => { const x = -.52, y = -.85, d = Math.hypot(x, y); return {x: x / d, y: y / d}; })();

// A polyline displaced across the tube toward the key light. Where the cable
// runs along the light the highlight stays centred; across it, it rolls to
// the lit side, as on a real cylinder.
function band(ctx, pts, shift, width, color) {
  ctx.beginPath();
  pts.forEach((p, i) => {
    const facing = p.nx * LIGHT.x + p.ny * LIGHT.y;
    const x = p.x + p.nx * facing * shift;
    const y = p.y + p.ny * facing * shift;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  });
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

// Shadow offset grows with the cable's height above the panel: greatest at
// the plug tails, least where the slack falls back toward the panel.
function shadow(ctx, pts, reach, width, blur, alpha) {
  ctx.save();
  ctx.filter = `blur(${blur}px)`;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const lift = .42 + .58 * Math.pow(Math.abs(1 - 2 * p.t), 1.6);
    const x = p.x + reach * .55 * lift;
    const y = p.y + reach * lift;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  });
  ctx.lineWidth = width;
  ctx.strokeStyle = `rgba(0,0,0,${alpha})`;
  ctx.stroke();
  ctx.restore();
}

// A 3.5 mm patch plug, drawn as a lathe: a stack of thin circular slices
// from the jack outward. The camera looks along the plug's axis, tilted
// 15 degrees, so each slice sits a little higher on screen and only its
// lower rim stays visible, which builds the barrel, grip rings and taper.
const PLUG_RISE = 19;
const PROFILE = [
  // [height 0..1, radius px, material]
  [0, 7.7, 'nickel'], [.2, 7.7, 'nickel'],
  [.2, 9.3, 'body'], [.25, 9.9, 'body'], [.54, 9.9, 'body'], [.6, 9.2, 'body'],
  [.62, 8.4, 'boot'], [1, 4.9, 'boot']
];
const GROOVES = [.33, .4, .47];
function radiusAt(h) {
  for (let i = 1; i < PROFILE.length; i++) {
    const [h0, r0, m0] = PROFILE[i - 1], [h1, r1] = PROFILE[i];
    if (h <= h1 && h1 > h0) return [r0 + (r1 - r0) * (h - h0) / (h1 - h0), m0];
  }
  const last = PROFILE[PROFILE.length - 1];
  return [last[1], last[2]];
}

// Three shallow grip grooves on the barrel and five ribs on the boot.
function relief(h, material) {
  if (material === 'body') return GROOVES.some(g => Math.abs(h - g) < .014) ? .62 : 1;
  if (material === 'boot') return .8 + .2 * Math.cos(2 * Math.PI * (h - .62) / .076);
  return 1;
}

function drawPlug(ctx, x, y, rgb) {
  const c = (f, lift = 0, a = 1) => `rgba(${rgb.map(v => Math.min(255, Math.round(v * f + lift))).join(',')},${a})`;
  // Contact shadow: the plug stands about 30 mm off the panel.
  ctx.save();
  ctx.filter = 'blur(3px)';
  ctx.fillStyle = 'rgba(0,0,0,.5)';
  ctx.beginPath();
  ctx.ellipse(x + 4.5, y + 5, 10.5, 9.5, .5, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
  const slices = 64;
  for (let i = 0; i <= slices; i++) {
    const h = i / slices;
    const [r, material] = radiusAt(h);
    const cy = y - h * PLUG_RISE;
    // Cylinder side, lit from the upper left.
    const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
    const ring = relief(h, material);
    if (material === 'nickel') {
      g.addColorStop(0, '#5f5e59');
      g.addColorStop(.28, '#bdbbb3');
      g.addColorStop(.5, '#84837d');
      g.addColorStop(.85, '#3c3c38');
      g.addColorStop(1, '#222220');
    } else {
      const k = material === 'boot' ? .92 : 1;
      g.addColorStop(0, c(.42 * ring * k));
      g.addColorStop(.22, c(.95 * ring * k, 10));
      g.addColorStop(.32, c(1.02 * ring * k, 34));
      g.addColorStop(.46, c(.8 * ring * k));
      g.addColorStop(.82, c(.36 * ring * k));
      g.addColorStop(1, c(.18 * k));
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, cy, r, r * .97, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  // End face of the strain relief, with a slight dome and the cable exit.
  const [r] = radiusAt(1);
  const ty = y - PLUG_RISE;
  const face = ctx.createRadialGradient(x - r * .35, ty - r * .4, r * .1, x, ty, r * 1.05);
  face.addColorStop(0, c(1.05, 40));
  face.addColorStop(.45, c(.88, 6));
  face.addColorStop(1, c(.42));
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.ellipse(x, ty, r, r * .97, 0, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = c(.22, 0, .8);
  ctx.beginPath();
  ctx.ellipse(x, ty + .4, 3.9, 3.7, 0, 0, 2 * Math.PI);
  ctx.fill();
}

const jackets = [[196,74,30],[40,132,146],[178,52,80],[204,146,42],[120,90,158]];

export function drawLeads(canvas, width, height, leads) {
  const ctx = surface(canvas, width, height);
  if (!ctx) return;
  for (const key of ropes.keys()) if (!leads.some(l => l.key === key)) ropes.delete(key);
  const top = ({x,y}) => ({x, y: y - PLUG_RISE});
  const cables = leads.map(({key, from, to, tint, motion}) => ({
    from, to, tint, pts: samples(rope(key, top(from), top(to), width, height, motion))
  }));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Plugs go down first. Each lead leaves the back of its plug, the part
  // nearest the camera, so a lead that swings down passes in front of the
  // plug bodies instead of disappearing behind them.
  for (const {from,to,tint} of cables) {
    for (const {x,y} of [from,to]) drawPlug(ctx, x, y, jackets[tint]);
  }
  const w = 7;
  // Shadow then jacket, cable by cable, so later leads shade earlier ones.
  for (const {tint, pts} of cables) {
    shadow(ctx, pts, 11, w * 1.05, 4.5, .38);
    shadow(ctx, pts, 4, w * .95, 1.4, .3);
    const rgb = jackets[tint];
    const c = (f, lift = 0, a = 1) => `rgba(${rgb.map(v => Math.min(255, Math.round(v * f + lift))).join(',')},${a})`;
    // Matte PVC jacket: dark terminator, broad diffuse lobe, soft sheen,
    // a thin specular line and a faint bounce on the shadow side.
    band(ctx, pts, 0, w, c(.2));
    band(ctx, pts, w * .07, w * .86, c(.46));
    band(ctx, pts, w * .13, w * .66, c(.74));
    band(ctx, pts, w * .19, w * .44, c(.93, 4));
    band(ctx, pts, w * .25, w * .24, c(1, 26, .85));
    band(ctx, pts, w * .29, w * .09, 'rgba(255,250,240,.5)');
    band(ctx, pts, -w * .4, w * .1, c(.62, 10, .55));
  }
}
