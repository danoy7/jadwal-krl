import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchName, prefixDist } from '../src/js/core/cocok.js';

const names = Object.values(
  JSON.parse(readFileSync(new URL('../src/data/jadwal.json', import.meta.url))).stations ?? {},
).map((s) => (typeof s === 'string' ? s : (s.name ?? s[0])));

test('matchName: nama tepat, tanpa spasi, dan sebagian', () => {
  assert.equal(matchName('tanahabang', 'Tanah Abang'), 0);
  assert.equal(matchName('abang', 'Tanah Abang'), 0);
  assert.equal(matchName('', 'Bogor'), 0);
  assert.equal(matchName('stasiun bogor', 'Bogor'), 0);
});

test('matchName: singkatan umum', () => {
  assert.equal(matchName('jkt kota', 'Jakarta Kota'), 0);
  assert.equal(matchName('tj priok', 'Tanjung Priok'), 0);
  assert.equal(matchName('ps senen', 'Pasar Senen'), 0);
});

test('matchName: salah ketik ringan diterima, yang jauh ditolak', () => {
  assert.equal(matchName('mangarai', 'Manggarai'), 1);
  assert.equal(matchName('bogro', 'Bogor'), 1); // huruf tertukar
  assert.equal(matchName('rangkasbitug', 'Rangkasbitung'), 1);
  assert.equal(matchName('bgx', 'Bogor'), Infinity); // terlalu pendek untuk ditebak
  assert.equal(matchName('surabaya', 'Bogor'), Infinity);
  assert.equal(matchName('???', 'Bogor'), 0); // tanpa huruf = tanpa saringan
  assert.equal(prefixDist('', 'abc'), 0);
});

test('matchName: tebakan tetap sedikit untuk seluruh stasiun', () => {
  for (const q of ['mangarai', 'sudriman', 'bekassi', 'depkok'])
    assert.ok(names.filter((n) => matchName(q, n) < Infinity).length <= 6, q);
});
