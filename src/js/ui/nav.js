// ===== Navigasi, jenis hari, tema, dan inisialisasi =====
const VW = ['vc', 'vs', 'vp', 'vl', 'vn', 'vh'];
const SCR = {}; // posisi gulir terakhir tiap menu, dipulihkan saat Kembali

// Perpindahan halus dari menu a ke b. Isi lama sudah disembunyikan (hidden) tetapi masih digambar
// sebentar di tempatnya oleh kelas .keluar; lihat css/skin.css.
function slide(a, b, box) {
  VW.forEach((v) => $(v).classList.remove('masuk', 'keluar'));
  if (CALM.matches) return;
  const dir = VW.indexOf(b) > VW.indexOf(a) ? 1 : -1;
  for (const [v, cls] of [
    [a, 'keluar'],
    [b, 'masuk'],
  ]) {
    const e = $(v);
    if (v == 'vp' && WIDE.matches) continue; // peta tetap di kanan
    e.style.setProperty('--arah', dir);
    if (v == a) for (const k of ['top', 'left', 'width']) e.style.setProperty(k, box[k] + 'px');
    void e.offsetWidth; // memulai ulang animasi bila menu diketuk beruntun
    e.classList.add(cls);
  }
}
VW.forEach((v) =>
  $(v).addEventListener('animationend', (e) => {
    if (e.target != $(v)) return;
    $(v).classList.remove('masuk', 'keluar');
    for (const k of ['top', 'left', 'width']) $(v).style.removeProperty(k);
  }),
);

// byBack: dipanggil oleh tombol Kembali, jadi tidak menambah riwayat. still: tanpa animasi.
function showV(m, byBack, still) {
  if (m == 'vp' && WIDE.matches) m = 'vc'; // peta sudah tampil di kanan
  const from = VIEW;
  const box = $(from).getBoundingClientRect();
  if (m != VIEW) {
    SCR[VIEW] = scroller().scrollTop;
    VIEW = m;
    if (!byBack) histPush();
  }
  document
    .querySelectorAll('#mn button')
    .forEach((y) => y.classList.toggle('on', y.dataset.m == m));
  const at = ['vc', 'vs', 'vp', 'vl'].indexOf(m);
  if (at >= 0) $('mn').style.setProperty('--i', at);
  VW.forEach((v) => ($(v).hidden = v != m && !(v == 'vp' && WIDE.matches)));
  if (m == 'vs') {
    $('pbd')._sig = null;
    ppr();
  }
  mapUpd();
  if (m == 'vl') lintas();
  if (m == 'vn') nSeenAll();
  scroller().scrollTo({ top: (byBack && SCR[m]) || 0 });
  if (m != from && !still) slide(from, m, box);
}
document.querySelectorAll('[data-go]').forEach((x) => (x.onclick = () => showV(x.dataset.go)));
document.querySelectorAll('#mn button').forEach((x) => (x.onclick = () => showV(x.dataset.m)));

document
  .querySelectorAll('[data-back]')
  .forEach((x) => (x.onclick = () => (HOK ? history.back() : showV('vc'))));

// Jenis hari: otomatis dari tanggal, bisa diubah (mis. libur nasional).
const dayUi = () => {
  document
    .querySelectorAll('#day button')
    .forEach((b) => b.classList.toggle('on', b.dataset.d == DAY));
  const auto = dayType();
  const why = dayReason();
  const nm = (d) => (d == 'L' ? '"Sabtu, Minggu, dan Libur"' : '"Hari Kerja"');
  const dn = $('dayn');
  dn.classList.toggle('warn', DAY != auto);
  dn.innerHTML =
    DAY == auto
      ? esc(why ? `Dipilih otomatis: hari ini ${why}.` : 'Dipilih otomatis: hari ini hari kerja.')
      : `<b>Bukan jadwal hari ini.</b> Anda melihat jadwal ${nm(DAY)}, sedangkan hari ini ${esc(
          why || 'hari kerja',
        )} memakai jadwal ${nm(auto)}. <button type="button" id="dayr">Kembali ke Jadwal Hari Ini</button>`;
  // Jenis hari dilipat; terbuka sendiri bila yang dipilih bukan jadwal hari ini.
  $('dyl').textContent =
    `${DAY == 'L' ? 'Sabtu, Minggu, dan Libur' : 'Hari Kerja'}${DAY == auto ? ' (otomatis)' : ''}`;
  if (DAY != auto) $('dyd').open = true;
  const r = $('dayr');
  if (r) r.onclick = () => setDay(auto);
};
document.querySelectorAll('#day button').forEach(
  (b) =>
    (b.onclick = () => {
      if (b.dataset.d == DAY) return;
      setDay(b.dataset.d);
    }),
);
DAYCB.push(() => {
  dayUi();
  if (LZ) go();
  $('pbd')._sig = null;
  ppr();
  mapUpd();
  if (!$('vl').hidden) lintas();
});
dayUi();

// Aplikasi bisa terbuka berhari-hari: saat hari operasi berganti (pukul 03.00), jenis hari, hasil,
// papan, dan peta ikut diperbarui. Pilihan jenis hari dari pengguna tetap dihormati.
let ODATE = opDate();
function dayCheck() {
  if (opDate() == ODATE) return;
  ODATE = opDate();
  setDay(DAYAUTO ? dayType() : DAY);
  nRender();
}
setInterval(() => {
  dayCheck();
  if (!LZ) refreshStale();
}, 20000);
const wake = () => {
  if (document.hidden) return;
  dayCheck();
  refreshStale();
};
document.addEventListener('visibilitychange', wake);
window.addEventListener('pageshow', (e) => e.persisted && wake());

// Tanpa mode offline: bersihkan service worker dan cache versi lama yang pernah terpasang.
try {
  if ('serviceWorker' in navigator)
    navigator.serviceWorker
      .getRegistrations()
      .then((rs) => rs.forEach((r) => r.unregister()))
      .catch(() => {});
  if (window.caches)
    caches
      .keys()
      .then((ks) => ks.forEach((k) => caches.delete(k)))
      .catch(() => {});
} catch (e) {}

// Rute pada alamat (#r=BKS-THB), atau null bila tidak ada atau tidak sah.
function hashRoute() {
  const h = /^#r=([A-Z]{2,4})-([A-Z]{2,4})$/.exec(location.hash);
  return h && isSt(h[1]) && isSt(h[2]) && h[1] != h[2] ? { a: h[1], b: h[2] } : null;
}

// Rute awal: tautan (#r=BKS-THB), pencarian terakhir, atau bawaan.
{
  let r = { a: 'BOO', b: 'JAKK' };
  const l = LS.get('last', null);
  if (l && isSt(l.a) && isSt(l.b) && l.a != l.b) r = { a: l.a, b: l.b };
  r = hashRoute() || r;
  setRoute(r.a, r.b);
  const s = LS.get('st', 'MRI');
  setStp(PS, isSt(s) ? s : 'MRI');
  stInfo();
}
syncNow();
if (/^#r=/.test(location.hash)) {
  go();
  foldForm(!!$('o').querySelector('.r'));
} else $('s').textContent = 'Pilih stasiun asal dan tujuan, lalu tekan Lihat Jadwal.';

// Tombol Kembali/Maju, dan alamat #r= yang diganti saat aplikasi terbuka.
// Halaman yang dimuat ulang kembali ke menu yang tadi dibuka (tersimpan di entri riwayat).
let V0 = 'vc';
try {
  history.scrollRestoration = 'manual';
  if (history.state && VW.includes(history.state.v)) V0 = history.state.v;
  history.replaceState({ v: V0 }, '');
} catch (e) {
  HOK = false;
}
window.addEventListener('popstate', (e) => {
  if (!$('pk').hidden) closePicker(true);
  const r = e.state ? null : hashRoute();
  if (r) {
    setRoute(r.a, r.b);
    showV('vc', true);
    go();
    foldForm(!!$('o').querySelector('.r'));
    return;
  }
  const v = e.state && VW.includes(e.state.v) ? e.state.v : 'vc';
  // Safari sudah menggeser halaman sendiri saat pengguna mengusap dari tepi layar.
  if (v != VIEW) showV(v, true, e.hasUAVisualTransition);
  if (LZ) setUrl();
});

if (V0 != 'vc') showV(V0, true, true);

// Jendela dilebarkan, disempitkan, atau tablet diputar: susun ulang tanpa mengubah menu yang dibuka.
WIDE.addEventListener('change', () => showV(VIEW, true));
if (WIDE.matches) {
  $('vp').hidden = false;
  mapUpd();
}

// Safari di iPhone baru menampilkan gaya :active bila ada pendengar sentuhan.
document.addEventListener('touchstart', () => {}, { passive: true });

// Aksesibilitas: status tombol (kelas .on) disalin ke atribut ARIA.
{
  const sync = (btn) => {
    const on = btn.classList.contains('on');
    // Menu utama adalah navigasi: menu yang terbuka ditandai sebagai halaman saat ini.
    if (!btn.closest('#mn')) btn.setAttribute('aria-pressed', on);
    else if (on) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  };
  const obs = new MutationObserver((list) => list.forEach((m) => sync(m.target)));
  const watch = (root) =>
    root.querySelectorAll('.seg button, .tabs button').forEach((btn) => {
      sync(btn);
      obs.observe(btn, { attributes: true, attributeFilter: ['class'] });
    });
  watch(document);
}
