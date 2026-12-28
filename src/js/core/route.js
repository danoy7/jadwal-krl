// Pencarian perjalanan: KA langsung, dan rute dengan pindah KA antar-lintas.
// Rute pindah KA memakai Connection Scan Algorithm (CSA): semua ruas antar-perhentian diurutkan
// menurut jam berangkat lalu dipindai sekali untuk mendapatkan waktu tiba paling awal.

import { PAT } from './data.js';

// Lin Cikarang bercabang di Jatinegara: lewat Manggarai atau lewat Pasar Senen, lalu bertemu lagi di
// Kampung Bandan. Untuk pasangan stasiun di satu cabang, KA lewat cabang lainnya hanya memutar.
const has = (p, ...c) => c.every((x, n) => p.st.indexOf(x) > (n ? p.st.indexOf(c[n - 1]) : -1));
const VIA_MRI = Object.values(PAT).find((p) => has(p, 'JNG', 'MRI', 'THB', 'KPB')).st;
const SENEN = (() => {
  const s = Object.values(PAT).find((p) => has(p, 'JNG', 'PSE', 'KPB')).st;
  return new Set(s.slice(s.indexOf('JNG') + 1, s.indexOf('KPB')));
})();
const MANGGARAI = new Set(VIA_MRI.slice(VIA_MRI.indexOf('JNG') + 1, VIA_MRI.indexOf('KPB')));
const NONE = new Set();

// Stasiun yang tidak boleh dilewati untuk rute a-b (dua arah): cabang Pasar Senen bila rutenya
// di dalam Manggarai-Kampung Bandan, atau antara Cikarang-Jatinegara dan Manggarai-Tanah Abang.
// Matraman, di antara Jatinegara dan Manggarai, mengikuti keduanya. Sebaliknya, antara
// Rajawali-Pondok Jati dan Jatinegara-Cikarang cabang Manggarai yang tidak boleh dilewati.
export function detour(a, b) {
  const at = (c) => VIA_MRI.indexOf(c);
  const [x, y] = [at(a), at(b)].sort((p, q) => p - q);
  const toJng = (c) => at(c) >= 0 && at(c) <= at('JNG');
  if ((SENEN.has(a) && toJng(b)) || (SENEN.has(b) && toJng(a))) return MANGGARAI;
  if (x < 0) return NONE;
  const inner = x >= at('MRI');
  const across = x <= at('MTR') && y >= at('MTR') && y <= at('THB');
  return inner || across ? SENEN : NONE;
}

// Waktu minimal untuk pindah KA di stasiun yang sama (menit).
export const MIN_TRANSFER = 4;

const stopAt = (t, c, from = 0) => {
  for (let k = from; k < t.st.length; k++) if (t.st[k][0] == c && t.st[k][1] != null) return k;
  return -1;
};

// KA langsung dari a ke b. Perjalanan gabungan (tc) hanya dipakai bila naik di KA pertama dan
// turun di KA lanjutannya; selain itu KA tunggalnya sudah mencukupi.
export function direct(a, b, trips, tc = [], avoid = detour(a, b)) {
  const Z = [];
  const add = (t, comb) => {
    const i = stopAt(t, a);
    if (i < 0) return;
    const j = stopAt(t, b, i + 1);
    if (j < 0) return;
    if (comb && (i >= t.cut - 1 || j < t.cut)) return;
    // KA lanjutannya melewati stasiun naik lagi: cukup naik di sana, tidak perlu ikut memutar.
    if (comb && stopAt(t, a, t.cut) >= 0 && stopAt(t, a, t.cut) < j) return;
    if (avoid.size && t.st.slice(i, j).some((s) => avoid.has(s[0]))) return;
    Z.push({ t, i, j, x: t.st[i][1], y: t.st[j][1] });
  };
  trips.forEach((t) => add(t, false));
  tc.forEach((t) => add(t, true));
  return Z.sort((p, q) => p.x - q.x || p.y - q.y);
}

// Tandai KA langsung yang kalah: ada KA lain yang berangkat sama/lebih lambat tetapi tiba lebih cepat
// (atau berangkat lebih lambat dan tiba sama). `dom` = pilihan yang lebih baik itu.
export function markSlower(Z) {
  for (const z of Z) {
    const o = Z.filter((q) => (q.x >= z.x && q.y < z.y) || (q.x > z.x && q.y == z.y)).sort(
      (p, q) => p.y - q.y || q.x - p.x,
    )[0];
    if (o) z.dom = { dep: o.x, arr: o.y };
  }
  return Z;
}

// Jaringan untuk CSA: daftar ruas [indeks KA, indeks stop asal, indeks stop tujuan, jam, jam tiba].
// avoid: stasiun yang tidak boleh dilewati. KA yang melewatinya dipotong menjadi dua bagian terpisah,
// sehingga bagian sebelum dan sesudahnya tetap bisa dipakai untuk pindah KA.
export function network(all, avoid = NONE) {
  const C = [];
  const trips = [];
  all.forEach((t) => {
    let ti = trips.push(t) - 1;
    let pk = -1;
    t.st.forEach((s, k) => {
      if (avoid.has(s[0])) {
        if (pk >= 0) ti = trips.push(t) - 1;
        pk = -1;
        return;
      }
      if (s[1] == null) return;
      if (pk >= 0) C.push([ti, pk, k, t.st[pk][1], s[1]]);
      pk = k;
    });
  });
  C.sort((x, y) => x[3] - y[3] || x[4] - y[4]);
  return { trips, C };
}

const firstConn = (C, t0) => {
  let lo = 0;
  let hi = C.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (C[m][3] < t0) lo = m + 1;
    else hi = m;
  }
  return lo;
};

// Stasiun yang disinggahi dua kali: [KA pertama, letaknya, KA berikutnya, letaknya], atau null.
export function revisit(legs) {
  for (let n = 0; n < legs.length; n++)
    for (let q = legs[n].i; q <= legs[n].j; q++) {
      const [c, m] = legs[n].t.st[q];
      if (m == null) continue;
      for (let k = legs.length - 1; k >= n; k--)
        for (let r = legs[k].j; r >= legs[k].i; r--) {
          if (legs[k].t.st[r][0] != c || legs[k].t.st[r][1] == null) continue;
          if (k == n ? q == legs[n].i && r > q : k > n + 1 || q < legs[n].j || r > legs[k].i)
            return [n, q, k, r];
        }
    }
  return null;
}

// Buang bagian bolak-balik: bila sebuah stasiun disinggahi lagi oleh KA berikutnya, KA itu cukup
// ditunggu di sana. Jam tiba tidak berubah dan jumlah KA tidak bertambah.
export function noBacktrack(legs) {
  for (let v = revisit(legs); v; v = revisit(legs)) {
    const [n, q, k, r] = v;
    legs = [
      ...legs.slice(0, n),
      ...(k > n && q > legs[n].i ? [{ ...legs[n], j: q }] : []),
      ...(r < legs[k].j ? [{ ...legs[k], i: r }] : []),
      ...legs.slice(k + 1),
    ];
  }
  return legs;
}

// Satu kali pindai: untuk tiap jumlah KA (1..max), jam tiba paling awal di b bila berangkat dari a mulai
// jam t0. Jam tiba di setiap stasiun dicatat per jumlah KA, supaya cara yang lebih cepat dengan banyak
// pindah tidak menghapus cara yang sedikit lebih lambat dengan lebih sedikit pindah.
function scan(net, a, b, t0, max, mt, slack) {
  const { trips, C } = net;
  const at = [new Map([[a, { arr: t0 }]])]; // at[k]: stasiun -> tiba terbaik dengan k KA
  const on = [null]; // on[k]: indeks KA -> tempat naiknya sebagai KA ke-k
  for (let k = 1; k <= max; k++) {
    at.push(new Map());
    on.push(new Map());
  }
  let fast = Infinity;
  for (let n = firstConn(C, t0); n < C.length; n++) {
    const [ti, p, q, dep, arr] = C[n];
    if (dep > fast + slack) break;
    const st = trips[ti].st;
    const to = st[q][0];
    let less = Infinity; // tiba terbaik di `to` dengan lebih sedikit KA
    for (let k = 1; k <= max; k++) {
      let bo = on[k].get(ti);
      if (!bo) {
        const s = at[k - 1].get(st[p][0]);
        if (s && s.arr + (k > 1 ? mt : 0) <= dep) on[k].set(ti, (bo = { i: p, prev: s }));
      }
      const cur = at[k].get(to)?.arr ?? Infinity;
      if (bo && to != a && arr < cur && arr < less) {
        at[k].set(to, { arr, leg: { t: trips[ti], i: bo.i, j: q }, prev: bo.prev });
        if (to == b) fast = Math.min(fast, arr);
        less = arr;
      } else less = Math.min(less, cur);
    }
  }
  return at.slice(1).flatMap((m) => {
    const e = m.get(b);
    if (!e) return [];
    let legs = [];
    for (let s = e; s.leg; s = s.prev) legs.unshift(s.leg);
    legs = noBacktrack(legs);
    return [{ legs, dep: legs[0].t.st[legs[0].i][1], arr: e.arr }];
  });
}

// Pilih jumlah KA paling sedikit yang tibanya tidak lebih dari `slack` menit dari yang tercepat.
export function bestJourney(net, a, b, t0, { legs = 3, mt = MIN_TRANSFER } = {}, slack = 10) {
  const all = scan(net, a, b, t0, legs, mt, slack);
  if (!all.length) return null;
  const fast = Math.min(...all.map((j) => j.arr));
  return all
    .filter((j) => j.arr <= fast + slack)
    .sort((x, y) => x.legs.length - y.legs.length || x.arr - y.arr)[0];
}

// Tiba paling awal di b.
export const earliest = (net, a, b, t0, opt) => bestJourney(net, a, b, t0, opt, 0);

const key = (j) => j.legs.map((l) => l.t.no + '@' + l.i + '-' + l.j).join('|');

// Daftar perjalanan (boleh pindah KA) yang berangkat dari a antara lo dan hi.
export function journeys(net, a, b, lo, hi, opt = {}) {
  const { keepDominated, ...eopt } = opt;
  const deps = new Set();
  for (const t of net.trips)
    for (let k = 0; k < t.st.length - 1; k++) {
      const [c, m] = t.st[k];
      if (c == a && m != null && m >= lo && m <= hi) deps.add(m);
    }
  const out = [];
  const seen = new Set();
  for (const t0 of [...deps].sort((x, y) => x - y)) {
    const j = bestJourney(net, a, b, t0, eopt);
    if (!j || j.dep > hi) continue;
    const k = key(j);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(j);
  }
  const dominated = (j) =>
    out.some(
      (o) =>
        o !== j &&
        o.dep >= j.dep &&
        o.arr <= j.arr &&
        o.legs.length <= j.legs.length &&
        (o.dep > j.dep || o.arr < j.arr || o.legs.length < j.legs.length),
    );
  const keep = out.filter((j) => !dominated(j));
  // keepDominated: perjalanan yang kalah tetap dikembalikan, ditandai `dom` = perjalanan yang lebih
  // baik (berangkat lebih lambat dan tiba sama/lebih cepat), agar penumpang tahu kenapa tidak dipilih.
  if (keepDominated) {
    for (const j of out)
      if (!keep.includes(j) && j.legs[0].t.st[j.legs[0].i][1] == j.dep) {
        j.dom = keep
          .filter((o) => o.dep >= j.dep && o.arr <= j.arr)
          .sort((x, y) => x.arr - y.arr || y.dep - x.dep)[0];
        if (j.dom) keep.push(j);
      }
  }
  return keep.sort((x, y) => x.dep - y.dep || x.arr - y.arr);
}

// Berangkat paling lambat dari a yang tibanya tidak lebih lambat dari perjalanan j dan tidak lebih banyak
// pindah; null bila j sendiri sudah yang paling lambat.
export function latest(net, a, b, j, opt = {}) {
  const deps = new Set();
  for (const t of net.trips)
    for (const [c, m] of t.st) if (c == a && m != null && m > j.dep && m < j.arr) deps.add(m);
  for (const t0 of [...deps].sort((x, y) => y - x)) {
    const o = earliest(net, a, b, t0, opt);
    if (o && o.arr <= j.arr && o.legs.length <= j.legs.length) return o;
  }
  return null;
}

// Perjalanan terakhir hari itu dari a ke b; null bila tidak ada. Makin malam berangkat, makin mungkin tidak
// sampai, jadi batasnya cukup dibagi dua terus: jauh lebih ringan daripada menyusun semua perjalanan sehari.
export function lastJourney(net, a, b, opt = {}) {
  const deps = new Set();
  for (const t of net.trips) for (const [c, m] of t.st) if (c == a && m != null) deps.add(m);
  const ts = [...deps].sort((x, y) => x - y);
  let last = null;
  for (let lo = 0, hi = ts.length - 1; lo <= hi; ) {
    const k = (lo + hi) >> 1;
    const j = bestJourney(net, a, b, ts[k], opt);
    if (j) [last, lo] = [j, k + 1];
    else hi = k - 1;
  }
  return last;
}

// Pilihan terakhir: rute memutar yang biasanya disembunyikan (detour), khusus yang berangkat sesudah
// semua pilihan lain habis, agar penumpang larut malam tidak mengira sudah tidak ada KA.
// `after`: berangkatnya pilihan biasa yang terakhir. Z: KA langsung; net: jaringan tanpa cabang yang dihindari; full: jaringan lengkap.
export function lastResort(net, full, a, b, Z, opt = {}) {
  const L = Math.max(...Z.map((z) => z.x), ...journeys(net, a, b, 0, 3000, opt).map((j) => j.dep));
  if (!Number.isFinite(L)) return [];
  return journeys(full, a, b, L + 1, 3000, opt).map((j) => ({ ...j, after: L }));
}

// Waktu tunggu di setiap perpindahan.
export const waits = (j) =>
  j.legs.slice(1).map((l, n) => l.t.st[l.i][1] - j.legs[n].t.st[j.legs[n].j][1]);
