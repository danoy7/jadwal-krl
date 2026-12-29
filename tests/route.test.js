import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, TC, forDay, lewat, duaJalur } from '../src/js/core/trips.js';
import {
  direct,
  markSlower,
  network,
  journeys,
  earliest,
  waits,
  revisit,
  latest,
  lastJourney,
  detour,
  lastResort,
  MIN_TRANSFER,
} from '../src/js/core/route.js';

const K = forDay(T, 'K');
const KC = forDay(TC, 'K');
const net = network([...K, ...KC]);
const h = (s) => +s.slice(0, 2) * 60 + +s.slice(3);

test('direct: KA langsung urut jam dan berhenti di kedua stasiun', () => {
  const Z = direct('BOO', 'JAKK', K, KC);
  assert.ok(Z.length > 100);
  for (const z of Z) {
    assert.ok(z.y > z.x);
    assert.equal(z.t.st[z.i][0], 'BOO');
    assert.equal(z.t.st[z.j][0], 'JAKK');
  }
  for (let i = 1; i < Z.length; i++) assert.ok(Z[i].x >= Z[i - 1].x);
});

test('direct: lanjutan tanpa pindah kereta (Full Racket) dipakai bila melewati sambungan', () => {
  const Z = direct('THB', 'GST', K, KC); // via Manggarai ke Kampung Bandan, lanjut via Pasar Senen
  assert.ok(Z.some((z) => z.t.legs && z.t.no == '5509 → 5510'));
  const z = Z.find((x) => x.t.no == '5509 → 5510');
  assert.ok(z.j >= z.t.cut);
  // Kampung Bandan sendiri tidak memakai perjalanan gabungan
  assert.ok(direct('THB', 'KPB', K, KC).every((x) => !x.t.legs));
});

test('direct: tidak ada KA langsung antarlintas yang tidak tersambung', () => {
  assert.equal(direct('TNG', 'BOO', K, KC).length, 0);
  assert.equal(direct('RK', 'TPK', K, KC).length, 0);
});

test('markSlower: KA langsung yang kalah menunjuk keberangkatan yang lebih baik', () => {
  const L = forDay(T, 'L');
  const Z = markSlower(direct('BKS', 'THB', L, forDay(TC, 'L'), new Set()));
  const slow = Z.find((z) => z.t.no.startsWith('6057'));
  assert.equal(slow.x, h('16:45'));
  assert.deepEqual(slow.dom, { dep: h('16:51'), arr: h('17:34') });
  for (const z of Z) {
    const better = Z.some((o) => (o.x >= z.x && o.y < z.y) || (o.x > z.x && o.y == z.y));
    assert.equal(!!z.dom, better, z.t.no);
  }
});

test('journeys: Tangerang ke Nambo dengan dua kali pindah KA, waktu pindah cukup', () => {
  const J = journeys(net, 'TNG', 'NMO', h('06:00'), h('08:00'));
  assert.ok(J.length >= 1);
  for (const j of J) {
    assert.equal(j.legs[0].t.st[j.legs[0].i][0], 'TNG');
    assert.equal(j.legs.at(-1).t.st[j.legs.at(-1).j][0], 'NMO');
    assert.ok(j.dep >= h('06:00') && j.dep <= h('08:00'));
    waits(j).forEach((w) => assert.ok(w >= MIN_TRANSFER));
    for (let n = 1; n < j.legs.length; n++)
      assert.equal(j.legs[n].t.st[j.legs[n].i][0], j.legs[n - 1].t.st[j.legs[n - 1].j][0]);
  }
});

test('journeys: semua pasangan stasiun utama terjangkau dalam satu hari', () => {
  const S = ['TNG', 'RK', 'NMO', 'BOO', 'CKR', 'TPK', 'JAKK', 'SRP', 'BKS', 'PSE'];
  for (const a of S)
    for (const b of S) {
      if (a == b) continue;
      const j = earliest(net, a, b, h('07:00'));
      assert.ok(j, `${a} -> ${b}`);
      assert.ok(j.legs.length <= 3, `${a} -> ${b} ${j.legs.length} KA`);
    }
});

test('journeys: tidak ada pilihan yang kalah telak (berangkat lebih awal sekaligus tiba lebih lambat)', () => {
  const J = journeys(net, 'RK', 'BKS', h('05:00'), h('08:00'));
  for (const a of J)
    for (const b of J)
      if (a !== b) assert.ok(!(b.dep >= a.dep && b.arr < a.arr && b.legs.length <= a.legs.length));
});

test('journeys: tidak bolak-balik melewati stasiun yang sama', () => {
  // Bekasi ke Purwakarta: langsung ke arah Cikarang, tidak ke Klender Baru dulu lalu kembali
  const P = journeys(net, 'BKS', 'PWK', h('12:58'), h('14:58'), { legs: 5 });
  assert.ok(P.length);
  for (const j of P) {
    assert.equal(j.legs.length, 2);
    assert.equal(j.legs[0].t.st[j.legs[0].j][0], 'CKR');
  }
  const S = ['PWK', 'MER', 'BKS', 'CUK', 'BOO', 'NMO', 'TNG', 'TPK', 'PSE', 'BST', 'JIS', 'SRP'];
  for (const a of S)
    for (const b of S)
      if (a != b)
        for (const j of journeys(net, a, b, h('12:00'), h('13:00'), { legs: 5 })) {
          const rute = j.legs
            .map((l) => `${l.t.no} ${l.t.st[l.i][0]}-${l.t.st[l.j][0]}`)
            .join(', ');
          assert.equal(revisit(j.legs), null, `${a}-${b}: ${rute}`);
          waits(j).forEach((w) => assert.ok(w >= MIN_TRANSFER, rute));
        }
});

test('latest: berangkat paling lambat yang tibanya sama', () => {
  const [j] = journeys(net, 'BKS', 'PWK', h('12:59'), h('13:59'), { legs: 5 });
  assert.equal(j.arr, h('20:17'));
  const o = latest(net, 'BKS', 'PWK', j, { legs: 5 });
  assert.deepEqual([o.dep, o.arr], [h('18:20'), h('20:17')]);
  assert.equal(latest(net, 'BKS', 'PWK', o, { legs: 5 }), null);
});

test('hari libur: KA berakhiran F tidak dipakai', () => {
  const L = forDay(T, 'L');
  assert.ok(L.every((t) => !t.wd));
  assert.ok(!direct('BOO', 'JAKK', L, forDay(TC, 'L')).some((z) => z.t.no == '1149F'));
  assert.ok(direct('BOO', 'JAKK', K, KC).some((z) => z.t.no == '1149F'));
});

test('tidak memutar lewat Pasar Senen untuk stasiun di cabang Manggarai', () => {
  const V = 'CKR TLM CIT TB BKST BKS KRI CUK KLDB BUA KLD JNG MTR MRI SUD SUDB THB DU AK KPB'.split(
    ' ',
  );
  const seg = (x, y) => V.slice(V.indexOf(x), V.indexOf(y) + 1);
  const pairs = new Set();
  const both = (X, Y) =>
    X.forEach((a) => Y.forEach((b) => a != b && pairs.add(a + ' ' + b).add(b + ' ' + a)));
  both(seg('MRI', 'AK'), seg('SUD', 'KPB'));
  both(seg('CKR', 'JNG'), seg('MTR', 'THB'));
  const senen = (l) => l.t.st.slice(l.i, l.j + 1).some((s) => s[0] == 'PSE');
  const cut = network([...K, ...KC], detour('BKS', 'THB'));
  for (const p of pairs) {
    const [a, b] = p.split(' ');
    assert.ok(detour(a, b).has('PSE'), p);
    const Z = direct(a, b, K, KC);
    assert.ok(Z.length > 30 && !Z.some(senen), p);
    const J = journeys(cut, a, b, h('05:00'), h('09:00'));
    assert.ok(J.length && !J.some((j) => j.legs.some(senen)), p);
  }
  // KA arah Pasar Senen tetap boleh dipakai sampai Jatinegara
  const J = journeys(cut, 'CKR', 'THB', h('05:00'), h('23:00'));
  assert.ok(J.some((j) => j.legs.length > 1 && j.legs[0].t.st.some((s) => s[0] == 'PSE')));
  // Rute lain tidak berubah
  for (const [a, b] of [
    ['BKS', 'KPB'],
    ['MRI', 'PSE'],
    ['BOO', 'KMO'],
    ['BKS', 'DU'],
    ['THB', 'GST'],
  ])
    assert.equal(detour(a, b).size, 0, a + b);
});

test('tidak memutar lewat Manggarai antara Rajawali-Pondok Jati dan Jatinegara-Cikarang', () => {
  const X = 'RJW KMO PSE GST KMT POK'.split(' ');
  const Y = 'JNG KLD BUA KLDB CUK KRI BKS BKST TB CIT TLM CKR'.split(' ');
  const mri = (l) => l.t.st.slice(l.i, l.j + 1).some((s) => s[0] == 'MRI');
  const cut = network([...K, ...KC], detour('PSE', 'BKS'));
  for (const [a, b] of X.flatMap((x) =>
    Y.flatMap((y) => [
      [x, y],
      [y, x],
    ]),
  )) {
    assert.ok(detour(a, b).has('MRI') && !detour(a, b).has('PSE'), a + b);
    const Z = direct(a, b, K, KC);
    // Dari Pasar Senen KRL hanya berhenti ke arah Kampung Bandan: harus pindah KA.
    assert.ok(a == 'PSE' ? !Z.length : Z.length > 15, a + b);
    assert.ok(!Z.some(mri), a + b);
    const J = journeys(cut, a, b, h('06:00'), h('09:00'));
    assert.ok(J.length && !J.some((j) => j.legs.some(mri)), a + b);
  }
});

test('lastResort: KA memutar hanya sesudah semua pilihan lain habis', () => {
  const late = (a, b) =>
    lastResort(network([...K, ...KC], detour(a, b)), net, a, b, direct(a, b, K, KC));
  const [j] = late('KMO', 'BKS');
  assert.deepEqual([j.dep, j.arr, j.legs.length], [h('22:48'), h('23:55'), 1]);
  const [c] = late('RJW', 'CKR'); // sambungannya di Kampung Bandan
  assert.deepEqual([c.dep, c.arr, c.legs.length], [h('22:51'), h('24:42'), 2]);
  // Sebaliknya ke Kampung Bandan: lewat Pasar Senen, sesudah KA biasa pukul 22.49
  const M = late('MRI', 'KPB');
  assert.deepEqual([M[0].after, M.at(-1).dep, M.at(-1).arr], [h('22:49'), h('23:52'), h('24:35')]);
  assert.deepEqual(late('BKS', 'THB'), []);
  assert.deepEqual(late('POK', 'BKS'), []); // masih ada KA biasa sampai akhir
  assert.deepEqual(late('BKS', 'KMO'), []);
});

test('lastJourney: sama dengan perjalanan paling akhir dari daftar seharian', () => {
  for (const [a, b] of ['BKS-MRI', 'CKR-DP', 'PI-MRI', 'BOO-TNG', 'KMO-BKS', 'RK-JAKK'].map((x) =>
    x.split('-'),
  )) {
    const n = network([...K, ...KC], detour(a, b));
    const j = lastJourney(n, a, b);
    assert.equal(j.dep, journeys(n, a, b, 0, 1620).at(-1).dep, a + b);
  }
  assert.equal(lastJourney(net, 'BKS', 'XXX'), null);
});

test('jalur: Bekasi-Angke lewat Manggarai atau Pasar Senen, sesuai daftar stasiunnya', () => {
  const jalur = (a, b) => direct(a, b, K, KC).map((z) => lewat(z.t, z.i, z.j));
  for (const [a, b] of [
    ['BKS', 'AK'],
    ['AK', 'BKS'],
    ['JNG', 'KPB'],
  ])
    assert.ok(duaJalur(jalur(a, b)), `${a}-${b}`);
  for (const z of direct('BKS', 'AK', K, KC)) {
    const st = z.t.st.slice(z.i, z.j + 1).map((s) => s[0]);
    assert.equal(lewat(z.t, z.i, z.j), st.includes('KMO') ? 'PSE' : 'MRI', z.t.no);
  }
  // Hanya satu jalur: tidak perlu penanda
  assert.equal(duaJalur(jalur('BKS', 'MRI')), false);
  assert.equal(duaJalur(jalur('BOO', 'JAKK')), false);
});
