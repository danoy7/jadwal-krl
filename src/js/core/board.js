// Logika papan keberangkatan per stasiun (tanpa DOM, sehingga bisa diuji).
import { N, FR } from './data.js';
import { T, dst, canBoard } from './trips.js';
import { fm, dm } from './time.js';
import { dist, fare } from './fare.js';

export const PTY = { J: ['M', 'P'], C: ['N', 'Q'] }; // arah -> jenis KA

export const isFullRacket = (no) =>
  (/^(55|60)/.test(no) && !['6089', '6091', '6093'].includes(no)) || FR.includes(no);

// Semua KA yang berangkat dari stasiun o ke arah d (J = Jakarta, C = Cikarang), urut jam.
export function brdData(o, d, trips = T) {
  const a = [];
  trips.forEach((t) => {
    if (!PTY[d].includes(t.ty)) return;
    const i = t.st.findIndex((z) => z[0] == o && z[1] != null && canBoard(t, o));
    if (i < 0 || i == t.st.length - 1) return;
    a.push({
      m: t.st[i][1],
      no: t.no,
      t,
      v: t.via,
      ar: t.st[t.st.length - 1][1],
      e: t.st[t.st.length - 1][0],
      ls: t.st
        .slice(i + 1)
        .filter((z) => z[1] == null)
        .map((z) => N[z[0]]),
    });
  });
  return a.sort((x, y) => x.m - y.m);
}

// Status: BERANGKAT sampai 1 menit setelah jam berangkat, SEGERA bila sisa <= 3 menit.
export function rowStatus(depMin, nf) {
  const dd = Math.ceil(depMin - nf);
  if (depMin <= nf) return ['go', 'Berangkat'];
  if (dd <= 3) return ['sg', 'Segera'];
  return ['', dd < 60 ? dd + ' menit' : dm(dd)];
}

// Lima KA berikutnya. n0 = menit sekarang, nowFrac = menit sekarang berikut detik.
export function boardRows(o, d, n0, nowFrac, trips = T) {
  const all = brdData(o, d, trips);
  if (!all.length) return null;
  const n = n0 < 180 && all.some((x) => x.m >= n0 + 1440) ? n0 + 1440 : n0;
  const nf = n + (nowFrac - n0);
  const up = all.filter((x) => x.m > nf - 1).slice(0, 5);
  const la = all[all.length - 1];
  const rows = up.map((x) => ({
    k: fm(x.m),
    no: x.no,
    dst: dst(x.t),
    via: x.v,
    f: isFullRacket(x.no),
    la: x === la,
    st: rowStatus(x.m, nf),
    ar: fm(x.ar),
    du: dm(x.ar - x.m),
    tf: fare(dist(o, x.e)),
    ls: x.ls,
  }));
  return { rows, first: all[0].m, n };
}
