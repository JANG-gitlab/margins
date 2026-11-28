import { createDrawing, ellipse } from './scribble.js';

const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const ICONS = {
  pause: (w, h) => ({
    fills: [
      [[w * 0.22, h * 0.15], [w * 0.4, h * 0.15], [w * 0.4, h * 0.85], [w * 0.22, h * 0.85]],
      [[w * 0.6, h * 0.15], [w * 0.78, h * 0.15], [w * 0.78, h * 0.85], [w * 0.6, h * 0.85]],
    ],
  }),
  play: (w, h) => ({
    fills: [[[w * 0.22, h * 0.12], [w * 0.86, h * 0.5], [w * 0.22, h * 0.88]]],
    lines: [[[w * 0.22, h * 0.12], [w * 0.86, h * 0.5], [w * 0.22, h * 0.88], [w * 0.22, h * 0.1]]],
  }),
  replay: (w, h) => {
    const arc = Array.from({ length: 30 }, (_, i) => {
      const a = -Math.PI * 0.35 + (i / 29) * Math.PI * 1.7;
      return [w * 0.5 + Math.cos(a) * w * 0.34, h * 0.5 + Math.sin(a) * h * 0.34];
    });
    const [x, y] = arc[0];
    return { lines: [arc, [[x - w * 0.2, y - h * 0.02], [x, y], [x + w * 0.02, y - h * 0.22]]] };
  },
};

const LABELS = { pause: 'Pause', play: 'Play', replay: 'Replay' };

export function createPlayer(root, music) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'ctl';
  const bar = document.createElement('div');
  bar.className = 'bar';
  bar.tabIndex = 0;
  bar.setAttribute('role', 'slider');
  bar.setAttribute('aria-label', 'Song position');
  const fill = document.createElement('div');
  fill.className = 'fill';
  const ink = document.createElement('div');
  ink.className = 'ink';
  fill.append(ink);
  const head = document.createElement('div');
  head.className = 'head';
  bar.append(fill, head);
  const clock = document.createElement('span');
  clock.className = 'time';
  root.append(button, bar, clock);

  let icon = 'pause';
  const iconDrawing = createDrawing(button, (w, h) => ICONS[icon](w, h), { radius: 2.5, density: 2.2, passes: 3, amp: 1.2, pen: 1.8 });
  const line = createDrawing(bar, (w, h) => ({ lines: [[[0, h / 2], [w, h / 2]]] }), { passes: 3, amp: 1.4, pen: 1.4 });
  const knob = createDrawing(head, (w, h) => ({ fills: [ellipse(w / 2, h / 2, w * 0.42, h * 0.42)], lines: [ellipse(w / 2, h / 2, w * 0.45, h * 0.45, 1.1)] }), { radius: 2, density: 2.4, passes: 2, amp: 1, pen: 1.6 });

  let fillDrawing = null;
  const sizeInk = () => {
    ink.style.width = `${bar.clientWidth}px`;
    fillDrawing ??= createDrawing(ink, (w, h) => ({ fills: [[[0, h * 0.3], [w, h * 0.3], [w, h * 0.7], [0, h * 0.7]]] }), { radius: 3, density: 3, pen: 1.4 });
    fillDrawing.resize();
    fillDrawing.show();
  };

  const setIcon = (name) => {
    if (icon === name) return;
    icon = name;
    button.setAttribute('aria-label', LABELS[name]);
    iconDrawing.resize();
  };

  function toggle() {
    if (music.ended) {
      music.seek(0);
      music.toggle();
      setIcon('pause');
      return;
    }
    setIcon(music.toggle() ? 'pause' : 'play');
  }

  const seekAt = (clientX) => {
    const box = bar.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    music.seek(ratio * music.duration);
    if (icon === 'replay') setIcon('play');
  };

  bar.addEventListener('pointerdown', (event) => {
    bar.setPointerCapture(event.pointerId);
    seekAt(event.clientX);
    const move = (e) => seekAt(e.clientX);
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', () => bar.removeEventListener('pointermove', move), { once: true });
  });
  bar.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 5, ArrowLeft: -5 }[event.key];
    if (!step) return;
    event.preventDefault();
    music.seek(Math.min(music.duration, Math.max(0, music.time + step)));
  });

  button.addEventListener('click', toggle);
  addEventListener('resize', () => {
    line.resize();
    sizeInk();
  });

  return {
    toggle,
    start() {
      root.hidden = false;
      button.setAttribute('aria-label', LABELS.pause);
      [iconDrawing, line, knob].forEach((drawing) => {
        drawing.resize();
        drawing.show();
      });
      sizeInk();
    },
    update() {
      const duration = music.duration;
      const current = music.time;
      const ratio = duration ? current / duration : 0;
      fill.style.width = `${ratio * 100}%`;
      head.style.left = `${ratio * 100}%`;
      bar.setAttribute('aria-valuenow', String(Math.round(current)));
      bar.setAttribute('aria-valuemax', String(Math.round(duration)));
      bar.setAttribute('aria-valuetext', `${time(current)} of ${time(duration)}`);
      clock.textContent = `${time(current)} / ${time(duration)}`;
      if (music.ended) setIcon('replay');
    },
  };
}
