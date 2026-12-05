import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transfers } from '../src/js/core/transfers.js';

test('transfers: invarian hasil pindah KA', () => {
  const pairs = [
    ['BKS', 'THB'],
    ['CKR', 'AK'],
    ['KLD', 'KMO'],
    ['GST', 'SUD'],
    ['JNG', 'DU'],
  ];
  let total = 0;
  for (const [a, b] of pairs) {
    const out = transfers(a, b, 360, 480);
    assert.ok(out.length <= 8);
    for (const o of out) {
      total++;
      assert.ok(o.dep >= 360 && o.dep <= 480);
      assert.ok(o.arr > o.dep);
      const wait = o.d2 - o.ar;
      if (o.cont) assert.ok(wait >= 0 && wait <= 10);
      else assert.ok(wait >= 3 && wait <= 90);
      assert.notEqual(o.c, b);
    }
    assert.ok(out.every((o, i) => i === 0 || o.dep >= out[i - 1].dep));
  }
  assert.ok(total > 0, 'setidaknya satu rute pindah KA ditemukan');
});
