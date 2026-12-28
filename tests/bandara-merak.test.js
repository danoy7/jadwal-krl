import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, TC, forDay, ALFA, STL, serves } from '../src/js/core/trips.js';
import { LINES } from '../src/js/core/data.js';
import { network, journeys, direct } from '../src/js/core/route.js';
import { tripFare, fare, dist } from '../src/js/core/fare.js';
import { departures } from '../src/js/core/board.js';
import { matchName } from '../src/js/core/cocok.js';

const nets = Object.fromEntries(
  ['K', 'L'].map((d) => [d, network([...forDay(T, d), ...forDay(TC, d)])]),
);
// Rentang siang sudah cukup untuk memastikan kedua stasiun tersambung.
const all = (d, a, b, legs) => journeys(nets[d], a, b, 600, 900, { legs });
const L5 = [1, 2, 3, 4, 5];

test('semua stasiun tersambung ke Merak lewat Rangkasbitung, pergi dan pulang', () => {
  for (const c of ALFA.filter((x) => !serves('L', x)))
    for (const [a, b] of [
      [c, 'MER'],
      ['MER', c],
    ]) {
      const J = all('L', a, b, L5);
      assert.ok(J.length, `${a}-${b}`);
      for (const j of J) {
        const n = j.legs.findIndex((l) => l.t.line == 'L');
        const l = j.legs[n];
        const at = a == 'MER' ? l.t.st[l.j][0] : l.t.st[l.i][0];
        assert.equal(at, 'RK', `${a}-${b} pindah di ${at}`);
      }
    }
});

test('semua stasiun KRL tersambung ke bandara paling banyak dengan 4 KA', () => {
  for (const c of ALFA.filter((x) => x != 'BST' && !['L', 'W'].includes(STL[x].join(''))))
    for (const [a, b] of [
      [c, 'BST'],
      ['BST', c],
    ])
      assert.ok(all('L', a, b, [1, 2, 3, 4]).length, `${a}-${b}`);
});

test('KA Bandara: tiga KA sehari sampai Bogor, dan stasiun yang dilintasi tidak dianggap dilayani', () => {
  const K = forDay(T, 'K');
  assert.equal(direct('BOO', 'BST', K).length, 3);
  assert.equal(direct('BST', 'BOO', K).length, 3);
  assert.equal(direct('MRI', 'BST', forDay(T, 'L')).length, 32);
  assert.ok(!serves('A', 'TEB') && !serves('A', 'TNG') && serves('A', 'DPB'));
  for (const d of departures('MRI', K).filter((x) => x.t.line == 'A')) assert.deepEqual(d.ls, []);
});

test('tarif: ruas KRL dihitung sekali, Merak Rp3.000, KA Bandara tidak ditebak', () => {
  assert.equal(LINES.L.fare, 3000);
  const krl = [
    { line: 'K', a: 'BKS', b: 'THB' },
    { line: 'R', a: 'THB', b: 'RK' },
  ];
  const k = fare(dist('BKS', 'RK'));
  assert.deepEqual(tripFare(krl), { sum: k, own: [], unknown: [] });
  assert.deepEqual(tripFare([...krl, { line: 'L', a: 'RK', b: 'MER' }]), {
    sum: k + 3000,
    own: ['L'],
    unknown: [],
  });
  assert.deepEqual(tripFare([{ line: 'A', a: 'MRI', b: 'BST' }]), {
    sum: 0,
    own: ['A'],
    unknown: ['A'],
  });
});

test('bandara dan BNI City ditemukan dengan sebutan umumnya', () => {
  for (const q of ['bandara', 'soetta', 'cgk', 'soekarno'])
    assert.equal(matchName(q, 'Bandara Soekarno-Hatta'), 0, q);
  assert.equal(matchName('bni city', 'Sudirman Baru'), 0);
  assert.notEqual(matchName('bni city', 'Sudirman'), 0);
});
