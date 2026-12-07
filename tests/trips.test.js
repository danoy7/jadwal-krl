import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTrips, T, TC, dst, partner, buildCombined, canBoard } from '../src/js/core/trips.js';
import { N } from '../src/js/core/data.js';

test('parseTrips: baris sederhana', () => {
  const [t] = parseTrips(['5703 M MRI 0437 0441 0443']);
  assert.equal(t.no, '5703');
  assert.equal(t.ty, 'M');
  assert.equal(t.via, 'via Manggarai');
  assert.deepEqual(
    t.st.map((x) => x[1]),
    [277, 281, 283],
  );
  assert.equal(t.st[0][0], 'MRI');
});

test('parseTrips: Ls menjadi null dan jam melewati tengah malam bertambah 1440', () => {
  const [t] = parseTrips(['5178 N AK 2355 2359 Ls 0012']);
  assert.equal(t.via, 'via Manggarai');
  assert.equal(t.st[2][1], null);
  assert.equal(t.st[3][1], 12 + 1440);
  assert.ok(t.st.every((s) => s[0]));
});

test('parseTrips: baris yang bukan perjalanan diabaikan', () => {
  assert.equal(parseTrips(['', 'catatan bebas', '  ']).length, 0);
});

test('T: jumlah perjalanan sesuai Gapeka yang dimuat', () => {
  assert.equal(T.length, 391);
});

test('dst: tujuan akhir; KA gabungan selalu Kampung Bandan', () => {
  const t = T[0];
  assert.equal(dst(t), N[t.st[t.st.length - 1][0]]);
  assert.equal(dst({ ty: 'C', st: [] }), 'Kampung Bandan');
});

test('partner: pasangan Full Racket', () => {
  assert.equal(partner({ no: '6003' }), '5704'); // pengecualian di data
  assert.equal(partner({ no: '5501' }), '5502'); // ganjil -> +1
  assert.equal(partner({ no: '5502' }), null);
  assert.equal(partner({ no: '6089' }), null); // lanjut ke Jakarta Kota
  assert.equal(partner({ no: '5023' }), null); // bukan Full Racket
});

test('TC: rangkaian Full Racket konsisten', () => {
  assert.ok(TC.length > 0);
  for (const c of TC) {
    assert.equal(c.ty, 'C');
    assert.match(c.note, /^Tetap di kereta · lanjut KA \d+\w* di Kampung Bandan · jeda \d+ menit$/);
    assert.equal(c.st.filter((s) => s[2] === 'dep').length, 1);
    const jeda = +c.note.match(/jeda (\d+)/)[1];
    assert.ok(jeda >= 0 && jeda < 60, `${c.no} jeda ${jeda}`);
  }
  assert.deepEqual(
    buildCombined(T).map((c) => c.no),
    TC.map((c) => c.no),
  );
});

test('parseTrips: jenis P dan Q lewat Pasar Senen', () => {
  assert.equal(parseTrips(['6001 P CKR 0433 0437 0440'])[0].via, 'via Pasar Senen');
  assert.equal(parseTrips(['5001 Q KPB 0433 0437 0440'])[0].via, 'via Pasar Senen');
});

test('KA 5004 baru melayani penumpang mulai Matraman, bukan Manggarai', () => {
  const t = T.find((x) => x.no === '5004');
  assert.equal(canBoard(t, 'MRI'), false);
  assert.equal(canBoard(t, 'MTR'), true);
  assert.equal(canBoard(t, 'BKS'), true);
  assert.equal(
    canBoard(
      T.find((x) => x.no === '5002'),
      'MRI',
    ),
    true,
  );
});

test('KA 5701 ada di data dan baru melayani penumpang mulai Sudirman', () => {
  const t = T.find((x) => x.no === '5701');
  assert.ok(t);
  assert.deepEqual(
    t.st.map((s) => s[0]),
    ['MRI', 'SUD', 'SUDB', 'THB', 'DU', 'AK', 'KPB'],
  );
  assert.equal(canBoard(t, 'MRI'), false);
  assert.equal(canBoard(t, 'SUD'), true);
  assert.equal(canBoard(t, 'KPB'), true);
});

test('partner: nomor berakhiran huruf berpasangan dengan akhiran yang sama (Gapeka 7 Desember)', () => {
  assert.equal(partner({ no: '6057A' }), '6058A');
  assert.equal(partner({ no: '5571A' }), '5572A');
  assert.equal(partner({ no: '5573A' }), '5574A');
  assert.equal(partner({ no: '6061A' }), '6062A');
  assert.equal(partner({ no: '6075A' }), '6076A');
  assert.equal(partner({ no: '6058A' }), null);
  const nomor = buildCombined(T).map((c) => c.no);
  for (const p of [
    '6057A → 6058A',
    '5571A → 5572A',
    '5573A → 5574A',
    '6061A → 6062A',
    '6075A → 6076A',
  ])
    assert.ok(nomor.includes(p), p);
});

test('Gapeka 7 Desember: KA baru dan KA yang diganti', () => {
  const ada = (no) => T.some((t) => t.no === no);
  assert.ok(ada('5200A') && ada('6058A'));
  assert.ok(!ada('5760') && !ada('5758') && !ada('6057'));
  const k = T.find((t) => t.no === '6058A');
  assert.equal(dst(k), N.CKR); // kini lanjut sampai Cikarang
  assert.equal(T.find((t) => t.no === '6075A').st[0][0], 'CKR');
});
