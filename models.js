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

// Points on the cord start and finish along the axes of the strain reliefs.
// The two cubic spans share a tangent so the jacket stays smooth as it settles.
function cordPath(from, to, width, height, index, motion) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const flex = motion === null ? 0 : 22 * Math.exp(-7.8 * motion) * Math.sin(25 * motion);
  const side = (from.x + to.x) / 2 < width / 2 ? 1 : -1;
  const mx = (from.x + to.x) / 2 + side * Math.max(0, 30 - Math.abs(dx) * .34) + flex;
  // A real lead hangs further the longer it is, so short hops stay taut and
  // long runs swing well below both sockets.
  const sag = Math.min(118, 24 + length * .27) + index * 4;
  const my = Math.min(height - 10, (from.y + to.y) / 2 + sag + flex * .35);
  const lift = Math.min(30, 10 + length * .1);
  const path = new Path2D();
  path.moveTo(from.x, from.y);
  path.bezierCurveTo(from.x, from.y - lift, mx - dx * .29, my - dy * .28, mx, my);
  path.bezierCurveTo(mx + dx * .29, my + dy * .28, to.x, to.y - lift, to.x, to.y);
  return path;
}

const jackets = [[202,78,30],[47,144,158],[186,58,86],[210,153,47],[132,99,166]];
function stroke(ctx, path, dx, dy, width, color) {
  ctx.save();
  ctx.translate(dx, dy);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke(path);
  ctx.restore();
}

export function drawLeads(canvas, width, height, leads) {
  const ctx = surface(canvas, width, height);
  if (!ctx) return;
  const plugSize = 46;
  // The plug base sits .55 model units below the cell center. Its 1.46-unit
  // relief leans 33 degrees, viewed through the 15-degree product camera.
  const base = .5 + .55 / 2.9;
  const tipY = plugSize * (.19 * Math.sin(15*radians) + 1.46 * Math.sin(48*radians)) / 2.9;
  const top = ({x,y}) => ({x, y: y - tipY});
  const paths = leads.map(({from,to,tint,motion}, index) => ({
    from, to, tint, path:cordPath(top(from), top(to), width, height, index, motion)
  }));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Two shadows: a broad, soft one from the lead lifted off the panel and a
  // tighter one where it nears the sockets.
  ctx.save();
  ctx.filter = 'blur(3.4px)';
  for (const {path} of paths) stroke(ctx, path, 6, 10, 7.4, 'rgba(0,0,0,.46)');
  ctx.filter = 'blur(1.2px)';
  for (const {path} of paths) stroke(ctx, path, 2, 3.5, 7, 'rgba(0,0,0,.32)');
  ctx.restore();
  // Plugs go down first. Each lead leaves the back of its plug, the part
  // nearest the camera, so a lead that swings down passes in front of the
  // plug bodies instead of disappearing behind them.
  if (loaded) {
    for (const {from,to,tint} of paths) {
      for (const {x,y} of [from,to]) piece(ctx, tint, 3, x - plugSize / 2, y - plugSize * base, plugSize);
    }
  }
  for (const {tint,path} of paths) {
    const rgb = jackets[tint];
    const color = (factor, white = 0) => 'rgb(' + rgb.map(v => Math.min(255, Math.round(v * factor + white))).join(',') + ')';
    stroke(ctx, path, 0, 0, 7.6, color(.3));
    stroke(ctx, path, -.3, -.4, 6.6, color(.62));
    stroke(ctx, path, -.6, -.75, 5.3, color(.9));
    stroke(ctx, path, -.95, -1.1, 3.4, color(1.02, 8));
    stroke(ctx, path, -1.2, -1.45, 1.5, color(1, 38));
    stroke(ctx, path, -1.3, -1.6, .55, 'rgba(255,255,255,.55)');
  }
}
