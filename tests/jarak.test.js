import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { km, nearest, kmTxt } from '../src/js/core/jarak.js';

const { stations } = JSON.parse(
  readFileSync(new URL('../src/data/geo.json', import.meta.url), 'utf8'),
);

test('stasiun terdekat: Monas dekat Gambir, Bundaran HI dekat Sudirman, urut menurut jarak', () => {
  assert.equal(nearest([-6.1754, 106.8272], stations)[0][0], 'GMR');
  const hi = nearest([-6.195, 106.823], stations);
  assert.ok(['SUD', 'SUDB'].includes(hi[0][0]), hi[0][0]);
  assert.ok(hi.every((x, n) => !n || x[1] >= hi[n - 1][1]));
});

test('jarak dan penulisannya', () => {
  const d = km(stations.BKS, stations.MRI);
  assert.ok(d > 15 && d < 20, String(d));
  assert.equal(km(stations.BKS, stations.BKS), 0);
  assert.equal(kmTxt(0.01), '100 m');
  assert.equal(kmTxt(0.64), '600 m');
  assert.equal(kmTxt(0.97), '1000 m');
  assert.equal(kmTxt(12.34), '12,3 km');
});
