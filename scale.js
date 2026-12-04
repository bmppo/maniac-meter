// Чистые функции «процент → состояние страницы». DOM здесь не трогаем.

export const START_PERCENT = 0;

// Ключ в localStorage: браузер гостя помнит, где оставили шкалу.
export const STORAGE_KEY = 'maniac-meter:percent';

const VERDICTS = [
  [0, 'Точно маньяк 🔪'],
  [10, 'Скорее всего маньяк 😈'],
  [30, 'Подозрительный тип 🤨'],
  [50, 'Вроде нормальный 🙂'],
  [70, 'Почти не маньяк 😇'],
  [90, 'Не маньяк 💛'],
  [100, 'Не маньяк. Идём гульбёкать 💘'],
];

// Граница яркости фона: темнее — белый текст, светлее — чёрный.
// При 0.179 контраст ≥ 4.5 с обеих сторон.
const TEXT_SWITCH = 0.179;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function clampPercent(value) {
  const n = typeof value === 'string' && value.trim() === '' ? NaN : Number(value);
  if (Number.isNaN(n)) return 0;
  return Math.round(Math.min(100, Math.max(0, n)));
}

// С чего стартует шкала: с сохранённого значения, а если его нет или оно битое — с START_PERCENT.
export function initialPercent(stored) {
  if (stored === null || stored === undefined || String(stored).trim() === '') return START_PERCENT;
  return clampPercent(stored);
}

export function verdict(value) {
  const p = clampPercent(value);
  let text = VERDICTS[0][1];
  for (const [from, label] of VERDICTS) {
    if (p >= from) text = label;
  }
  return text;
}

// evil: 1 на 0% → 0 к 60%. sus: пик на 25%, 0 на 0% и после 50%. mid: пик на 50%, 0 до 20% и после 80%. cute: 0 до 40% → 1 на 100%.
export function catMix(value) {
  const p = clampPercent(value);
  return {
    evil: clamp01(1 - p / 60),
    sus: clamp01(1 - Math.abs(p - 25) / 25),
    mid: clamp01(1 - Math.abs(p - 50) / 30),
    cute: clamp01((p - 40) / 60),
  };
}

// Мем-коты. Файл картинки — cats/<id>.webp. kind: card — фото в рамке, cut — вырезанный стикер.
// Порядок внутри настроения важен: первый злой уходит последним, последний милый приходит последним.
export const STICKERS = [
  { id: 'knife', mood: 'evil', slot: 'hero', kind: 'card', alt: 'Кот с ножом' },
  { id: 'horror', mood: 'evil', slot: 'bl', kind: 'card', alt: 'Кот над испуганным человеком' },
  { id: 'larry', mood: 'evil', slot: 'br', kind: 'card', alt: 'Чёрный кот смотрит сверху' },
  { id: 'helmet', mood: 'sus', slot: 'tr', kind: 'card', alt: 'Кот в каске' },
  { id: 'punch', mood: 'sus', slot: 'tl', kind: 'cut', alt: 'Кот с кулаком' },
  { id: 'shocked', mood: 'mid', slot: 'bc', kind: 'card', alt: 'Кот в шоке' },
  { id: 'nihao', mood: 'mid', slot: 'tl', kind: 'card', alt: 'Кот с бородой' },
  { id: 'sixseven', mood: 'cute', slot: 'br', kind: 'cut', alt: 'Кот разводит лапами' },
  { id: 'dance', mood: 'cute', slot: 'bl', kind: 'cut', alt: 'Танцующий котёнок' },
  { id: 'rose', mood: 'cute', slot: 'hero', kind: 'cut', alt: 'Котёнок с розой' },
];

// Коты одного настроения появляются по одному: i-й виден, когда доля настроения проходит i/n.
export function stickerOpacity(value, id) {
  const sticker = STICKERS.find((s) => s.id === id);
  if (!sticker) return 0;
  const group = STICKERS.filter((s) => s.mood === sticker.mood);
  const share = catMix(value)[sticker.mood];
  return clamp01(share * group.length - group.indexOf(sticker));
}

function hslToRgb(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    hue < 60 ? [c, x, 0]
    : hue < 120 ? [x, c, 0]
    : hue < 180 ? [0, c, x]
    : hue < 240 ? [0, x, c]
    : hue < 300 ? [x, 0, c]
    : [c, 0, x];
  return [r + m, g + m, b + m];
}

function rgbLuminance([r, g, b]) {
  const lin = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

const toHex = (rgb) =>
  '#' + rgb.map((v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0')).join('');

export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return rgbLuminance([(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]);
}

// Подбираем светлоту HSL так, чтобы цвет имел заданную яркость.
function colorWithLuminance(h, s, target) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (rgbLuminance(hslToRgb(h, s, mid)) < target) lo = mid;
    else hi = mid;
  }
  return toHex(hslToRgb(h, s, (lo + hi) / 2));
}

function targetLuminance(p) {
  const t = p / 100;
  return lerp(0.012, 0.8, t ** 1.5);
}

// Два цвета градиента одной яркости: от кроваво-красного (0%) к персиковому (100%).
export function background(value) {
  const p = clampPercent(value);
  const t = p / 100;
  const lum = targetLuminance(p);
  return {
    from: colorWithLuminance(lerp(350, 378, t), lerp(0.8, 0.95, t), lum),
    to: colorWithLuminance(lerp(322, 405, t), lerp(0.7, 0.95, t), lum),
  };
}

export function textColor(value) {
  const bg = background(value);
  const lum = Math.min(luminance(bg.from), luminance(bg.to));
  return lum > TEXT_SWITCH ? '#000000' : '#ffffff';
}
