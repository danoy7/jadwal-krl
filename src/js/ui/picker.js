// ===== Pemilih stasiun (bisa dicari, disaring per lintas) =====
let PK = null; // { cb, ex, back, h: punya entri riwayat }
let PKF = '';
let RECENT = LS.get('recent', []);
if (!Array.isArray(RECENT)) RECENT = [];
RECENT = RECENT.filter(isSt).slice(0, 6);

// Saringan lin: satu baris ikon, sama seperti di Peta. Di bawahnya tombol stasiun terdekat, dan tombol
// untuk kembali ke semua lin selama ada yang disaring.
$('pkf').innerHTML = lineBtns('f');
$('pkf').insertAdjacentHTML(
  'afterend',
  `<div id="pka"><button id="pkn" type="button"><svg class="si" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>Stasiun Terdekat</button>${nameBtn('pkd')}<button id="pku" type="button" hidden>Semua Lin</button></div><div class="n" id="pkm" role="status" hidden></div>`,
);
$('pkd').onclick = () => showNames($('pkd'), $('pkf'));
const FAR_KM = 30; // lebih jauh dari ini, pengguna diberi tahu bahwa ia di luar wilayah layanan
let NEAR = null; // [kode, km] terdekat lebih dulu, setelah pengguna meminta
function nearMsg(t) {
  $('pkm').textContent = t;
  $('pkm').hidden = !t;
}
// Lokasi hanya diminta saat tombolnya ditekan, dihitung di perangkat, dan tidak disimpan atau dikirim.
$('pkn').onclick = async () => {
  const p = PK;
  nearMsg('Mencari lokasi Anda…');
  try {
    const at = await new Promise((ok, no) =>
      navigator.geolocation.getCurrentPosition(ok, no, { timeout: 15000, maximumAge: 60000 }),
    );
    const { stations } = await geoData();
    if (PK != p) return; // pemilih sudah ditutup
    NEAR = nearest([at.coords.latitude, at.coords.longitude], stations);
    const d = NEAR.find((x) => STL[x[0]])[1];
    nearMsg(
      d > FAR_KM
        ? `Lokasi Anda jauh dari jalur Commuter Line. Stasiun yang paling dekat pun berjarak ${kmTxt(d)}.`
        : '',
    );
    pkRender();
  } catch (e) {
    if (PK == p)
      nearMsg(
        e?.code == 1
          ? 'Izin lokasi ditolak. Izinkan akses lokasi untuk situs ini di pengaturan browser, lalu coba lagi.'
          : 'Lokasi belum ditemukan. Coba lagi, atau ketik nama stasiun.',
      );
  }
};
function setPkf(k) {
  PKF = k;
  $('pkf')
    .querySelectorAll('button')
    .forEach((x) => {
      const on = x.dataset.f == k;
      x.classList.toggle('on', on);
      x.setAttribute('aria-pressed', on);
    });
  $('pkf').classList.toggle('sebagian', !!k);
  $('pku').hidden = !k;
  $('pkd').hidden = !!k;
  showNames($('pkd'), $('pkf'), false);
}
$('pku').onclick = () => {
  setPkf('');
  pkRender();
  $('pkq').focus({ preventScroll: true });
};

function pkRow(c, d) {
  return `<li role="option" tabindex="-1" data-c="${c}"${PK && PK.cur == c ? ' aria-selected="true"' : ''}><span class="nm"><b>${esc(N[c])}</b><small>${esc(scode(c))}${d >= 0 ? ' · ' + kmTxt(d) : ''}</small></span><span class="ics">${dots(c)}${modes(c)}</span></li>`;
}

function pkRender() {
  const raw = $('pkq').value;
  const q = norm(raw);
  $('pkf').hidden = $('pka').hidden = !!q && !PKF; // sisakan tempat untuk hasil saat papan ketik terbuka
  const ok = (c) => (!PKF || stl(c).includes(PKF)) && !(PK && PK.ex == c);
  let h = '';
  if (!q && NEAR) {
    const r = NEAR.filter((x) => STL[x[0]] && ok(x[0])).slice(0, 4);
    h += `<li class="gh">Stasiun Terdekat (jarak lurus)</li>` + r.map((x) => pkRow(...x)).join('');
  }
  if (!q && PKF) h += `<li class="gh">${esc(LINES[PKF].name)}</li>`;
  if (!q && !PKF) {
    const r = RECENT.filter(ok);
    if (r.length) h += `<li class="gh">Terakhir Dipakai</li>` + r.map((c) => pkRow(c)).join('');
    h += `<li class="gh">Semua Stasiun (A–Z)</li>`;
  }
  // Hasil yang tepat didahulukan; bila tidak ada, tawarkan nama yang mirip.
  const find = (ok) => {
    const hit = ALFA.filter(ok).map((c) => [c, q && norm(c) != q ? matchName(raw, N[c]) : 0]);
    const best = Math.min(Infinity, ...hit.map((x) => x[1]));
    const list = hit
      .filter((x) => x[1] == best && best < Infinity)
      .map((x) => x[0])
      .sort((x, y) => (q ? +!norm(N[x]).startsWith(q) - +!norm(N[y]).startsWith(q) : 0));
    return [best, list];
  };
  let [best, list] = find(ok);
  if (best > 0 && list.length) h += `<li class="gh">Mungkin Maksud Anda</li>`;
  if (!list.length && PKF) {
    [best, list] = find((c) => !(PK && PK.ex == c));
    if (list.length)
      h += `<li class="gh">Tidak ada di ${esc(LINES[PKF].name)}. ${best > 0 ? 'Yang mirip' : 'Ada'} di lin lain:</li>`;
  }
  h += list.map((c) => pkRow(c)).join('');
  if (!list.length)
    h += `<li class="gh">Stasiun tidak ditemukan</li><li class="pk0"><p>Periksa ejaannya. Aplikasi ini hanya memuat stasiun KRL, bukan stasiun MRT, LRT, KA Bandara, atau KA jarak jauh.</p><button class="ghost" type="button">Hapus Pencarian</button></li>`;
  $('pkl').innerHTML = h;
  $('pks').scrollTop = 0;
}

// Selama pemilih terbuka, halaman di belakangnya tidak bisa difokus atau dibaca pembaca layar.
const pkLock = (on) =>
  document.querySelectorAll('.hd, main').forEach((x) => x.toggleAttribute('inert', on));

// Pemilih mengikuti bagian layar yang benar-benar terlihat. Di iPhone, papan ketik dan bilah alamat
// menutupi halaman tanpa mengubah ukuran `position: fixed`, sehingga judul dan kolom cari terdorong keluar.
const VV = window.visualViewport;
function pkFit() {
  const s = $('pk').style;
  const on = VV && VV.scale < 1.01; // saat layar diperbesar dengan dua jari, biarkan apa adanya
  // iOS kadang melaporkan geseran lama setelah papan ketik tertutup; dibatasi oleh sisa layar
  const room = on ? Math.max(0, document.documentElement.clientHeight - VV.height) : 0;
  s.top = on ? Math.min(Math.max(0, VV.offsetTop), room) + 'px' : '';
  s.height = on ? VV.height + 'px' : '';
}
if (VV) for (const t of ['resize', 'scroll']) VV.addEventListener(t, () => PK && pkFit());
// Papan ketik langsung dibuka hanya di komputer; di layar sentuh ia menutupi separuh daftar.
const KEYS = matchMedia('(hover: hover) and (pointer: fine)');

function openPicker(title, cur, ex, cb) {
  PK = { cb, ex, cur, back: document.activeElement, y: window.scrollY };
  $('pkt').textContent = title;
  $('pkq').value = '';
  setPkf('');
  NEAR = null;
  nearMsg('');
  $('pk').hidden = false;
  PK.h = histPush({ pk: 1 });
  document.body.classList.add('noscroll');
  pkLock(true);
  pkFit();
  pkRender();
  setTimeout(() => $(KEYS.matches ? 'pkq' : 'pkb').focus({ preventScroll: true }), 30);
}
// byBack: ditutup oleh tombol Kembali, entri riwayatnya sudah hilang.
function closePicker(byBack) {
  $('pk').hidden = true;
  document.body.classList.remove('noscroll');
  pkLock(false);
  if (PK && PK.back) PK.back.focus({ preventScroll: true });
  if (PK) window.scrollTo(0, PK.y); // papan ketik bisa menggeser halaman di belakangnya
  if (PK && PK.h && byBack !== true) history.back();
  PK = null;
}
function pickStation(c) {
  if (!PK || !STL[c]) return;
  const cb = PK.cb;
  RECENT = [c, ...RECENT.filter((x) => x != c)].slice(0, 6);
  LS.set('recent', RECENT);
  closePicker();
  cb(c);
}
$('pkq').addEventListener('input', pkRender);
$('pkq').addEventListener('blur', () =>
  setTimeout(() => {
    if (!PK) return;
    window.scrollTo(0, PK.y);
    pkFit();
  }, 100),
);
$('pkq').addEventListener('keydown', (e) => {
  if (e.key == 'Enter') {
    e.preventDefault(); // cegah Enter ikut "mengklik" tombol yang menerima fokus kembali
    const f = $('pkl').querySelector('li[data-c]');
    if (f) pickStation(f.dataset.c);
  } else if (e.key == 'ArrowDown') {
    e.preventDefault();
    const f = $('pkl').querySelector('li[data-c]');
    if (f) f.focus();
  }
});
$('pkl').addEventListener('click', (e) => {
  if (e.target.closest('.pk0 button')) {
    $('pkq').value = '';
    setPkf('');
    pkRender();
    return $('pkq').focus({ preventScroll: true });
  }
  const li = e.target.closest('li[data-c]');
  if (li) pickStation(li.dataset.c);
});
$('pkl').addEventListener('keydown', (e) => {
  const li = e.target.closest('li[data-c]');
  if (!li) return;
  const all = [...$('pkl').querySelectorAll('li[data-c]')];
  const i = all.indexOf(li);
  if (e.key == 'Enter' || e.key == ' ') {
    e.preventDefault();
    pickStation(li.dataset.c);
  } else if (e.key == 'ArrowDown' && all[i + 1]) {
    e.preventDefault();
    all[i + 1].focus();
  } else if (e.key == 'ArrowUp') {
    e.preventDefault();
    (all[i - 1] || $('pkq')).focus();
  }
});
$('pkf').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  setPkf(PKF == b.dataset.f ? '' : b.dataset.f);
  pkRender();
});
$('pkx').onclick = () => closePicker();
$('pk').addEventListener('click', (e) => {
  if (e.target == $('pk')) closePicker();
});
document.addEventListener('keydown', (e) => {
  if (e.key == 'Escape' && !$('pk').hidden) closePicker();
});

// Tombol stasiun: tampilkan nama dan lintas yang singgah.
function setStp(btn, c) {
  btn.dataset.c = c;
  btn.querySelector('b').textContent = N[c];
  btn.querySelector('.ics').innerHTML = dots(c);
  btn.setAttribute('aria-label', btn.querySelector('small').textContent + ': ' + N[c]);
}
