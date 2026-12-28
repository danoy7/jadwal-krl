import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, TC, forDay, ALFA, serves } from '../src/js/core/trips.js';
import { NT } from '../src/js/core/data.js';
import { network, journeys } from '../src/js/core/route.js';

const net = network([...forDay(T, 'L'), ...forDay(TC, 'L')]);

test('semua stasiun tersambung ke Purwakarta lewat Cikarang, pergi dan pulang', () => {
  for (const c of ALFA.filter((x) => !serves('W', x)))
    for (const [a, b] of [
      [c, 'PWK'],
      ['PWK', c],
    ]) {
      const J = journeys(net, a, b, 480, 900, { legs: 5 });
      assert.ok(J.length, `${a}-${b}`);
      for (const j of J) {
        const l = j.legs.find((x) => x.t.line == 'W');
        assert.equal(a == 'PWK' ? l.t.st[l.j][0] : l.t.st[l.i][0], 'CKR', `${a}-${b}`);
      }
    }
});

test('Lin Walahar: KA Jatiluhur hanya melayani Cikarang–Cikampek dan diberi catatan', () => {
  const jat = T.filter((t) => t.line == 'W' && !t.st.some((s) => s[0] == 'PWK'));
  assert.deepEqual(jat.map((t) => t.no).sort(), ['381', '382', '383', '384']);
  for (const t of jat) assert.equal(NT[t.no], 'Commuter Line Jatiluhur');
});
