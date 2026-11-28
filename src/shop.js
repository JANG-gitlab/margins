import { PIECES, COLORWAYS, PHOTOS, byId, price } from './pieces.js';
import { drawGarment } from './garments.js';
import { createDrawing, ellipse, random } from './scribble.js';
import { artwork } from './doodles.js';

const STORE = 'margins-bag';
const $ = (selector, scope = document) => scope.querySelector(selector);

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  });
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
}

function swatch(colorway) {
  const { garment, print } = COLORWAYS[colorway];
  return el('span', { class: `swatch ${print}`, style: `--garment:${garment}`, 'aria-hidden': 'true' });
}

const LETTER_L = (() => {
  const rand = random(7);
  const j = () => (rand() - 0.5) * 0.08;
  return Array.from({ length: 6 }, () => [[0.12 + j(), j()], [0.08 + j(), 0.5 + j()], [0.12 + j(), 0.96 + j()], [0.5 + j(), 0.94 + j()], [0.95 + j(), 0.92 + j()]]);
})();

function pin(host, frame, image, [fx, fy, fw, fh]) {
  const fit = getComputedStyle(image).objectFit;
  const k = fit === 'cover' ? Math.max : fit === 'contain' ? Math.min : () => 1;
  const ratio = image.naturalWidth / image.naturalHeight / (frame.clientWidth / frame.clientHeight);
  const w = k(1, ratio);
  const h = k(1, 1 / ratio);
  Object.assign(host.style, {
    left: `${((1 - w) / 2 + fx * w) * 100}%`,
    top: `${((1 - h) / 2 + fy * h) * 100}%`,
    width: `${fw * w * 100}%`,
    height: `${fh * h * 100}%`,
  });
}

function fitArt(source, w, h, shear = 0) {
  const lines = source.map((line) => line.map(([x, y]) => [x + y * shear, y]));
  const points = lines.flat();
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
  const [spanX, spanY] = [Math.max(...xs) - minX, Math.max(...ys) - minY];
  const scale = Math.min(w / spanX, h / spanY);
  const ox = (w - spanX * scale) / 2;
  const oy = (h - spanY * scale) / 2;
  return lines.map((line) => line.map(([x, y]) => [ox + (x - minX) * scale, oy + (y - minY) * scale]));
}

function faceShape(w, h, square) {
  if (!square) return [ellipse(w / 2, h / 2, w * 0.5, h * 0.5), ellipse(w / 2, h / 2, w * 0.42, h * 0.46)];
  const rand = random(3);
  const j = (n) => (rand() - 0.5) * n;
  const block = () => [[j(w * 0.08), h * 0.1 + j(h * 0.1)], [w + j(w * 0.06), j(h * 0.12)], [w * 0.97 + j(w * 0.06), h + j(h * 0.1)], [j(w * 0.08), h * 0.9 + j(h * 0.12)]];
  return [block(), block()];
}

function scribbleFace(frame, image, face, square) {
  const host = el('span', { class: 'face', 'aria-hidden': 'true' });
  frame.append(host);
  let size = 0;
  const update = () => {
    if (!frame.clientWidth || !image.naturalWidth) return;
    pin(host, frame, image, face);
    if (!host.offsetWidth || Math.abs(host.offsetWidth - size) < 2) return;
    size = host.offsetWidth;
    const w = host.offsetWidth;
    const h = host.offsetHeight;
    host.replaceChildren();
    createDrawing(host, () => ({ fills: faceShape(w, h, square) }), { radius: Math.max(2.5, Math.min(w, h) * 0.12), density: 2.6, pen: 2.2, passes: 1 }).show();
  };
  new ResizeObserver(update).observe(frame);
  image.addEventListener('load', update, { once: true });
}

function photo(piece, className, src = PHOTOS[piece.id]?.worn, label = 'worn') {
  if (!src) return null;
  const frame = el('span', { class: `photo ${className}` });
  const image = el('img', { src, alt: `${piece.name}, ${label}`, loading: 'lazy', decoding: 'async' });
  frame.append(image);
  const meta = PHOTOS[piece.id];
  if (label === 'worn' && meta?.face) scribbleFace(frame, image, meta.face, meta.square);
  return frame;
}

function cutout(piece) {
  const flat = el('span', { class: 'flat' });
  const image = el('img', { src: `/img/cutouts/${piece.id}.webp`, alt: `${piece.name}, ${piece.kind}`, loading: 'lazy', decoding: 'async' });
  flat.append(image);
  const print = PHOTOS[piece.id]?.print;
  if (!print) return { flat };
  const [art, box, tone, shear] = print;
  flat.append(el('img', { class: 'blank', src: `/img/cutouts/${piece.id}-blank.webp`, alt: '', loading: 'lazy', decoding: 'async' }));
  let drawing = null;
  let wanted = false;
  return {
    flat,
    async enter() {
      wanted = true;
      const lines = art === 'L' ? LETTER_L : await artwork(art);
      if (drawing || !wanted) return;
      const host = el('span', { class: `art${tone ? ` ${tone}` : ''}`, 'aria-hidden': 'true' });
      flat.append(host);
      pin(host, flat, image, box);
      const span = Math.min(host.offsetWidth, host.offsetHeight);
      drawing = createDrawing(host, (w, h) => ({ lines: fitArt(lines, w, h, shear) }), {
        pen: tone ? 2.6 : Math.max(0.7, Math.min(1.4, span / 70)),
        passes: tone ? 3 : span < 90 ? 1 : 2,
        amp: Math.min(1.1, span * 0.008),
        overshoot: Math.min(6, span * 0.04),
      });
      drawing.reveal(0.8);
    },
    leave() {
      wanted = false;
      if (!drawing) return;
      const host = drawing.canvas.parentElement;
      drawing.erase(0.35).then(() => host.remove());
      drawing = null;
    },
  };
}

export function createShop() {
  let bag = JSON.parse(localStorage.getItem(STORE) ?? '[]').filter((line) => byId(line.id));
  const fiche = $('#fiche');
  const drawer = $('#bag');
  const toast = $('#toast');

  function save() {
    localStorage.setItem(STORE, JSON.stringify(bag));
    const count = bag.reduce((sum, line) => sum + line.qty, 0);
    document.querySelectorAll('.bag-count').forEach((node) => {
      node.textContent = String(count);
    });
  }

  function add(line) {
    const same = bag.find((item) => item.id === line.id && item.colorway === line.colorway && item.size === line.size);
    if (same) same.qty += 1;
    else bag.push({ ...line, qty: 1 });
    save();
    const piece = byId(line.id);
    $('.what', toast).textContent = `${piece.name}, ${line.colorway}, ${line.size}`;
    toast.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => (toast.hidden = true), 4000);
  }

  function renderCollection() {
    const list = $('#pieces');
    PIECES.forEach((piece) => {
      const { flat, enter, leave } = cutout(piece);
      const card = el(
        'button',
        { type: 'button', class: `piece${piece.featured ? ' featured' : ''}`, onclick: () => openPiece(piece.id) },
        flat,
        el('span', { class: 'code' }, piece.id.toUpperCase()),
        el('span', { class: 'name' }, piece.name),
        el('span', { class: 'meta' }, piece.kind),
        el('span', { class: 'row' }, el('span', { class: 'price' }, price(piece.price)), el('span', { class: 'swatches' }, ...piece.colorways.map(swatch))),
      );
      if (enter) {
        card.addEventListener('pointerenter', enter);
        card.addEventListener('focus', enter);
        card.addEventListener('pointerleave', leave);
        card.addEventListener('blur', leave);
      }
      list.append(el('li', {}, card));
    });
  }

  function guide(piece) {
    const { head, rows } = piece.guide;
    return el(
      'table',
      { class: 'guide' },
      el('caption', {}, 'size guide, cm, measured flat'),
      el('thead', {}, el('tr', {}, ...head.map((cell) => el('th', { scope: 'col' }, cell)))),
      el('tbody', {}, ...rows.map(([size, ...cells]) => el('tr', {}, el('th', { scope: 'row' }, size), ...cells.map((cell) => el('td', {}, String(cell)))))),
    );
  }

  function renderPiece(piece) {
    let colorway = piece.colorways[0];
    let size = piece.sizes.length === 1 ? piece.sizes[0] : null;
    const gallery = el('div', { class: 'gallery' });
    const shots = [
      el('figure', { class: 'wide' }, photo(piece, 'worn'), el('figcaption', {}, 'worn')),
      ...(PHOTOS[piece.id]?.products ?? []).map(([src, label]) => el('figure', {}, photo(piece, 'product', src, label), el('figcaption', {}, label))),
    ];
    const drawViews = () => {
      gallery.replaceChildren(...shots);
      piece.views.forEach((view) => {
        const host = el('div', { class: 'flat' });
        gallery.append(el('figure', {}, host, el('figcaption', {}, view.back ? 'back' : view.garment === 'pants' ? 'pants' : 'front')));
        requestAnimationFrame(() => drawGarment(host, view, colorway, host.clientWidth).then(({ body, ink }) => {
          body.reveal(0.7);
          ink.reveal(1);
        }));
      });
    };

    const status = el('p', { class: 'status', role: 'status' });
    const cta = el('button', { type: 'button', class: 'cta' });
    const refresh = () => {
      cta.disabled = !size;
      cta.textContent = size ? `add to bag, ${price(piece.price)}` : 'pick a size';
    };

    const colorList = el(
      'div',
      { class: 'choices', role: 'radiogroup', 'aria-label': 'colorway' },
      ...piece.colorways.map((name) =>
        el(
          'button',
          {
            type: 'button',
            role: 'radio',
            'aria-checked': String(name === colorway),
            onclick: (event) => {
              colorway = name;
              colorList.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b === event.currentTarget)));
              drawViews();
            },
          },
          swatch(name),
          name,
        ),
      ),
    );

    const sizeList = el(
      'div',
      { class: 'choices sizes', role: 'radiogroup', 'aria-label': 'size' },
      ...piece.sizes.map((name) =>
        el(
          'button',
          {
            type: 'button',
            role: 'radio',
            'aria-checked': String(name === size),
            onclick: (event) => {
              size = name;
              sizeList.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b === event.currentTarget)));
              status.textContent = '';
              refresh();
            },
          },
          name,
        ),
      ),
    );

    cta.addEventListener('click', () => {
      add({ id: piece.id, colorway, size });
      status.textContent = 'added to your bag';
    });
    refresh();

    const others = piece.with.map(byId);
    const info = el(
      'div',
      { class: 'info' },
      el('p', { class: 'code' }, `${piece.id.toUpperCase()} · UNIQLO and retardead`),
      el('h2', { id: 'fiche-title' }, piece.name),
      el('p', { class: 'meta' }, piece.kind),
      el('p', { class: 'price' }, price(piece.price)),
      el('h3', {}, 'colorway'),
      colorList,
      el('h3', {}, 'size'),
      sizeList,
      cta,
      status,
      el('p', { class: 'story' }, piece.story),
      guide(piece),
      el('h3', {}, 'material and care'),
      el('p', {}, piece.material),
      el('h3', {}, 'worn with'),
      el('ul', { class: 'with' }, ...others.map((other) => el('li', {}, el('button', { type: 'button', onclick: () => openPiece(other.id, true) }, other.name)))),
    );

    $('.sheet', fiche).replaceChildren(el('button', { type: 'button', class: 'close', onclick: () => closePiece(), 'aria-label': 'close' }, 'close'), gallery, info);
    fiche.scrollTop = 0;
    drawViews();
  }

  function openPiece(id, replace = false) {
    const piece = byId(id);
    if (!piece) return;
    const url = `?piece=${id}`;
    if (location.search !== url) history[replace ? 'replaceState' : 'pushState']({ piece: id }, '', url);
    renderPiece(piece);
    if (!fiche.open) fiche.showModal();
  }

  function closePiece() {
    if (new URLSearchParams(location.search).has('piece')) history.back();
    else fiche.close();
  }

  addEventListener('popstate', () => {
    const id = new URLSearchParams(location.search).get('piece');
    if (id) openPiece(id, true);
    else if (fiche.open) fiche.close();
  });
  fiche.addEventListener('cancel', (event) => {
    event.preventDefault();
    closePiece();
  });
  fiche.addEventListener('click', (event) => event.target === fiche && closePiece());

  function renderBag() {
    const list = $('.lines', drawer);
    const total = bag.reduce((sum, line) => sum + byId(line.id).price * line.qty, 0);
    $('.empty', drawer).hidden = bag.length > 0;
    $('.checkout', drawer).hidden = bag.length === 0;
    $('.total', drawer).textContent = price(total);
    list.replaceChildren(
      ...bag.map((line, index) => {
        const piece = byId(line.id);
        const step = (delta) => () => {
          line.qty += delta;
          if (line.qty < 1) bag.splice(index, 1);
          save();
          renderBag();
        };
        return el(
          'li',
          {},
          swatch(line.colorway),
          el('span', { class: 'what' }, el('strong', {}, piece.name), `${line.colorway}, ${line.size}`),
          el(
            'span',
            { class: 'qty' },
            el('button', { type: 'button', onclick: step(-1), 'aria-label': `one less ${piece.name}` }, '−'),
            String(line.qty),
            el('button', { type: 'button', onclick: step(1), 'aria-label': `one more ${piece.name}` }, '+'),
          ),
          el('span', { class: 'line-price' }, price(piece.price * line.qty)),
        );
      }),
    );
  }

  document.querySelectorAll('.open-bag').forEach((button) =>
    button.addEventListener('click', () => {
      toast.hidden = true;
      renderBag();
      drawer.showModal();
    }),
  );
  $('.close', drawer).addEventListener('click', () => drawer.close());
  drawer.addEventListener('click', (event) => event.target === drawer && drawer.close());
  $('.checkout', drawer).addEventListener('click', () => {
    $('.note', drawer).hidden = false;
  });

  function signup() {
    const form = $('#signup');
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const output = $('output', form);
      if (!form.checkValidity()) {
        output.textContent = 'that email does not look right';
        return;
      }
      form.reset();
      output.textContent = 'you are on the list. this is a student demo, the address was not sent anywhere.';
    });
  }

  renderCollection();
  signup();
  save();

  const start = new URLSearchParams(location.search).get('piece');
  return {
    openFromUrl: () => start && openPiece(start, true),
  };
}
