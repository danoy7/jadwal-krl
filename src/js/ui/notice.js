// ===== Pemberitahuan untuk penumpang =====
// Sumber: data/pemberitahuan.json (nama tetap, tanpa cache lama), diubah lewat deploy berkas.
// Masa berlaku mengikuti hari operasi (berganti pukul 03.00), atau jam yang ditulis di `until`.
let NTC = { updated: '', items: [] }; // yang terbit
// Ikon pengeras suara untuk spanduk pengumuman.
const MEGA =
  '<svg viewBox="0 0 24 24"><path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const NMAX = 2; // spanduk yang tampil bersamaan
let NSIG = ''; // pengumuman yang sedang tampil
const nSig = () =>
  activeNotices(NTC.items, opDate())
    .map((n) => n.id)
    .join();
function nRender() {
  const act = activeNotices(NTC.items, opDate());
  NSIG = nSig();
  const ns = LS.get('nseen', []);
  const seen = new Set(Array.isArray(ns) ? ns.filter((x) => typeof x === 'string') : []);
  // Spanduk di Cari Jadwal: dua yang terpenting, sisanya cukup jumlahnya. Setelah dibaca tinggal
  // satu baris (.lama) agar tidak mendesak hasil pencarian.
  const more = act.length - NMAX;
  $('nban').innerHTML = act
    .slice(0, NMAX)
    .map((n, i) => {
      const old = seen.has(n.id);
      return `<button type="button" data-i="${i}" class="nbn lv-${n.level}${nTheme(n)}${old ? ' lama' : ' new'}"><span class="nmg" aria-hidden="true">${MEGA}</span><span class="nbx"><small>${esc(LEVELS[n.level])}${old ? '' : ' <em>Baru</em>'}${more > 0 && i == NMAX - 1 ? ` · +${more} lainnya` : ''}</small><b>${esc(n.title)}</b></span><span class="nbg">Lihat ›</span></button>`;
    })
    .join('');
  $('nls').innerHTML = act.length
    ? act.map((n) => nCard(n)).join('')
    : '<p class="n">Tidak ada pemberitahuan saat ini. Aplikasi ini tidak memantau gangguan dan keterlambatan; periksa di kci.id atau akun @commuterline.</p>';
  $('nsrc').textContent = NTC.updated ? `Diperbarui ${fdate(NTC.updated)}.` : '';
}

function nSeenAll() {
  const act = activeNotices(NTC.items, opDate());
  const ns = LS.get('nseen', []);
  const old = Array.isArray(ns) ? ns.filter((x) => typeof x === 'string') : [];
  LS.set('nseen', [...new Set([...old, ...act.map((n) => n.id)])].slice(-60));
  nRender();
}

async function loadNotices() {
  try {
    const r = await noticeReq;
    if (!r || !r.ok) throw new Error('status ' + (r && r.status));
    NTC = validateNotices(
      await r.json(),
      LK,
      EV.map((e) => e.name),
    );
  } catch (e) {
    // Pemberitahuan opsional: jadwal tetap bisa dipakai bila berkas tidak ada atau rusak.
    console.warn('pemberitahuan tidak dimuat:', e.message);
    NTC = { updated: '', items: [] };
  }
  nRender();
}
$('nban').addEventListener('click', (e) => {
  const b = e.target.closest('.nbn');
  if (!b) return;
  showV('vn');
  // Spanduk kedua langsung ke kartunya, bukan ke pengumuman pertama.
  if (+b.dataset.i) $('nls').children[b.dataset.i].scrollIntoView();
});

nRender();
// Ditunggu sebentar di akhir pemuatan (scripts/build.js) agar spanduk tampil bersama halaman.
const noticeReady = loadNotices();
