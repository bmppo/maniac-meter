import {
  FINALE,
  PLACEMENTS,
  STORAGE_KEY,
  TOP_SLOTS,
  clampPercent,
  initialPercent,
  verdict,
  background,
  textColor,
  placementOpacity,
  shouldShowFinale,
} from './scale.js?v=3';

const root = document.documentElement;
const meter = document.getElementById('meter');
const percentEl = document.getElementById('percent');
const verdictEl = document.getElementById('verdict');
const finaleEl = document.getElementById('finale');
const zones = {
  top: document.getElementById('zone-top'),
  bottom: document.getElementById('zone-bottom'),
};
const themeMeta = document.querySelector('meta[name="theme-color"]');

// Характер анимации по месту на шкале: злые подрагивают, средние покачиваются, милые подпрыгивают.
const moodOf = (placement) => (placement.from < 30 ? 'evil' : placement.from < 70 ? 'mid' : 'cute');

// Коты собираются из списка PLACEMENTS: место, вид и характер задаются классами.
const cats = PLACEMENTS.map((placement, i) => {
  const el = document.createElement('div');
  el.className = `cat ${moodOf(placement)} ${placement.kind} slot-${placement.slot}`;
  el.style.setProperty('--d', `${-((i * 0.7) % 3).toFixed(1)}s`);
  const img = document.createElement('img');
  img.src = `cats/${placement.id}.webp`;
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  el.append(img);
  zones[TOP_SLOTS.includes(placement.slot) ? 'top' : 'bottom'].append(el);
  return { placement, el };
});

// Финальная картинка грузится заранее, чтобы на 100% появиться сразу.
const finaleImg = finaleEl.querySelector('img');
finaleImg.src = `cats/${FINALE.id}.webp`;
finaleEl.style.setProperty('--finale-ms', `${FINALE.durationMs}ms`);

let finaleTimer = 0;
function hideFinale() {
  clearTimeout(finaleTimer);
  finaleEl.classList.remove('show');
}
function showFinale() {
  hideFinale();
  void finaleEl.offsetWidth; // перезапуск анимации
  finaleEl.classList.add('show');
  finaleTimer = setTimeout(hideFinale, FINALE.durationMs);
}
finaleEl.addEventListener('click', hideFinale);

let current = null;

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
    cat.el.style.setProperty('--o', placementOpacity(p, cat.placement).toFixed(3));
  }

  if (shouldShowFinale(current, p)) showFinale();
  else if (p < 100) hideFinale();
  current = p;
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
