import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mn, fm, dm, nowMin, nowF } from '../src/js/core/time.js';

test('mn: HHMM ke menit', () => {
  assert.equal(mn('0000'), 0);
  assert.equal(mn('0437'), 277);
  assert.equal(mn('2359'), 1439);
});

test('fm: menit ke HH:MM, melewati tengah malam', () => {
  assert.equal(fm(0), '00:00');
  assert.equal(fm(277), '04:37');
  assert.equal(fm(1440 + 65), '01:05');
});

test('dm: durasi dalam bahasa Indonesia tanpa singkatan', () => {
  assert.equal(dm(1), '1 menit');
  assert.equal(dm(59), '59 menit');
  assert.equal(dm(60), '1 jam');
  assert.equal(dm(61), '1 jam 1 menit');
  assert.equal(dm(120), '2 jam');
});

test('nowMin dan nowF memakai zona Asia/Jakarta, bukan zona mesin', () => {
  const t = new Date('2026-12-04T09:07:30Z'); // 16:07:30 WIB
  assert.equal(nowMin(t), 16 * 60 + 7);
  assert.equal(nowF(t), 16 * 60 + 7.5);
  const lewatTengahMalam = new Date('2026-12-04T17:10:00Z'); // 00:10 WIB hari berikutnya
  assert.equal(nowMin(lewatTengahMalam), 10);
});
