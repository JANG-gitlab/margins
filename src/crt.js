import { createShader, NOISE } from './gl.js';

const WIDTH = 960;
const HEIGHT = 720;
const COLUMNS = 3;
const ROWS = 3;
const GAP = 10;
const RATIO = 2752 / 1536;

const ROOMS = {
  desk: {
    screen: [[0.414, 0.1988], [0.5613, 0.1966], [0.5617, 0.402], [0.4162, 0.4077]],
    notebook: [0.49, 0.85],
  },
  tv: {
    screen: [[0.4873, 0.2398], [0.8196, 0.2439], [0.8141, 0.6627], [0.4873, 0.6668]],
  },
};

const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform sampler2D map;
uniform float time, flash, power;
${NOISE}

void main() {
  vec2 c = vec2(uv.x, 1. - uv.y) * 2. - 1.;
  vec2 q = abs(c) - vec2(.86);
  float edge = -(length(max(q, 0.)) - .14);
  float glass = smoothstep(.0, .015, edge);
  c *= 1. + dot(c, c) * .035;
  vec2 u = c * .5 + .5;

  float line = floor(u.y * 240.);
  float tracking = step(.965, noise(vec2(line * .09, floor(time * 6.))));
  u.x += (noise(vec2(line * .3, time * 9.)) - .5) * .004 + tracking * .03;
  u.x += flash * (noise(vec2(line, floor(time * 30.))) - .5) * .25;

  float ca = .0035 + flash * .02;
  vec3 col = vec3(texture2D(map, u + vec2(ca, 0.)).r, texture2D(map, u).g, texture2D(map, u - vec2(ca, 0.)).b);
  vec3 glow = (texture2D(map, u + vec2(.006, 0.)).rgb + texture2D(map, u - vec2(.006, 0.)).rgb
    + texture2D(map, u + vec2(0., .008)).rgb + texture2D(map, u - vec2(0., .008)).rgb) * .25;
  col += glow * .22;
  col = mix(vec3(dot(col, vec3(.299, .587, .114))), col, .7);
  col = (col * 1.35 - .5) * 1.1 + .5;
  col *= .8 + .2 * sin(u.y * ${HEIGHT}. * 3.14159);

  float grain = noise(u * vec2(480., 360.) + floor(time * 30.) * 7.3);
  col += (grain - .5) * .12 + flash * grain * .85;
  col *= (1. - dot(c, c) * .3) * (1.06 + .04 * sin(time * 55.));

  vec3 idle = vec3(.62, .74, .82) * (.85 + grain * .2) * (1. - dot(c, c) * .35);
  col = mix(idle, col, power);
  col *= smoothstep(.0, .09, edge);
  gl_FragColor = vec4(col, glass);
}
`;

function solve(a, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let max = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(a[k][i]) > Math.abs(a[max][i])) max = k;
    [a[i], a[max]] = [a[max], a[i]];
    [b[i], b[max]] = [b[max], b[i]];
    for (let k = i + 1; k < n; k++) {
      const f = a[k][i] / a[i][i];
      for (let j = i; j < n; j++) a[k][j] -= f * a[i][j];
      b[k] -= f * b[i];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = b[i];
    for (let j = i + 1; j < n; j++) sum -= a[i][j] * x[j];
    x[i] = sum / a[i][i];
  }
  return x;
}

function quad(w, h, corners) {
  const from = [[0, 0], [w, 0], [w, h], [0, h]];
  const a = [];
  const b = [];
  from.forEach(([x, y], i) => {
    const [u, v] = corners[i];
    a.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    a.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  });
  const [h0, h1, h2, h3, h4, h5, h6, h7] = solve(a, b);
  return `matrix3d(${[h0, h3, 0, h6, h1, h4, 0, h7, 0, 0, 1, 0, h2, h5, 0, 1].join(',')})`;
}

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const center = (corners) => [corners.reduce((s, p) => s + p[0], 0) / 4, corners.reduce((s, p) => s + p[1], 0) / 4];

export function createCRT(section, items) {
  const sticky = section.querySelector('.sticky');
  const stages = { desk: section.querySelector('[data-room="desk"]'), tv: section.querySelector('[data-room="tv"]') };
  section.querySelectorAll('img').forEach((img) => img.decode().catch(() => {}));
  const canvas = document.createElement('canvas');
  canvas.className = 'screen';
  const shader = createShader(canvas, FRAGMENT, { alpha: true, premultipliedAlpha: false });
  shader.resize(800, 600);

  const painter = document.createElement('canvas');
  painter.width = WIDTH;
  painter.height = HEIGHT;
  const ctx = painter.getContext('2d');
  shader.texture('map', painter);

  const sources = items.map((item, i) => {
    if (item.type === 'video') {
      const el = document.createElement('video');
      Object.assign(el, { src: item.src, muted: true, loop: true, playsInline: true, preload: 'auto' });
      return { el, caption: item.caption, video: true };
    }
    const el = new Image();
    el.src = item.src;
    return { el, caption: item.caption ?? `archive ${i + 1}` };
  });

  let room = null;
  let hover = -1;
  let selected = -1;
  let visible = false;
  let flash = 0;
  let power = 0;
  let lastPaint = 0;
  let lastNow = 0;
  let eased = 0;

  function cellRect(index) {
    const cw = (WIDTH - GAP * (COLUMNS + 1)) / COLUMNS;
    const ch = (HEIGHT - GAP * (ROWS + 1)) / ROWS;
    return { x: GAP + (index % COLUMNS) * (cw + GAP), y: GAP + Math.floor(index / COLUMNS) * (ch + GAP), w: cw, h: ch };
  }

  function drawCover(source, x, y, w, h) {
    const sw = source.videoWidth || source.naturalWidth;
    const sh = source.videoHeight || source.naturalHeight;
    if (!sw || !sh) return;
    const scale = Math.max(w / sw, h / sh);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(source, x + (w - sw * scale) / 2, y + (h - sh * scale) / 2, sw * scale, sh * scale);
    ctx.restore();
  }

  function osd(text, x, y, align = 'left', size = 26) {
    ctx.font = `bold ${size}px "Courier New", monospace`;
    ctx.textAlign = align;
    ctx.fillStyle = '#000';
    ctx.fillText(text, x + 2, y + 2);
    ctx.fillStyle = '#eceae2';
    ctx.fillText(text, x, y);
  }

  function timecode(source, time) {
    const t = source.video ? source.el.currentTime : time;
    return `${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(Math.floor(t) % 60).padStart(2, '0')}`;
  }

  function roughRect(rect) {
    ctx.strokeStyle = '#f1f0ea';
    ctx.lineWidth = 4;
    for (let pass = 0; pass < 3; pass++) {
      const j = () => (Math.random() - 0.5) * 9;
      ctx.beginPath();
      ctx.moveTo(rect.x + j(), rect.y + j());
      ctx.lineTo(rect.x + rect.w + j(), rect.y + j());
      ctx.lineTo(rect.x + rect.w + j(), rect.y + rect.h + j());
      ctx.lineTo(rect.x + j(), rect.y + rect.h + j());
      ctx.closePath();
      ctx.stroke();
    }
  }

  function paint(time) {
    ctx.fillStyle = '#05060a';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    if (selected >= 0) {
      const source = sources[selected % sources.length];
      drawCover(source.el, 0, 0, WIDTH, HEIGHT);
      osd('PLAY >', 40, 60);
      osd(`CH ${String(selected + 1).padStart(2, '0')}`, WIDTH - 40, 60, 'right');
      osd(source.caption, 40, HEIGHT - 44);
      osd(timecode(source, time), WIDTH - 40, HEIGHT - 44, 'right');
      return;
    }
    for (let i = 0; i < COLUMNS * ROWS; i++) {
      const rect = cellRect(i);
      const source = sources[i % sources.length];
      drawCover(source.el, rect.x, rect.y, rect.w, rect.h);
      if (i !== hover) {
        ctx.fillStyle = 'rgba(10,20,60,.25)';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      }
      osd(`CH${i + 1} ${timecode(source, time)}`, rect.x + 10, rect.y + rect.h - 12, 'left', 18);
    }
    if (hover >= 0) roughRect(cellRect(hover));
  }

  function layout() {
    const vw = sticky.clientWidth;
    const vh = sticky.clientHeight;
    const w = Math.max(vw, vh * RATIO);
    const h = w / RATIO;
    Object.values(stages).forEach((stage) => Object.assign(stage.style, { width: `${w}px`, height: `${h}px` }));
    if (!room) return;
    const corners = ROOMS[room].screen;
    const [cx, cy] = center(corners);
    const grown = corners.map(([u, v]) => [(cx + (u - cx) * 1.035) * w, (cy + (v - cy) * 1.04) * h]);
    canvas.style.transform = quad(canvas.width, canvas.height, grown);
  }

  function place(name) {
    if (room === name) return;
    room = name;
    flash = 1;
    stages[name].append(canvas);
    stages.desk.hidden = name !== 'desk';
    stages.tv.hidden = name !== 'tv';
    canvas.classList.toggle('live', name === 'tv');
    layout();
  }

  function camera(stage, focus, zoom) {
    const vw = sticky.clientWidth;
    const vh = sticky.clientHeight;
    const w = stage.clientWidth * zoom;
    const h = stage.clientHeight * zoom;
    const x = Math.min(0, Math.max(vw - w, vw / 2 - focus[0] * w));
    const y = Math.min(0, Math.max(vh - h, vh / 2 - focus[1] * h));
    stage.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
  }

  function direct(progress) {
    const tv = center(ROOMS.desk.screen);
    if (progress < 0.6) {
      place('desk');
      const pull = ease(clamp(progress / 0.28));
      const dive = ease(clamp((progress - 0.32) / 0.28));
      const book = ROOMS.desk.notebook;
      const focus = dive > 0 ? tv : [lerp(book[0], tv[0], pull), lerp(book[1], tv[1], pull)];
      camera(stages.desk, focus, dive > 0 ? lerp(1, 5.2, dive) : lerp(2.6, 1, pull));
      const sharp = ease(clamp((pull - 0.2) / 0.6));
      stages.desk.style.setProperty('--rack', sharp.toFixed(3));
      power = clamp((progress - 0.45) / 0.12);
    } else {
      place('tv');
      camera(stages.tv, center(ROOMS.tv.screen), lerp(2.3, 1.6, ease(clamp((progress - 0.6) / 0.3))));
      power = 1;
    }
  }

  canvas.addEventListener('pointermove', (event) => {
    if (room !== 'tv' || selected >= 0) {
      hover = -1;
      return;
    }
    const col = Math.min(COLUMNS - 1, Math.floor((event.offsetX / canvas.clientWidth) * COLUMNS));
    const row = Math.min(ROWS - 1, Math.floor((event.offsetY / canvas.clientHeight) * ROWS));
    hover = row * COLUMNS + col;
  });
  canvas.addEventListener('pointerleave', () => {
    hover = -1;
  });
  canvas.addEventListener('click', () => {
    if (room !== 'tv') return;
    selected = selected >= 0 ? -1 : hover;
    flash = 1;
  });

  addEventListener('resize', layout);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sources.forEach(({ el, video }) => video && (visible ? el.play().catch(() => {}) : el.pause()));
  }).observe(section);

  place('desk');
  direct(0);

  return {
    get visible() {
      return visible;
    },
    update(now, progress) {
      const t = now / 1000;
      const dt = Math.min(100, now - lastNow);
      flash *= Math.exp(-dt / 150);
      lastNow = now;
      eased += (progress - eased) * (1 - Math.exp(-dt / 140));
      direct(eased);
      if (now - lastPaint > 33) {
        lastPaint = now;
        paint(t);
        shader.update('map', painter);
      }
      shader.set('time', t);
      shader.set('flash', flash);
      shader.set('power', power);
      shader.draw();
    },
  };
}
