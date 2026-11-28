import { readFileSync, writeFileSync } from 'node:fs';

const [input, size, output, threshold = 105, margin = 0.06] = process.argv.slice(2);
const N = Number(size);
const src = readFileSync(input);
const on = new Uint8Array(N * N);
for (let i = 0; i < N * N; i++) on[i] = src[i] > Number(threshold) ? 1 : 0;

const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : on[y * N + x]);

const RULE = Math.round(N * 0.08);
const ruled = [];
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; ) {
    let end = x;
    while (end < N && on[y * N + end]) end++;
    if (end - x >= RULE) {
      for (let i = x; i < end; i++) if (!at(i, y - 3) && !at(i, y + 3)) ruled.push(y * N + i);
    }
    x = end + 1;
  }
}
ruled.forEach((i) => (on[i] = 0));
const ring = (x, y) => [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];

let changed = true;
while (changed) {
  changed = false;
  for (const pass of [0, 1]) {
    const remove = [];
    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        if (!on[y * N + x]) continue;
        const p = ring(x, y);
        const b = p.reduce((s, v) => s + v, 0);
        if (b < 2 || b > 6) continue;
        let a = 0;
        for (let i = 0; i < 8; i++) if (!p[i] && p[(i + 1) % 8]) a++;
        if (a !== 1) continue;
        if (pass === 0 && (p[0] * p[2] * p[4] || p[2] * p[4] * p[6])) continue;
        if (pass === 1 && (p[0] * p[2] * p[6] || p[0] * p[4] * p[6])) continue;
        remove.push(y * N + x);
      }
    }
    remove.forEach((i) => (on[i] = 0));
    if (remove.length) changed = true;
  }
}

const DIRS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const seen = new Uint8Array(N * N);
const degree = (x, y) => DIRS.reduce((s, [dx, dy]) => s + at(x + dx, y + dy), 0);

function walk(x, y) {
  const line = [[x, y]];
  seen[y * N + x] = 1;
  let dir = null;
  for (;;) {
    const options = DIRS.map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([nx, ny]) => at(nx, ny) && !seen[ny * N + nx]);
    if (!options.length) return line;
    const pick = dir
      ? options.reduce((best, o) => (o[2] * dir[0] + o[3] * dir[1] > best[2] * dir[0] + best[3] * dir[1] ? o : best))
      : options[0];
    if (dir && pick[2] * dir[0] + pick[3] * dir[1] < 0) return line;
    dir = [dir ? dir[0] * 0.6 + pick[2] * 0.4 : pick[2], dir ? dir[1] * 0.6 + pick[3] * 0.4 : pick[3]];
    [x, y] = pick;
    seen[y * N + x] = 1;
    line.push([x, y]);
  }
}

function simplify(points, epsilon) {
  if (points.length < 3) return points;
  const [ax, ay] = points[0];
  const [bx, by] = points[points.length - 1];
  const len = Math.hypot(bx - ax, by - ay) || 1;
  let worst = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = Math.abs((by - ay) * points[i][0] - (bx - ax) * points[i][1] + bx * ay - by * ax) / len;
    if (d > worst) [worst, index] = [d, i];
  }
  if (worst <= epsilon) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, index + 1), epsilon).slice(0, -1), ...simplify(points.slice(index), epsilon)];
}

const lines = [];
const starts = [];
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (on[y * N + x]) starts.push([x, y, degree(x, y)]);
starts.sort((a, b) => (a[2] === 1 ? -1 : 0) - (b[2] === 1 ? -1 : 0));
for (const [x, y] of starts) {
  if (seen[y * N + x]) continue;
  const line = walk(x, y);
  const ys = line.map((p) => p[1]);
  const flat = Math.max(...ys) - Math.min(...ys) <= 2;
  if (line.length >= 10 && !flat && x > N * Number(margin)) lines.push(simplify(line, 1.1).map(([px, py]) => [+(px / N).toFixed(4), +(py / N).toFixed(4)]));
}

writeFileSync(output, JSON.stringify(lines));
console.log(lines.length, 'traits,', lines.reduce((s, l) => s + l.length, 0), 'points');
