import { gsap } from 'gsap';
import { createDrawing, ellipse } from './scribble.js';
import { BEAT } from './doodles.js';

const EYES = [
  [0.292, 0.39],
  [0.508, 0.386],
];

const STATES = {
  poster: null,
  center: [0, 0],
  left: [-1, 0.1],
  right: [1, -0.05],
  closed: 'closed',
};

function eyeLines(state, w, h) {
  if (!state) return { lines: [], fills: [] };
  if (state === 'closed') {
    return {
      lines: EYES.map(([x, y]) => [[(x - 0.042) * w, (y + 0.006) * h], [x * w, (y + 0.014) * h], [(x + 0.042) * w, (y + 0.004) * h]]),
      fills: [],
    };
  }
  const [gx, gy] = state;
  return {
    lines: [],
    fills: EYES.map(([x, y]) => ellipse((x + gx * 0.02) * w, (y + 0.01 + gy * 0.012) * h, 0.012 * w, 0.014 * h)),
  };
}

export async function createHero(host) {
  const strokes = await (await fetch('/img/pochette-strokes.json')).json();
  let state = STATES.poster;

  const pen = Math.max(1.1, host.offsetWidth / 320);
  const body = createDrawing(host, (w, h) => ({ lines: strokes.map((line) => line.map(([u, v]) => [u * w, v * h])) }), { passes: 4, amp: 2.6, pen });
  const eyes = createDrawing(host, (w, h) => eyeLines(state, w, h), { passes: 3, amp: 1.7, pen, radius: 3, density: 2.4 });
  body.show();
  eyes.show();

  const set = (name) => () => {
    state = STATES[name];
    eyes.resize();
  };

  function loop() {
    gsap.timeline({ repeat: -1 })
      .call(set('center'), [], 0.6)
      .call(set('left'), [], 2.4)
      .call(set('closed'), [], 3.6)
      .call(set('left'), [], 3.78)
      .call(set('right'), [], 5.2)
      .call(set('center'), [], 6.8)
      .call(set('closed'), [], 8.4)
      .call(set('center'), [], 8.58)
      .call(set('closed'), [], 8.9)
      .call(set('center'), [], 9.06)
      .call(() => {}, [], 11);
  }

  addEventListener('resize', () => {
    body.resize();
    eyes.resize();
  });

  function prop(shape, life) {
    const map = (list) => list?.map((line) => line.map(([u, v]) => [u * host.offsetWidth, v * host.offsetHeight]));
    const drawing = createDrawing(host, () => ({ lines: map(shape.lines), fills: map(shape.fills) }), { passes: 5, amp: host.offsetWidth * 0.006, pen, radius: 4, density: 2 });
    drawing.reveal(BEAT * 2).then(() => setTimeout(() => drawing.erase(BEAT), life * 1000));
  }

  return { start: loop, prop };
}
