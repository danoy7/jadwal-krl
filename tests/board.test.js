import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brdData, rowStatus, boardRows, isFullRacket } from '../src/js/core/board.js';
import { parseTrips } from '../src/js/core/trips.js';
import { mn } from '../src/js/core/time.js';

test('rowStatus: Berangkat, Segera (<= 3 menit), hitungan menit, jam', () => {
  assert.deepEqual(rowStatus(1000, 1000), ['go', 'Berangkat']);
  assert.deepEqual(rowStatus(1000, 1000.9), ['go', 'Berangkat']);
  assert.deepEqual(rowStatus(1003, 1000), ['sg', 'Segera']);
  assert.deepEqual(rowStatus(1003.5, 1000), ['', '4 menit']);
  assert.deepEqual(rowStatus(1030, 1000), ['', '30 menit']);
  assert.deepEqual(rowStatus(1100, 1000), ['', '1 jam 40 menit']);
});

// Perjalanan buatan: Bekasi -> Manggarai tiap 10 menit mulai 10:00 (arah Jakarta).
const rows = [0, 10, 20, 30, 40, 50, 60, 70].map((d, i) => {
  const a = 600 + d;
  const h = (m) => String(Math.floor(m / 60)).padStart(2, '0') + String(m % 60).padStart(2, '0');
  return `50${10 + i} M BKS ${h(a)} ${h(a + 3)} ${h(a + 6)}`;
});
const fake = parseTrips(rows);

test('brdData: hanya arah yang diminta, urut jam, tidak termasuk KA yang berakhir di stasiun itu', () => {
  const j = brdData('BKS', 'J', fake);
  assert.equal(j.length, 8);
  assert.ok(j.every((x, i) => i === 0 || x.m >= j[i - 1].m));
  assert.equal(brdData('BKS', 'C', fake).length, 0);
  assert.equal(brdData(fake[0].st[2][0], 'J', fake).length, 0); // perhentian terakhir
});

test('boardRows: maksimal 5 KA berikutnya', () => {
  const r = boardRows('BKS', 'J', 595, 595, fake);
  assert.equal(r.rows.length, 5);
  assert.equal(r.rows[0].k, '10:00');
  assert.equal(r.rows[0].st[1], '5 menit');
});

test('boardRows: Berangkat hilang tepat 1 menit setelah jam berangkat', () => {
  assert.equal(boardRows('BKS', 'J', 600, 600.5, fake).rows[0].st[1], 'Berangkat');
  assert.equal(boardRows('BKS', 'J', 600, 600.99, fake).rows[0].st[1], 'Berangkat');
  assert.equal(boardRows('BKS', 'J', 601, 601.0, fake).rows[0].k, '10:10');
});

test('boardRows: Segera tepat pada 3 menit atau kurang', () => {
  assert.equal(boardRows('BKS', 'J', 597, 597, fake).rows[0].st[1], 'Segera');
  assert.equal(boardRows('BKS', 'J', 596, 596, fake).rows[0].st[1], '4 menit');
});

test('boardRows: KA terakhir ditandai dan data tiba/tarif terisi', () => {
  const r = boardRows('BKS', 'J', 660, 660, fake); // sisa 11:00, 11:10 -> terakhir 11:10
  assert.equal(r.rows.at(-1).la, true);
  assert.equal(r.rows[0].la, false);
  assert.equal(r.rows[0].ar.length, 5);
  assert.equal(r.rows[0].tf, 3000);
});

test('boardRows: setelah tengah malam melihat KA pertama hari ini', () => {
  const dini = parseTrips(['5001 M BKS 0010 0013 0016']);
  const r = boardRows('BKS', 'J', 5, 5, dini);
  assert.equal(r.rows[0].k, '00:10');
});

test('boardRows: stasiun tanpa KA mengembalikan null', () => {
  assert.equal(boardRows('CKR', 'J', 600, 600, fake), null);
});

test('isFullRacket', () => {
  assert.equal(isFullRacket('5501'), true);
  assert.equal(isFullRacket('6001'), true);
  assert.equal(isFullRacket('6089'), false);
  assert.equal(isFullRacket('5704'), true); // daftar FR
  assert.equal(isFullRacket('5023'), false);
  assert.ok(mn('0000') === 0);
});
