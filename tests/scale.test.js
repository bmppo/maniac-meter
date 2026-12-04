import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  START_PERCENT,
  clampPercent,
  verdict,
  catMix,
  background,
  textColor,
  luminance,
} from '../scale.js';

const ALL = Array.from({ length: 101 }, (_, i) => i);
const HEX = /^#[0-9a-f]{6}$/;

test('старт шкалы — 0%', () => {
  assert.equal(START_PERCENT, 0);
});

test('clampPercent приводит значение к целому 0–100', () => {
  assert.equal(clampPercent(0), 0);
  assert.equal(clampPercent(100), 100);
  assert.equal(clampPercent(42.6), 43);
  assert.equal(clampPercent('37'), 37);
  assert.equal(clampPercent(-5), 0);
  assert.equal(clampPercent(250), 100);
});

test('clampPercent превращает мусор в 0', () => {
  for (const junk of [NaN, undefined, null, '', 'abc', {}, Infinity]) {
    const got = clampPercent(junk);
    assert.ok(got === 0 || got === 100, `${String(junk)} → ${got}`);
    assert.ok(Number.isInteger(got));
  }
  assert.equal(clampPercent('abc'), 0);
  assert.equal(clampPercent(undefined), 0);
});

test('вердикт на краях шкалы', () => {
  assert.match(verdict(0), /точно маньяк/i);
  assert.match(verdict(100), /гульбёкать/i);
  assert.doesNotMatch(verdict(99), /гульбёкать/i);
});

test('вердикт есть для каждого процента и меняется по ходу шкалы', () => {
  const seen = new Set();
  for (const p of ALL) {
    const v = verdict(p);
    assert.equal(typeof v, 'string');
    assert.ok(v.trim().length > 0, `пустой вердикт на ${p}%`);
    seen.add(v);
  }
  assert.ok(seen.size >= 5, `ступеней вердикта: ${seen.size}`);
});

test('злые котята: все на 0%, ни одного на 100%, по ходу только убывают', () => {
  assert.equal(catMix(0).evil, 1);
  assert.equal(catMix(100).evil, 0);
  for (const p of ALL.slice(1)) {
    assert.ok(catMix(p).evil <= catMix(p - 1).evil, `рост на ${p}%`);
  }
});

test('милые котята: ни одного на 0%, все на 100%, по ходу только прибывают', () => {
  assert.equal(catMix(0).cute, 0);
  assert.equal(catMix(100).cute, 1);
  for (const p of ALL.slice(1)) {
    assert.ok(catMix(p).cute >= catMix(p - 1).cute, `спад на ${p}%`);
  }
});

test('доли котят всегда в пределах 0–1', () => {
  for (const p of ALL) {
    const { evil, cute } = catMix(p);
    assert.ok(evil >= 0 && evil <= 1);
    assert.ok(cute >= 0 && cute <= 1);
  }
});

test('фон — два валидных hex-цвета на каждом проценте', () => {
  for (const p of ALL) {
    const bg = background(p);
    assert.match(bg.from, HEX);
    assert.match(bg.to, HEX);
  }
});

test('фон тёмный на 0%, светлый на 100%, яркость не убывает', () => {
  assert.ok(luminance(background(0).from) < 0.08);
  assert.ok(luminance(background(100).from) > 0.6);
  for (const p of ALL.slice(1)) {
    assert.ok(
      luminance(background(p).from) >= luminance(background(p - 1).from) - 1e-9,
      `фон потемнел на ${p}%`,
    );
  }
});

test('фон меняется плавно: соседние проценты почти не отличаются', () => {
  for (const p of ALL.slice(1)) {
    const d = Math.abs(luminance(background(p).from) - luminance(background(p - 1).from));
    assert.ok(d < 0.05, `скачок яркости ${d.toFixed(3)} на ${p}%`);
  }
});

test('текст читается на фоне на всей шкале (контраст ≥ 4.5)', () => {
  for (const p of ALL) {
    const bg = background(p);
    const fg = luminance(textColor(p));
    for (const c of [bg.from, bg.to]) {
      const b = luminance(c);
      const ratio = (Math.max(fg, b) + 0.05) / (Math.min(fg, b) + 0.05);
      assert.ok(ratio >= 4.5, `контраст ${ratio.toFixed(2)} на ${p}%`);
    }
  }
});

// --- Мем-коты (требование 04.12: картинки Herman'а, кот с ножом — главный злой на старте) ---

import { existsSync } from 'node:fs';
import { STICKERS, stickerOpacity } from '../scale.js';

const byId = (id) => STICKERS.find((s) => s.id === id);

test('коты «посередине»: нет на 0% и 100%, все на 50%', () => {
  assert.equal(catMix(0).mid, 0);
  assert.equal(catMix(100).mid, 0);
  assert.equal(catMix(50).mid, 1);
  for (const p of ALL) {
    const { mid } = catMix(p);
    assert.ok(mid >= 0 && mid <= 1);
  }
});

test('у каждого кота свой id, настроение, место и файл картинки', () => {
  const ids = new Set();
  for (const s of STICKERS) {
    assert.ok(!ids.has(s.id), `дубль ${s.id}`);
    ids.add(s.id);
    assert.ok(['evil', 'sus', 'mid', 'cute'].includes(s.mood), `${s.id}: настроение ${s.mood}`);
    assert.ok(['hero', 'tl', 'tr', 'bl', 'bc', 'br'].includes(s.slot), `${s.id}: место ${s.slot}`);
    assert.ok(existsSync(new URL(`../cats/${s.id}.webp`, import.meta.url)), `нет файла cats/${s.id}.webp`);
  }
});

test('кот с ножом — главный злой: первый среди злых и на главном месте', () => {
  const evil = STICKERS.filter((s) => s.mood === 'evil');
  assert.equal(evil[0].id, 'knife');
  assert.equal(byId('knife').slot, 'hero');
});

test('злые, средние и милые коты распределены как решил Herman', () => {
  for (const id of ['knife', 'horror', 'larry']) assert.equal(byId(id).mood, 'evil', id);
  assert.equal(byId('larry').slot, 'br');
  // каска и кулак — не на старте, а в зоне «скорее маньяк» (решение 04.12)
  for (const id of ['helmet', 'punch']) assert.equal(byId(id).mood, 'sus', id);
  assert.equal(byId('horror').slot, 'bl');
  for (const id of ['rose', 'dance', 'sixseven']) assert.equal(byId(id).mood, 'cute', id);
  assert.equal(byId('rose').slot, 'hero');
});

test('на 0% видны все злые и никто другой; на 100% — все милые и никто другой', () => {
  for (const s of STICKERS) {
    assert.equal(stickerOpacity(0, s.id), s.mood === 'evil' ? 1 : 0, `${s.id} на 0%`);
    assert.equal(stickerOpacity(100, s.id), s.mood === 'cute' ? 1 : 0, `${s.id} на 100%`);
  }
});

test('кот с ножом уходит последним из злых, кот с розой приходит последним из милых', () => {
  for (const p of ALL) {
    for (const s of STICKERS) {
      if (s.mood === 'evil') assert.ok(stickerOpacity(p, 'knife') >= stickerOpacity(p, s.id));
      if (s.mood === 'cute') assert.ok(stickerOpacity(p, 'rose') <= stickerOpacity(p, s.id));
    }
  }
});

test('экран никогда не пустой: на любом проценте хотя бы один кот виден хорошо', () => {
  for (const p of ALL) {
    const best = Math.max(...STICKERS.map((s) => stickerOpacity(p, s.id)));
    assert.ok(best >= 0.5, `на ${p}% лучший кот виден на ${best}`);
  }
});

test('два кота не сидят на одном месте одновременно', () => {
  for (const p of ALL) {
    const seen = new Map();
    for (const s of STICKERS) {
      if (stickerOpacity(p, s.id) <= 0.25) continue;
      assert.ok(!seen.has(s.slot), `на ${p}% место ${s.slot} делят ${seen.get(s.slot)} и ${s.id}`);
      seen.set(s.slot, s.id);
    }
  }
});

test('подозрительные коты: нет на 0% и после 50%, все на 25%', () => {
  assert.equal(catMix(0).sus, 0);
  assert.equal(catMix(25).sus, 1);
  for (const p of ALL) {
    const { sus } = catMix(p);
    assert.ok(sus >= 0 && sus <= 1);
    if (p >= 50) assert.equal(sus, 0, `sus на ${p}%`);
  }
});

test('на старте внизу нет каски и кулака', () => {
  assert.equal(stickerOpacity(0, 'helmet'), 0);
  assert.equal(stickerOpacity(0, 'punch'), 0);
  assert.equal(stickerOpacity(0, 'horror'), 1);
  assert.equal(stickerOpacity(0, 'larry'), 1);
});

test('неизвестный кот не виден', () => {
  assert.equal(stickerOpacity(50, 'nope'), 0);
});

// --- Положение шкалы хранит браузер гостя (требование 04.12) ---

import { STORAGE_KEY, initialPercent } from '../scale.js';

test('первый визит: сохранённого значения нет — шкала на 0%', () => {
  assert.equal(initialPercent(null), 0);
  assert.equal(initialPercent(undefined), 0);
  assert.equal(initialPercent(''), 0);
});

test('повторный визит: шкала встаёт туда, где её оставили', () => {
  assert.equal(initialPercent('73'), 73);
  assert.equal(initialPercent('0'), 0);
  assert.equal(initialPercent('100'), 100);
});

test('испорченное сохранённое значение не ломает страницу', () => {
  assert.equal(initialPercent('abc'), 0);
  assert.equal(initialPercent('250'), 100);
  assert.equal(initialPercent('-4'), 0);
  assert.equal(initialPercent('12.6'), 13);
});

test('у сохранённого значения есть постоянный ключ', () => {
  assert.equal(typeof STORAGE_KEY, 'string');
  assert.ok(STORAGE_KEY.length > 0);
});
