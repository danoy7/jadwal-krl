import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validateNotices,
  validateNotice,
  activeNotices,
  fdate,
  fdates,
  bodyParts,
} from '../src/js/core/notice.js';

const LK = ['B', 'K', 'R', 'T', 'P'];
const ok = { id: 'a-1', level: 'gangguan', title: 'Gangguan', body: '', lines: ['B'] };

test('pemberitahuan.json di proyek valid', () => {
  const d = JSON.parse(readFileSync(new URL('../src/data/pemberitahuan.json', import.meta.url)));
  const j = JSON.parse(readFileSync(new URL('../src/data/jadwal.json', import.meta.url)));
  const v = validateNotices(
    d,
    LK,
    j.events.map((e) => e.name),
  );
  assert.ok(Array.isArray(v.items));
});

test('validasi menolak isian berbahaya atau salah', () => {
  assert.throws(() => validateNotice({ ...ok, id: '../x' }, LK));
  assert.throws(() => validateNotice({ ...ok, level: 'merah' }, LK));
  assert.throws(() => validateNotice({ ...ok, title: '' }, LK));
  assert.throws(() => validateNotice({ ...ok, title: 'x'.repeat(91) }, LK));
  assert.throws(() => validateNotice({ ...ok, title: 'a\u0000b' }, LK));
  assert.throws(() => validateNotice({ ...ok, lines: ['Z'] }, LK));
  assert.throws(() => validateNotice({ ...ok, from: '2026-12-10', until: '2026-12-01' }, LK));
  assert.throws(() => validateNotice({ ...ok, from: '10/12/2026' }, LK));
  assert.throws(() => validateNotice({ ...ok, event: 'Tidak Ada' }, LK, ['KLB']), /acara/);
  assert.throws(() => validateNotice({ ...ok, theme: 'lain' }, LK), /tema/);
  assert.equal(validateNotice({ ...ok, theme: 'bts' }, LK).theme, 'bts');
  assert.throws(() => validateNotice({ ...ok, dates: ['31/12/2026'] }, LK), /tanggal acara/);
  assert.throws(() => validateNotice({ ...ok, dates: '2026-12-31' }, LK), /tanggal acara/);
  assert.deepEqual(validateNotice({ ...ok, dates: ['2026-12-31'] }, LK).dates, ['2026-12-31']);
  assert.throws(() => validateNotices({ items: [ok, ok] }, LK), /ganda/);
  assert.throws(() => validateNotices({ items: {} }, LK));
  // Markup tetap teks biasa (ditampilkan lewat esc), tidak ditolak.
  assert.equal(validateNotice({ ...ok, title: '<b>x</b>' }, LK).title, '<b>x</b>');
});

test('pemberitahuan aktif sesuai tanggal, gangguan lebih dulu', () => {
  const it = [
    { ...ok, id: 'i', level: 'info', from: '', until: '' },
    { ...ok, id: 'lama', until: '2026-12-01' },
    { ...ok, id: 'nanti', from: '2026-12-20' },
    { ...ok, id: 'g', from: '2026-12-06', until: '2026-12-06' },
  ].map((n) => validateNotice(n, LK));
  assert.deepEqual(
    activeNotices(it, '2026-12-06').map((n) => n.id),
    ['g', 'i'],
  );
});

test('tanggal pemberitahuan ditulis lengkap', () => {
  assert.equal(fdate('2026-12-03'), '3 Desember 2026');
});

test('beberapa tanggal digabung, bulan disebut sekali', () => {
  assert.equal(fdates(['2026-12-29', '2026-12-26', '2026-12-27']), '26, 27, dan 29 Desember 2026');
  assert.equal(fdates(['2026-12-31', '2027-01-01']), '31 Desember 2026 dan 1 Januari 2027');
  assert.equal(fdates(['2026-12-29']), '29 Desember 2026');
});

test('isi pemberitahuan dipecah menjadi paragraf dan daftar', () => {
  assert.deepEqual(bodyParts('Halo\n- satu\n- dua\n\nSelesai'), [
    { p: 'Halo' },
    { list: ['satu', 'dua'] },
    { p: 'Selesai' },
  ]);
  assert.deepEqual(bodyParts(''), []);
});

test('masa tampil dengan jam: hilang tepat pada menitnya (WIB)', () => {
  const klb = validateNotice({ ...ok, id: 'klb', until: '2026-12-30T04:00' }, LK);
  const at = (t) => activeNotices([klb], t.slice(0, 10), Date.parse(t + '+07:00')).length;
  assert.equal(at('2026-12-30T03:59:59'), 1);
  assert.equal(at('2026-12-30T04:00:00'), 0);
  for (const until of [
    '2026-12-30T4:00',
    '2026-13-30T04:00',
    '2026-12-30T25:00',
    '2026-12-30 04:00',
  ])
    assert.throws(() => validateNotice({ ...ok, until }, LK), /until/, until);
  assert.throws(() => validateNotice({ ...ok, from: '2026-12-30T04:00' }, LK), /from/);
});

test('judul singkat: opsional, paling panjang 32 huruf', () => {
  assert.equal(validateNotice({ ...ok, short: ' Tarif Rp1 ' }, LK).short, 'Tarif Rp1');
  assert.equal(validateNotice(ok, LK).short, '');
  assert.throws(() => validateNotice({ ...ok, short: 'x'.repeat(33) }, LK), /judul singkat/);
});
