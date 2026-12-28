import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, TC, forDay, ALFA, serves } from '../src/js/core/trips.js';
import { LINES } from '../src/js/core/data.js';
import { network, journeys } from '../src/js/core/route.js';
import { tripFare } from '../src/js/core/fare.js';

const net = network([...forDay(T, 'L'), ...forDay(TC, 'L')]);

test('semua stasiun tersambung ke Purwakarta lewat Cikarang, pergi dan pulang', () => {
  for (const c of ALFA.filter((x) => !serves('W', x)))
    for (const [a, b] of [
      [c, 'PWK'],
      ['PWK', c],
    ]) {
      const J = journeys(net, a, b, 480, 900, { legs: [1, 2, 3, 4, 5] });
      assert.ok(J.length, `${a}-${b}`);
      for (const j of J) {
        const l = j.legs.find((x) => x.t.line == 'W');
        assert.equal(a == 'PWK' ? l.t.st[l.j][0] : l.t.st[l.i][0], 'CKR', `${a}-${b}`);
      }
    }
});

test('Lin Walahar: tarif KA Jatiluhur berbeda, dan KA itu hanya sampai Cikampek', () => {
  const leg = (no) => ({ line: 'W', no, a: 'CKR', b: 'CKP' });
  assert.equal(tripFare([leg('378')]).sum, 4000);
  assert.equal(tripFare([leg('382')]).sum, 3000);
  const jat = T.filter((t) => t.line == 'W' && !t.st.some((s) => s[0] == 'PWK'));
  assert.deepEqual(jat.map((t) => t.no).sort(), Object.keys(LINES.W.fares).sort());
  assert.deepEqual(jat.map((t) => t.no).sort(), ['381', '382', '383', '384']);
});
