import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dist, fare } from '../src/js/core/fare.js';

test('tarif: Rp3.000 sampai 25 km, lalu +Rp1.000 tiap 10 km', () => {
  assert.equal(fare(0), 3000);
  assert.equal(fare(25), 3000);
  assert.equal(fare(25.01), 4000);
  assert.equal(fare(35), 4000);
  assert.equal(fare(35.01), 5000);
  assert.equal(fare(45.5), 6000);
});

test('jarak: simetris dan nol untuk stasiun yang sama', () => {
  for (const [a, b] of [
    ['BKS', 'CKR'],
    ['MRI', 'KLD'],
    ['PSE', 'THB'],
    ['JAKK', 'CKR'],
  ]) {
    assert.equal(dist(a, b), dist(b, a), `${a}-${b}`);
  }
  assert.equal(dist('BKS', 'BKS'), 0);
});

test('jarak: contoh yang dihitung manual', () => {
  assert.ok(Math.abs(dist('BKS', 'KLD') - (14.7 - 3.4)) < 1e-9); // sesama lintas Cikarang
  assert.ok(Math.abs(dist('CKR', 'JNG') - 28.84) < 1e-9); // Cikarang ke Jatinegara
  assert.ok(
    Math.abs(dist('MRI', 'JAKK') - (Math.min(16.64 - 2.6, 27.03 - 16.64 + 2.6) + 1.8)) < 1e-9,
  );
});

test('tarif perjalanan nyata', () => {
  assert.equal(fare(dist('BKS', 'KLD')), 3000);
  assert.equal(fare(dist('CKR', 'KLD')), 4000); // 25,44 km
  assert.equal(fare(dist('CKR', 'JNG')), 4000);
});
