import { createDrawing, random } from './scribble.js';
import { artwork } from './doodles.js';

const NECK = [[37, 9], [43, 15], [50, 17], [57, 15], [63, 9]];

const OUTLINES = {
  tee: [[37, 9], [24, 13], [6, 26], [14, 41], [24, 35], [24, 95], [76, 95], [76, 35], [86, 41], [94, 26], [76, 13], [63, 9]],
  oversized: [[36, 9], [20, 13], [2, 30], [10, 46], [21, 40], [20, 97], [80, 97], [79, 40], [90, 46], [98, 30], [80, 13], [64, 9]],
  longsleeve: [[37, 9], [24, 13], [10, 29], [3, 87], [13, 89], [20, 47], [24, 41], [24, 95], [76, 95], [76, 41], [80, 47], [87, 89], [97, 87], [90, 29], [76, 13], [63, 9]],
  hoodie: [[32, 17], [22, 19], [8, 31], [3, 87], [13, 89], [20, 49], [24, 43], [24, 96], [76, 96], [76, 43], [80, 49], [87, 89], [97, 87], [92, 31], [78, 19], [68, 17]],
  pants: [[22, 4], [78, 4], [81, 97], [57, 97], [50, 34], [43, 97], [19, 97]],
  beanie: [[17, 82], [17, 47], [23, 27], [37, 15], [50, 13], [63, 15], [77, 27], [83, 47], [83, 82]],
};

const SPOTS = {
  chest: [33, 24, 34, 38],
  pocket: [58, 24, 11, 11],
  back: [27, 22, 46, 52],
  sleeve: [3, 30, 18, 56],
  badge: [44, 33, 12, 12],
};

const close = (poly) => [...poly, poly[0]];

function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function clip(line, poly) {
  const runs = [];
  let run = [];
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1];
    const [bx, by] = line[i];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
    for (let s = 0; s <= steps; s++) {
      const p = [ax + ((bx - ax) * s) / steps, ay + ((by - ay) * s) / steps];
      if (inside(poly, p[0], p[1])) run.push(p);
      else if (run.length) runs.push(run.splice(0));
    }
  }
  if (run.length > 1) runs.push(run);
  return runs.filter((r) => r.length > 1);
}

function fit(lines, [x, y, w, h]) {
  const size = Math.min(w, h);
  const ox = x + (w - size) / 2;
  const oy = y + (h - size) / 2;
  return lines.map((line) => line.map(([u, v]) => [ox + u * size, oy + v * size]));
}

function wear(lines, rand) {
  return lines.flatMap((line) => {
    const pieces = [];
    let piece = [];
    line.forEach((point) => {
      if (rand() < 0.14) {
        if (piece.length > 1) pieces.push(piece);
        piece = [];
      } else piece.push(point);
    });
    if (piece.length > 1) pieces.push(piece);
    return pieces.filter(() => rand() > 0.22);
  });
}

function plaid(poly) {
  const lines = [];
  const band = (from, to, vertical) => {
    for (let k = 0; k < 4; k++) {
      const at = from + ((to - from) * k) / 3;
      lines.push(...clip(vertical ? [[at, 0], [at, 100]] : [[0, at], [100, at]], poly));
    }
  };
  [8, 30, 52, 74].forEach((x) => band(x, x + 7, true));
  [12, 34, 56, 78].forEach((y) => band(y, y + 7, false));
  return lines;
}

function structure(view) {
  const name = view.oversized ? 'oversized' : view.garment;
  const outline = OUTLINES[name];
  const lines = [close(outline)];
  if (['tee', 'oversized', 'longsleeve'].includes(name)) {
    const neck = view.back ? [[37, 9], [50, 11.5], [63, 9]] : NECK;
    lines.push(neck, neck.map(([x, y]) => [x, y + 2.2]));
    if (view.worn) for (let x = 24; x < 78; x += 4) lines.push([[x, 97], [x + 0.8, 99.5]]);
  }
  if (name === 'hoodie') {
    lines.push(
      [[32, 17], [29, 9], [34, 3], [44, 0.8], [56, 0.8], [66, 3], [71, 9], [68, 17]],
      [[38, 17], [40, 10], [45, 6], [50, 5], [55, 6], [60, 10], [62, 17]],
      [[45, 17], [44, 31]],
      [[55, 17], [56, 31]],
      [[34, 66], [66, 66], [70, 84], [30, 84], [34, 66]],
      [[24, 90], [76, 90]],
      [[42, 9.5], [58, 9.5]],
      [[41, 12.5], [59, 12.5]],
      [[40, 15.5], [60, 15.5]],
    );
  }
  if (name === 'pants') {
    lines.push([[22, 10], [78, 10]], [[47, 10], [46, 18]], [[53, 10], [54, 18]], ...plaid(outline));
  }
  if (name === 'beanie') {
    lines.push([[17, 62], [83, 62]]);
    for (let x = 21; x < 81; x += 5) lines.push([[x, 64], [x, 80]]);
  }
  if (view.at === 'blank') {
    const [x, y, w, h] = SPOTS.chest;
    for (let t = 0; t < 1; t += 0.06) {
      const seg = (a, b) => [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [a[0] + (b[0] - a[0]) * (t + 0.03), a[1] + (b[1] - a[1]) * (t + 0.03)]];
      lines.push(seg([x, y], [x + w, y]), seg([x + w, y], [x + w, y + h]), seg([x + w, y + h], [x, y + h]), seg([x, y + h], [x, y]));
    }
  }
  return { outline, lines };
}

async function print(view, seed) {
  if (view.garment === 'beanie') {
    const rand = random(seed);
    const j = () => (rand() - 0.5) * 1.4;
    return Array.from({ length: 6 }, () => [[47 + j(), 65 + j()], [46.6 + j(), 71 + j()], [47 + j(), 77 + j()], [51 + j(), 76.8 + j()], [56 + j() * 1.5, 76.5 + j()]]);
  }
  if (!view.art) return [];
  const lines = fit(await artwork(view.art), SPOTS[view.at]);
  return view.worn ? wear(lines, random(seed)) : lines;
}

export async function drawGarment(host, view, colorway, size) {
  const { outline, lines } = structure(view);
  const art = await print(view, 11);
  const k = size / 100;
  const scale = (list) => list.map((line) => line.map(([x, y]) => [x * k, y * k]));
  const pen = Math.max(1, size / 260);

  host.replaceChildren();
  host.dataset.colorway = colorway;
  const body = createDrawing(
    host,
    () => ({ lines: scale(lines), fills: colorway === 'bone' ? scale([outline]) : [] }),
    { w: size, h: size, pen, passes: 3, amp: size * 0.007, radius: size * 0.05, density: 0.9 },
  );
  const ink = createDrawing(host, () => ({ lines: scale(art) }), { w: size, h: size, pen: pen * 0.9, passes: view.worn ? 1 : 2, amp: size * 0.003 });
  ink.canvas.classList.add('print');
  return { body, ink };
}
