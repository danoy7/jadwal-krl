// ===== Pemuat berkas kedua: Mode Perjalanan dan halaman pertama yang hidup =====
// Kode dan gayanya (ui/perjalanan.js, ui/hidup.js, css/perjalanan.css) berkas terpisah, diunduh sesudah aplikasi
// tersusun, supaya kunjungan pertama tetap ringan.
const BARU = '2026-12-30'; // ganti saat isi Yang Baru di ui/hidup.js diperbarui
let SHOWN = []; // rute tiap kartu hasil (data-k)
let JLN = null;
function jalan() {
  JLN ||= Promise.all([
    loadTag('script', { src: '{{JALAN_JS}}' }),
    loadTag('link', { rel: 'stylesheet', href: '{{JALAN_CSS}}' }),
  ]).then(() =>
    // Nama-nama fungsi aplikasi yang dipinjam, diisi scripts/build.js dari daftar TRIP_NAMES.
    window.modePerjalanan(...PINJAMAN),
  );
  // Gagal diunduh: kartu tetap lengkap tanpa tambahannya, dan dicoba lagi saat kartu dibuka.
  return JLN.catch(() => (JLN = null));
}
$('o').addEventListener(
  'toggle',
  (e) => {
    const d = e.target;
    if (d.open && d.dataset.k) jalan().then((x) => x && x(d, SHOWN[d.dataset.k]));
  },
  true,
);
