// ===== Navigasi, jenis hari, tema, dan inisialisasi =====
const VW = ['vc', 'vs', 'vp', 'vl', 'vn', 'vh'];
const JUDUL = document.title;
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
const viewEnd = (v) =>
  $(v).addEventListener('animationend', (e) => {
    if (e.target != $(v)) return;
    $(v).classList.remove('masuk', 'keluar');
    for (const k of ['top', 'left', 'width']) $(v).style.removeProperty(k);
  });
VW.forEach(viewEnd);

// Bantuan dan Pemberitahuan dibuka dari sebuah tombol: fokusnya pindah ke judul halaman, lalu kembali ke
// tombol itu saat ditutup, sehingga pengguna papan ketik dan pembaca layar tidak kehilangan tempat.
const isSub = (v) => v == 'vn' || v == 'vh' || v == 'vj';
let OPENER = null;
document.querySelectorAll('#vn .vt, #vh .vt').forEach((x) => (x.tabIndex = -1));
function moveFocus(m, from, byBack) {
  if (isSub(m)) $(m).querySelector('.vt').focus({ preventScroll: true });
  else if (isSub(from) && byBack)
    (OPENER?.isConnected ? OPENER : $('nban').querySelector('.nbn'))?.focus({
      preventScroll: true,
    });
}

// byBack: dipanggil oleh tombol Kembali, jadi tidak menambah riwayat. still: tanpa animasi.
function showV(m, byBack, still) {
  if (m == 'vp' && WIDE.matches) m = 'vc'; // peta sudah tampil di kanan
  const from = VIEW;
  const box = $(from).getBoundingClientRect();
  if (isSub(m) && !isSub(from) && !byBack) OPENER = document.activeElement;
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
  document.title =
    m == 'vc' ? JUDUL : `${$(m).querySelector('h2').textContent} · Jadwal Commuter Line`;
  VW.forEach((v) => ($(v).hidden = v != m && !(v == 'vp' && WIDE.matches)));
  if (m == 'vs') {
    // Selama belum pernah memilih stasiun, papannya mengikuti stasiun asal pencarian.
    if (!isSt(LS.get('st', null)) && PS.dataset.c != ca()) {
      setStp(PS, ca());
      stInfo();
    }
    $('pbd')._sig = null;
    ppr();
  }
  mapUpd();
  if (m == 'vl') lintas();
  if (m == 'vn') nSeenAll();
  scroller().scrollTo({ top: (byBack && SCR[m]) || 0 });
  if (m == from || still) return;
  moveFocus(m, from, byBack);
  slide(from, m, box);
}
document
  .querySelectorAll('[data-go]')
  .forEach((x) => (x.onclick = () => (x.focus({ preventScroll: true }), showV(x.dataset.go))));
document.querySelectorAll('#mn button').forEach((x) => (x.onclick = () => showV(x.dataset.m)));

document
  .querySelectorAll('[data-back]')
  .forEach((x) => (x.onclick = () => (HOK ? history.back() : showV('vc'))));

// Tanggal perjalanan (hari ini, besok, atau tanggal lain) dan jenis harinya. Jenis hari otomatis dari
// tanggal, tetapi bisa diubah, mis. bila cuti bersama ternyata memakai jadwal libur.
const DMAX = Object.keys(HOLIDAYS).sort().pop().slice(0, 4) + '-12-31'; // libur sesudahnya belum diketahui
let DLAIN = false; // kolom tanggal sedang dibuka
// Pemilih tanggal di iPhone tetap menawarkan tanggal di luar batas. Alasan tanggalnya tidak dipakai
// disebut tepat di bawah kolomnya.
$('dtl').insertAdjacentHTML('afterend', '<span class="dayn" id="dte" role="status"></span>');
$('dt').setAttribute('aria-describedby', 'dte');
function dateErr(t) {
  if ($('dte').textContent != t) $('dte').textContent = t;
  $('dte').classList.toggle('warn', !!t);
  $('dt').toggleAttribute('aria-invalid', !!t);
}
const dayUi = () => {
  document
    .querySelectorAll('#day button')
    .forEach((b) => b.classList.toggle('on', b.dataset.d == DAY));
  const v = viewDate();
  const next = addDays(opDate(), 1);
  const lain = DLAIN || (VDATE && VDATE != next);
  const pick = lain ? 'l' : VDATE ? 'b' : 'h';
  const names = dayNames();
  document.querySelectorAll('#dts button').forEach((b, n) => {
    b.classList.toggle('on', b.dataset.t == pick);
    if (names[n]) b.textContent = names[n];
  });
  $('dtl').hidden = !lain;
  dateErr('');
  $('dt').min = opDate();
  $('dt').max = DMAX;
  $('dt').defaultValue = opDate(); // tujuan tombol "Reset" di pemilih tanggal iPhone
  if (document.activeElement != $('dt')) $('dt').value = v;
  const auto = autoDay();
  const why = reasonOf(v);
  const nm = (d) => (d == 'L' ? '“Sabtu, Minggu, dan Libur”' : '“Hari Kerja”');
  const hari = VDATE ? dateShort(v) : 'hari ini';
  const dn = $('dayn');
  dn.classList.toggle('warn', DAY != auto);
  dn.innerHTML =
    DAY == auto
      ? esc(`Dipilih secara otomatis: ${hari} ${why || 'hari kerja'}.`) +
        (VDATE ? ' Pukul 00.00–02.59 berarti sesudah tengah malam pada tanggal itu.' : '')
      : `<b>Bukan jadwal ${esc(hari)}.</b> Anda melihat jadwal ${nm(DAY)}, sedangkan ${esc(hari)} ${esc(
          why || 'hari kerja',
        )} memakai jadwal ${nm(auto)}. <button type="button" id="dayr">Kembali ke Jadwal Otomatis</button>`;
  // Dilipat selama jadwal hari ini; terbuka sendiri bila yang dipilih bukan itu.
  $('dyl').textContent = `${dateShort(v)} · ${DAY == 'L' ? 'Akhir Pekan/Libur' : 'Hari Kerja'}`;
  if (!isToday() && !GESER) $('dyd').open = true;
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
// Memilih tanggal lain: "Sekarang" tidak berlaku lagi, jadi beralih ke Pilih Jam.
function pickDate(iso) {
  // Dini hari, "Malam Ini" tidak cocok dengan waktu pagi: kembali ke Sekarang.
  if (!iso && forMorning()) {
    setMode('n');
    return refresh();
  }
  setDate(iso);
  if (VDATE && AUTO && !t3.value) {
    AUTO = false;
    setMode('d');
    if (LZ) go();
  }
}
$('dts').onclick = (e) => {
  const x = e.target.closest('button');
  if (!x) return;
  DLAIN = x.dataset.t == 'l';
  if (DLAIN) {
    dayUi();
    $('dt').focus();
  } else pickDate(x.dataset.t == 'b' ? addDays(opDate(), 1) : '');
};
$('dt').addEventListener('change', () => {
  const v = $('dt').value;
  if (!isIso(v) || v < '1000') return; // belum selesai diketik
  if (v >= opDate() && v <= DMAX) return pickDate(v);
  const why =
    v > DMAX
      ? `Tanggal paling jauh yang bisa dipilih adalah ${fdate(DMAX)}.`
      : `Tanggal ${fdate(v)} sudah lewat. Pilih hari ini atau sesudahnya.`;
  dateErr(`${why} Jadwal tetap untuk ${dateTxt(viewDate())}.`);
});
$('dt').addEventListener('blur', () => {
  $('dt').value = viewDate();
  if ($('dte').textContent) $('dte').scrollIntoView({ block: 'nearest' }); // tidak tertutup menu bawah
});
DAYCB.push(() => {
  dayUi();
  refresh();
  $('pbd')._sig = null;
  ppr();
  mapUpd();
  if (!$('vl').hidden) lintas();
});
dayUi();

// Aplikasi bisa terbuka berhari-hari: saat hari operasi berganti (pukul 03.00), jenis hari, hasil,
// papan, dan peta ikut diperbarui. Pilihan jenis hari dari pengguna tetap dihormati.
let ODATE = opDate();
let ONAME = dayNames()[0];
function dayCheck() {
  if (dayNames()[0] != ONAME) {
    ONAME = dayNames()[0];
    dayUi();
    ppr();
    if (!$('vl').hidden) lintas();
  }
  if (nSig() != NSIG) nRender(); // ada pengumuman yang mulai atau habis masa tampilnya
  if (opDate() == ODATE) return;
  ODATE = opDate();
  if (VDATE && VDATE <= ODATE) VDATE = ''; // tanggal yang dipilih sudah tiba
  setDay(DAYAUTO ? autoDay() : DAY);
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

const okRoute = (a, b) => (isSt(a) && isSt(b) && a != b ? { a, b } : null);
// Rute pada tautan lama (#r=BKS-THB), atau null bila tidak ada atau tidak sah. Sesudah dibaca, alamatnya dibersihkan.
function hashRoute() {
  const h = /^#r=([A-Z]{2,4})-([A-Z]{2,4})$/.exec(location.hash);
  return h && okRoute(h[1], h[2]);
}
// Rute yang langsung dicari: dari tautan, atau dari halaman yang dimuat ulang.
const RT0 = hashRoute() || okRoute(...[].concat(history.state?.r));

// Rute awal: tautan atau muat ulang, pencarian terakhir, atau bawaan.
{
  const l = LS.get('last', null);
  const r = RT0 || arah(okRoute(l?.a, l?.b) || { a: 'BKS', b: 'MRI' });
  setRoute(r.a, r.b);
  const s = LS.get('st', null);
  setStp(PS, isSt(s) ? s : r.a);
  stInfo();
}
syncNow();
favUi();
if (RT0) {
  go();
  foldForm(!!$('o').querySelector('.r'));
} else awUi();

// Tombol Kembali/Maju, dan alamat #r= yang diganti saat aplikasi terbuka.
// Halaman yang dimuat ulang kembali ke menu yang tadi dibuka (tersimpan di entri riwayat).
let V0 = 'vc';
try {
  history.scrollRestoration = 'manual';
  if (history.state && VW.includes(history.state.v)) V0 = history.state.v;
  history.replaceState({ v: V0, r: history.state?.r }, '', cleanUrl());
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
  if (LZ) saveRoute();
});

if (V0 != 'vc') showV(V0, true, true);
// Pengguna baru dan pembaruan: tunggu sebentar supaya sambutannya tidak menggeser halaman.
const sapaReady = jalan();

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
