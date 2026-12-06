import { test } from 'node:test';
import assert from 'node:assert/strict';
import { N, ORDER, ALFA, FR, NT, EX, MP, LOW, LNM, TRN, ROWS } from '../src/js/core/data.js';
import { T } from '../src/js/core/trips.js';

test('data: semua kode stasiun pada perjalanan dikenal', () => {
  for (const t of T)
    for (const [c] of t.st) assert.ok(N[c], `KA ${t.no}: kode ${c} tidak ada di daftar stasiun`);
});

test('data: pilihan stasiun lengkap dan tanpa duplikat', () => {
  assert.equal(new Set(ORDER).size, ORDER.length);
  for (const c of ORDER) assert.ok(N[c], c);
});

test('data: jam setiap KA tidak mundur dan minimal dua perhentian', () => {
  for (const t of T) {
    const m = t.st.map((s) => s[1]).filter((x) => x != null);
    assert.ok(m.length >= 2, `KA ${t.no} kurang dari dua perhentian`);
    for (let i = 1; i < m.length; i++) assert.ok(m[i] >= m[i - 1], `KA ${t.no} jam mundur`);
    assert.notEqual(t.st[0][1], null, `KA ${t.no} Ls di stasiun awal`);
    assert.notEqual(t.st.at(-1)[1], null, `KA ${t.no} Ls di stasiun akhir`);
  }
});

test('data: nomor KA unik per jenis perjalanan', () => {
  const seen = new Set();
  for (const t of T) {
    const k = t.no + t.ty;
    assert.ok(!seen.has(k), `duplikat ${k}`);
    seen.add(k);
  }
});

test('data: Full Racket, catatan, dan pasangan merujuk KA yang ada', () => {
  const nos = new Set(T.map((t) => t.no));
  for (const n of FR) assert.ok(nos.has(n), `FR ${n}`);
  for (const n of Object.keys(NT)) assert.ok(nos.has(n), `catatan ${n}`);
  for (const [a, b] of Object.entries(EX)) {
    assert.ok(nos.has(String(a)) && nos.has(String(b)), `pasangan ${a}-${b}`);
  }
});

test('data: peta dan transit merujuk stasiun/moda yang ada', () => {
  for (const c of Object.keys(MP)) assert.ok(N[c], `peta ${c}`);
  for (const c of LOW) assert.ok(MP[c], `lintas bawah ${c}`);
  for (const [c, modes] of Object.entries(TRN)) {
    assert.ok(N[c], `transit ${c}`);
    for (const m of modes) assert.ok(LNM[m], `moda ${m}`);
  }
});

test('data: jumlah baris mentah tidak berubah tanpa disengaja', () => {
  assert.equal(ROWS.length, 391);
});

test('data: pilihan stasiun terurut A-Z dan lengkap', () => {
  assert.equal(ALFA.length, ORDER.length);
  const names = ALFA.map((c) => N[c]);
  assert.deepEqual(
    names,
    [...names].sort((a, b) => a.localeCompare(b, 'id')),
  );
});
