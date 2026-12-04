import {
  STORAGE_KEY,
  STICKERS,
  clampPercent,
  initialPercent,
  verdict,
  background,
  textColor,
  stickerOpacity,
} from './scale.js';

const root = document.documentElement;
const meter = document.getElementById('meter');
const percentEl = document.getElementById('percent');
const verdictEl = document.getElementById('verdict');
const zones = {
  top: document.getElementById('zone-top'),
  bottom: document.getElementById('zone-bottom'),
};
const TOP_SLOTS = ['hero', 'tl', 'tr'];
const themeMeta = document.querySelector('meta[name="theme-color"]');

// Коты собираются из списка STICKERS: место, настроение и вид задаются классами.
const cats = STICKERS.map((sticker, i) => {
  const el = document.createElement('div');
  el.className = `cat ${sticker.mood} ${sticker.kind} slot-${sticker.slot}`;
  el.style.setProperty('--d', `${-(i * 0.7).toFixed(1)}s`);
  const img = document.createElement('img');
  img.src = `cats/${sticker.id}.webp`;
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  el.append(img);
  zones[TOP_SLOTS.includes(sticker.slot) ? 'top' : 'bottom'].append(el);
  return { id: sticker.id, el };
});

function render(value) {
  const p = clampPercent(value);
  const bg = background(p);

  root.style.setProperty('--bg-from', bg.from);
  root.style.setProperty('--bg-to', bg.to);
  root.style.setProperty('--fg', textColor(p));
  root.style.setProperty('--fill', `${p}%`);
  themeMeta.setAttribute('content', bg.from);

  percentEl.textContent = `${p}%`;
  const text = verdict(p);
  if (verdictEl.textContent !== text) verdictEl.textContent = text;
  meter.setAttribute('aria-valuetext', `${p}%, ${text}`);

  for (const cat of cats) {
    cat.el.style.setProperty('--o', stickerOpacity(p, cat.id).toFixed(3));
  }
}

// localStorage бывает недоступен (приватный режим, запрет в настройках) — тогда просто не запоминаем.
function readSaved() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function save(p) {
  try {
    localStorage.setItem(STORAGE_KEY, String(p));
  } catch {
    // не запомнили — не страшно
  }
}

meter.addEventListener('input', () => {
  document.body.classList.add('touched');
  render(meter.value);
  save(clampPercent(meter.value));
});

const saved = readSaved();
const start = initialPercent(saved);
if (saved !== null) document.body.classList.add('touched');
meter.value = start;
render(start);
