import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { joinLaundry, parseRates } from '../scripts/build-data.mjs';
import { buildIndex, findModel } from '../src/lib/match.js';
import { STATE_NAMES } from '../src/lib/states.js';
import { real } from './helpers.js';

test('the shipped model list covers every category with sane numbers', () => {
  const { rows, categories } = real.models;
  assert.ok(rows.length > 5000, `${rows.length} rows`);
  for (const category of Object.keys(categories)) assert.ok(rows.some((r) => r[0] === category), category);
  for (const row of rows) {
    assert.ok(row[5] > 0 && row[5] < 20000, `${row[3]}: ${row[5]} kWh`);
    assert.ok(categories[row[0]].groups[row[1]] !== undefined, row[3]);
  }
});

test('almost every certified model can be found by its own number', () => {
  const index = buildIndex(real.models);
  const plain = real.models.rows.filter((r) => /^[A-Z0-9-]{6,}$/.test(r[3]) && /\d/.test(r[3]) && r[3].replace(/\D/g, '').length >= (/[A-Z]/.test(r[3]) ? 1 : 7));
  const missed = plain.filter((r) => !findModel(index, r[3].replace(/-/g, '')).length);
  assert.ok(missed.length / plain.length < 0.01, `${missed.length} of ${plain.length} missed`);
});

test('the shipped rates have every state', () => {
  const { states, us, period } = real.rates;
  assert.deepEqual(Object.keys(states).sort(), Object.keys(STATE_NAMES).sort());
  assert.ok(us > 5 && us < 60);
  assert.match(period, /^[A-Z][a-z]+ \d{4}$/);
});

test('the EIA table parser reads state rows and the US total', () => {
  const rows = Object.entries(STATE_NAMES)
    .map(([, name], i) => `<tr><td>${name}</td><td>${(15 + i / 10).toFixed(2)}</td><td>14.00</td></tr>`)
    .join('');
  const html = `<table><tr><th>by State, Year-to-Date through August 2026 and 2025</th></tr>${rows}<tr><td>U.S. Total</td><td>18.19</td></tr></table>`;
  const parsed = parseRates(html);
  assert.equal(parsed.period, 'August 2026');
  assert.equal(parsed.us, 18.19);
  assert.equal(parsed.states.AL, 15);
  assert.equal(Object.keys(parsed.states).length, 51);
});

test('a stacked washer and dryer under one model number become one row', () => {
  const groups = ['Front Load', 'Washer-Dryer Combo'];
  const rows = [
    ['washer', 0, 'LG', 'WKEX200H*A', '', 105, 4.5, 1, 0],
    ['washer', 1, 'LG', 'WM6998H*A', '', 479, 5, 2, 0],
    ['washer', 0, 'LG', 'WKGX201H*A', '', 105, 4.5, 3, 0],
    ['washer', 0, 'LG', 'WM4000H*A', '', 120, 4.5, 4, 0],
    ['dryer', 0, 'LG', 'WKEX200H*A', '', 607, 7.4, 5, 0],
    ['dryer', 0, 'LG', 'WM6998H*A', '', 380, 5, 6, 0],
    ['dryer', 0, 'LG', 'DLEX4000*', '', 607, 7.4, 7, 0],
  ];
  const joined = joinLaundry(rows, groups, new Set(['LG|WKGX201H*A']));
  assert.deepEqual(
    joined.map((r) => [r[0], r[3], r[5]]),
    [
      ['washer', 'WKEX200H*A', 712],
      ['washer', 'WM6998H*A', 479],
      ['washer', 'WM4000H*A', 120],
      ['dryer', 'DLEX4000*', 607],
    ],
  );
  assert.deepEqual(joined.slice(0, 3).map((r) => groups[r[1]]), ['Laundry Center', 'Washer-Dryer Combo', 'Front Load']);
});

test('the data script only runs its downloads when called directly', () => {
  const source = readFileSync(new URL('../scripts/build-data.mjs', import.meta.url), 'utf8');
  assert.match(source, /if \(process\.argv\[1\] === fileURLToPath\(import\.meta\.url\)\)/);
});
