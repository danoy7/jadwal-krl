// Perkiraan jarak antarstasiun (km) dan tarif.
import { EK, LC, LT } from './data.js';

const ld = (s) => Math.min(LC[s], LT - LC[s]);

export function dist(a, b) {
  const jk = (s) => (s == 'JAKK' ? ['KPB', 1.8] : [s, 0]);
  const [x, ex] = jk(a);
  const [y, ey] = jk(b);
  let d;
  if (x == y) d = 0;
  else if (EK[x] != null && EK[y] != null) d = Math.abs(EK[x] - EK[y]);
  else if (EK[x] != null) d = EK[x] + ld(y);
  else if (EK[y] != null) d = EK[y] + ld(x);
  else {
    const t = Math.abs(LC[x] - LC[y]);
    d = Math.min(t, LT - t);
  }
  return d + ex + ey;
}

// Rp3.000 untuk 25 km pertama, +Rp1.000 tiap 10 km berikutnya.
export const fare = (d) => (d <= 25 ? 3000 : 3000 + 1000 * Math.ceil((d - 25) / 10));
