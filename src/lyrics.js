const HOLD = 2.2;
const BAR = 2.2;

export async function createLyrics(box, onInk) {
  let cards = [];
  try {
    cards = (await (await fetch('/lyrics.json')).json()).cards ?? [];
  } catch {
    cards = [];
  }

  const text = document.createElement('p');
  box.append(text);
  let current = -1;
  let shown = 0;

  function fit() {
    const limit = box.clientHeight * 0.84;
    let low = 8;
    let high = box.clientHeight * 0.32;
    while (high - low > 0.5) {
      const mid = (low + high) / 2;
      text.style.fontSize = `${mid}px`;
      if (text.scrollHeight <= limit && text.scrollWidth <= text.clientWidth) low = mid;
      else high = mid;
    }
    text.style.fontSize = `${low}px`;
  }

  function enter(index) {
    current = index;
    shown = 0;
    text.textContent = '';
    box.classList.toggle('dark', index % 2 === 1);
  }

  function pin() {
    const { left, top } = box.getBoundingClientRect();
    Object.assign(box.style, { left: `${left}px`, top: `${top}px`, right: 'auto', bottom: 'auto', transform: 'none' });
  }

  box.addEventListener('pointerdown', (event) => {
    pin();
    const rect = box.getBoundingClientRect();
    if (event.clientX > rect.right - 18 && event.clientY > rect.bottom - 18) return;
    event.preventDefault();
    const dx = event.clientX - rect.left;
    const dy = event.clientY - rect.top;
    const move = (e) => {
      box.style.left = `${Math.min(innerWidth - 40, Math.max(0, e.clientX - dx))}px`;
      box.style.top = `${Math.min(innerHeight - 40, Math.max(0, e.clientY - dy))}px`;
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', () => removeEventListener('pointermove', move), { once: true });
  });

  new ResizeObserver(() => text.textContent && fit()).observe(box);

  return {
    get ready() {
      return cards.length > 0;
    },

    reveal() {
      box.hidden = !this.ready;
    },

    clear() {
      text.textContent = '';
      box.hidden = true;
      current = -1;
    },

    sung(time) {
      return cards.some(({ words }) => time > words[0][0] - BAR && time < words[words.length - 1][0] + BAR);
    },

    update(time) {
      let index = -1;
      for (let i = 0; i < cards.length && cards[i].words[0][0] <= time; i++) index = i;
      if (index < 0) {
        box.classList.add('idle');
        return;
      }
      if (index !== current) enter(index);

      const words = cards[index].words;
      const count = words.filter(([t]) => t <= time).length;
      if (count !== shown) {
        const { ink } = cards[index];
        if (ink && shown <= ink.at && ink.at < count) onInk(ink);
        shown = count;
        text.textContent = words.slice(0, count).map((w) => w[1]).join(' ');
        fit();
      }
      box.classList.toggle('idle', time > words[words.length - 1][0] + HOLD);
    },
  };
}
