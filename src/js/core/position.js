// Perkiraan posisi KA menurut jadwal (bukan GPS): KA berada di antara dua perhentian dan posisinya
// dihitung dari jam di kedua perhentian itu.
// dwell: lama berhenti (menit) sebelum jam berangkat; bila diisi, KA juga melaju dan melambat bertahap.
export const DWELL = 0.4;

// Bagian jarak yang ditempuh pada bagian waktu x: seperlima awal melaju, seperlima akhir melambat.
export function ease(x) {
  const r = 0.2;
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (x < r) return (x * x) / (2 * r * (1 - r));
  if (x > 1 - r) return 1 - ((1 - x) * (1 - x)) / (2 * r * (1 - r));
  return (x - r / 2) / (1 - r);
}

export function positions(trips, n, dwell = 0) {
  const out = [];
  for (const t of trips) {
    const s = t.st.filter((z) => z[1] != null);
    if (n < s[0][1] || n > s[s.length - 1][1]) continue;
    let k = 0;
    while (k < s.length - 2 && s[k + 1][1] <= n) k++;
    const [a, m0] = s[k];
    const [b, m1] = s[k + 1];
    // Jam di jadwal adalah jam berangkat, kecuali di stasiun terakhir.
    const stop = k + 2 < s.length ? Math.min(dwell, (m1 - m0) * 0.25) : 0;
    const end = m1 - stop;
    const at = n <= m0 ? a : n >= end ? b : null;
    const x = end > m0 ? Math.min(1, Math.max(0, (n - m0) / (end - m0))) : 0;
    out.push({
      t,
      a,
      b,
      i: t.st.indexOf(s[k]), // letak a dan b di t.st (stasiun bisa dilewati dua kali)
      j: t.st.indexOf(s[k + 1]),
      f: dwell ? ease(x) : x,
      at,
      next: n >= end && k + 2 < s.length ? s[k + 2] : s[k + 1],
    });
  }
  return out;
}
