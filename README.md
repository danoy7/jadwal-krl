# Jadwal Commuter Line

> Aplikasi tidak resmi, tidak berafiliasi dengan KAI Commuter.

Aplikasi web satu halaman (bahasa Indonesia) berisi jadwal KRL **semua lin** berdasarkan Gapeka 2026 (versi berkas 26 Desember 2026): Lin Bogor, Cikarang, Rangkasbitung, Tangerang, Tanjung Priok, Bandara, Merak, dan Walahar. Penerus aplikasi Jadwal Commuter Line Bekasi dengan arsitektur yang sama (core murni + UI, data terpisah berhash, CSP ketat, hemat kuota, sengaja tidak offline).

Fitur:

- **Cari Jadwal** antarstasiun di lin mana pun. Bila tidak ada KA langsung, aplikasi menyusun rute dengan **pindah KA** (maksimal 2 kali, atau 4 kali dari ujung Lin Bandara, Merak, dan Walahar serta untuk pasangan yang tidak terjangkau dengan 2 kali pindah, mis. Lin Tangerang ke JIS; minimal 4 menit untuk pindah peron), lengkap dengan stasiun transit dan waktu tunggu. Mode "harus tiba paling lambat" dan rute awal Bekasi–Manggarai (atau pencarian terakhir). Rute tidak ditulis di alamat; tautan lama (`#r=BKS-THB`) tetap bisa dibuka, lalu alamatnya dibersihkan. KA Bandara (tiketnya berbeda) hanya ditawarkan untuk rute bandara atau bila menjadi satu-satunya KA langsung, mis. Sudirman Baru–Bogor. Saringan "Semua Rute / Langsung / Pindah KA" hanya muncul bila rute itu punya keduanya.
- **KA berikutnya di layar awal**: sebelum mencari, tiga KA berikutnya untuk rute yang tertera sudah tampil; ketuk untuk melihat semua jadwal.
- **Stasiun terdekat**: di pemilih stasiun, jarak lurus dari lokasi pengguna (`core/jarak.js`, koordinat dari `geo.json`).
- **Rute favorit**: bintang di atas hasil menyimpan rute di perangkat (localStorage `jkrl_rute`, tanpa server); tiap rute menampilkan KA berikutnya (atau KA pertama besok bila sudah habis); satu ketukan mencari KA dari sekarang, dengan tombol arah pulang.
- **Tidak memutar lewat cabang lain Lin Cikarang**: untuk rute di dalam Manggarai–Kampung Bandan, atau antara Cikarang–Jatinegara (dan Matraman) dan Manggarai–Tanah Abang, dua arah, KA lewat Pasar Senen tidak ditawarkan (`detour` di `core/route.js`). Sebaliknya, antara Rajawali–Pondok Jati dan Jatinegara–Cikarang, dua arah, KA lewat Manggarai tidak ditawarkan. Pada keduanya, KA yang memutar tetap tampil larut malam, sesudah semua pilihan lain habis (`lastResort`). Rute pindah KA yang lebih cepat ikut tampil di Semua Rute.
- **Dini hari**: pukul 00.00–02.59 masih hari operasi semalam, tetapi pencarian untuk pukul 03.00 ke atas memakai tanggal hari itu (`dawnDate` di `cari.js`). Bila KA sudah habis, layar awal menampilkan KA pertama.
- Pada jam yang sama, **Jadwal Seharian** dan **Daftar Lin** menampilkan hari yang akan dimulai (`dawnDay` di `util.js`), bukan hari operasi semalam.
- **KA terakhir** untuk rute yang dicari disebut di bawah hasil (`lastRow` di `cari.js`, dihitung oleh `lastJourney` di `route.js`). Bila KA langsung sudah habis tetapi masih bisa dengan pindah KA, keduanya dibedakan.
- **Sinyal lemah**: sesudah 8 detik jadwal belum juga termuat, muncul pesan dan tombol "Coba Lagi" (`bootSlow` di `boot.js`); pemuatannya tetap berjalan.
- **Nama lin**: tombol "Nama Lin" di Peta dan pemilih stasiun menampilkan nama di samping ikon.
- **Selalu terkini**: jam formulir mengikuti waktu sampai diubah pengguna; hasil dan jenis hari diperbarui saat aplikasi dilihat lagi atau hari operasi berganti pukul 03.00 (`dayCheck` di `nav.js`, `refreshStale` di `cari.js`).
- **Pencarian stasiun** menerima singkatan ("jkt kota") dan salah ketik ringan ("mangarai"). Daftar singkatan ada di `src/js/core/cocok.js`.
- **Tombol Kembali**: pindah menu dan pemilih stasiun masuk riwayat browser (`histPush` di `util.js`, `popstate` di `nav.js`).
- **Layar lebar** (mulai 1000 px, `src/css/wide.css`): menu di kiri, isi menu di sebelahnya, dan peta selalu tampil di kanan. Di ponsel peta tetap menu tersendiri.
- **Per Stasiun**: "Berangkat terdekat" (papan keberangkatan langsung per lin dan arah) dan "Jadwal seharian" (dibuka dari KA berikutnya, dengan lompatan per jam).
- **Peta**: jalur rel dan stasiun di atas OpenStreetMap, dengan rangkaian KRL tampak atas (8 sampai 12 kereta menurut lin, diatur di `src/js/core/rangkaian.js`) yang bergerak menurut jadwal (bukan GPS) dan saringan per lin.
- **Tampilan**: selalu terang, biru sebagai warna aplikasi, warna lin untuk informasi. Aturannya ada di `docs/panduan-merek.md`. Ikon layanan bercincin: B, C, R, T, TP, A, LM, LW, M, S, BK, CB.
- **Mode Perjalanan**: tombol **Mulai Perjalanan** di dalam kartu (hanya untuk jadwal hari ini). Menuntun naik, sisa stasiun, bersiap turun, pindah, dan KA pengganti; keterlambatan dapat diisi sendiri. Logikanya di `core/perjalanan.js`, tampilannya di `ui/perjalanan.js` dan `css/perjalanan.css`, dibangun bersama `ui/hidup.js` menjadi `assets/jalan.*` yang diunduh `ui/jalan.js` sesudah aplikasi tersusun. Nama fungsi aplikasi yang dipakainya didaftar di `TRIP_NAMES` (`scripts/build.js`). Perjalanan disimpan di perangkat (`jkrl_jalan`) sampai diakhiri atau 60 menit sesudah tiba. Aplikasi web tidak bisa memberi peringatan saat ditutup.
- **Halaman pertama yang hidup** (`ui/hidup.js`; semuanya hanya tersimpan di perangkat):
  - **Arah pagi dan sore**: arah yang dicari dicatat per paruh hari (`jkrl_arah`, paling banyak sekali per paruh hari). Sesudah dua kali, rute terakhir dan favorit berbalik sendiri pada paruh hari lainnya (`arah` di `ui/cari.js`).
  - **Posisi KA** pada kartu KA terdekat yang belum berangkat, di KA Berikutnya dan di hasil pencarian: perkiraan menurut jadwal, bukan GPS.
  - **Sambutan** untuk pengguna baru (`jkrl_sapa`) dan **Hal Baru pada Aplikasi** untuk pengguna lama. Untuk mengumumkan pembaruan, ganti isinya di `ui/hidup.js` dan tanggal `BARU` di `ui/jalan.js`. Nomor versi di footer diambil dari `version` di `package.json`.
  - **Petunjuk** yang masing-masing tampil sekali (`jkrl_tips`), **Lihat di Peta** di dalam kartu, dan **Catatan Perjalanan** (`jkrl_catat`), yang bertambah setiap kali Mode Perjalanan sampai di tujuan: jumlah perjalanan, lama di kereta, grafik per hari, dan rute tersering tiap bulan.
- **Jika tertinggal**: di bawah tiap titik pindah pada kartu, KA berikutnya dan pukul tibanya (`backup` di `core/perjalanan.js`).
- **Penanda jalur**: bila suatu rute dilayani lewat Manggarai dan juga Pasar Senen (mis. Bekasi–Angke), kartu menulis "via Manggarai" atau "via Pasar Senen" sebagai pengganti tujuan KA (tujuannya ada di dalam kartu), dan papan Per Stasiun menulisnya di baris nomor KA (`lewat` di `core/trips.js`).
- **Ikuti KA**: tombol di kartu rincian KA pada Peta. Peta bergeser bersama KA itu (`follow` di `peta.js`) sampai peta digeser sendiri, KA lain dipilih, atau KA tiba. Posisinya tetap perkiraan menurut jadwal.
- **Daftar Lin**: jumlah KA, KA pertama/terakhir per arah, daftar stasiun termasuk cabang. Pilihan jenis harinya hanya berlaku di layar itu; Per Stasiun dan Peta selalu memakai jadwal hari ini.
- **Jenis hari**: KA di daftar `weekdayOnly` (bertanda "Hanya Hari Kerja") tidak beroperasi pada Sabtu, Minggu, dan Libur Nasional. Dipilih otomatis dari tanggal, termasuk libur nasional (daftar `HOLIDAYS` di `src/js/core/time.js`, dari SKB 3 Menteri 2026 dan 2027; cuti bersama tetap hari kerja). Perbarui daftar itu setiap SKB baru terbit. Waktu dihitung sebagai UTC+7 tetap, jadi tidak terpengaruh zona waktu perangkat.
- Full Racket dan KA yang berganti nomor (mis. 2115 → 5776 di Duri) ditampilkan sebagai satu perjalanan "tetap di kereta".

## Deploy

Langkah lengkap dari membuat repo GitHub, pull request, sampai deploy ke Vercel ada di `DEPLOY.md`.

## Struktur

```
src/
  index.html            kerangka halaman ({{CSS_URL}}, {{JS_URL}}, {{CSP}} diisi saat build)
  data/
    jadwal.json         lin, pola lintasan, stasiun, jarak, Full Racket, lanjutan, KA batal libur, baris Gapeka
    transit.json        moda lain per stasiun (MRT, LRT)
    geo.json            koordinat stasiun dan jalur rel dari OpenStreetMap (dibuat oleh tools/geo.py)
    kode.json           kode dan nomor stasiun peta resmi
    peta.json           peta skematik lama, tidak dipakai lagi (dibuat oleh tools/layout.py)
  vendor/               Leaflet 1.9.4 (BSD-2), dimuat hanya di menu Peta
  js/core/              logika murni tanpa DOM, diuji otomatis
    data.js  time.js  trips.js  route.js  board.js  position.js  validate.js  escape.js
  js/ui/                lapisan tampilan: util, picker, cari, stasiun, peta, lintas, nav
  css/                  base (token), components, board, map, skin, pemberitahuan, daftar-lin, cards, wide, mendatar, huruf-besar
tools/                  extract.py (PDF -> tabel), convert.py (tabel -> jadwal.json), lin-tambahan.py (Lin Bandara, Merak, dan Walahar), geo.py (jalur rel dari OSM), layout.py (peta skematik lama), merek.mjs (ikon dan gambar pratinjau)
docs/                   panduan-merek.md
public/                 manifest, ikon, og.jpg (pratinjau tautan), 404.html, robots.txt, sw.js (kill-switch)
scripts/                build.js, headers.js, serve.js
tests/                  uji unit (node:test) dan e2e (Playwright)
```

## Perintah

| Perintah           | Fungsi                                                       |
| ------------------ | ------------------------------------------------------------ |
| `npm run build`    | membuat `dist/` (kerangka HTML, aset berhash, data terpisah) |
| `npm run serve`    | melayani `dist/` di http://127.0.0.1:8080                    |
| `npm test`         | uji unit logika inti dan validasi data                       |
| `npm run test:e2e` | uji di browser sungguhan (jalankan build dulu)               |
| `npm run lint`     | ESLint                                                       |
| `npm run check`    | lint, tes, lalu build                                        |

## Format data

Baris Gapeka: `<no KA> <pola> <stasiun awal> <jam HHMM atau Ls ...>`, misalnya `1125 B1 DP 0405 0409 ... Ls ... 0504`.
`patterns` berisi urutan stasiun tiap pola (per lin dan arah); jam di baris dipetakan berurutan mulai dari stasiun awal. `Ls` berarti KA tidak berhenti. Jam yang lebih kecil dari sebelumnya berarti lewat tengah malam.

## Mencoba di iOS Simulator

```
npm run build && npm run serve
open -a Simulator
xcrun simctl openurl booted http://127.0.0.1:8080/
```

Server lokal melepas `upgrade-insecure-requests` dari CSP karena Safari memaksa HTTPS juga di localhost; header produksi tetap memuatnya.

## Memperbarui Gapeka dari PDF KAI Commuter

```
python3 -I tools/extract.py Jadwal.pdf /tmp/raw.json     # butuh pdfplumber
cp src/data/jadwal.json /tmp/lama.json
python3 -I tools/convert.py /tmp/raw.json src/data/jadwal.json /tmp/lama.json
python3 -I tools/lin-tambahan.py Basoetta.pdf Merak.pdf Wilayah_2.pdf src/data/jadwal.json   # Lin Bandara, Merak, dan Walahar
npm test && npm run build
```

Lin Bandara (`A`), Lin Merak (`L`), dan Lin Walahar (`W`, PDF "Wilayah 2") punya PDF dan tata letak sendiri. `convert.py` tidak membawanya, jadi `lin-tambahan.py` selalu dijalankan sesudahnya. Stasiun KRL yang dilintasi KA Bandara dicatat `Ls` agar jalurnya di peta mengikuti rel; aplikasi tidak menyebutnya sebagai stasiun yang dilewati (`serves` di `trips.js`). Di `lines`, `extra` berarti lin di luar jaringan KRL (dari ujungnya perjalanan boleh lebih dari 3 KA), dan `only` berarti lin itu hanya ditawarkan bila asal atau tujuan cuma dilayani lin itu.

`extract.py` membaca posisi setiap jam di halaman dan memetakannya ke kolom stasiun terdekat, sehingga sel kosong (stasiun yang tidak dilalui) tidak menggeser data. `convert.py` memeriksa jam tidak mundur, relasi cocok dengan stasiun awal/akhir, dan setiap ruas punya jarak. Bila jumlah KA berubah, sesuaikan angka di `tests/data.test.js`, `tests/build.test.js`, dan `tests/boot.test.js`.

Sesuaikan `UPDATED` dan `EFFECTIVE` di `convert.py`. Lin yang tidak ada di PDF diambil dari berkas lama.

Kereta luar biasa (KLB) disimpan di `events`: `{ "name", "dates": ["2026-12-29"], "trains": ["D1/10436"] }`.
KA itu hanya tampil pada tanggalnya (hari operasi, jadi pukul 00.20 malam itu ikut tanggal sebelumnya).
Setelah acaranya lewat, KLB tidak tampil lagi dan boleh dihapus.

Cukup unggah dua berkas baru: `dist/data/jadwal.<hash>.json` dan `dist/data/version.json`.

Catatan dari PDF versi 26 Desember 2026 (dibuat KAI Commuter untuk konser BTS):

- PDF tidak memuat Lin Tanjung Priok; datanya tetap dari berkas 3 Desember 2026.
- KA 1175F tertulis relasi `Clt - Jakk`, tetapi jamnya mulai dari kolom Bogor (06.11). Aplikasi mengikuti jam di tabel.
- KA 5707 tertulis relasi `Mri-Ak`, tetapi ada jam di Kampung Bandan (06.44). Aplikasi mengikuti jam di tabel.
- Catatan lanjutan KA Tangerang tercetak di antara dua baris; pasangannya ditetapkan di `convert.py` (2115 → 5776, 5747 → 2124).

## Pemberitahuan (info gangguan, perubahan jadwal)

Pemberitahuan dibaca dari `data/pemberitahuan.json` setiap aplikasi dibuka (nama tetap, tanpa cache
lama). Tampil sebagai satu baris di Cari Jadwal; mengetuknya membuka halaman
Pemberitahuan. Hanya yang berlaku pada tanggal hari ini (WIB) yang tampil; Gangguan dan Penting di atas.

Cara memperbarui (tidak ada menu pengelola; semua lewat deploy berkas):

1. Ubah `src/data/pemberitahuan.json`, di komputer atau langsung di GitHub (ikon pensil).
2. Buat pull request. `npm run build` menolak isian yang salah, jadi situs yang tayang tetap aman.
3. Merge; Vercel men-deploy sendiri dan penumpang melihatnya saat membuka aplikasi.

Isi (`body`): tiap baris menjadi paragraf; baris berawalan `- ` menjadi daftar. Untuk acara dengan KLB, isi
`"event"` dengan nama acara di `jadwal.json` (mis. `"KLB Konser BTS"`): tanggal dan jam KA ditampilkan
otomatis, jadi tidak perlu diketik ulang. `"theme": "bts"` memberi warna ungu konser BTS,
`"theme": "tahunbaru"` warna merah Tahun Baru. Bila acaranya tidak sama dengan masa tampil pengumuman, isi `"dates"`
(mis. `["2026-12-31", "2027-01-01"]`): tanggal itu yang ditulis di kartu. Bila ada beberapa pengumuman, judulnya digabung dalam satu
baris di Cari Jadwal; isi `"short"` (maks. 32 huruf, mis. `"Tarif Rp1"`) agar judul itu ringkas.

Contoh satu butir di dalam `items`:

```json
{
  "id": "gangguan-manggarai-5-jan",
  "level": "gangguan",
  "title": "Gangguan Sinyal di Manggarai",
  "body": "Perjalanan Lin Bogor dan Lin Cikarang terlambat.",
  "lines": ["B", "K"],
  "from": "2027-01-05",
  "until": "2027-01-05"
}
```

- `id`: huruf kecil, angka, dan tanda hubung; harus unik. Pakai `id` baru agar tampil lagi sebagai "Baru".
- `level`: `info`, `penting`, atau `gangguan`. `title` paling panjang 90 huruf, `body` 600 huruf (`\n` = baris baru).
- `lines`: `B` Bogor, `K` Cikarang, `R` Rangkasbitung, `T` Tangerang, `P` Tanjung Priok, `A` Bandara, `L` Merak, `W` Walahar; `[]` bila umum.
- `from` dan `until`: `YYYY-MM-DD`, boleh `""`. Tanggal mengikuti hari operasi, yang berganti pukul 03.00.
  `until` boleh memakai jam WIB, mis. `2026-12-30T04:00`: pengumuman hilang tepat pada jam itu.
- `updated`: tanggal berkas terakhir diubah.

Isi divalidasi ketat (`src/js/core/notice.js`) dan selalu ditampilkan sebagai teks.

## Daftar Lin dan headway

Kode dan gayanya (`ui/lintas.js`, `core/headway.js`, `css/daftar-lin.css`) berada di berkas kedua bersama Mode Perjalanan, diunduh sesudah aplikasi tampil.

Daftar Lin menghitung headway (selang antar-KA) dari Gapeka, per lin dan arah
(`src/js/core/headway.js`): rata-rata dan selang terlama untuk sibuk pagi 06.00–09.00, siang
10.00–15.00, sibuk sore 16.00–19.00, dan malam 20.00–24.00, ditambah grafik jumlah KA per jam.

Supaya transparan:

- Bawaannya dihitung di stasiun yang paling banyak keberangkatan KA lin itu, dan nama stasiunnya
  selalu ditulis ("Dihitung di St. Citayam: 181 dari 194 KA arah ini berangkat dari sini").
- Pengguna bisa memilih stasiun lain. Di stasiun ujung (mis. Bogor untuk arah Bogor) yang dihitung
  adalah kedatangan.
- Daftar relasi (stasiun awal → akhir) menunjukkan jumlah KA tiap relasi dan menandai relasi yang
  tidak lewat stasiun hitung, mis. KA Depok → Jakarta Kota tidak terhitung di Citayam.

## Jaringan, kuota, dan banyak pengguna sekaligus

Aplikasi ini sepenuhnya statis: tidak ada server aplikasi, basis data, atau API yang bisa kewalahan.
Semua berkas dilayani CDN Vercel dari lokasi terdekat pengguna, jadi lonjakan pengguna (jam sibuk,
gangguan besar) ditangani CDN, bukan oleh satu server.

- Kunjungan pertama sekitar 65 KB terkompresi (data jadwal ~32 KB).
- Aset dan data jadwal berhash di-cache satu tahun (`immutable`): dari browser yang sama tidak
  diminta lagi sampai Gapeka/aplikasi berubah.
- `index.html`, `version.json` (~100 byte), dan `pemberitahuan.json` divalidasi ulang dengan ETag
  (`no-cache`); bila tidak berubah, jawabannya 304 tanpa isi.
- Menu Peta mengunduh Leaflet dan jalur rel (~52 KB, sekali saja) serta gambar peta OpenStreetMap sesuai area yang dilihat. Di ponsel, halaman awal tidak memuatnya; di layar lebar peta langsung dimuat.
- Server gambar OSM gratis tanpa jaminan layanan ([aturan pemakaian](https://operations.osmfoundation.org/policies/tiles/)). Bila pengguna sudah banyak, ganti `OSM` di `src/js/ui/peta.js` dan `img-src` di `scripts/headers.js` ke penyedia berbayar.
- Pencarian rute, papan, peta, dan headway dihitung di perangkat pengguna, tidak ada beban di server.
- Tab yang lama terbuka hanya mengecek `version.json` paling sering tiap 30 menit.

Header cache dan keamanan dibuat dari `scripts/headers.js` menjadi `dist/vercel.json` dan `dist/_headers`.

## Keamanan

Ringkasnya (rincian di `SECURITY.md`):

- **SQL injection tidak berlaku**: tidak ada basis data, server, atau kueri. Data hanya berkas JSON
  statis yang dibaca, divalidasi ketat (fail-closed), dan tidak pernah dieksekusi.
- **XSS**: CSP ketat (`script-src 'self'`, `script-src-attr 'none'`, tanpa `eval`/inline script),
  semua teks data lewat `esc()`, masukan alamat (`#r=`) dan `localStorage` dicek terhadap kode stasiun
  yang sah (termasuk menolak `__proto__`).
- **Clickjacking & penyusupan bingkai**: `frame-ancestors 'none'` dan `X-Frame-Options: DENY`.
- **Data rusak/diubah**: hash SHA-256 jadwal dicek sebelum dipakai; pemberitahuan divalidasi per kolom.
- **Transport**: HSTS satu tahun, `upgrade-insecure-requests`, `Referrer-Policy: no-referrer`,
  `Permissions-Policy` mematikan kamera, mikrofon, dll. Lokasi hanya untuk situs ini, diminta saat tombol Stasiun Terdekat ditekan, dihitung di perangkat, dan tidak disimpan atau dikirim.
- **Rantai pasok**: satu pustaka runtime, Leaflet, disimpan di repo (`src/vendor/`) dan disajikan dari situs sendiri; npm hanya untuk alat build dan uji.
- **Kunjungan**: Vercel Web Analytics menghitung jumlah kunjungan. Rute di belakang `#` dibuang sebelum dikirim (`privateVisits` di `boot.js`).
- **Pihak luar lain**: gambar peta dari `tile.openstreetmap.org`, saat peta tampil (menu Peta di ponsel; langsung di layar lebar). Server OSM menerima alamat IP pengguna, area peta yang dilihat, dan nama situs (tanpa rute).
- **Pelaporan celah**: `/.well-known/security.txt`.

## Batasan

- Aplikasi tidak menampilkan tarif. Tabel jarak hanya dipakai untuk membuat dan memeriksa data, dan tidak ikut dikirim ke pengguna (jarak terpendek di jaringan; beberapa ruas, seperti Maja–Rangkasbitung dan Lin Tanjung Priok, memakai nilai perkiraan).
- Posisi KA di peta adalah perkiraan dari Gapeka, bukan GPS. KA dianggap melaju rata di antara dua perhentian.
- Gangguan dan keterlambatan hari ini tidak tampil.
- Daftar libur nasional diisi manual sampai akhir 2027; tambahkan tahun berikutnya setelah SKB terbit.
