import { chalk } from './scribble.js';

const IGNORE = 'a, button, input, select, label, textarea, dialog, header, #toast, #play, #paroles, #player, #archive, .piece, .raw';
const PEN = 2.4;
const PAD = 8;

export function createSketch(ink) {
  const ratio = Math.min(devicePixelRatio, 2);
  let stroke = null;
  let queued = false;

  function render() {
    queued = false;
    if (!stroke) return;
    const { ctx, points, top } = stroke;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(ratio, 0, 0, ratio, 0, -top * ratio);
    chalk(ctx, [points], PEN);
  }

  const schedule = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(render);
    }
  };

  const local = (event) => {
    const box = ink.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };

  function bake() {
    const { canvas, points, top } = stroke;
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const left = Math.min(...xs) - PAD;
    const y = Math.min(...ys) - PAD;
    const width = Math.max(...xs) + PAD - left;
    const height = Math.max(...ys) + PAD - y;
    const crop = document.createElement('canvas');
    crop.className = 'stroke';
    crop.width = Math.ceil(width * ratio);
    crop.height = Math.ceil(height * ratio);
    crop.getContext('2d').drawImage(canvas, left * ratio, (y - top) * ratio, crop.width, crop.height, 0, 0, crop.width, crop.height);
    Object.assign(crop.style, { left: `${left}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
    canvas.replaceWith(crop);
  }

  addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.pointerType === 'touch' || event.target.closest(IGNORE)) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'stroke';
    canvas.width = Math.round(innerWidth * ratio);
    canvas.height = Math.round(innerHeight * ratio);
    const top = -ink.getBoundingClientRect().top;
    Object.assign(canvas.style, { left: '0px', top: `${top}px`, width: `${innerWidth}px`, height: `${innerHeight}px` });
    ink.append(canvas);
    stroke = { canvas, ctx: canvas.getContext('2d'), points: [local(event)], top };
    document.body.classList.add('drawing');
  });

  addEventListener('pointermove', (event) => {
    if (!stroke) return;
    const [x, y] = stroke.points[stroke.points.length - 1];
    const [px, py] = local(event);
    if (Math.hypot(px - x, py - y) < 2) return;
    stroke.points.push([px, py]);
    schedule();
  });

  addEventListener('pointerup', () => {
    if (!stroke) return;
    render();
    if (stroke.points.length > 1) bake();
    else stroke.canvas.remove();
    stroke = null;
    document.body.classList.remove('drawing');
  });
}
