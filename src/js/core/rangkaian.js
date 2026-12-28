// Ukuran, jumlah kereta, dan letak rangkaian KRL tampak atas di peta. Digambar oleh ui/rangkaian.js.
import { STL } from './trips.js';

// Panjang dan lebar satu kereta (piksel) per tingkat perbesaran 9..18. Dilebihkan dari skala asli agar
// terlihat, tetapi cukup kecil supaya rangkaian yang beriringan tidak bertumpuk saat peta diperkecil.
const CARL = [0.42, 0.7, 1.2, 2.2, 3.7, 6.2, 10, 16, 24, 36];
const CARW = [2, 2.5, 3.2, 4.2, 5.5, 7.5, 10, 12.5, 15, 17];
const byZoom = (a, z) => {
  const x = Math.min(a.length - 1, Math.max(0, z - 9));
  const i = Math.floor(x);
  return a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i);
};
// l, w: panjang dan lebar satu kereta; step: jarak antarkereta; off: geseran dari garis rel.
export function carSize(z) {
  const l = byZoom(CARL, z);
  const w = byZoom(CARW, z);
  return { l, w, step: l + (w < 5 ? 0 : w * 0.09), off: w / 2 + Math.min(1.5, w * 0.2) };
}

// Jumlah kereta per rangkaian menurut lin. Jadwal tidak memuat jumlah tiap KA, jadi pembagiannya hanya
// variasi yang tetap untuk tiap nomor KA; rangkaian KRL selalu berjumlah genap.
export const CARS = {
  B: [8, 10, 12],
  K: [10, 12],
  R: [10],
  T: [8, 10],
  P: [8],
  A: [6],
  L: [8],
  W: [8],
};
// Lin Merak dan Lin Walahar ditarik lokomotif: yang terdepan digambar sebagai lokomotif.
export const HAULED = new Set(['L', 'W']);
export function carCount(line, no) {
  const a = CARS[line] || [10];
  return a[(parseInt(String(no).replace(/\D/g, ''), 10) >> 1) % a.length];
}

// Seluruh lintasan satu KA dalam koordinat peta tingkat 0, dengan jarak kumulatif.
// project(titik) -> [x, y]; rail(a, b) -> titik-titik rel; at: letak tiap stasiun di lintasan.
// lane: stasiun transit tempat lin ini memakai jalur di sebelah lin lain, [letak, urutan jalur].
// turn: titik (indeks) tempat KA berbalik arah, yaitu KA Bandara di Duri: datang dan pergi lewat rel yang sama.
export function trainPath(line, codes, stations, rail, project) {
  const p = { x: [], y: [], d: [], at: [], lane: [], turn: [] };
  const add = (pt) => {
    const [x, y] = project(pt);
    const k = p.x.length;
    const step = k ? Math.hypot(x - p.x[k - 1], y - p.y[k - 1]) : 0;
    if (k && !step) return;
    p.x.push(x);
    p.y.push(y);
    p.d.push(k ? p.d[k - 1] + step : 0);
  };
  const ends = [];
  codes.forEach((b, i) => {
    if (!i) add(stations[b]);
    else if (codes[i - 1] != b) rail(codes[i - 1], b).forEach(add);
    p.at.push(p.d[p.d.length - 1]);
    ends.push(p.d.length - 1);
    const n = (STL[b] || []).indexOf(line);
    if (n > 0) p.lane.push([p.at[i], n]);
  });
  for (const k of ends) {
    if (!k || k == p.d.length - 1) continue;
    const [u, v, f, g] = [
      p.x[k] - p.x[k - 1],
      p.y[k] - p.y[k - 1],
      p.x[k + 1] - p.x[k],
      p.y[k + 1] - p.y[k],
    ];
    if (u * f + v * g < -0.7 * Math.hypot(u, v) * Math.hypot(f, g)) p.turn.push(k);
  }
  return p;
}
// Titik di letak s pada bagian lintasan antara titik ke-lo dan ke-hi; di luar bagian itu diteruskan lurus.
function pointAt(p, s, lo, hi) {
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (p.d[m] <= s) lo = m;
    else hi = m;
  }
  const g = (s - p.d[lo]) / (p.d[hi] - p.d[lo] || 1);
  return [p.x[lo] + (p.x[hi] - p.x[lo]) * g, p.y[lo] + (p.y[hi] - p.y[lo]) * g];
}

// Letak tiap kereta (dari depan) dalam piksel peta tingkat z: [x, y, sudut]. pos: hasil positions().
// Di ujung lintasan rangkaian tidak melewati rel: ekornya tepat di stasiun awal, kepalanya di akhir.
export function carsAt(path, pos, z) {
  const k = 2 ** z;
  const n = carCount(pos.t.line, pos.t.no);
  const { w, step: px, off } = carSize(z);
  const step = px / k;
  const s = path.at[pos.i] + (path.at[pos.j] - path.at[pos.i]) * pos.f;
  // Bagian lintasan tempat KA berada: di tempat berbalik arah lintasan berakhir, lalu mulai lagi dari
  // sana dengan ekor menjadi kepala. Rangkaian tidak pernah terlipat di dua bagian.
  let k0 = 0;
  let k1 = path.d.length - 1;
  for (const m of path.turn)
    if (s > path.d[m] || path.at[pos.i] >= path.d[m]) k0 = m;
    else k1 = Math.min(k1, m);
  const [from, to] = [path.d[k0], path.d[k1]];
  const long = n * step;
  const half = Math.min(long / 2, (to - from) / 2);
  const head = Math.min(to - half, Math.max(from + half, s)) + half;
  // Di stasiun transit rangkaian pindah bertahap ke jalur sebelah, lalu kembali ke jalurnya.
  const reach = 6 * step;
  const lane = (q) => {
    let v = 0;
    for (const [h, m] of path.lane) {
      const x = Math.min(1, Math.max(0, 2.2 - Math.abs(q - h) / reach));
      v = Math.max(v, m * x * x * (3 - 2 * x));
    }
    return v * (w + 1.2);
  };
  // Titik sambungan di letak q, digeser ke sisi kanan arah jalan supaya KA berlawanan arah berpapasan,
  // bukan bertumpuk.
  const joint = (q) => {
    const [x, y] = pointAt(path, q, k0, k1);
    const [u, v] = pointAt(path, q + step / 2, k0, k1);
    const [f, g] = pointAt(path, q - step / 2, k0, k1);
    const r = Math.atan2(v - g, u - f);
    // Sesudah berbalik arah KA masih di jalur kedatangannya, lalu menyeberang ke sisi kanan.
    const e = k0 ? Math.min(1, Math.max(0, (q - from) / long - 1.1)) : 1;
    const o = (off + lane(q)) * (2 * e * e * (3 - 2 * e) - 1);
    return [x * k - Math.sin(r) * o, y * k + Math.cos(r) * o];
  };
  const out = [];
  let q = head;
  let a = joint(q);
  for (let i = 0; i < n; i++) {
    // Jarak antarsambungan dibuat tetap, juga di sisi dalam tikungan yang lebih pendek dari relnya.
    let go = step;
    let b = joint(q - go);
    for (let t = 0; t < 2; t++) {
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      go *= Math.min(1.6, Math.max(0.6, px / (d || px)));
      b = joint(q - go);
    }
    out.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(a[1] - b[1], a[0] - b[0])]);
    q -= go;
    a = b;
  }
  return out;
}
