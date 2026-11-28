import { gsap } from 'gsap';
import { createDrawing, DECORATIONS } from './scribble.js';
import { PROPS } from './props.js';

export const BEAT = 60 / 110;
const MAX_ALIVE = 6;
const MAX_WORDS = 18;

const SOURCES = {
  chat: '/img/doodles/chat.json',
  rose: '/img/doodles/rose.json',
  mains: '/img/doodles/mains.json',
  perso: '/img/pochette-strokes.json',
};

const RAW = {};
const loading = Object.fromEntries(
  Object.entries(SOURCES).map(([name, url]) => [name, fetch(url).then((res) => res.json()).then((lines) => (RAW[name] = lines))]),
);

export const artwork = async (name) => normalize(await loading[name]).lines;

function normalize(lines, fills = []) {
  const points = [...lines, ...fills].flat();
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
  const [spanX, spanY] = [Math.max(...xs) - minX, Math.max(...ys) - minY];
  const span = Math.max(spanX, spanY);
  const map = (line) => line.map(([x, y]) => [(x - minX + (span - spanX) / 2) / span, (y - minY + (span - spanY) / 2) / span]);
  return { lines: lines.map(map), fills: fills.map(map) };
}

function shapeFor(name, prop) {
  const extra = PROPS[prop] ?? {};
  return normalize([...RAW[name], ...(extra.lines ?? [])], extra.fills);
}

const layer = () => document.getElementById('ink');

export function inView(section) {
  const box = section.getBoundingClientRect();
  return box.top < innerHeight * 0.5 && box.bottom > innerHeight * 0.5;
}

const FREE = new Set(['MAIN', 'SECTION']);
const recent = [];

function isFree(x, y) {
  const el = document.elementFromPoint(x, y);
  if (!el) return false;
  if (FREE.has(el.tagName)) return true;
  if (el.id !== 'pochette') return false;
  const box = el.getBoundingClientRect();
  const u = (x - box.left) / box.width;
  return u < 0.08 || u > 0.76;
}

function overlap(a, b) {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? (w * h) / ((a.right - a.left) * (a.bottom - a.top)) : 0;
}

function spot(width, height, self) {
  const top = layer().getBoundingClientRect().top;
  const taken = [...layer().querySelectorAll('.scrawl, .doodle')].filter((el) => el !== self).map((el) => el.getBoundingClientRect());
  let best = null;
  for (let attempt = 0; attempt < 32; attempt++) {
    const x = innerWidth * 0.02 + Math.random() * Math.max(0, innerWidth * 0.96 - width);
    const y = innerHeight * 0.04 + Math.random() * Math.max(0, innerHeight * 0.88 - height);
    const cx = (x + width / 2) / innerWidth;
    const cy = (y + height / 2) / innerHeight;
    let free = 0;
    for (let i = 0; i <= 2; i++) {
      for (let j = 0; j <= 2; j++) free += isFree(x + (width * i) / 2, y + (height * j) / 2);
    }
    const rect = { left: x, top: y, right: x + width, bottom: y + height };
    const crowd = taken.reduce((sum, other) => sum + overlap(rect, other), 0);
    const spread = Math.min(1, ...recent.map(([rx, ry]) => Math.hypot(cx - rx, cy - ry)));
    const score = free + spread * 6 - crowd * 8;
    if (!best || score > best.score) best = { x, y, cx, cy, score };
  }
  recent.push([best.cx, best.cy]);
  if (recent.length > 8) recent.shift();
  return { x: best.x, y: best.y - top };
}

export function spawn(name = ['chat', 'rose', 'mains'][Math.floor(Math.random() * 3)], prop, life = BEAT * 6) {
  const ink = layer();
  if (!ink || !RAW[name] || ink.querySelectorAll('.doodle').length >= MAX_ALIVE) return;

  const shape = shapeFor(name, prop);
  const size = 140 + Math.random() * 150;
  const { x, y } = spot(size, size);
  const host = document.createElement('div');
  host.className = 'doodle';
  Object.assign(host.style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px`, rotate: `${(Math.random() - 0.5) * 20}deg` });
  ink.append(host);

  const map = (list) => list.map((line) => line.map(([u, v]) => [u * size, v * size]));
  const drawing = createDrawing(host, () => ({ lines: map(shape.lines), fills: map(shape.fills) }), {
    w: size,
    h: size,
    pen: 1.3,
    passes: 2,
    amp: size * 0.006,
    radius: 3,
    density: 2,
  });
  drawing.reveal(BEAT * 2).then(() => {
    setTimeout(() => drawing.erase(BEAT).then(() => host.remove()), life * 1000);
  });
}

export function scrawl(text, decoration) {
  const ink = layer();
  if (!ink) return;
  const words = ink.querySelectorAll('.scrawl');
  if (words.length >= MAX_WORDS) words[0].remove();

  const el = document.createElement('span');
  el.className = 'scrawl';
  el.textContent = text;
  el.style.rotate = `${(Math.random() - 0.5) * 24}deg`;
  el.style.scale = String(0.7 + Math.random() * 0.7);
  ink.append(el);
  const { x, y } = spot(el.offsetWidth, el.offsetHeight, el);
  Object.assign(el.style, { left: `${x}px`, top: `${y}px` });

  gsap.fromTo(el, { clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% 0% -20% 0)', duration: BEAT, ease: `steps(${text.length})`, clearProps: 'clipPath' });
  gsap.to(el, { opacity: 0.4, delay: BEAT * 8, duration: BEAT * 4 });
  if (decoration) {
    createDrawing(el, DECORATIONS[decoration], { passes: 3, amp: 2.4, pen: 1.8 }).reveal(BEAT);
  }
}
