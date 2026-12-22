// A small rasteriser for the icon motifs, and a PNG writer and reader (#142).
//
// Chrome draws an extension's icon as the file it is given: nothing masks it,
// and Icon Composer doesn't make one. So the build draws the finished files
// itself. A motif uses a few SVG elements, round-capped lines, circles and
// paths, and this draws exactly those, by their distance from each sample.
//
// No dependency: the arithmetic is +, -, *, / and square roots, which give the
// same result on every machine, so a test can draw a file again and compare it
// pixel for pixel. The PNG is compressed with Node's own zlib. Its bytes may
// differ between zlib versions, so the build keeps a file whose pixels are
// already right (see writePngIfChanged), and the test compares pixels, never bytes.

import fs from 'node:fs';
import zlib from 'node:zlib';

// --- Motif to shapes ---------------------------------------------------------

const num = (el, name) => {
  const m = el.match(new RegExp(`\\s${name}="([^"]+)"`));
  return m ? Number(m[1]) : null;
};

// Flattens M L H V Q C Z (absolute) into polylines of points.
function pathPolylines(d) {
  const lines = [];
  let cur = null, x = 0, y = 0, sx = 0, sy = 0;
  const steps = 24;
  for (const [, cmd, args] of d.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
    const n = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (cmd === 'M') { cur = [[n[0], n[1]]]; lines.push(cur); x = sx = n[0]; y = sy = n[1]; for (let i = 2; i + 1 < n.length; i += 2) { x = n[i]; y = n[i + 1]; cur.push([x, y]); } }
    else if (cmd === 'L') for (let i = 0; i + 1 < n.length; i += 2) { x = n[i]; y = n[i + 1]; cur.push([x, y]); }
    else if (cmd === 'H') for (const v of n) { x = v; cur.push([x, y]); }
    else if (cmd === 'V') for (const v of n) { y = v; cur.push([x, y]); }
    else if (cmd === 'Q') for (let i = 0; i + 3 < n.length; i += 4) {
      const [x1, y1, x2, y2] = n.slice(i, i + 4);
      for (let s = 1; s <= steps; s++) { const t = s / steps, u = 1 - t; cur.push([u * u * x + 2 * u * t * x1 + t * t * x2, u * u * y + 2 * u * t * y1 + t * t * y2]); }
      x = x2; y = y2;
    } else if (cmd === 'C') for (let i = 0; i + 5 < n.length; i += 6) {
      const [x1, y1, x2, y2, x3, y3] = n.slice(i, i + 6);
      for (let s = 1; s <= steps; s++) { const t = s / steps, u = 1 - t; cur.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]); }
      x = x3; y = y3;
    } else if (cmd === 'Z') { cur.push([sx, sy]); x = sx; y = sy; }
  }
  return lines;
}

// The shapes of a motif, in its 1024 canvas. Throws on an element it can't draw,
// so a motif never ships with something silently missing.
export function motifShapes(svg) {
  const body = svg.replace(/<!--[\s\S]*?-->/g, '');
  const shapes = [];
  for (const [el, tag] of body.matchAll(/<(circle|line|path|rect|polyline|polygon|ellipse)\b[^>]*\/?>/g)) {
    const stroke = el.includes('stroke-width=') ? num(el, 'stroke-width') : 0;
    const filled = /\sfill="(?!none)/.test(el);
    if (tag === 'circle') shapes.push({ kind: 'circle', cx: num(el, 'cx'), cy: num(el, 'cy'), r: num(el, 'r'), stroke, filled });
    else if (tag === 'line') shapes.push({ kind: 'lines', lines: [[[num(el, 'x1'), num(el, 'y1')], [num(el, 'x2'), num(el, 'y2')]]], stroke, filled: false });
    else if (tag === 'path') {
      const d = el.match(/\sd="([^"]+)"/)[1];
      if (filled) throw new Error(`a filled path can't be drawn here: "${d.slice(0, 40)}…"`);
      shapes.push({ kind: 'lines', lines: pathPolylines(d), stroke, filled: false });
    } else throw new Error(`<${tag}> can't be drawn here`);
  }
  return shapes;
}

// --- Distance and coverage ---------------------------------------------------

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = px - (ax + t * dx), ey = py - (ay + t * dy);
  return Math.sqrt(ex * ex + ey * ey);
}

// Signed distance from a point to a shape, in canvas units: negative inside.
function shapeDist(s, x, y) {
  if (s.kind === 'circle') {
    const dx = x - s.cx, dy = y - s.cy, d = Math.sqrt(dx * dx + dy * dy);
    return s.filled ? d - s.r : Math.abs(d - s.r) - s.stroke / 2;
  }
  let best = Infinity;
  for (const pts of s.lines) for (let i = 0; i + 1 < pts.length; i++) {
    const d = segDist(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d < best) best = d;
  }
  return best - s.stroke / 2;
}

// Signed distance to a rounded square of side `size` at (ox, oy), corner radius r.
function roundedDist(x, y, ox, oy, size, r) {
  const h = size / 2, cx = ox + h, cy = oy + h;
  const qx = Math.abs(x - cx) - (h - r), qy = Math.abs(y - cy) - (h - r);
  const mx = qx > 0 ? qx : 0, my = qy > 0 ? qy : 0;
  return Math.sqrt(mx * mx + my * my) + Math.min(Math.max(qx, qy), 0) - r;
}

const hexRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// Draws an icon: a ground with the motif's line on it.
//   size      the file's width and height in pixels
//   art       the side of the drawn square within it (size, or less with padding)
//   corner    the corner radius as a share of the square, 0 for square corners
//   opaque    true for a file with no transparency: every pixel is the ground or the line
// Returns { width, height, channels, data } with 8-bit RGBA (or RGB when opaque).
export function drawIcon({ shapes, size, art = size, corner, ground, line, opaque = false, samples = 4 }) {
  const pad = (size - art) / 2, scale = art / 1024, radius = corner * art;
  const [gr, gg, gb] = hexRgb(ground), [lr, lg, lb] = hexRgb(line);
  const channels = opaque ? 3 : 4;
  const data = new Uint8Array(size * size * channels);
  const n = samples, step = 1 / n;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let groundCov = 0, lineCov = 0;
      for (let sy = 0; sy < n; sy++) for (let sx = 0; sx < n; sx++) {
        const x = px + (sx + 0.5) * step, y = py + (sy + 0.5) * step;
        const inGround = opaque || roundedDist(x, y, pad, pad, art, radius) <= 0;
        if (!inGround) continue;
        groundCov++;
        const mx = (x - pad) / scale, my = (y - pad) / scale;
        let inLine = false;
        for (const s of shapes) if (shapeDist(s, mx, my) <= 0) { inLine = true; break; }
        if (inLine) lineCov++;
      }
      const total = n * n, a = groundCov / total, l = groundCov ? lineCov / groundCov : 0;
      const o = (py * size + px) * channels;
      // The line over the ground, inside the shape; the shape's own coverage is
      // the pixel's alpha, so the corners fade into transparency.
      data[o] = Math.round(gr + (lr - gr) * l);
      data[o + 1] = Math.round(gg + (lg - gg) * l);
      data[o + 2] = Math.round(gb + (lb - gb) * l);
      if (!opaque) data[o + 3] = Math.round(255 * a);
    }
  }
  return { width: size, height: size, channels, data };
}

// --- PNG ---------------------------------------------------------------------

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, body) {
  const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
  const tb = Buffer.concat([Buffer.from(type, 'ascii'), body]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(tb));
  return Buffer.concat([len, tb, crc]);
}

// Every row unfiltered (filter 0), which keeps the reader small.
export function encodePng({ width, height, channels, data }) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = channels === 4 ? 6 : 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const stride = width * channels, raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) { raw[y * (stride + 1)] = 0; Buffer.from(data.buffer, data.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1); }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Reads a PNG this module wrote: 8-bit RGB or RGBA, unfiltered rows.
export function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let off = 8, width, height, channels;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8), body = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); channels = body[9] === 6 ? 4 : body[9] === 2 ? 3 : 0; if (body[8] !== 8 || !channels) throw new Error('unsupported PNG'); }
    else if (type === 'IDAT') idat.push(body);
    off += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = width * channels, data = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    if (raw[y * (stride + 1)] !== 0) throw new Error('a filtered PNG row');
    data.set(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), y * stride);
  }
  return { width, height, channels, data };
}

export const samePixels = (a, b) => a.width === b.width && a.height === b.height && a.channels === b.channels &&
  a.data.length === b.data.length && a.data.every((v, i) => v === b.data[i]);

// Writes the PNG unless the file there already holds these pixels: its bytes
// then stay as they are, whichever zlib compressed them.
export function writePngIfChanged(file, image) {
  if (fs.existsSync(file)) {
    try { if (samePixels(decodePng(fs.readFileSync(file)), image)) return false; } catch { /* rewrite it */ }
  }
  fs.writeFileSync(file, encodePng(image));
  return true;
}
