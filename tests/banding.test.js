// Mesin rute (pindai ruas, core/route.js) diadu dengan penghitung lain yang ditulis terpisah: menelusuri
// setiap KA dari ujung ke ujung, sekali per jumlah KA. Keduanya harus menemukan waktu tiba yang sama.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, TC, ALFA, forDay } from '../src/js/core/trips.js';
import { LINES } from '../src/js/core/data.js';
import { network, detour, earliest, journeys, MIN_TRANSFER } from '../src/js/core/route.js';

const DAY = '2026-12-30';
const trips = [...forDay(T, 'K', DAY), ...forDay(TC, 'K', DAY)].filter((t) => !LINES[t.line].only);
const nets = new Map();
const netOf = (av) => {
  const k = [...av].join();
  if (!nets.has(k)) nets.set(k, network(trips, av));
  return nets.get(k);
};

function tiba(av, a, b, t0, max) {
  let pre = new Map([[a, t0]]);
  for (let k = 1; k <= max; k++) {
    const cur = new Map(pre);
    for (const t of trips) {
      let on = false;
      for (const [c, m] of t.st) {
        if (av.has(c)) on = false;
        if (av.has(c) || m == null) continue;
        if (on && m < (cur.get(c) ?? Infinity)) cur.set(c, m);
        const r = pre.get(c);
        if (r != null && r + (c == a ? 0 : MIN_TRANSFER) <= m) on = true;
      }
    }
    pre = cur;
  }
  return pre.get(b) ?? Infinity;
}

test('waktu tiba tercepat sama dengan penghitung pembanding di 600 pasangan stasiun', () => {
  let q = 20261230;
  const acak = (n) => (q = (q * 48271) % 2147483647) % n;
  for (let i = 0; i < 600; i++) {
    const a = ALFA[acak(ALFA.length)];
    const b = ALFA[acak(ALFA.length)];
    if (a == b) continue;
    const t0 = 240 + acak(1260);
    const av = detour(a, b);
    const j = earliest(netOf(av), a, b, t0);
    assert.equal(j ? j.arr : Infinity, tiba(av, a, b, t0, 3), `${a}-${b} mulai menit ${t0}`);
  }
});

test('setiap stasiun bisa mencapai JIS, paling banyak dengan 5 KA', () => {
  for (const a of ALFA) {
    if (a == 'JIS' || a == 'BST') continue; // BST: KA Bandara tidak ikut di jaringan ini
    assert.ok(earliest(netOf(detour(a, 'JIS')), a, 'JIS', 300, { legs: 5 }), a);
  }
});

test('Rangkasbitung-Nambo: ada perjalanan yang tiba sebelum pukul 10.00 walau berangkatnya lama sebelumnya', () => {
  const L = journeys(netOf(detour('RK', 'NMO')), 'RK', 'NMO', 0, 600).filter((j) => j.arr <= 600);
  assert.ok(L.length);
  assert.ok(L.at(-1).dep < 600 - 240, 'rentang mundur 4 jam tidak cukup');
});
