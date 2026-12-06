// Fungsi murni untuk mengubah data jadwal tanpa menyunting JSON secara manual (dipakai scripts/ubah.js).
const BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
export const salin = (d) => JSON.parse(JSON.stringify(d));
export function tanggalIndonesia(t = new Date()) {
  return `${t.getDate()} ${BULAN[t.getMonth()]} ${t.getFullYear()}`;
}
const iso = (t) =>
  `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;

// Menerima tautan lengkap CCTV Kemenhub atau hanya nama di ujungnya, misalnya "manggarai".
export function ambilSlugCctv(teks) {
  const s = String(teks || '')
    .trim()
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '');
  const m = /(?:\/live\/)?([a-z0-9-]{2,30})$/i.exec(s);
  return m ? m[1].toLowerCase() : null;
}
// Mencari kode stasiun dari kode, nama lengkap, atau awal nama yang tidak ambigu.
export function cariStasiun(d, teks) {
  const q = String(teks || '')
    .trim()
    .toLowerCase();
  if (!q) return null;
  const daftar = Object.entries(d.stations);
  const persis = daftar.filter(([c, n]) => c.toLowerCase() === q || n.toLowerCase() === q);
  if (persis.length === 1) return persis[0][0];
  const awal = daftar.filter(([, n]) => n.toLowerCase().startsWith(q));
  return awal.length === 1 ? awal[0][0] : null;
}
export function aturPengumuman(d, { judul, poin, sekarang = new Date() }) {
  const base = iso(sekarang);
  let id = base;
  for (let n = 2; id === d.pembaruan?.id; n++) id = `${base}-${n}`;
  d.pembaruan = { id, tanggal: tanggalIndonesia(sekarang), judul, poin };
}
export const hapusPengumuman = (d) => void delete d.pembaruan;
export const aturCatatan = (d, no, teks) => void (d.notes[no] = teks);
export const hapusCatatan = (d, no) => void delete d.notes[no];
export const aturMulaiDari = (d, no, kode) => void (d.boardFrom[no] = kode);
export const hapusMulaiDari = (d, no) => void delete d.boardFrom[no];
export const aturCctv = (d, kode, slug) => void (d.cctv[kode] = slug);
export const hapusCctv = (d, kode) => void delete d.cctv[kode];

const nomorBaris = (r) => r.split(/\s+/)[0];
export const cariBaris = (d, no) => d.rows.filter((r) => nomorBaris(r) === no);
// Menyimpan satu baris Gapeka ("5703 M MRI 0437 0441 ..."): mengganti jika nomor KA sudah ada.
export function simpanBaris(d, baris) {
  const b = String(baris).trim().replace(/\s+/g, ' ');
  const i = d.rows.findIndex((r) => nomorBaris(r) === nomorBaris(b));
  if (i >= 0) d.rows[i] = b;
  else d.rows.push(b);
  return i >= 0 ? 'diubah' : 'ditambah';
}
export function hapusBaris(d, no) {
  const n = d.rows.length;
  d.rows = d.rows.filter((r) => nomorBaris(r) !== no);
  return n - d.rows.length;
}
