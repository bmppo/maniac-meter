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

// Места для котов. Над шкалой — главные (палец закрывает низ экрана), под шкалой — остальные.
export const TOP_SLOTS = ['hero', 'tl', 'tr'];
export const BOTTOM_SLOTS = ['bl', 'bc', 'br'];

// Места меняют котов не одновременно, а со сдвигом в пару процентов: экран не мигает целиком.
const SLOT_SHIFT = { hero: 0, tl: -2, tr: 2, bl: -1, bc: 1, br: 3 };

// Появления котов: кот id (файл cats/<id>.webp) сидит на месте slot, пока шкала между from и to.
// kind: card — фото в рамке, cut — вырезанный стикер. Один кот может появляться несколько раз.
// Каждое место должно быть занято на всей шкале: отрезки одного места идут встык от 0 до 100.
const place = (slot, kind, id, from, to) => ({ id, slot, kind, from, to });
export const PLACEMENTS = [
  // над шкалой, по центру — главный кот экрана
  place('hero', 'card', 'knife', 0, 10),
  place('hero', 'card', 'helmet', 10, 30),
  place('hero', 'card', 'sideeye', 30, 50),
  place('hero', 'card', 'coffee', 50, 70),
  place('hero', 'card', 'approved', 70, 90),
  place('hero', 'cut', 'rose', 90, 100),
  // над шкалой, левый угол
  place('tl', 'card', 'horror', 0, 10),
  place('tl', 'cut', 'punch', 10, 30),
  place('tl', 'card', 'nihao', 30, 70),
  place('tl', 'cut', 'sixseven', 70, 100),
  // над шкалой, правый угол
  place('tr', 'card', 'larry', 0, 10),
  place('tr', 'card', 'angrywhite', 10, 30),
  place('tr', 'card', 'loading', 30, 70),
  place('tr', 'cut', 'dance', 70, 100),
  // под шкалой
  place('bl', 'card', 'stare', 0, 10),
  place('bl', 'card', 'blackhand', 10, 50),
  place('bl', 'card', 'abs', 50, 100),
  place('bc', 'card', 'wet', 0, 10),
  place('bc', 'card', 'shocked', 10, 30),
  place('bc', 'card', 'alien', 30, 70),
  place('bc', 'card', 'coffee', 70, 90),
  place('bc', 'card', 'approved', 90, 100),
  place('br', 'card', 'bugeyes', 0, 30),
  place('br', 'card', 'fluffy', 30, 90),
  place('br', 'card', 'coffee', 90, 100),
];

// Насколько виден кот на данном проценте: 1 внутри своего отрезка, плавная смена на границе.
// На самой границе уходящий и приходящий видны наполовину; края шкалы (0 и 100) — без затухания.
export function placementOpacity(value, placement) {
  const p = clampPercent(value);
  const shift = SLOT_SHIFT[placement.slot] ?? 0;
  const fadeIn = placement.from <= 0 ? 1 : clamp01((p - (placement.from + shift)) / 2 + 0.5);
  const fadeOut = placement.to >= 100 ? 1 : clamp01((placement.to + shift - p) / 2 + 0.5);
  return Math.min(fadeIn, fadeOut);
}

// Финал: когда шкалу довели до 100%, картинка cats/<id>.webp на весь экран на пару секунд.
export const FINALE = { id: 'sniff', durationMs: 2600 };

// prev — прошлое значение шкалы (null при открытии страницы), next — новое.
export function shouldShowFinale(prev, next) {
  if (prev === null || prev === undefined) return false;
  return clampPercent(prev) < 100 && clampPercent(next) === 100;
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
