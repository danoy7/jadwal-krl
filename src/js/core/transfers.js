// Pencarian rute dengan satu kali pindah KA.
import { T, partner, canBoard } from './trips.js';

export function transfers(a, b, lo, hi) {
  const out = [];
  T.forEach((t) => {
    const i = t.st.findIndex((z) => z[0] == a && z[1] != null && canBoard(t, a));
    if (i < 0) return;
    const dep = t.st[i][1];
    if (dep < lo || dep > hi) return;
    let best = null;
    for (let k = i + 1; k < t.st.length; k++) {
      const c = t.st[k];
      if (c[1] == null || c[0] == b) continue;
      T.forEach((u) => {
        if (u === t) return;
        const p = u.st.findIndex((z) => z[0] == c[0] && z[1] != null && canBoard(u, c[0]));
        if (p < 0) return;
        const w = u.st[p][1] - c[1];
        const pr = c[0] == 'KPB' && partner(t);
        const cont = !!pr && pr == u.no;
        if (pr && !cont) return;
        if (cont ? w < 0 || w > 10 : w < 3 || w > 90) return;
        const q = u.st.findIndex((z, n) => n > p && z[0] == b && z[1] != null);
        if (q < 0) return;
        const arr = u.st[q][1];
        if (!best || arr < best.arr)
          best = { t, u, dep, cont, c: c[0], ar: c[1], d2: u.st[p][1], arr };
      });
    }
    if (best) out.push(best);
  });
  const m = new Map();
  out.forEach((o) => {
    const k = o.u.no + o.c;
    const e = m.get(k);
    if (!e || o.dep > e.dep) m.set(k, o);
  });
  return [...m.values()].sort((x, y) => x.dep - y.dep || x.arr - y.arr).slice(0, 8);
}
