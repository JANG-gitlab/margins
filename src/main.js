import '@fontsource/roboto-condensed/400.css';
import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createPaper } from './paper.js';
import { createHero } from './hero.js';
import { createCRT } from './crt.js';
import { createMusic } from './audio.js';
import { createLyrics } from './lyrics.js';
import { scribble, write, tick, createDrawing, ellipse } from './scribble.js';
import { spawn, scrawl, inView, BEAT } from './doodles.js';
import { PROPS } from './props.js';
import { RELEASES } from './tracks.js';
import { createPlayer } from './player.js';
import { createSketch } from './sketch.js';
import { createShop } from './shop.js';

const SPAWN_RATE_BY_EFFORT = [1, 0.8, 0.55, 0.25];
const ZEN_DELAY = 3000;

const $ = (selector) => document.querySelector(selector);
const root = document.documentElement;

function drawPauseIcon(button) {
  const drawing = createDrawing(
    button,
    (w, h) => {
      const k = w / 100;
      const bar = (x) => [[x * k, 28 * h / 100], [(x + 9) * k, 28 * h / 100], [(x + 9) * k, 72 * h / 100], [x * k, 72 * h / 100]];
      return { lines: [ellipse(w / 2, h / 2, w * 0.44, h * 0.44, 1.1)], fills: [bar(34), bar(57)] };
    },
    { radius: 4, density: 2.2, passes: 4, amp: 1.8, pen: 2.2 },
  );
  drawing.show();
}

function listReleases() {
  const list = $('#footer-tracks');
  RELEASES.forEach(({ title, kind, date, play, track }) => {
    const link = document.createElement('a');
    link.href = `https://youtu.be/${play}`;
    link.textContent = `${title} (${kind}, ${date}), listen to ${track}`;
    const entry = document.createElement('li');
    entry.append(link);
    list.append(entry);
  });
}

async function loadArchive() {
  return (await fetch('/archive/manifest.json')).json();
}

async function main() {
  scrollTo(0, 0);
  addEventListener('load', () => scrollTo(0, 0));
  const music = createMusic();
  const state = { mess: 0, effort: 0, live: false, frame: 0 };

  await document.fonts.ready;

  const paper = createPaper($('#paper'));
  const hero = await createHero($('#pochette'));
  const crt = createCRT($('#archive'), await loadArchive());
  const archive = $('#archive');
  const lyrics = await createLyrics($('#paroles'), ({ text, deco, draw, prop }) => {
    if (inView(archive)) return;
    scrawl(text, deco);
    if (!draw) return;
    if (prop && inView($('#hero'))) hero.prop(PROPS[prop], BEAT * 6);
    else spawn(draw, prop);
  });

  const player = createPlayer($('#player'), music);
  drawPauseIcon($('#play'));
  listReleases();
  createShop().openFromUrl();

  document.querySelectorAll('[data-write]:not(.later *)').forEach(write);
  document.querySelectorAll('[data-scribble]:not(.later):not(.later *)').forEach(scribble);

  ScrollTrigger.create({
    trigger: 'main',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      state.mess = self.progress;
      root.style.setProperty('--mess', self.progress.toFixed(3));
    },
  });

  document.querySelectorAll('main > section').forEach((section) => {
    ScrollTrigger.create({
      trigger: section,
      start: 'top 60%',
      end: 'bottom 60%',
      onToggle: (self) => {
        if (self.isActive) state.effort = Number(section.dataset.effort);
      },
    });
  });

  const quiet = () => !inView(archive);

  music.onOnset(() => {
    if (music.state.track !== 'main' && quiet() && Math.random() < SPAWN_RATE_BY_EFFORT[state.effort] * 0.3) spawn();
  });

  let lastBeat = -1;
  function keepTime() {
    const beat = Math.floor(music.time / BEAT);
    root.style.setProperty('--kick', Math.exp(-(music.time % BEAT) / 0.12).toFixed(3));
    if (beat === lastBeat) return;
    lastBeat = beat;
    if (beat % 8 === 0 && quiet() && !lyrics.sung(music.time) && Math.random() < SPAWN_RATE_BY_EFFORT[state.effort]) spawn();
  }


  const paperState = () => ({ frame: state.frame, mess: state.mess, bass: music.state.bass });
  paper.draw(paperState());
  addEventListener('resize', () => paper.draw(paperState()));

  let lastTick = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!state.live) return;

    music.update(now);
    if (now - lastTick >= 100) {
      lastTick = now;
      state.frame = tick();
      root.style.setProperty('--pulse', music.state.bass.toFixed(3));
    }
    const box = crt.visible ? archive.getBoundingClientRect() : null;
    if (!box || box.top > 0 || box.bottom < innerHeight) paper.draw(paperState());
    if (box) crt.update(now, Math.min(1, Math.max(0, -box.top / (box.height - innerHeight))));
    if (music.state.track === 'main') {
      keepTime();
      if (lyrics.ready) lyrics.update(music.time);
    }
    player.update();
  }

  function start() {
    if (state.live) return;
    document.body.classList.replace('locked', 'live');
    music.start();
    lyrics.reveal();
    hero.start();
    state.live = true;

    gsap.to('#play', { autoAlpha: 0, scale: 0.85, duration: 0.35, onComplete: () => $('#play').remove() });
    document.querySelectorAll('.later').forEach((el) => {
      el.hidden = false;
    });
    document.querySelectorAll('.later [data-write]').forEach(write);
    document.querySelectorAll('.later[data-scribble], .later [data-scribble]').forEach(scribble);
    player.start();
    createSketch($('#ink'));
    ScrollTrigger.refresh();

    let idle = 0;
    const wake = () => {
      document.body.classList.remove('zen');
      clearTimeout(idle);
      const since = music.time;
      idle = setTimeout(() => {
        if (music.time > since + 1 && inView($('#hero')) && !document.querySelector('dialog[open]')) document.body.classList.add('zen');
      }, ZEN_DELAY);
    };
    ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart', 'scroll'].forEach((type) => addEventListener(type, wake, { passive: true }));
    wake();
  }

  addEventListener('click', start);
  addEventListener('keydown', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    if (!state.live) {
      event.preventDefault();
      start();
      return;
    }
    const target = event.target instanceof Element ? event.target : document.body;
    if (event.key === ' ' && !target.closest('button, input, textarea, select, [role="slider"], [contenteditable]')) {
      event.preventDefault();
      player.toggle();
    }
  });

  requestAnimationFrame(frame);
}

main();
