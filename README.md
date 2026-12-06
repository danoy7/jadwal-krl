# Jadwal Commuter Line Bekasi tujuan Bekasi/Cikarang

Aplikasi web satu halaman (bahasa Indonesia) berisi jadwal KAI Commuter berdasarkan Gapeka 2026 (update 1 Desember 2026): Cari Jadwal, Per Stasiun (papan keberangkatan dan jadwal seharian), dan Peta Lin Cikarang dengan posisi KA menurut jadwal. Sengaja **tidak bisa dipakai offline** dan dirancang hemat kuota data (lihat bagian Jaringan dan kuota).

## Struktur

```
src/
  index.html            kerangka halaman ({{CSS}}, {{JS}}, {{LOGO}} diisi saat build)
  data/
    jadwal.json         Gapeka (baris mentah), stasiun, urutan, jarak, Full Racket, catatan KA
    transit.json        moda transit per stasiun
    peta.json           koordinat stasiun di peta
  js/core/              logika murni tanpa DOM, diuji otomatis
    data.js  time.js  trips.js  fare.js  transfers.js  board.js
  js/ui/                lapisan tampilan (DOM): cari, station, map, nav, extras, trainpos, misc
  css/                  base, board, map, components
  assets/logo.png
public/                 manifest.webmanifest, ikon, sw.js (kill-switch), vercel.json dan _headers (header cache)
scripts/build.js        membangun dist/ (aset berhash, data terpisah; minifikasi bila esbuild ada)
scripts/serve.js        server statis lokal dengan header cache seperti produksi
tests/                  uji unit (node:test) dan uji e2e (Playwright)
```

## Perintah

| Perintah               | Fungsi                                                             |
| ---------------------- | ------------------------------------------------------------------ |
| `npm run build`        | membuat `dist/` (kerangka HTML, aset berhash, data terpisah)       |
| `npm run serve`        | melayani `dist/` di http://127.0.0.1:8080 untuk dicoba lokal       |
| `npm test`             | uji unit logika inti dan validasi data (tanpa browser)             |
| `npm run test:e2e`     | uji di browser sungguhan (butuh `playwright`, jalankan build dulu) |
| `npm run lint`         | ESLint                                                             |
| `npm run format:check` | cek format Prettier                                                |
| `npm run check`        | lint, tes, lalu build                                              |

## Jaringan dan kuota

Hasil build (`dist/`):

```
index.html                   kerangka kecil (~3 KB terkompresi), selalu divalidasi ulang
assets/app.<hash>.js|css     kode dan gaya, cache 1 tahun (nama berhash)
assets/logo.<hash>.png
data/version.json            ~30 byte, TIDAK di-cache: penunjuk berkas data terbaru
data/jadwal.<hash>.json      Gapeka, cache 1 tahun, diunduh ulang hanya jika isinya berubah
```

- **Kunjungan pertama:** sekitar 35 KB terkompresi gzip.
- **Kunjungan berikutnya:** hanya `version.json` (~30 byte) dan validasi `index.html`; aset dan data diambil dari cache peramban.
- **Tidak offline:** setiap dibuka, aplikasi meminta `version.json` dengan `cache: 'no-store'`. Bila gagal, muncul pesan "perlu internet" dan tombol coba lagi. `sw.js` sengaja berisi _kill-switch_ yang menghapus service worker dan cache lama di perangkat yang pernah memasangnya.
- Tab yang dibiarkan terbuka lama mengecek `version.json` lagi saat kembali aktif (paling cepat tiap 30 menit) dan memuat ulang bila Gapeka berganti.
- Header cache dan keamanan dibuat otomatis saat build dari `scripts/headers.js` menjadi `dist/vercel.json` dan `dist/_headers` (Vercel, Netlify, Cloudflare Pages). Hosting lain perlu aturan setara: `index.html` no-cache, `/assets/*` dan `/data/jadwal.*` immutable, `/data/version.json` no-store, serta kompresi gzip/brotli.

## Keamanan

Lapisan yang ada (semuanya diuji di `tests/security.test.js`, `tests/validate.test.js`, `tests/boot.test.js`, dan e2e):

- **CSP ketat** (header dan `<meta>`): `script-src 'self'` tanpa inline script dan tanpa eval, `connect-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `frame-ancestors 'none'`. Inline hanya diizinkan untuk **gaya** (atribut `style`), itulah sisa kelemahan CSP.
- **Header lain:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, COOP, CORP, HSTS.
- **Validasi data fail-closed** (`src/js/core/validate.js`): nama, catatan, kode, dan setiap baris Gapeka harus cocok pola ketat; karakter markup ditolak sebelum dipakai.
- **`esc()`** untuk teks data yang masuk ke `innerHTML`; isi `localStorage` (favorit, pencarian terakhir, tema) divalidasi terhadap kode stasiun yang dikenal.
- **Keutuhan data:** `version.json` memuat SHA-256 berkas data; pemuat menolak data yang hash-nya tidak cocok.
- **Penanganan error:** pesan error teknis tidak ditampilkan ke pengguna.

Batasan yang perlu diketahui:

- Hash di `version.json` melindungi dari berkas rusak atau diubah sebagian, **bukan** dari penyerang yang menguasai hosting (ia bisa mengganti kedua berkas sekaligus, atau kodenya). Perlindungan penuh butuh tanda tangan digital (mis. Ed25519) dengan kunci privat yang disimpan di luar hosting.
- Aktifkan autentikasi dua langkah di akun hosting dan domain, dan batasi siapa yang boleh mengunggah.
- Skrip analitik `/_vercel/insights/script.js` hanya ada di Vercel. Hapus tag-nya di `src/index.html` bila tidak diperlukan.
- **Dependensi build** dipatok ke versi tepat di `package.json`, tetapi `package-lock.json` belum ada karena dibuat tanpa akses registry. Jalankan `npm install` sekali dengan internet, commit `package-lock.json`, lalu rutin `npm run audit`. Aplikasi hasil build sendiri tidak punya dependensi runtime.

## Memperbarui Gapeka (tanpa mengganti aplikasi)

1. Edit baris di `src/data/jadwal.json` (`rows`). Format: `<no KA> <jenis M|P|N|Q> <stasiun awal> <jam HHMM atau Ls ...>`.
2. Jalankan `npm test`. Uji data memeriksa kode stasiun, urutan jam, nomor KA ganda, serta rujukan Full Racket, catatan, peta, dan transit.
3. Jika jumlah baris berubah sengaja, perbarui angka di `tests/trips.test.js`, `tests/data.test.js`, dan `tests/build.test.js`.
4. `npm run build`. Nama berkas kode tidak berubah karena data tidak ada di dalamnya, jadi cukup unggah dua berkas: `dist/data/jadwal.<hash baru>.json` dan `dist/data/version.json`. Pengguna langsung mendapat jadwal baru, tanpa mengunduh ulang kode.

## Catatan arsitektur

- Modul `core` adalah ESM murni dan bisa diuji di Node. Saat build, modul digabung berurutan menjadi satu skrip (import dibuang, export dilepas, JSON diinline).
- Lapisan `ui` masih berbagi satu lingkup skrip (variabel seperti `A`, `B`, `V`, `LZ`). Ini warisan versi awal dan menjadi langkah refaktor berikutnya (modul state dan komponen).
- Posisi KA di peta adalah perkiraan berdasarkan Gapeka, bukan GPS.
- Data jadwal dimuat saat berjalan lewat `src/js/boot.js` (`loadJadwal`); modul inti membacanya dari variabel `jadwal`. Saat uji unit, `core/data.js` mengimpor JSON langsung.

## Pengumuman perubahan jadwal

Isi `pembaruan` di `src/data/jadwal.json` (`id`, `tanggal`, `judul`, `poin` maksimal 6 butir). Setiap kali `id` diganti, pengguna lama melihat kotak kuning di bagian atas satu kali sampai menekan "Mengerti". Pengguna baru tidak melihatnya. Penanda tersimpan di localStorage (`krl_upd`). Teks hanya boleh huruf, angka, spasi, titik, koma, dan tanda hubung.

## Mengubah informasi tanpa menyunting JSON

Jalankan `npm run ubah`, lalu pilih menu dengan mengetik angka:

1. Pengumuman perubahan jadwal (muncul satu kali di layar pengguna)
2. Catatan pada KA tertentu
3. KA yang baru melayani penumpang dari stasiun tertentu
4. Tautan CCTV stasiun (boleh menempel tautan lengkap)
5. Jadwal KA: lihat, tambah, ubah, atau hapus satu baris

Setiap perubahan divalidasi lebih dulu dan baru disimpan ke `src/data/jadwal.json` jika benar.
Setelah selesai: `npm run build && npm test`, lalu `git add -A`, `git commit`, `git push`.
Teks catatan dan pengumuman hanya boleh berisi huruf, angka, spasi, titik, koma, dan tanda hubung.
