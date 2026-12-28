# Panduan Merek: Jadwal Commuter Line

## Nama dan janji

- Nama lengkap: **Jadwal Commuter Line**. Nama pendek (di bawah ikon ponsel): **Jadwal KRL**.
- Janji: "Cari KRL berikutnya, lengkap dengan tempat pindahnya."
- Keterangan wajib di Bantuan dan pratinjau tautan: "Aplikasi tidak resmi, tidak berafiliasi dengan KAI Commuter."
- Jangan memakai logo KAI atau KAI Commuter. Karena nama aplikasi memuat "Commuter Line" (keputusan pemilik,
  28 Desember 2026), keterangan "Aplikasi tidak resmi" wajib tetap terlihat.

## Gaya bahasa

Jelas, jujur, tenang, hemat kata. Sapa pengguna dengan "Anda".

| Pakai                    | Jangan                          |
| ------------------------ | ------------------------------- |
| lin (Lin Bogor)          | lintas, line, jalur Bogor       |
| KA (satu perjalanan)     | kereta, KRL untuk satu nomor KA |
| pindah KA                | transit, oper                   |
| ketuk                    | klik, tap                       |
| pukul 07.14              | jam 07:14                       |
| Perkiraan menurut jadwal | posisi langsung, real-time      |

Tombol dan judul memakai huruf besar di awal kata: "Lihat Jadwal". Bila data berupa perkiraan, katakan.

## Warna

Kode warna hanya ditulis di `:root` dalam `src/css/base.css`. Di tempat lain pakai tokennya; tes menolak kode warna
langsung, token mati, dan pasangan warna yang kontrasnya kurang.

| Token             | Warna                 | Dipakai untuk                                                      |
| ----------------- | --------------------- | ------------------------------------------------------------------ |
| `--pri`           | `#0c6fd6`             | Tombol utama, tingkat Info                                         |
| `--hl`            | `#0b5cc2`             | Teks tautan, teks pilihan aktif                                    |
| `--pilih`         | campuran `--pri` 14%  | Latar pilihan aktif: menu, tab, dan filter                         |
| `--bg` / `--card` | `#eef6fb` / `#ffffff` | Latar halaman / kartu                                              |
| `--soft`          | `#e9f4fb`             | Latar tenang di dalam kartu                                        |
| `--tx` / `--mu`   | `#0a2340` / `#44617c` | Teks / teks sekunder                                               |
| `--on`            | `#ffffff`             | Teks di atas warna penuh                                           |
| `--ok`            | `#0b7a4c`             | Berangkat, tersingkat, tiba                                        |
| `--warn`          | `#9c4f00`             | Tingkat Penting, KA terakhir, tidak berhenti                       |
| `--bad`           | `#d23434`             | Tingkat Gangguan, kesalahan, hapus                                 |
| `--yel`           | `#ffb800`             | Posisi KA, bintang, angka baru; teks di atasnya selalu `--tx`      |
| `--yel-m`         | `#ffe38f`             | Awal gradasi baris pengumuman (ke `--yel`); teks di atasnya `--tx` |
| `--ungu`          | `#6a4cc7`             | Lencana "Paling dekat" dengan jam tiba                             |

Satu makna satu warna: pemberitahuan Penting berwarna `--warn` di daftarnya; baris pengumuman di Cari Jadwal selalu kuning.

Pengumuman bertema: isi `"theme": "bts"` di `pemberitahuan.json` untuk warna ungu konser BTS
(`--bts-1` `#b37eb5`, `--bts-2` `#a27eac`, `--bts-3` `#9b6c9a`, `--bts-4` `#87588e`, `--bts-5` `#5f2568`). Teks hanya
memakai atau berada di atas `--bts-4` dan `--bts-5`; tiga warna yang lebih muda untuk hiasan.
Tema `tahunbaru` (merah, `--thb-1` sampai `--thb-5`) mengikuti aturan yang sama.

Warna lin hanya untuk informasi lin, bukan hiasan atau status: Bogor `#E21F26`, Cikarang `#27AAE1`,
Rangkasbitung `#8CC63F`, Tangerang `#B5651D`, Tanjung Priok `#E24A96`. Sebagian terlalu terang untuk
teks, jadi warnanya hanya untuk cincin ikon, garis, dan batang; huruf di dalam ikon memakai `--tx`. Kontras teks minimal 4,5:1. Tema selalu terang.

## Huruf dan sudut

Huruf bawaan perangkat (`system-ui`). Skala ada di `src/css/base.css`; tes menolak ukuran di luar skala.

- Huruf: 13 (keterangan pendek), 15 (teks isi), 16, 18, 20, 24 px, ditulis dalam rem agar mengikuti setelan huruf
  browser. Ukuran 12 px hanya di dalam grafik, lencana kecil, dan atribusi peta.
- Tebal (700) hanya untuk jam, nama stasiun, judul, dan tombol utama.
- Sudut: 4 (elemen kecil), 12 (tombol dan kolom), 16 (kartu), 999 (pil).

- Jarak: 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28 px.
- Bayangan: `--lift` untuk kartu, `--lift-btn` untuk tombol utama.
- Garis batas kolom isian: `--bdk` (`#6f8aa1`), kontras minimal 3:1. Garis batas lain: `--bd`.
- Fokus keyboard: garis 3 px `--fokus`, biru tua di latar terang dan putih di kepala.
- Respons: semua tombol menggelap tipis saat disorot mouse dan lebih gelap saat ditekan. Aturannya satu, di
  `base.css`; jangan membuat gaya tekan sendiri per tombol.

- Ketebalan huruf: 400, 500, 600, 700.
- Transparansi: `--o-mati` (tidak tersedia, sudah lewat), `--o-redup` (diredupkan), `--o-samar` (teks pendamping).
- Lapisan: `--z-…`. Angka 1 sampai 5 hanya untuk urutan di dalam satu komponen.

## Komponen

| Komponen        | Kelas                  | Kapan dipakai                                                                            |
| --------------- | ---------------------- | ---------------------------------------------------------------------------------------- |
| Tombol utama    | `.go`                  | Satu per layar, untuk aksi terpenting. Biru penuh, sudut 16                              |
| Tombol sekunder | `.ghost`               | Aksi pendamping. Latar putih, teks `--hl`, bergaris                                      |
| Tombol teks     | `.lnk`                 | Pindah halaman atau bantuan; tinggi sentuh tetap 44 px                                   |
| Pilihan         | `.seg` + `.on`         | Memilih satu dari beberapa. Yang aktif `--pilih` dan teks `--hl` tebal                   |
| Kolom isian     | `input`, `select`      | Huruf 16 px (lebih kecil membuat iPhone memperbesar halaman), garis `--bdk`, sudut 12    |
| Kartu           | `.f`, `.r`, `.fb`      | Latar `--card`, sudut 16, bayangan `--lift`, tanpa garis tepi; lin dikenali dari ikonnya |
| Lencana penuh   | `.kb.fast` `.lo` `.am` | Hal yang membedakan satu KA dari yang lain; paling banyak satu atau dua per kartu        |
| Lencana tenang  | `.kb.ol` `.wd`, `.stt` | Keterangan dan hitung mundur                                                             |

Warna tidak boleh menjadi satu-satunya pembeda: selalu sertai dengan teks atau ikon.

## Logo dan ikon

- Ikon: `public/favicon.svg` (tab peramban, ikon ponsel, pratinjau tautan). Gambarnya muka KRL yang sama dengan siluet
  di header (`src/index.html`, kelas `.ha`), tanpa logo KAI. Bila siluetnya berubah, sesuaikan ikonnya.
- `node tools/merek.mjs` membuat ulang `icon-192.png`, `icon-512.png`, dan `og.jpg`.
- Jangan mengubah warna atau memutar ikon. Muka KRL harus tetap di dalam zona aman 80% (ikon bulat Android).
