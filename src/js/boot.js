// Pemuatan data jadwal. Data dipisah dari aplikasi supaya Gapeka bisa diperbarui tanpa build ulang.
// Aplikasi sengaja TIDAK bisa dipakai offline: setiap dibuka, version.json (puluhan byte, tanpa cache)
// diminta lebih dulu. Berkas data bernama berhash sehingga di-cache lama oleh peramban dan hanya
// diunduh lagi ketika Gapeka berubah. Hemat kuota: kunjungan berikutnya hanya ~100 byte untuk data.

import { validateJadwal } from './core/validate.js';

let loadedFile = null;

// Pemberitahuan (kecil) diminta bersamaan dengan jadwal, supaya sudah siap saat halaman tampil.
export let noticeReq = null;
export function requestNotices() {
  noticeReq = fetch('data/pemberitahuan.json', { cache: 'no-cache' }).catch(() => null);
}

// Pesan error kecil untuk pengguna. Teks error SENGAJA tidak ditampilkan (bisa membocorkan detail).
export function installErrorBanner() {
  window.addEventListener('error', () => {
    if (document.getElementById('errBanner') || !document.body) return;
    const d = document.createElement('div');
    d.id = 'errBanner';
    d.setAttribute('role', 'alert');
    d.style.cssText =
      'background:var(--card,#fff);color:var(--bad,#d23434);padding:10px;margin:10px;border-radius:12px;font:600 13px system-ui';
    d.textContent = 'Terjadi kesalahan pada aplikasi. Muat ulang halaman ini.';
    document.body.insertBefore(d, document.body.firstChild);
  });
  // Gagal saat antarmuka disusun (mis. browser terlalu lama): tanpa ini layar berhenti di "Memuat jadwal…".
  window.addEventListener('unhandledrejection', () =>
    bootMsg(
      'Aplikasi belum bisa ditampilkan',
      'Muat ulang halaman ini. Jika tetap gagal, perbarui browser Anda.',
    ),
  );
}

// Vercel Web Analytics (dimuat sesudah berkas ini) mengirim alamat halaman. Rute di belakang tanda #
// dibuang dulu, supaya asal dan tujuan yang dicari pengguna tidak ikut terkirim.
export function privateVisits(w = window) {
  w.vaq = w.vaq || [];
  w.vaq.push(['beforeSend', (e) => ({ ...e, url: e.url.split('#')[0] })]);
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const sha256 = async (buf) => hex(await crypto.subtle.digest('SHA-256', buf));

export async function loadJadwal(fetchImpl = fetch, base = 'data/', digest = sha256) {
  const v = await fetchImpl(base + 'version.json', { cache: 'no-cache' });
  if (!v.ok) throw new Error('version.json ' + v.status);
  const ver = await v.json();
  if (!ver || typeof ver.file !== 'string' || !/^jadwal\.[0-9a-z-]{4,32}\.json$/.test(ver.file)) {
    throw new Error('version.json tidak valid');
  }
  const d = await fetchImpl(base + ver.file);
  if (!d.ok) throw new Error(ver.file + ' ' + d.status);
  const bytes = await d.arrayBuffer();
  // Keutuhan: hash isi harus sama dengan yang dicatat di version.json (mencegah berkas rusak atau diubah sebagian).
  if (!/^[0-9a-f]{64}$/.test(ver.sha256 || '') || (await digest(bytes)) !== ver.sha256) {
    throw new Error('hash data tidak cocok');
  }
  const data = validateJadwal(JSON.parse(new TextDecoder().decode(bytes)));
  loadedFile = ver.file;
  return data;
}

function bootMsg(title, text) {
  const box = document.getElementById('boot');
  if (!box) return;
  box.className = 'n bootErr';
  box.innerHTML = `<b>${title}</b><br>${text}<br><button id="bootRetry" type="button">Coba Lagi</button>`;
  document.getElementById('bootRetry').onclick = () => location.reload();
}

// Pada sinyal lemah, permintaan bisa menggantung lama tanpa pernah gagal. Pemuatan tetap berjalan; pengguna
// diberi tahu dan bisa mengulang.
export const bootSlow = (ms = 8000) =>
  setTimeout(
    () =>
      bootMsg(
        'Koneksi lambat',
        'Jadwal masih dimuat. Jika terlalu lama, periksa sinyal, lalu coba lagi.',
      ),
    ms,
  );

export function showBootError(err) {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  bootMsg(
    offline ? 'Tidak ada koneksi internet' : 'Jadwal belum bisa dimuat',
    'Aplikasi ini memerlukan internet untuk memuat jadwal terbaru. Sambungkan ke internet, lalu coba lagi.',
  );
  if (typeof console !== 'undefined') console.warn('Gagal memuat data:', err && err.message);
}

// Dipanggil setelah seluruh antarmuka siap.
export function bootDone() {
  const main = document.querySelector('main');
  if (main) main.classList.remove('booting');
  const box = document.getElementById('boot');
  if (box) box.remove();
  // Tab yang dibiarkan terbuka lama: cek versi lagi (puluhan byte) dan muat ulang bila Gapeka berganti.
  let last = Date.now();
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || Date.now() - last < 30 * 60 * 1000) return;
    last = Date.now();
    try {
      const v = await fetch('data/version.json', { cache: 'no-cache' });
      const ver = await v.json();
      if (ver.file && ver.file !== loadedFile) location.reload();
    } catch {
      /* offline: biarkan */
    }
  });
}
