# Deploy: GitHub → Pull Request → Vercel

Alur singkat: kode di GitHub, setiap perubahan lewat pull request (PR), CI menguji, Vercel membuat
pratinjau untuk tiap PR, dan setelah PR di-merge ke `main` Vercel otomatis men-deploy ke produksi.

Folder `dist/` **tidak** di-commit. Vercel menjalankan `npm run build` sendiri sesuai `vercel.json`
di akar repo (yang juga memuat header keamanan dan cache).

## 0. Persiapan (sekali saja)

- Node.js 22 atau lebih baru (`node -v`), Git (`git --version`).
- Akun GitHub dan Vercel (masuk ke Vercel dengan akun GitHub). Aktifkan 2FA di keduanya.
- Opsional: GitHub CLI (`brew install gh`, lalu `gh auth login`).

```bash
cd ~/Documents/rnd
unzip ~/Downloads/jadwal-cl-jabodetabek-proyek.zip
cd jadwal-cl-jabodetabek
npm install
npm run check          # lint + uji unit + build
npm run serve          # buka http://127.0.0.1:8080
```

> Repo `danoy7/jadwal-krl` dan situs `jalurbekasi.vercel.app` sudah berjalan. Langkah 1 sampai 4 hanya
> perlu diulang bila memasang dari awal; untuk perubahan sehari-hari mulai dari langkah 5.

## 1. Buat repo di GitHub

Lewat situs: https://github.com/new

- Repository name: `jadwal-krl`
- Public atau Private (keduanya bisa di-deploy Vercel)
- **Jangan** centang Add README, .gitignore, atau license (sudah ada di proyek)
- Create repository

Atau lewat terminal: `gh repo create danoy7/jadwal-krl --public --source=. --remote=origin`

## 2. Push pertama ke GitHub

```bash
git init -b main --object-format=sha1
git add .
git status             # pastikan dist/ dan node_modules/ tidak ikut
git commit -m "Jadwal Commuter Line: versi awal semua lin"
git remote add origin https://github.com/danoy7/jadwal-krl.git
git push -u origin main
```

Buka tab **Actions** di repo: workflow **CI** berjalan (format, lint, uji unit, build, e2e).

## 3. Lindungi cabang main (disarankan)

Settings → Branches → Add branch ruleset (atau Branch protection rule) untuk `main`:

- Require a pull request before merging
- Require status checks to pass → pilih **check** (dari CI)
- Block force pushes

Mulai sekarang perubahan masuk ke `main` hanya lewat PR yang lolos CI.

## 4. Hubungkan ke Vercel

1. https://vercel.com/new → **Import Git Repository** → pilih `jadwal-krl`
   (bila tidak muncul: Adjust GitHub App Permissions → beri akses ke repo ini).
2. Framework Preset: **Other**. Root Directory: `./` (biarkan).
   Build Command, Output Directory, dan Install Command otomatis terbaca dari `vercel.json`.
3. Klik **Deploy**. Setelah selesai, situs ada di `https://jalurbekasi.vercel.app`.
4. Nama domain: Settings → Domains → tambah domain sendiri bila ada.
5. Opsional: Analytics → Enable Web Analytics (aplikasi sudah memuat `/_vercel/insights/script.js`).
6. Settings → Git: pastikan Production Branch = `main`.

## 5. Alur kerja pull request

```bash
git switch main && git pull
git switch -c fitur/nama-perubahan
# ... ubah kode ...
npm run format && npm run check
npm run test:e2e       # perlu Chromium: npx playwright install chromium (sekali)
git add .
git commit -m "Jelaskan perubahan"
git push -u origin fitur/nama-perubahan
```

Lalu di GitHub klik **Compare & pull request** (atau `gh pr create --fill`).

Di halaman PR:

- **CI** harus hijau.
- **Vercel** mengomentari PR dengan tautan **Preview** (situs khusus PR ini). Coba di ponsel.
- Bila sudah benar: **Merge pull request** → Vercel otomatis men-deploy ke produksi (±1 menit).

Setelah merge: `git switch main && git pull && git branch -d fitur/nama-perubahan`.

## 6. Periksa setelah deploy

```bash
curl -sI https://jalurbekasi.vercel.app/ | grep -iE "content-security|strict-transport|x-frame"
curl -s https://jalurbekasi.vercel.app/.well-known/security.txt
```

- https://securityheaders.com → masukkan alamat situs (target nilai A).
- Buka situs di ponsel: Cari Jadwal, Per Stasiun, Peta, Daftar Lin, Pemberitahuan.

## 7. Pekerjaan rutin

- **Pemberitahuan**: ubah `src/data/pemberitahuan.json` (di komputer, atau di GitHub dengan ikon
  pensil → Commit changes → buat PR), lalu merge. Bentuk isinya ada di README.
- **Gapeka baru**: ikuti README bagian "Memperbarui Gapeka dari PDF", lalu PR seperti biasa.
- **Kembali ke versi sebelumnya**: Vercel → Deployments → pilih deploy lama → **Instant Rollback**
  (atau Promote to Production). Setelah itu perbaiki lewat PR.

## Catatan

- `vercel.json` dibuat ulang otomatis oleh `npm run build` dari `scripts/headers.js`. Bila header
  diubah, jalankan build lalu commit `vercel.json` (CI gagal bila tidak sinkron).
- Jangan commit `dist/`, `.env`, `.vercel/`, `.idea/`, atau `*.iml` (sudah ada di `.gitignore`).
- Bila push gagal dengan "does not support this repository's hash algorithm", repo dibuat dengan SHA-256. GitHub hanya menerima SHA-1: hapus `.git`, jalankan `git config --global --unset init.defaultObjectFormat`, lalu `git init -b main --object-format=sha1`.
