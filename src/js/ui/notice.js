// ===== Pemberitahuan untuk penumpang =====
// Sumber: data/pemberitahuan.json (nama tetap, tanpa cache lama), diubah lewat deploy berkas.
// Masa berlaku mengikuti hari operasi (berganti pukul 03.00), atau jam yang ditulis di `until`.
let NTC = { updated: '', items: [] }; // yang terbit
// Ikon pengeras suara untuk baris pengumuman.
const MEGA =
  '<svg viewBox="0 0 24 24"><path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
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
  // Di Cari Jadwal cukup satu baris, berapa pun jumlahnya, agar tidak mendesak hasil pencarian. Yang
  // belum dibaca disebut lebih dulu dan dihitung di lencana; setelah dibaca barisnya meredup (.lama).
  const baru = act.filter((n) => !seen.has(n.id));
  const names = [...baru, ...act.filter((n) => seen.has(n.id))]
    .map((n) => (act.length > 1 && n.short) || n.title)
    .join(', ');
  const say = `${act.length} pemberitahuan${baru.length ? `, ${baru.length} baru` : ''}: ${names}`;
  $('nban').innerHTML = act.length
    ? `<button type="button" class="nbn lv-${act[0].level}${baru.length ? '' : ' lama'}" aria-label="${esc(say)}">${MEGA}<b>${esc(names)}</b>${baru.length ? `<i>${baru.length}</i>` : ''}<span class="chv"></span></button>`
    : '';
  $('nls').innerHTML = act.length
    ? act.map((n) => nCard(n)).join('')
    : '<p class="n">Tidak ada pemberitahuan saat ini. Aplikasi ini tidak memantau gangguan dan keterlambatan; lihat kci.id atau akun @commuterline.</p>';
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
$('nban').onclick = (e) => e.target.closest('.nbn') && showV('vn');

nRender();
// Ditunggu sebentar di akhir pemuatan (scripts/build.js) agar barisnya tampil bersama halaman.
const noticeReady = loadNotices();
