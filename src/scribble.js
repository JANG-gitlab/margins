import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const TAU = Math.PI * 2;
const VARIANTS = 4;
const PAD = 22;
const INK = '#f3f1ea';
const boiling = new Map();
const onScreen = new WeakSet();
const watcher = new IntersectionObserver((entries) =>
  entries.forEach(({ target, isIntersecting }) => (isIntersecting ? onScreen.add(target) : onScreen.delete(target))),
);
let frame = 0;

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const seed = () => (Math.random() * 2 ** 32) >>> 0;

export function ellipse(cx, cy, rx, ry, turns = 1, steps = 40) {
  const start = Math.random() * TAU;
  return Array.from({ length: Math.ceil(steps * turns) + 1 }, (_, i) => {
    const a = start + (i / steps) * TAU;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
}

function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function bounds(poly) {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

function area(poly) {
  let sum = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) sum += (poly[j][0] + poly[i][0]) * (poly[j][1] - poly[i][1]);
  return Math.abs(sum / 2);
}

function pointInside(poly, rand, box) {
  for (let k = 0; k < 60; k++) {
    const x = box.x + rand() * box.w;
    const y = box.y + rand() * box.h;
    if (inside(poly, x, y)) return [x, y];
  }
  return [box.x + box.w / 2, box.y + box.h / 2];
}

function smoothNoise(rand, count, every) {
  const keys = Array.from({ length: Math.ceil(count / every) + 2 }, rand);
  return Array.from({ length: count }, (_, i) => {
    const k = i / every;
    const f = (1 - Math.cos((k % 1) * Math.PI)) / 2;
    return keys[Math.floor(k)] * (1 - f) + keys[Math.floor(k) + 1] * f;
  });
}

function resample(line, step) {
  const out = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [x0, y0] = line[i - 1];
    const [x1, y1] = line[i];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}

export function scribbleFill(poly, rand, { radius = 7, density = 1 } = {}) {
  const box = bounds(poly);
  const axis = (box.w >= box.h ? 0 : Math.PI / 2) + (rand() - 0.5) * 0.5;
  const steps = Math.round((area(poly) / (radius * 0.32)) * density);
  let [cx, cy] = pointInside(poly, rand, box);
  let heading = rand() * TAU;
  let phase = rand() * TAU;
  let r = radius;
  let tilt = axis;
  const points = [];
  for (let i = 0; i < steps; i++) {
    heading += (rand() - 0.5) * 0.35;
    let nx = cx + Math.cos(heading) * radius * 0.07;
    let ny = cy + Math.sin(heading) * radius * 0.07;
    if (!inside(poly, nx, ny)) {
      const [tx, ty] = pointInside(poly, rand, box);
      heading = Math.atan2(ty - cy, tx - cx);
      nx = cx;
      ny = cy;
    }
    cx = nx;
    cy = ny;
    phase += 0.26 + rand() * 0.18;
    r += (radius * (0.5 + rand()) - r) * 0.08;
    tilt += (axis + (rand() - 0.5) * 0.6 - tilt) * 0.05;
    const lx = Math.cos(phase) * r * 1.5;
    const ly = Math.sin(phase) * r * 0.42;
    let px = cx + lx * Math.cos(tilt) - ly * Math.sin(tilt);
    let py = cy + lx * Math.sin(tilt) + ly * Math.cos(tilt);
    if (!inside(poly, px, py)) {
      px = cx + (px - cx) * 0.3;
      py = cy + (py - cy) * 0.3;
    }
    points.push([px, py]);
  }
  return points;
}

export function repass(line, rand, { passes = 3, amp = 2.5, overshoot = 6 } = {}) {
  const base = resample(line, 4);
  return Array.from({ length: passes }, () => {
    const nx = smoothNoise(rand, base.length, 18);
    const ny = smoothNoise(rand, base.length, 18);
    const trim = base.length > 16 ? 4 : 0;
    const start = Math.floor(rand() * trim);
    const end = base.length - Math.floor(rand() * trim);
    const pts = base.slice(start, end).map(([x, y], i) => [x + (nx[i + start] - 0.5) * 2 * amp, y + (ny[i + start] - 0.5) * 2 * amp]);
    if (pts.length > 2) {
      const [ax, ay] = pts[pts.length - 2];
      const [bx, by] = pts[pts.length - 1];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const o = overshoot * rand();
      pts.push([bx + ((bx - ax) / len) * o, by + ((by - ay) / len) * o]);
    }
    return pts;
  });
}

let grain = null;
function grainPattern(ctx) {
  if (!grain) {
    grain = document.createElement('canvas');
    grain.width = grain.height = 128;
    const g = grain.getContext('2d');
    const data = g.createImageData(128, 128);
    for (let i = 0; i < data.data.length; i += 4) {
      data.data[i + 3] = Math.random() < 0.22 ? Math.random() * 200 : 0;
    }
    g.putImageData(data, 0, 0);
  }
  return ctx.createPattern(grain, 'repeat');
}

function strokeLine(ctx, pts, rand, width, alpha, limit = pts.length) {
  const n = Math.min(limit, pts.length);
  if (n < 2) return;
  const pressure = smoothNoise(rand, pts.length, 24);
  for (let i = 1; i < n; i += 5) {
    ctx.beginPath();
    ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
    for (let j = i; j < Math.min(i + 5, n); j++) ctx.lineTo(pts[j][0], pts[j][1]);
    ctx.lineWidth = width * (0.5 + pressure[i] * 0.9);
    ctx.globalAlpha = alpha * (0.45 + pressure[i] * 0.55);
    ctx.stroke();
  }
}

export function chalk(ctx, lines, pen = 2.2) {
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const rand = random(3);
  lines.forEach((pts) => strokeLine(ctx, pts, rand, pen, 0.95));
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = grainPattern(ctx);
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.globalCompositeOperation = 'source-over';
}

export function build(shape, rand, style = {}) {
  const { pen = 1.6, radius = 6, density = 1, passes = 3, amp = 2.2, overshoot } = style;
  const strokes = [];
  (shape.fills ?? []).forEach((poly) => strokes.push({ pts: scribbleFill(poly, rand, { radius, density }), width: pen * 0.7, alpha: 0.55 }));
  (shape.lines ?? []).forEach((line) => repass(line, rand, { passes, amp, overshoot }).forEach((pts) => strokes.push({ pts, width: pen, alpha: 0.9 })));
  return strokes;
}

function paint(ctx, strokes, progress = 1) {
  const total = strokes.reduce((n, s) => n + s.pts.length, 0);
  let budget = total * progress;
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const rand = random(7);
  for (const s of strokes) {
    if (budget <= 0) break;
    strokeLine(ctx, s.pts, rand, s.width, s.alpha, budget);
    budget -= s.pts.length;
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = grainPattern(ctx);
  ctx.fillRect(-PAD, -PAD, ctx.canvas.width, ctx.canvas.height);
  ctx.globalCompositeOperation = 'source-over';
}

export function createDrawing(host, makeShape, style = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'scr';
  host.append(canvas);
  watcher.observe(canvas);
  const ctx = canvas.getContext('2d');
  const ratio = Math.min(devicePixelRatio, 2);
  let variants = [];
  let state = { progress: 0 };

  function size() {
    const w = style.w ?? host.offsetWidth;
    const h = style.h ?? host.offsetHeight;
    canvas.width = Math.ceil((w + PAD * 2) * ratio);
    canvas.height = Math.ceil((h + PAD * 2) * ratio);
    Object.assign(canvas.style, { width: `${w + PAD * 2}px`, height: `${h + PAD * 2}px`, left: `${-PAD}px`, top: `${-PAD}px` });
    variants = Array.from({ length: VARIANTS }, () => build(makeShape(w, h), random(seed()), style));
  }

  function draw(strokes, progress) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(ratio, 0, 0, ratio, PAD * ratio, PAD * ratio);
    paint(ctx, strokes, progress);
  }

  const boil = (f) => draw(variants[f % VARIANTS], 1);

  size();

  return {
    canvas,
    resize() {
      size();
      draw(variants[frame % VARIANTS], state.progress);
    },
    show() {
      state.progress = 1;
      draw(variants[0], 1);
      boiling.set(canvas, boil);
    },
    reveal(duration = 1.1) {
      return gsap.to(state, {
        progress: 1,
        duration,
        ease: 'power1.inOut',
        onUpdate: () => draw(variants[0], state.progress),
        onComplete: () => boiling.set(canvas, boil),
      });
    },
    erase(duration = 0.5) {
      boiling.delete(canvas);
      return gsap.to(state, {
        progress: 0,
        duration,
        ease: 'power1.in',
        onUpdate: () => draw(variants[frame % VARIANTS], state.progress),
        onComplete: () => {
          watcher.unobserve(canvas);
          canvas.remove();
        },
      });
    },
  };
}

export function tick() {
  frame += 1;
  boiling.forEach((boil, canvas) => {
    if (!canvas.isConnected) {
      boiling.delete(canvas);
      watcher.unobserve(canvas);
    } else if (onScreen.has(canvas)) boil(frame);
  });
  document.getElementById('boil-noise')?.setAttribute('seed', String((frame % VARIANTS) + 1));
  return frame;
}

const jitter = (n) => (Math.random() - 0.5) * n;

export const DECORATIONS = {
  box: (w, h) => ({ lines: [[[jitter(10), jitter(6)], [w + jitter(10), jitter(6)], [w + jitter(6), h + jitter(10)], [jitter(10), h + jitter(6)], [jitter(6), jitter(12) - 4]]] }),
  underline: (w, h) => ({ lines: [[[-4, h + 4], [w * 0.5, h + 7 + jitter(4)], [w + 6, h + 2]]] }),
  circle: (w, h) => ({ lines: [ellipse(w / 2, h / 2, w / 2 + 12, h / 2 + 8, 1.12)] }),
  strike: (w, h) => ({ lines: [[[-6, h * 0.55], [w + 8, h * 0.45]], [[w + 4, h * 0.62], [-3, h * 0.5]]] }),
  fill: (w, h) => ({ fills: [[[0, 0], [w, 0], [w, h], [0, h]]] }),
};

export function scribble(el) {
  const effort = Number(el.closest('[data-effort]')?.dataset.effort ?? 0);
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  const drawing = createDrawing(el, DECORATIONS[el.dataset.scribble], {
    passes: Math.max(1, 4 - effort),
    amp: 1.8 + effort,
    radius: Math.max(4, el.offsetHeight * 0.22),
    density: el.dataset.scribble === 'fill' ? 4 : 1.6,
  });
  let revealed = false;

  new ResizeObserver(() => revealed && drawing.resize()).observe(el);
  ScrollTrigger.create({
    trigger: el,
    start: 'top 88%',
    once: true,
    onEnter: () => {
      revealed = true;
      if (effort >= 3) drawing.show();
      else drawing.reveal(0.9);
    },
  });
}

function splitWords(el) {
  const words = [];
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const fragment = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          const span = document.createElement('span');
          span.className = 'word';
          span.textContent = part;
          if (part.trim()) words.push(span);
          fragment.append(span);
        });
        child.replaceWith(fragment);
      } else if (child.nodeType === Node.ELEMENT_NODE && !child.classList.contains('scr')) {
        walk(child);
      }
    }
  };
  walk(el);
  return words;
}

export function write(el) {
  const effort = Number(el.closest('[data-effort]')?.dataset.effort ?? 0);
  const words = splitWords(el);
  if (effort >= 3) return;
  gsap.set(words, { clipPath: 'inset(0 100% 0 0)' });
  ScrollTrigger.create({
    trigger: el,
    start: 'top 90%',
    once: true,
    onEnter: () => gsap.to(words, { clipPath: 'inset(0 0% 0 0)', duration: 0.22, ease: 'steps(5)', stagger: 0.045 }),
  });
}
