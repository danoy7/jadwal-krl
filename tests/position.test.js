import { test } from 'node:test';
import assert from 'node:assert/strict';
import { positions, ease, DWELL } from '../src/js/core/position.js';

const t = {
  st: [
    ['A', 10],
    ['X', null],
    ['B', 14],
    ['C', 20],
    ['A', 26],
  ],
};

test('positions: tanpa dwell tetap lurus; letak dihitung untuk stasiun yang dilewati dua kali', () => {
  const [p] = positions([t], 12);
  assert.deepEqual([p.a, p.b, p.i, p.j, p.f, p.at], ['A', 'B', 0, 2, 0.5, null]);
  const [q] = positions([t], 23);
  assert.deepEqual([q.a, q.b, q.i, q.j], ['C', 'A', 3, 4]);
  assert.equal(positions([t], 9).length, 0);
  assert.equal(positions([t], 27).length, 0);
});

test('positions: dengan dwell, KA tiba sebelum jam berangkat lalu berhenti', () => {
  const [p] = positions([t], 14 - DWELL / 2, DWELL);
  assert.deepEqual([p.f, p.at, p.next[0]], [1, 'B', 'C']);
  const [q] = positions([t], 13, DWELL);
  assert.ok(q.f < 1 && q.at === null);
  const [z] = positions([t], 25.9, DWELL); // stasiun terakhir: jam tiba, tanpa berhenti dulu
  assert.ok(z.f < 1);
});

test('ease: mulai 0, berakhir 1, selalu naik', () => {
  let last = 0;
  for (let i = 0; i <= 100; i++) {
    const v = ease(i / 100);
    assert.ok(v >= last && v <= 1);
    last = v;
  }
  assert.equal(ease(0), 0);
  assert.equal(ease(1), 1);
  assert.ok(Math.abs(ease(0.5) - 0.5) < 1e-9);
});
