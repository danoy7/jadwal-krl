import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  N,
  LINES,
  PAT,
  FR,
  THR,
  WD,
  EV,
  NT,
  ROWS,
  MCODE,
  TRN,
  HIDEL,
  LNM,
} from '../src/js/core/data.js';
import { T, TC, forDay, ALFA, STL } from '../src/js/core/trips.js';

test('data: jumlah perjalanan per tabel PDF (berkas 26 Desember 2026)', () => {
  assert.equal(ROWS.length, 1284);
  const cnt = (line, dir) => T.filter((t) => t.line == line && t.dir == dir).length;
  assert.equal(cnt('B', 'Jakarta Kota'), 199);
  assert.equal(cnt('B', 'Bogor/Nambo'), 196);
  assert.equal(cnt('K', 'Kampung Bandan/Jakarta Kota'), 195);
  assert.equal(cnt('K', 'Bekasi/Cikarang'), 199);
  assert.equal(cnt('R', 'Tanah Abang'), 106);
  assert.equal(cnt('R', 'Parung Panjang/Rangkasbitung'), 103);
  assert.equal(cnt('T', 'Duri'), 62);
  assert.equal(cnt('T', 'Tangerang'), 62);
  assert.equal(cnt('P', 'Tanjung Priok'), 32);
  assert.equal(cnt('P', 'Jakarta Kota'), 32);
  assert.equal(cnt('A', 'Bandara Soekarno-Hatta'), 35);
  assert.equal(cnt('A', 'Manggarai/Bogor'), 35);
  assert.equal(cnt('L', 'Merak'), 7);
  assert.equal(cnt('L', 'Rangkasbitung'), 7);
  assert.equal(cnt('W', 'Cikampek/Purwakarta'), 7);
  assert.equal(cnt('W', 'Cikarang'), 7);
});

test('data: nomor KA unik dan semua kode stasiun dikenal', () => {
  assert.equal(new Set(T.map((t) => t.no)).size, T.length);
  for (const t of T) for (const [c] of t.st) assert.ok(N[c], `KA ${t.no}: kode ${c}`);
});

test('data: jam setiap KA tidak mundur, awal dan akhir bukan Ls', () => {
  for (const t of T) {
    const m = t.st.map((s) => s[1]).filter((x) => x != null);
    assert.ok(m.length >= 2, `KA ${t.no} kurang dari dua perhentian`);
    for (let i = 1; i < m.length; i++) assert.ok(m[i] >= m[i - 1], `KA ${t.no} jam mundur`);
    assert.notEqual(t.st[0][1], null, `KA ${t.no}`);
    assert.notEqual(t.st.at(-1)[1], null, `KA ${t.no}`);
    assert.ok(m.at(-1) - m[0] < 240, `KA ${t.no} terlalu lama`);
  }
});

test('data: cuplikan sesuai PDF', () => {
  const at = (no, c) => {
    const t = T.find((x) => x.no == no);
    const s = t.st.find((z) => z[0] == c);
    return s && s[1];
  };
  assert.equal(at('1125', 'DP'), 4 * 60 + 5); // Bogor hal. 1 baris 1
  assert.equal(at('1125', 'GMR'), null); // Ls Gambir
  assert.equal(at('1125', 'JAKK'), 5 * 60 + 4);
  assert.equal(at('1501', 'NMO'), 4 * 60 + 55);
  assert.equal(at('1443', 'JAKK'), 24 * 60 + 7); // lewat tengah malam
  assert.equal(at('5505', 'MRI'), 5 * 60 + 3);
  assert.equal(at('5500', 'PSE'), null); // Ls Pasar Senen
  assert.equal(at('1615', 'RK'), 3 * 60 + 55);
  assert.equal(at('1615', 'THB'), 5 * 60 + 39);
  assert.equal(at('2124', 'TNG'), 24 * 60 + 16);
  assert.equal(at('2203', 'JIS'), null);
  assert.equal(at('2265', 'JAKK'), 21 * 60 + 18);
  assert.equal(at('5200A', 'CKR'), 19 * 60 + 13); // Cikarang hal. 8 baris 145
  assert.equal(at('6075A', 'CKR'), 19 * 60 + 2);
  assert.equal(at('1462A', 'BOO'), 18 * 60 + 53);
  assert.equal(at('809/810', 'BOO'), 4 * 60 + 52);
  assert.equal(at('809/810', 'BST'), 6 * 60 + 46);
  assert.equal(at('809/810', 'TEB'), null); // dilintasi tanpa berhenti
  assert.equal(at('939/940', 'MRI'), 23 * 60 + 43);
  assert.equal(at('358', 'MER'), 7 * 60 + 30);
  assert.equal(at('369', 'RK'), 23 * 60 + 6);
  assert.equal(at('372', 'PWK'), 7 * 60 + 51);
  assert.equal(at('384', 'CKP'), 22 * 60 + 33);
  assert.equal(at('384', 'PWK'), undefined); // Jatiluhur berakhir di Cikampek
  assert.equal(at('381', 'KLI'), null);
  assert.equal(at('375', 'KW'), null);
  for (const n of ['6057', '5571', '5573', '6061', '6075', '5758', '5572', '5760', '5132', '5574'])
    assert.ok(!T.some((t) => t.no == n), n + ' sudah diganti');
});

test('data: KA batal Sabtu/Minggu ditandai, Full Racket dan lanjutan merujuk KA yang ada', () => {
  assert.equal(WD.length, 35); // 29 KRL dan 6 KA Bandara
  for (const n of WD) assert.ok(/([AF]|\d{3}F\/\d{3}F)$/.test(n), n);
  const nos = new Set(T.map((t) => t.no));
  for (const n of FR) assert.ok(nos.has(n), `FR ${n}`);
  for (const n of Object.keys(NT)) assert.ok(nos.has(n), `catatan ${n}`);
  for (const [a, b] of Object.entries(THR)) {
    const A = T.find((t) => t.no == a);
    const B = T.find((t) => t.no == b);
    assert.ok(A && B, `${a} -> ${b}`);
    assert.equal(A.st.at(-1)[0], B.st[0][0], `${a} -> ${b} stasiun sambungan`);
    assert.ok(B.st[0][1] >= A.st.at(-1)[1], `${a} -> ${b} jam`);
  }
  assert.equal(TC.length, Object.keys(THR).length);
  assert.equal(THR['2115'], '5776');
  assert.equal(THR['5747'], '2124');
});

test('data: KLB konser hanya ikut pada tanggalnya, dan yang lewat tengah malam ikut malam itu', () => {
  assert.equal(EV.length, 1);
  assert.deepEqual(EV[0].dates, ['2026-12-26', '2026-12-27', '2026-12-29']);
  const klb = T.filter((t) => t.ev);
  assert.equal(klb.length, 13);
  assert.ok(klb.every((t) => t.no.startsWith('D1/')));
  assert.equal(T.filter((t) => t.no.startsWith('D1/')).length, 13);
  const n = (day, date) => forDay(T, day, date).filter((t) => t.ev).length;
  assert.equal(n('K', '2026-12-29'), 13);
  assert.equal(n('L', '2026-12-27'), 13);
  assert.equal(n('K', '2026-12-28'), 0);
  assert.equal(n('K', '2026-12-30'), 0);
  assert.equal(n('K'), 0); // tanpa tanggal (melihat jenis hari lain): tidak tampil
  assert.equal(forDay(T, 'K').length, 1284 - 13);
  assert.equal(forDay(T, 'L').length, 1284 - 13 - 35);
  assert.equal(T.find((t) => t.no == 'D1/10436').st[0][1], 1440 + 20);
  assert.equal(T.find((t) => t.no == 'D1/10422').st.at(-1)[1], 1440 + 86);
  for (const t of T)
    assert.ok(t.st[0][1] >= 180, `KA ${t.no} berangkat sebelum hari operasi mulai`);
});

test('data: jaringan, jarak, peta, dan transit lengkap', () => {
  assert.equal(ALFA.length, 104); // 105 stasiun, Gambir selalu Ls
  assert.ok(!ALFA.includes('GMR'));
  const hubs = ALFA.filter((c) => STL[c].length > 1); // stasiun pindah antarlin
  assert.deepEqual(hubs, [
    'BPR',
    'BOO',
    'CKR',
    'DPB',
    'DU',
    'JAKK',
    'KPB',
    'MRI',
    'RK',
    'RW',
    'SUDB',
    'THB',
  ]);
  const pairs = new Set(
    JSON.parse(readFileSync('src/data/jadwal.json', 'utf8')).distance.map(([a, b]) =>
      [a, b].sort().join('|'),
    ),
  );
  for (const [k, p] of Object.entries(PAT)) {
    assert.ok(LINES[p.line], k);
    for (let i = 0; i < p.st.length - 1; i++)
      assert.ok(
        pairs.has([p.st[i], p.st[i + 1]].sort().join('|')),
        `${k} ${p.st[i]}-${p.st[i + 1]}`,
      );
  }
  // setiap stasiun punya kode peta resmi untuk tiap lin yang melayaninya; peta itu tidak memberi
  // nomor untuk Lin Bandara (A), Lin Merak (L), dan Lin Walahar (W)
  for (const [c, ls] of Object.entries(STL))
    for (const k of ls.filter((x) => !'ALW'.includes(x)))
      assert.ok((MCODE[c] || {})[k] || (HIDEL[c] || []).includes(k), `kode ${c} ${k}`);
  assert.equal(MCODE.MRI.B, 'B9');
  assert.equal(MCODE.MRI.K, 'C13');
  assert.deepEqual(HIDEL, { JAKK: ['K'] });
  for (const [c, ks] of Object.entries(HIDEL))
    for (const k of ks) assert.ok(STL[c].includes(k), c + k);
  for (const [c, m] of Object.entries(TRN)) {
    assert.ok(STL[c], c);
    m.forEach((x) => assert.ok(LNM[x], x));
  }
});

test('geo.json: setiap stasiun dan petak rel ada, bersambung, dan panjangnya masuk akal', () => {
  const geo = JSON.parse(readFileSync(new URL('../src/data/geo.json', import.meta.url), 'utf8'));
  const km = (a, b) => Math.hypot((a[0] - b[0]) * 110.57, (a[1] - b[1]) * 110);
  assert.deepEqual(Object.keys(geo.stations).sort(), Object.keys(N).sort());
  for (const [c, [lat, lon]] of Object.entries(geo.stations))
    assert.ok(lat > -6.75 && lat < -5.9 && lon > 105.95 && lon < 107.55, c);
  for (const p of Object.values(PAT))
    p.st.slice(1).forEach((b, i) => {
      const a = p.st[i];
      const t = geo.tracks[`${a}-${b}`] || [...(geo.tracks[`${b}-${a}`] || [])].reverse();
      assert.ok(t.length >= 2, `${a}-${b}`);
      assert.deepEqual(t[0], geo.stations[a]);
      assert.deepEqual(t.at(-1), geo.stations[b]);
      const len = t.slice(1).reduce((s, q, j) => s + km(t[j], q), 0);
      // rel bandara memang memutar ke barat lewat Tanah Tinggi sebelum masuk area bandara
      const max = [a, b].includes('BST') ? 2.4 : 1.5;
      assert.ok(len < max * km(t[0], t.at(-1)), `${a}-${b} memutar: ${len}`);
    });
});
