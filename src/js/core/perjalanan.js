// Mode Perjalanan: di mana penumpang sekarang menurut jadwal, dan KA pengganti bila tertinggal.

// Waktu paling singkat untuk pindah KA; sama dengan MIN_TRANSFER di core/route.js (dijaga tes).
export const PINDAH = 4;

// Perhentian yang masih di depan pada satu KA: [kode, menit], tanpa stasiun sambungan yang dobel.
export const ahead = ({ t, i, j }, n) =>
  t.st.filter(
    (s, k) => k > i && k <= j && s[1] != null && s[1] > n && !(t.legs && k == t.cut - 1 && k != j),
  );

// Tahap perjalanan pada menit n. legs: [{ t, i, j }], late: keterlambatan tiap KA (menit).
// f: 'naik' menunggu KA ke-k, 'ikut' di dalamnya, 'siap' hampir turun, 'lepas' KA sambungannya sudah
// berangkat sebelum penumpang tiba, 'tiba' selesai.
export function tripState(legs, late, n) {
  for (let k = 0; k < legs.length; k++) {
    const d = late[k] || 0;
    const { t, i, j } = legs[k];
    const dep = t.st[i][1] + d;
    const arr = t.st[j][1] + d;
    const nx = legs[k + 1];
    const miss = !!nx && arr >= nx.t.st[nx.i][1] + (late[k + 1] || 0);
    if (n < dep) return { f: 'naik', k, dep, arr, miss };
    if (n < arr) {
      const to = ahead(legs[k], n - d);
      const f = to.length == 1 && arr - n <= 3 ? 'siap' : 'ikut';
      return { f, k, dep, arr, miss, left: to.length, next: to[0] };
    }
    if (!nx) return { f: 'tiba', k, dep, arr, miss };
    if (miss) return { f: 'lepas', k, dep, arr, miss };
  }
}

// Perjalanan berikutnya dari c ke b mulai menit t0. Jaringan dicoba berurutan: yang pertama menghindari rute
// memutar, yang terakhir boleh lewat mana saja supaya larut malam pun tetap ada saran.
// find: bestJourney dari core/route.js, dipinjam dari aplikasi supaya tidak diunduh dua kali.
export function backup(find, nets, c, b, t0) {
  for (const net of nets) {
    const j = find(net, c, b, t0, { legs: 4 });
    if (j) return j;
  }
  return null;
}
