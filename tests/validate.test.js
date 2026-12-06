import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateJadwal } from '../src/js/core/validate.js';
import { esc } from '../src/js/core/escape.js';
import jadwal from '../src/data/jadwal.json' with { type: 'json' };

const PEMBARUAN = {
  id: '2026-12-01',
  tanggal: '1 Desember 2026',
  judul: 'Jadwal diperbarui',
  poin: ['KA 5701 ditambahkan'],
};
// Data asli boleh tanpa pengumuman; tes pengumuman memakai contoh sendiri.
const clone = () => structuredClone(jadwal);
const withPembaruan = () => ({ ...clone(), pembaruan: structuredClone(PEMBARUAN) });
const bad = (mut, re = /tidak valid/) => {
  const d = clone();
  mut(d);
  assert.throws(() => validateJadwal(d), re);
};

test('data asli lolos validasi', () => {
  assert.doesNotThrow(() => validateJadwal(clone()));
});

test('nama stasiun dan catatan tidak boleh memuat markup', () => {
  for (const x of ['<b>x</b>', 'a&b', 'x"y', "x'><script>", 'a`b', '']) {
    bad((d) => (d.stations.BKS = x));
  }
  bad((d) => (d.notes['5004'] = '<script>alert(1)</script>'));
  bad((d) => (d.notes['5004'] = 'javascript:alert(1)'));
});

test('kode, urutan, dan baris harus berbentuk Gapeka', () => {
  bad((d) => (d.stations['<x>'] = 'Nama'));
  bad((d) => d.order.push('ZZZ'));
  bad((d) => (d.rows[0] = '5703 M MRI 0437 <script>'));
  bad((d) => (d.rows[0] = 'bukan baris'));
  bad((d) => d.rows.push(1));
  bad((d) => (d.fullRacket[0] = '5704"'));
  bad((d) => (d.distance.express.BKS = -1));
  bad((d) => (d.distance.loopTotal = 'x'));
  bad((d) => (d.rows = []));
});

test('bentuk dasar salah ditolak', () => {
  for (const x of [null, 1, 'x', [], {}]) assert.throws(() => validateJadwal(x), /tidak valid/);
});

test('esc: karakter markup di-escape', () => {
  assert.equal(esc('<img src=x onerror="a()">'), '&lt;img src=x onerror=&quot;a()&quot;&gt;');
  assert.equal(esc("a&b'c`d"), 'a&amp;b&#39;c&#96;d');
  assert.equal(esc(5), '5');
});

test('pengumuman pembaruan: valid, boleh tidak ada, menolak markup', () => {
  assert.doesNotThrow(() => validateJadwal(withPembaruan()));
  assert.doesNotThrow(() => {
    const d = clone();
    delete d.pembaruan;
    validateJadwal(d);
  });
  const badP = (mut) => {
    const d = withPembaruan();
    mut(d);
    assert.throws(() => validateJadwal(d), /tidak valid/);
  };
  badP((d) => (d.pembaruan.judul = '<img src=x onerror=alert(1)>'));
  badP((d) => (d.pembaruan.id = 'a b'));
  badP((d) => (d.pembaruan.poin = ['a', 'b', 'c', 'd', 'e', 'f', 'g']));
  badP((d) => (d.pembaruan.poin = 'bukan daftar'));
});

test('tautan CCTV: hanya stasiun dikenal dan nama aman', () => {
  bad((d) => (d.cctv.XXX = 'abc'));
  bad((d) => (d.cctv.BKS = 'Bekasi/../x'));
  bad((d) => (d.cctv.BKS = 'javascript:alert(1)'));
});
