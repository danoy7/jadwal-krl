import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { T, forDay } from '../src/js/core/trips.js';
import { positions, DWELL } from '../src/js/core/position.js';
import { CARS, carCount, carSize, carsAt, trainPath } from '../src/js/core/rangkaian.js';

const K = forDay(T, 'K');
const geo = JSON.parse(readFileSync(new URL('../src/data/geo.json', import.meta.url), 'utf8'));
const rail = (a, b) =>
  geo.tracks[a + '-' + b] ||
  [...(geo.tracks[b + '-' + a] || [geo.stations[b], geo.stations[a]])].reverse();
const project = ([la, ln]) => {
  const s = Math.sin((la * Math.PI) / 180);
  return [256 * (ln / 360 + 0.5), 256 * (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI))];
};
const paths = new Map();
const pathOf = (t) => {
  const c = t.st.map((z) => z[0]);
  const key = t.line + c.join('-');
  if (!paths.has(key)) paths.set(key, trainPath(t.line, c, geo.stations, rail, project));
  return paths.get(key);
};

test('jumlah kereta mengikuti lin, tetap untuk tiap nomor KA, dan semua variasinya terpakai', () => {
  const used = {};
  for (const t of T) (used[t.line] ||= new Set()).add(carCount(t.line, t.no));
  const sorted = Object.fromEntries(
    Object.entries(used).map(([k, v]) => [k, [...v].sort((a, b) => a - b)]),
  );
  assert.deepEqual(sorted, CARS);
  assert.deepEqual(CARS, {
    B: [8, 10, 12],
    K: [10, 12],
    R: [10],
    T: [8, 10],
    P: [8],
    A: [6],
    L: [8],
    W: [8],
  });
  assert.equal(carCount('B', '1207F'), carCount('B', '1207F'));
  const t = K.find((x) => x.line == 'P');
  const [p] = positions([t], t.st[0][1] + 1, DWELL);
  assert.equal(carsAt(pathOf(t), p, 14).length, 8);
});

// Bagian KA (persen) yang badannya menimpa KA lain, dirata-rata sepanjang hari kerja.
function overlap(z) {
  const { l, w } = carSize(z);
  let all = 0;
  let bad = 0;
  for (let n = 360; n < 1320; n += 23.3) {
    const P = positions(K, n, DWELL).map((p) => carsAt(pathOf(p.t), p, z));
    const hit = new Set();
    P.forEach((A, i) =>
      P.slice(i + 1).forEach((B, d) => {
        const far = (A.length + B.length) * (l + w);
        if (Math.hypot(A[0][0] - B[0][0], A[0][1] - B[0][1]) > far) return;
        const touch = A.some(([x, y, r]) =>
          B.some(([u, v]) => {
            const c = Math.cos(r);
            const s = Math.sin(r);
            const along = Math.abs((u - x) * c + (v - y) * s);
            const side = Math.abs((v - y) * c - (u - x) * s);
            return along < l * 0.9 && side < w * 0.8;
          }),
        );
        if (touch) hit.add(i).add(i + 1 + d);
      }),
    );
    all += P.length;
    bad += hit.size;
  }
  return (bad / all) * 100;
}

test('rangkaian jarang bertumpuk di semua tingkat perbesaran', () => {
  const r = Array.from({ length: 10 }, (_, i) => +overlap(9 + i).toFixed(1));
  const max = [12, 7, 4, 3, 2, 2, 2, 2, 2, 2];
  assert.ok(
    r.every((v, i) => v <= max[i]),
    'persen per zoom 9..18: ' + r.join(' '),
  );
});

test('KA Bandara berbalik arah di Duri tanpa terlipat, dan berangkat dari tempat ia berhenti', () => {
  const A = K.filter((t) => t.line == 'A');
  const turn = new Set(K.filter((t) => pathOf(t).turn.length).map((t) => t.line));
  assert.deepEqual([...turn], ['A']);
  const bend = (r, s) => Math.abs(Math.atan2(Math.sin(r - s), Math.cos(r - s)));
  for (const z of [12, 14, 16, 18])
    for (const t of [A.find((x) => x.no == '899/900'), A.find((x) => x.no == '801/802')]) {
      const du = t.st.findIndex((s) => s[0] == 'DU');
      const at = t.st[du][1];
      const cars = (n) => carsAt(pathOf(t), positions([t], n, DWELL)[0], z);
      for (let n = at - 6; n < at + 6; n += 0.05) {
        const c = cars(n);
        for (let i = 1; i < c.length; i++) {
          assert.ok(bend(c[i][2], c[i - 1][2]) < 1, `${t.no} zoom ${z} menit ${n - at}`);
          const d = Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]);
          assert.ok(d < carSize(z).step * 1.4 + 2, `putus ${d}: ${t.no} zoom ${z} menit ${n - at}`);
        }
      }
      // Ekor menjadi kepala, letaknya tetap. Dari jauh gambar KA lebih panjang daripada rel bersama di Duri.
      if (z < 16) continue;
      const [p, q] = [cars(at - 0.01), cars(at + 0.001).reverse()];
      const far = Math.max(...p.map((c, i) => Math.hypot(c[0] - q[i][0], c[1] - q[i][1])));
      assert.ok(far < carSize(z).w, `${t.no} zoom ${z} bergeser ${far.toFixed(1)}`);
    }
});
