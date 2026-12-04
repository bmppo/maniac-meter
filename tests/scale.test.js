import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  START_PERCENT,
  clampPercent,
  verdict,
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

// --- Мем-коты (требования 04.12) ---
// Главные коты сидят над шкалой (палец закрывает низ), новые — под ней.
// На первом экране (0%) — кот с ножом, кот над человеком и чёрный кот.

import { existsSync, readdirSync } from 'node:fs';
import { PLACEMENTS, TOP_SLOTS, BOTTOM_SLOTS, FINALE, placementOpacity, shouldShowFinale } from '../scale.js';

const SLOTS = [...TOP_SLOTS, ...BOTTOM_SLOTS];
const visible = (p, min = 0.5) => PLACEMENTS.filter((pl) => placementOpacity(p, pl) >= min);
const opacityOf = (p, id) => Math.max(0, ...PLACEMENTS.filter((pl) => pl.id === id).map((pl) => placementOpacity(p, pl)));

test('места: три над шкалой и три под ней', () => {
  assert.deepEqual(TOP_SLOTS, ['hero', 'tl', 'tr']);
  assert.deepEqual(BOTTOM_SLOTS, ['bl', 'bc', 'br']);
});

test('у каждого появления кота есть файл, место и отрезок шкалы', () => {
  for (const pl of PLACEMENTS) {
    assert.ok(existsSync(new URL(`../cats/${pl.id}.webp`, import.meta.url)), `нет файла cats/${pl.id}.webp`);
    assert.ok(SLOTS.includes(pl.slot), `${pl.id}: место ${pl.slot}`);
    assert.ok(Number.isInteger(pl.from) && Number.isInteger(pl.to), `${pl.id}: границы не целые`);
    assert.ok(pl.from >= 0 && pl.to <= 100 && pl.from < pl.to, `${pl.id}: отрезок ${pl.from}–${pl.to}`);
    assert.ok(['card', 'cut'].includes(pl.kind), `${pl.id}: вид ${pl.kind}`);
  }
});

test('все картинки из cats/ используются, кроме финальной', () => {
  const files = readdirSync(new URL('../cats/', import.meta.url)).filter((f) => f.endsWith('.webp')).map((f) => f.replace('.webp', ''));
  const used = new Set(PLACEMENTS.map((pl) => pl.id));
  for (const f of files) {
    if (f === FINALE.id) continue;
    assert.ok(used.has(f), `кот ${f} лежит в cats/, но нигде не показан`);
  }
  assert.ok(!used.has(FINALE.id), 'финальная картинка не должна быть обычным котом');
});

test('первый экран: кот с ножом, кот над человеком и чёрный кот — все над шкалой и видны полностью', () => {
  for (const id of ['knife', 'horror', 'larry']) {
    const pl = PLACEMENTS.find((x) => x.id === id && x.from === 0);
    assert.ok(pl, `${id} не стоит на старте`);
    assert.ok(TOP_SLOTS.includes(pl.slot), `${id} не над шкалой`);
    assert.equal(placementOpacity(0, pl), 1, `${id} на 0%`);
  }
  assert.equal(PLACEMENTS.find((x) => x.id === 'knife' && x.from === 0).slot, 'hero');
});

test('на 0% над шкалой нет никого, кроме трёх маньяческих котов', () => {
  const top = visible(0, 0.01).filter((pl) => TOP_SLOTS.includes(pl.slot)).map((pl) => pl.id).sort();
  assert.deepEqual(top, ['horror', 'knife', 'larry']);
});

test('на 100% главный — котёнок с розой, злых котов нет', () => {
  const hero = visible(100).filter((pl) => pl.slot === 'hero').map((pl) => pl.id);
  assert.deepEqual(hero, ['rose']);
  for (const id of ['knife', 'horror', 'larry', 'stare', 'helmet', 'punch']) {
    assert.equal(opacityOf(100, id), 0, `${id} на 100%`);
  }
});

test('на любом проценте занято каждое из шести мест', () => {
  for (const p of ALL) {
    for (const slot of SLOTS) {
      const here = visible(p).filter((pl) => pl.slot === slot);
      assert.ok(here.length >= 1, `на ${p}% место ${slot} пустое`);
    }
  }
});

test('на одном месте не сидят два хорошо видимых кота', () => {
  for (const p of ALL) {
    for (const slot of SLOTS) {
      const here = PLACEMENTS.filter((pl) => pl.slot === slot && placementOpacity(p, pl) > 0.5);
      assert.ok(here.length <= 1, `на ${p}% место ${slot} делят ${here.map((x) => x.id).join(' и ')}`);
    }
  }
});

test('один и тот же кот не показан в двух местах сразу', () => {
  for (const p of ALL) {
    const ids = visible(p, 0.26).map((pl) => pl.id);
    assert.equal(new Set(ids).size, ids.length, `на ${p}% кот повторяется: ${ids.join(', ')}`);
  }
});

test('видимость кота всегда в пределах 0–1 и вне своего отрезка он не виден', () => {
  for (const p of ALL) {
    for (const pl of PLACEMENTS) {
      const o = placementOpacity(p, pl);
      assert.ok(o >= 0 && o <= 1);
      if (p < pl.from - 6 || p > pl.to + 6) assert.equal(o, 0, `${pl.id} виден на ${p}%`);
    }
  }
});

// --- Финал на 100%: картинка на весь экран на пару секунд ---

test('финальная картинка есть и показывается 2–3 секунды', () => {
  assert.ok(existsSync(new URL(`../cats/${FINALE.id}.webp`, import.meta.url)));
  assert.ok(FINALE.durationMs >= 2000 && FINALE.durationMs <= 3000);
});

test('финал срабатывает, когда шкалу довели до 100%', () => {
  assert.equal(shouldShowFinale(99, 100), true);
  assert.equal(shouldShowFinale(40, 100), true);
});

test('финал не повторяется, пока шкала стоит на 100%, и не срабатывает ниже', () => {
  assert.equal(shouldShowFinale(100, 100), false);
  assert.equal(shouldShowFinale(98, 99), false);
  assert.equal(shouldShowFinale(100, 99), false);
});

test('финал не срабатывает сам при открытии страницы с сохранёнными 100%', () => {
  assert.equal(shouldShowFinale(null, 100), false);
  assert.equal(shouldShowFinale(undefined, 100), false);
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
