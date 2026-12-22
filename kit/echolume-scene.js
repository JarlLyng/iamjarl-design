// The example's own drawing for kit/echolume.html (#147), and how a site talks
// to the stage: listen for the two signals, then say the canvas is ready. It is
// not Echolume's code and it doesn't ship in dist/; Echolume's page draws its
// own scenes, from the app's.
//
// Three light drawings after the app's Wireframe Burst, Ridgeline and Spectrum
// Ring, on a transparent canvas: the photo stays under them and the crowd in
// front. The pulse is made up, eased, and never flashes the whole picture.

const stage = document.querySelector('.ij-stage');
const canvas = stage.querySelector('canvas.ij-stage__live');
const ctx = canvas.getContext('2d');
const picks = [...stage.querySelectorAll('[data-scene]')];

const BEAT = 60 / 116, TAU = Math.PI * 2;
const MAGENTA = '255, 60, 170', CYAN = '70, 225, 255', VIOLET = '150, 90, 255', AMBER = '255, 190, 90';

let W = 0, H = 0, scene = 'burst', frame = 0, clock = 0, last = 0;

function size() {
  const s = Math.min(1, 1440 / canvas.clientWidth);
  const w = Math.round(canvas.clientWidth * s), h = Math.round(canvas.clientHeight * s);
  if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; }
}

// A pretend spectrum: smooth, always moving, louder in the lows on the beat.
const pulse = t => Math.exp(-((t / BEAT) % 1) * 3.2);
const level = (x, t) => {
  const low = Math.exp(-x * 5) * pulse(t) * 0.7;
  return Math.min(1, low + 0.28 * (0.5 + 0.5 * Math.sin(x * 21 + t * 2.1)) * (0.5 + 0.5 * Math.sin(x * 9 - t * 1.3)) + 0.12 * (0.5 + 0.5 * Math.sin(x * 57 + t * 4.7)));
};

// One line of light: a wide faint stroke under a thin bright one.
function glow(path, rgb, a, w) {
  ctx.beginPath(); path();
  ctx.strokeStyle = `rgba(${rgb}, ${a * 0.16})`; ctx.lineWidth = w * 7; ctx.stroke();
  ctx.strokeStyle = `rgba(${rgb}, ${a})`; ctx.lineWidth = w; ctx.stroke();
}

const F = (1 + Math.sqrt(5)) / 2;
const V = [[-1, F, 0], [1, F, 0], [-1, -F, 0], [1, -F, 0], [0, -1, F], [0, 1, F], [0, -1, -F], [0, 1, -F], [F, 0, -1], [F, 0, 1], [-F, 0, -1], [-F, 0, 1]];
const EDGES = V.flatMap((a, i) => V.flatMap((b, j) => (j > i && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 2.01 ? [[i, j]] : [])));

const DRAW = {
  burst(t, cx, cy, r) {
    const turn = (k, spin) => V.map(([x, y, z]) => {
      const a = t * 0.32 * spin, b = t * 0.19;
      const X = Math.cos(a) * x + Math.sin(a) * z, Z = -Math.sin(a) * x + Math.cos(a) * z;
      const Y = Math.cos(b) * y - Math.sin(b) * Z, D = 5.4 + Math.sin(b) * y + Math.cos(b) * Z;
      return [cx + (X * r * k * 2.9) / D, cy + (Y * r * k * 2.9) / D, D];
    });
    const near = turn(1 + 0.09 * pulse(t), 1), far = turn(1.55, -0.6);
    for (const [i, j] of EDGES) glow(() => { ctx.moveTo(far[i][0], far[i][1]); ctx.lineTo(far[j][0], far[j][1]); }, VIOLET, 0.28, 1);
    EDGES.forEach(([i, j], n) => glow(() => { ctx.moveTo(near[i][0], near[i][1]); ctx.lineTo(near[j][0], near[j][1]); },
      MAGENTA, Math.min(1, (0.55 + 0.6 * level(n / EDGES.length, t)) * (6.6 - near[i][2]) / 1.6), 2.2));
    for (const [x, y] of near) { ctx.fillStyle = `rgba(${CYAN}, .85)`; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, TAU); ctx.fill(); }
  },
  ridgeline(t, cx, cy, r) {
    for (let k = 20; k >= 0; k--) {
      const d = k / 20, y0 = cy + r * (0.95 - 1.55 * d ** 0.85), w = r * (2.3 - 0.8 * d);
      glow(() => {
        for (let i = 0; i <= 90; i++) {
          const x = i / 90, e = Math.sin(Math.PI * x) ** 2;
          const y = y0 - e * r * 0.42 * level(Math.abs(2 * x - 1) * 0.9, t - d * 1.6);
          if (i) ctx.lineTo(cx + (x - 0.5) * w, y); else ctx.moveTo(cx + (x - 0.5) * w, y);
        }
      }, k % 3 ? AMBER : MAGENTA, 0.95 - 0.7 * d, 2 - d);
    }
  },
  ring(t, cx, cy, r) {
    const r0 = r * (0.46 + 0.03 * pulse(t));
    for (let i = 0; i < 128; i++) {
      const a = (i / 128) * TAU + t * 0.06, v = level(1 - Math.abs((2 * i) / 128 - 1), t), r1 = r0 + r * (0.05 + 0.62 * v);
      glow(() => { ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); }, v > 0.45 ? MAGENTA : CYAN, 0.55 + 0.4 * v, 2.4);
    }
    glow(() => ctx.arc(cx, cy, r0, 0, TAU), CYAN, 0.9, 2);
  },
};

function draw() {
  size();
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  const wide = canvas.clientWidth >= 768;
  // Beside the words on a wide screen, under them on a phone.
  DRAW[scene](clock, W * (wide ? 0.72 : 0.5), H * (wide ? 0.42 : 0.66), Math.min(W * (wide ? 0.26 : 0.44), H * 0.4));
}
function tick(ms) {
  clock += Math.min(0.05, (ms - last) / 1000); last = ms;
  draw();
  frame = requestAnimationFrame(tick);
}

for (const b of picks) b.addEventListener('click', () => {
  scene = b.dataset.scene;
  for (const p of picks) p.setAttribute('aria-pressed', String(p === b));
  if (!frame) draw();
});

if (ctx) {
  stage.addEventListener('ij-stage-start', () => {
    // Served hidden, and shown with the first drawing: over the still there is
    // nothing to choose between.
    stage.querySelector('.ij-buttons').hidden = false;
    last = performance.now(); draw(); frame = requestAnimationFrame(tick);
  });
  stage.addEventListener('ij-stage-stop', () => { cancelAnimationFrame(frame); frame = 0; });
  addEventListener('resize', () => { if (!frame) draw(); });
  canvas.dataset.ready = '';
}
