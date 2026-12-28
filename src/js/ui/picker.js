// ===== Pemilih stasiun (bisa dicari, disaring per lintas) =====
let PK = null; // { cb, ex, back, h: punya entri riwayat }
let PKF = '';
let RECENT = LS.get('recent', []);
if (!Array.isArray(RECENT)) RECENT = [];
RECENT = RECENT.filter(isSt).slice(0, 6);

$('pkf').innerHTML =
  `<button class="on" data-f="" type="button">Semua</button>` +
  LK.map(
    (k) =>
      `<button class="chip" data-f="${k}" type="button">${ico(k, 'sm')}${esc(LINES[k].short)}</button>`,
  ).join('');

function pkRow(c) {
  return `<li role="option" tabindex="-1" data-c="${c}"${PK && PK.cur == c ? ' aria-selected="true"' : ''}><span class="nm"><b>${esc(N[c])}</b><small>${esc(scode(c))}</small></span><span class="ics">${dots(c)}${modes(c)}</span></li>`;
}

function pkRender() {
  const raw = $('pkq').value;
  const q = norm(raw);
  $('pkf').hidden = !!q && !PKF; // sisakan tempat untuk hasil saat papan ketik terbuka
  const ok = (c) => (!PKF || stl(c).includes(PKF)) && !(PK && PK.ex == c);
  let h = '';
  if (!q && !PKF) {
    const r = RECENT.filter(ok);
    if (r.length) h += `<li class="gh">Terakhir Dipakai</li>` + r.map(pkRow).join('');
    h += `<li class="gh">Semua Stasiun (A–Z)</li>`;
  }
  // Hasil yang tepat didahulukan; bila tidak ada, tawarkan nama yang mirip.
  const hit = ALFA.filter(ok).map((c) => [c, q && norm(c) != q ? matchName(raw, N[c]) : 0]);
  const best = Math.min(Infinity, ...hit.map((x) => x[1]));
  const list = hit
    .filter((x) => x[1] == best && best < Infinity)
    .map((x) => x[0])
    .sort((x, y) => (q ? +!norm(N[x]).startsWith(q) - +!norm(N[y]).startsWith(q) : 0));
  if (best > 0 && list.length) h += `<li class="gh">Mungkin Maksud Anda</li>`;
  h += list.map(pkRow).join('');
  if (!list.length) h += `<li class="gh">Stasiun tidak ditemukan</li>`;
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
  PKF = '';
  $('pkf')
    .querySelectorAll('button')
    .forEach((x) => x.classList.toggle('on', !x.dataset.f));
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
  PKF = b.dataset.f;
  $('pkf')
    .querySelectorAll('button')
    .forEach((x) => x.classList.toggle('on', x == b));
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
