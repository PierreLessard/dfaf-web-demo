// Patch leads as shaded 3D tubes with lathe-modelled plugs, rasterised through a
// small depth buffer. Points are screen-space x/y plus height above the panel,
// all in panel pixels.
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, s) => a.map(v => v * s);
const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const pigments = [[157, 60, 27], [31, 108, 117], [143, 44, 65], [167, 114, 28], [96, 68, 132]];
const rubber = [42, 41, 38];
const nickel = [157, 153, 143];
const sides = 20;

// Sweep a ring of `sides` vertices along `points`, emitting quads and the
// centerline segments used for the soft shadow.
function tube(scene, points, radii, colors) {
  let previous;
  points.forEach((p, i) => {
    const axis = unit(sub(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]));
    // Parallel transport keeps successive cross sections aligned in tight bends.
    const v = unit(cross(axis, previous?.u || (Math.abs(axis[0]) < .8 ? [1, 0, 0] : [0, 1, 0])));
    const u = unit(cross(v, axis));
    const ring = Array.from({ length: sides }, (_, j) => {
      const angle = j * 2 * Math.PI / sides;
      return add(p, mul(add(mul(u, Math.cos(angle)), mul(v, Math.sin(angle))), radii[i]));
    });
    if (previous) {
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        scene.faces.push([previous.ring[j], previous.ring[k], ring[k], ring[j], colors[i]]);
      }
      scene.segments.push([points[i - 1], p, radii[i - 1], radii[i]]);
    }
    previous = { u, ring };
  });
}

// Turned nickel ferrule, black moulded grip, identification band and
// progressively smaller flex grooves around the cable exit.
function plug(scene, socket, pigment) {
  const axis = [0, 0, 1];
  const base = [socket.x, socket.y, 0];
  const profile = [
    [0, 3, nickel], [2, 3, nickel], [2.2, 5.5, nickel], [4, 5.5, nickel],
    [4.3, 6.4, rubber], [5.4, 7, rubber], [14, 7, rubber], [14.2, 7.1, pigment],
    [16.2, 7.1, pigment], [16.4, 6.9, rubber], [19, 6.7, rubber], [21, 5.1, rubber]
  ];
  for (let i = 0; i < 3; i++) {
    const h = 21 + i * 2.8, r = 4.8 - i * .65;
    profile.push([h + .3, r, rubber], [h + 1.6, r, rubber], [h + 1.9, r - .75, rubber], [h + 2.6, r - .75, rubber]);
  }
  profile.push([31, 2.65, rubber], [31.1, 2.1, rubber]);
  const points = profile.map(([h]) => add(base, mul(axis, h)));
  tube(scene, points, profile.map(row => row[1]), profile.map(row => row[2]));
  return { tip: points.at(-1), axis };
}

function bezier(a, b, c, d, t) {
  const u = 1 - t;
  return a.map((v, i) => u * u * u * v + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]);
}

// A hanging lead: two Bézier halves meeting at a sagging belly. `motion` is
// seconds since it was plugged in, for a short damped swing.
function cable(scene, { from, to, tint, motion }, width, height) {
  const color = pigments[tint];
  const dx = to.x - from.x;
  const inward = (from.x + to.x) / 2 < width / 2 ? 1 : -1;
  const direction = Math.abs(dx) > 15 ? Math.sign(dx) : inward;
  const a = plug(scene, from, color);
  const b = plug(scene, to, color);
  const span = Math.hypot(dx, to.y - from.y);
  const swing = motion == null ? 0 : Math.exp(-4 * motion) * Math.cos(10 * motion);
  const sag = Math.min(40, 16 + span * .13) * (1 - .46 * swing);
  const side = inward * Math.exp(-Math.abs(dx) / 45) * Math.min(45, span * .28 + 14);
  // More slack collects beneath the lower socket on a diagonal patch.
  const weight = .5 + .16 * Math.tanh((to.y - from.y) / 65);
  const belly = [
    Math.max(9, Math.min(width - 9, from.x + dx * weight + side)),
    Math.min(height - 8, Math.max(from.y, to.y) + sag),
    4 + tint * 2.6
  ];
  const tangent = unit([Math.abs(dx) < 20 ? -inward : direction, 0, 0]);
  const reach = Math.min(50, span * .26 + 9);
  const points = [];
  for (let i = 0; i <= 64; i++) {
    const t = i / 32;
    points.push(t <= 1
      ? bezier(a.tip, add(a.tip, mul(a.axis, 23)), sub(belly, mul(tangent, reach)), belly, t)
      : bezier(belly, add(belly, mul(tangent, reach)), add(b.tip, mul(b.axis, 23)), b.tip, t - 1));
  }
  tube(scene, points, points.map(() => 2.45), points.map(() => color));
}

// Orthographic depth buffer shared by every plug and jacket.
function triangle(frame, a, b, c, color) {
  const { w, h, depth, pixels } = frame;
  const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - a[0], vy = c[1] - a[1];
  const det = ux * vy - uy * vx;
  if (det <= .0001) return;
  const left = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0])));
  const right = Math.min(w - 1, Math.floor(Math.max(a[0], b[0], c[0])));
  const top = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1])));
  const bottom = Math.min(h - 1, Math.floor(Math.max(a[1], b[1], c[1])));
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const dx = x - a[0], dy = y - a[1];
      const s = (dx * vy - dy * vx) / det, t = (ux * dy - uy * dx) / det;
      if (s < 0 || t < 0 || s + t > 1) continue;
      const z = a[2] + s * (b[2] - a[2]) + t * (c[2] - a[2]);
      const i = y * w + x;
      if (z < depth[i]) continue;
      depth[i] = z;
      pixels[i] = color;
    }
  }
}

const jacketLayer = document.createElement('canvas');
const shadowLayer = document.createElement('canvas');

export function drawLeads(canvas, width, height, leads) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(width * ratio), h = Math.round(height * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (!leads.length) return;
  const scene = { faces: [], segments: [] };
  for (const lead of leads) cable(scene, lead, width, height);

  // Each sample is one opaque silhouette from a different point on the
  // studio softbox. Their spread grows with the caster's actual height.
  shadowLayer.width = w;
  shadowLayer.height = h;
  const sh = shadowLayer.getContext('2d');
  sh.setTransform(ratio, 0, 0, ratio, 0, 0);
  sh.lineCap = 'round';
  ctx.globalAlpha = .092;
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.39996, r = .22 * Math.sqrt((i + .5) / 12);
    const sx = .28 + r * Math.cos(angle), sy = .42 + r * Math.sin(angle);
    sh.clearRect(0, 0, width, height);
    for (const [a, b, ra, rb] of scene.segments) {
      sh.lineWidth = ra + rb;
      sh.beginPath();
      sh.moveTo(a[0] + a[2] * sx, a[1] + a[2] * sy);
      sh.lineTo(b[0] + b[2] * sx, b[1] + b[2] * sy);
      sh.stroke();
    }
    ctx.drawImage(shadowLayer, 0, 0);
  }
  ctx.globalAlpha = 1;

  // Flat-shaded quads from a key light above left, with a tight nickel
  // highlight and a broad satin one on PVC.
  const scale = Math.max(2, ratio);
  jacketLayer.width = Math.ceil(width * scale);
  jacketLayer.height = Math.ceil(height * scale);
  const jc = jacketLayer.getContext('2d'), jw = jacketLayer.width, jh = jacketLayer.height;
  const image = jc.createImageData(jw, jh);
  const frame = { w: jw, h: jh, pixels: new Uint32Array(image.data.buffer), depth: new Float32Array(jw * jh).fill(-Infinity) };
  const project = p => [p[0] * scale, (p[1] - .32 * p[2]) * scale, p[2]];
  for (const [a, b, c, d, base] of scene.faces) {
    const n = unit(cross(sub(b, a), sub(d, a)));
    const diffuse = Math.max(0, -.48 * n[0] - .62 * n[1] + .62 * n[2]);
    const gloss = Math.max(0, -.28 * n[0] - .48 * n[1] + .83 * n[2]);
    const spec = (base === nickel ? 116 : 30) * gloss ** (base === nickel ? 13 : 19);
    const rgb = base.map(v => Math.min(255, Math.round(v * (.42 + .76 * diffuse) + spec)));
    const packed = 0xff000000 | rgb[2] << 16 | rgb[1] << 8 | rgb[0];
    const [pa, pb, pc, pd] = [a, b, c, d].map(project);
    triangle(frame, pa, pb, pc, packed);
    triangle(frame, pa, pc, pd, packed);
  }
  jc.putImageData(image, 0, 0);
  ctx.drawImage(jacketLayer, 0, 0, w, h);
}
