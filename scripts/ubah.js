// Menu interaktif untuk mengubah informasi jadwal tanpa menyunting JSON: npm run ubah
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { validateJadwal } from '../src/js/core/validate.js';
import * as L from './ubah-lib.js';

const FILE = new URL('../src/data/jadwal.json', import.meta.url);
let data = JSON.parse(readFileSync(FILE, 'utf8'));
const rl = createInterface({ input: stdin, output: stdout });
const tanya = async (t) => (await rl.question(t)).trim();
const say = (t = '') => console.log(t);

function simpan(ubah) {
  const salinan = L.salin(data);
  try {
    ubah(salinan);
    validateJadwal(salinan);
  } catch (e) {
    say(`\n✖ Tidak disimpan: ${e.message}`);
    say('  Catatan teks hanya boleh huruf, angka, spasi, titik, koma, dan tanda hubung.');
    return false;
  }
  data = salinan;
  writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
  const prettier = new URL('../node_modules/.bin/prettier', import.meta.url).pathname;
  if (existsSync(prettier)) {
    try {
      execFileSync(prettier, ['--write', FILE.pathname], { stdio: 'ignore' });
    } catch {
      /* tampilan JSON tidak wajib dirapikan */
    }
  }
  say('\n✔ Tersimpan di src/data/jadwal.json');
  return true;
}
async function nomorKa(t = 'Nomor KA (4 angka, misalnya 5701): ') {
  const no = await tanya(t);
  return /^\d{4}[A-Z]?$/.test(no) ? no : (say('Nomor KA tidak dikenal.'), null);
}
async function stasiun(t) {
  const kode = L.cariStasiun(data, await tanya(t));
  if (!kode) say('Stasiun tidak ditemukan atau ambigu. Ketik nama lengkap, misalnya Matraman.');
  return kode;
}

async function pengumuman() {
  say('\nPengumuman muncul satu kali di layar setiap pengguna.');
  if (data.pembaruan) say(`Saat ini: "${data.pembaruan.judul}" (${data.pembaruan.tanggal})`);
  const p = await tanya('1) Buat pengumuman baru  2) Hapus pengumuman  0) Kembali: ');
  if (p === '2') return simpan((d) => L.hapusPengumuman(d));
  if (p !== '1') return;
  const judul = (await tanya('Judul (misalnya Jadwal diperbarui): ')) || 'Jadwal diperbarui';
  say('Tulis poin satu per satu. Kosongkan lalu Enter jika sudah selesai (maksimal 6).');
  const poin = [];
  while (poin.length < 6) {
    const x = await tanya(`Poin ${poin.length + 1}: `);
    if (!x) break;
    poin.push(x);
  }
  if (!poin.length) return say('Tidak ada poin, dibatalkan.');
  simpan((d) => L.aturPengumuman(d, { judul, poin }));
}
async function catatan() {
  say('\nCatatan KA tampil pada kartu jadwal. Daftar saat ini:');
  Object.entries(data.notes).forEach(([n, t]) => say(`  ${n}: ${t}`));
  const p = await tanya('1) Tambah atau ubah  2) Hapus  0) Kembali: ');
  if (p !== '1' && p !== '2') return;
  const no = await nomorKa();
  if (!no) return;
  if (p === '2') return simpan((d) => L.hapusCatatan(d, no));
  const t = await tanya('Isi catatan: ');
  if (t) simpan((d) => L.aturCatatan(d, no, t));
}
async function mulaiDari() {
  say('\nKA yang baru melayani penumpang dari stasiun tertentu. Saat ini:');
  Object.entries(data.boardFrom).forEach(([n, c]) => say(`  KA ${n}: dari ${data.stations[c]}`));
  const p = await tanya('1) Tambah atau ubah  2) Hapus  0) Kembali: ');
  if (p !== '1' && p !== '2') return;
  const no = await nomorKa();
  if (!no) return;
  if (p === '2') return simpan((d) => L.hapusMulaiDari(d, no));
  const c = await stasiun('Stasiun pertama yang boleh dinaiki: ');
  if (!c) return;
  const catat = await tanya('Tambahkan juga catatan otomatis di kartu? (y/n): ');
  simpan((d) => {
    L.aturMulaiDari(d, no, c);
    if (catat.toLowerCase() === 'y')
      L.aturCatatan(d, no, `Mulai melayani penumpang dari Stasiun ${d.stations[c]}`);
  });
}
async function cctv() {
  say('\nTautan CCTV (cctv-stasiun.kemenhub.go.id). Saat ini:');
  Object.entries(data.cctv).forEach(([c, s]) => say(`  ${data.stations[c]}: ${s}`));
  const p = await tanya('1) Tambah atau ubah  2) Hapus  0) Kembali: ');
  if (p !== '1' && p !== '2') return;
  const c = await stasiun('Stasiun: ');
  if (!c) return;
  if (p === '2') return simpan((d) => L.hapusCctv(d, c));
  const slug = L.ambilSlugCctv(
    await tanya('Tempel tautan CCTV atau namanya (misalnya manggarai): '),
  );
  if (!slug) return say('Tautan tidak dikenal.');
  simpan((d) => L.aturCctv(d, c, slug));
}
async function jadwalKa() {
  say('\nFormat baris: nomor jenis stasiunAwal jam1 jam2 ...  contoh: 5703 M MRI 0437 0441 0443');
  say('Jenis: M atau P = arah Jakarta, N atau Q = arah Cikarang. Jam ditulis 4 angka, Ls = lewat.');
  const p = await tanya('1) Lihat satu KA  2) Tambah atau ubah KA  3) Hapus KA  0) Kembali: ');
  if (!['1', '2', '3'].includes(p)) return;
  const no = await nomorKa();
  if (!no) return;
  const ada = L.cariBaris(data, no);
  if (p === '1') return say(ada.length ? ada.join('\n') : 'KA itu belum ada di data.');
  if (p === '3') {
    if (!ada.length) return say('KA itu belum ada di data.');
    say(ada[0]);
    if ((await tanya('Hapus baris ini? (y/n): ')).toLowerCase() === 'y')
      simpan((d) => L.hapusBaris(d, no));
    return;
  }
  if (ada.length) say(`Baris saat ini: ${ada[0]}`);
  const b = await tanya('Tulis baris baru lengkap: ');
  if (!b) return;
  if (b.split(/\s+/)[0] !== no) return say('Nomor KA di baris tidak sama dengan yang dipilih.');
  simpan((d) => L.simpanBaris(d, b));
}
const MENU = [
  ['Pengumuman perubahan jadwal (muncul sekali)', pengumuman],
  ['Catatan pada KA tertentu', catatan],
  ['KA yang baru melayani dari stasiun tertentu', mulaiDari],
  ['Tautan CCTV stasiun', cctv],
  ['Jadwal KA (lihat, tambah, ubah, hapus)', jadwalKa],
];
say('Ubah informasi jadwal. Ketik angka menu lalu Enter. Ctrl+C untuk keluar.');
for (;;) {
  say('\n=== Menu ===');
  MENU.forEach(([t], i) => say(`${i + 1}) ${t}`));
  say('0) Selesai');
  const p = await tanya('Pilih: ');
  if (p === '0') break;
  const m = MENU[Number(p) - 1];
  if (m) await m[1]();
}
rl.close();
say('\nLangkah berikutnya:');
say('  npm run build && npm test');
say('  git add -A && git commit -m "Perbarui informasi jadwal" && git push');
