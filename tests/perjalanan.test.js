import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { T, TC, forDay } from '../src/js/core/trips.js';
import { network, journeys, bestJourney, direct, MIN_TRANSFER } from '../src/js/core/route.js';
import { ahead, tripState, backup, PINDAH } from '../src/js/core/perjalanan.js';
import { MODULES, TRIP_NAMES, bundleTrip } from '../scripts/build.js';

const K = [...forDay(T, 'K'), ...forDay(TC, 'K')];
const net = network(K);

test('berkas kedua: setiap nama yang dipinjam memang ada di aplikasi', () => {
  const app = MODULES.map((m) => readFileSync(new URL('../src/' + m, import.meta.url), 'utf8'));
  for (const n of TRIP_NAMES.filter((x) => x != '$'))
    assert.ok(
      app.some((s) => new RegExp(`(const|let|function)\\s+${n}\\b`).test(s)),
      n,
    );
  assert.equal(new Set(TRIP_NAMES).size, TRIP_NAMES.length);
  assert.ok(bundleTrip().startsWith(`window.modePerjalanan = (${TRIP_NAMES}) =>`));
  assert.equal(PINDAH, MIN_TRANSFER);
});

const URUT = ['naik', 'ikut', 'siap', 'tiba'];
// Telusuri perjalanan menit demi menit: tahap hanya maju, sisa stasiun tidak pernah bertambah.
function walk(legs, late = []) {
  const seen = [];
  let prev = [-1, -1, 1e9];
  const [a, b] = [legs[0], legs[legs.length - 1]];
  for (let n = a.t.st[a.i][1] - 5; n <= b.t.st[b.j][1] + 95; n += 0.5) {
    const s = tripState(legs, late, n);
    const now = [s.k, URUT.indexOf(s.f), s.left ?? 1e9];
    if (now[0] == prev[0]) {
      assert.ok(now[1] >= prev[1], `${s.f} mundur`);
      if (now[1] == prev[1]) assert.ok(now[2] <= prev[2], 'sisa stasiun bertambah');
    } else assert.ok(now[0] > prev[0]);
    if (s.f == 'ikut' || s.f == 'siap') {
      assert.ok(s.left >= 1 && s.next[1] + (late[s.k] || 0) > n);
      if (s.f == 'siap') assert.ok(s.left == 1 && s.arr - n <= 3);
    }
    if (seen[seen.length - 1] != s.f + s.k) seen.push(s.f + s.k);
    prev = now;
  }
  return seen;
}

test('tahap perjalanan: maju terus sampai tiba, untuk rute langsung, pindah, dan KA berganti nomor', () => {
  let n = 0;
  for (const [a, b] of [
    ['BKS', 'BOO'],
    ['TNG', 'BKS'],
    ['RK', 'BOO'],
    ['BOO', 'JAKK'],
    ['NMO', 'TPK'],
  ])
    for (const j of journeys(net, a, b, 300, 1500)) {
      const seen = walk(j.legs);
      assert.equal(seen[0], 'naik0');
      assert.equal(seen[seen.length - 1], 'tiba' + (j.legs.length - 1));
      n++;
    }
  assert.ok(n > 200, 'perjalanan ' + n);
  let gab = 0;
  for (const t of forDay(TC, 'K')) {
    const i = 0;
    const j = t.st.length - 1;
    if (t.st[i][1] == null || t.st[j][1] == null) continue;
    walk([{ t, i, j }]);
    const to = ahead({ t, i, j }, t.st[i][1]).map((s) => s[0]);
    assert.ok(
      to.every((c, k) => c != to[k + 1]),
      'stasiun sambungan terhitung dua kali',
    );
    gab++;
  }
  assert.ok(gab > 0);
});

test('terlambat: sambungan yang tidak terkejar diketahui sebelum tiba, lalu menjadi "lepas"', () => {
  const j = journeys(net, 'BKS', 'BOO', 420, 480).find((x) => x.legs.length == 2);
  const [p, q] = j.legs;
  const gap = q.t.st[q.i][1] - p.t.st[p.j][1];
  const n = p.t.st[p.i][1] + gap + 1;
  assert.equal(tripState(j.legs, [gap - 1], n).miss, false);
  assert.equal(tripState(j.legs, [gap], n).miss, true);
  assert.equal(tripState(j.legs, [gap], p.t.st[p.j][1] + gap).f, 'lepas');
  assert.equal(tripState(j.legs, [gap, 5], n).miss, false, 'KA sambungan ikut terlambat');
});

test('cadangan: selalu KA sesudahnya, dan yang tibanya paling awal', () => {
  let n = 0;
  for (const j of journeys(net, 'BKS', 'BOO', 300, 1440)) {
    const q = j.legs[1];
    if (!q) continue;
    const dep = q.t.st[q.i][1];
    const c = q.t.st[q.i][0];
    const z = backup(bestJourney, [net], c, 'BOO', dep + 1);
    const best = Math.min(
      ...direct(c, 'BOO', K, [])
        .filter((x) => x.x > dep)
        .map((x) => x.y),
    );
    if (!z) assert.equal(best, Infinity);
    else {
      assert.ok(z.dep > dep && z.arr <= best);
      n++;
    }
  }
  assert.ok(n > 30);
  assert.equal(backup(bestJourney, [net, net], 'MRI', 'BOO', 1600), null);
});
