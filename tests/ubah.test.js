import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateJadwal } from '../src/js/core/validate.js';
import * as L from '../scripts/ubah-lib.js';

const baru = () =>
  JSON.parse(readFileSync(new URL('../src/data/jadwal.json', import.meta.url), 'utf8'));

test('tautan CCTV dan nama stasiun dikenali', () => {
  assert.equal(
    L.ambilSlugCctv('https://cctv-stasiun.kemenhub.go.id/public/stasiun/live/Manggarai?x=1'),
    'manggarai',
  );
  assert.equal(L.ambilSlugCctv('tanah-abang'), 'tanah-abang');
  const d = baru();
  assert.equal(L.cariStasiun(d, 'matraman'), 'MTR');
  assert.equal(L.cariStasiun(d, 'bks'), 'BKS');
  assert.equal(L.cariStasiun(d, 'zzz'), null);
});

test('pengumuman baru diberi id unik dan lolos validasi', () => {
  const d = baru();
  d.pembaruan = { id: '2026-12-01', tanggal: '1 Desember 2026', judul: 'Lama', poin: ['a'] };
  const t = new Date(2026, 11, 1);
  L.aturPengumuman(d, { judul: 'Jadwal diperbarui', poin: ['KA 5701 ditambahkan'], sekarang: t });
  assert.equal(d.pembaruan.id, '2026-12-01-2');
  assert.equal(d.pembaruan.tanggal, '1 Desember 2026');
  validateJadwal(d);
  L.hapusPengumuman(d);
  validateJadwal(d);
});

test('catatan, mulai dari stasiun, dan CCTV bisa diubah', () => {
  const d = baru();
  L.aturCatatan(d, '5703', 'Catatan uji');
  L.aturMulaiDari(d, '5703', 'MRI');
  L.aturCctv(d, 'BKS', 'bekasi-baru');
  validateJadwal(d);
  L.hapusCatatan(d, '5703');
  L.hapusMulaiDari(d, '5703');
  assert.equal(d.notes['5703'], undefined);
  assert.equal(d.boardFrom['5703'], undefined);
});

test('baris jadwal ditambah, diubah, dan dihapus; format salah ditolak', () => {
  const d = baru();
  const n = d.rows.length;
  assert.equal(L.simpanBaris(d, '9999  M  MRI 0400 0404'), 'ditambah');
  assert.equal(L.simpanBaris(d, '9999 M MRI 0401 0405'), 'diubah');
  assert.equal(d.rows.length, n + 1);
  validateJadwal(d);
  assert.equal(L.hapusBaris(d, '9999'), 1);
  assert.equal(d.rows.length, n);
  L.simpanBaris(d, '9998 X MRI 0400');
  assert.throws(() => validateJadwal(d));
});
