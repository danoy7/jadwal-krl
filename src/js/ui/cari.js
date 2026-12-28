// ===== Cari Jadwal: KA langsung atau rute dengan pindah KA =====
const A = $('a'),
  B = $('b'),
  t1 = $('t1'),
  t2 = $('t2'),
  t3 = $('t3');
let LZ = null; // ada pencarian aktif (dipakai untuk mencari ulang saat pilihan berubah)
let GV = ''; // filter rute: '' semua, '1' langsung, '2' pindah KA
const ca = () => A.dataset.c;
const cb = () => B.dataset.c;

function setRoute(a, b) {
  setStp(A, a);
  setStp(B, b);
}
A.onclick = () =>
  openPicker('Stasiun Asal', ca(), null, (c) => {
    if (c == cb()) setStp(B, ca());
    setStp(A, c);
    if (LZ) go();
  });
B.onclick = () =>
  openPicker('Stasiun Tujuan', cb(), null, (c) => {
    if (c == ca()) setStp(A, cb());
    setStp(B, c);
    if (LZ) go();
  });
$('sw').onclick = () => {
  setRoute(cb(), ca());
  if (LZ) go();
};
document.querySelectorAll('#g button').forEach(
  (b) =>
    (b.onclick = () => {
      GV = b.dataset.v;
      document.querySelectorAll('#g button').forEach((x) => x.classList.toggle('on', x == b));
      if (LZ) go();
    }),
);

// Rentang jam dalam menit hari operasi. Jam 00.00-02.59 dianggap lanjutan malam sebelumnya.
function windowMin() {
  let lo = mn((t1.value || '00:00').replace(':', ''));
  let hi = mn((t2.value || '23:59').replace(':', ''));
  if (lo < DAY_CUT) lo += 1440;
  if (hi < DAY_CUT || hi < lo) hi += 1440;
  return [lo, hi];
}
// Rentang pencarian paling lama 1 jam agar daftar ringkas dan mudah dibaca.
const SPAN = 60;
const plus2 = () => {
  const q = (t1.value || '').split(':').map(Number);
  if (q.length < 2 || isNaN(q[0]) || isNaN(q[1])) return;
  t2.value = fmIn(q[0] * 60 + q[1] + SPAN);
};
// Selama jam belum diubah pengguna, pencarian selalu berarti "mulai sekarang".
let AUTO = true;
function syncNow() {
  const m = nowMin();
  t1.value = fmIn(m);
  t2.value = fmIn(m + SPAN);
}
[t1, t2].forEach((x) => x.addEventListener('input', () => (AUTO = false)));
t1.addEventListener('input', plus2);
t1.addEventListener('change', plus2);
// Tiga cara mengisi waktu: 'n' sekarang, 'd' pilih jam berangkat, 'a' tiba sebelum jam tertentu.
function setMode(k) {
  if (k == 'n') {
    AUTO = true;
    syncNow();
    if (VDATE) setDate(''); // "Sekarang" selalu berarti hari ini
  }
  if (k != 'a') t3.value = '';
  else if (!t3.value) t3.value = fmIn(Math.ceil((nowMin() + 2 * SPAN) / 15) * 15);
  document
    .querySelectorAll('#tmk button')
    .forEach((x) => x.classList.toggle('on', x.dataset.k == k));
  $('tmd').hidden = k != 'd';
  $('tma').hidden = k != 'a';
}
$('tmk').onclick = (e) => {
  const x = e.target.closest('button');
  if (!x) return;
  setMode(x.dataset.k);
  if (LZ) go();
};

// Setelah ada pencarian, perubahan jam langsung memperbarui hasil agar kartu tidak basi. Diberi jeda
// supaya tidak mencari di tengah pengetikan. "Sampai Pukul" menunggu sampai selesai diisi karena
// go() bisa memotong nilainya menjadi 1 jam.
let RERUN = 0;
const rerun = (ms) => {
  clearTimeout(RERUN);
  if (LZ && t1.value) RERUN = setTimeout(go, ms);
};
let t2Dirty = false;
t1.addEventListener('input', () => rerun(600));
t3.addEventListener('input', () => rerun(600));
t2.addEventListener('input', () => (t2Dirty = true));
t2.addEventListener('blur', () => {
  if (t2Dirty) rerun(250);
  t2Dirty = false;
});

// Formulir diciutkan menjadi satu baris setelah ada hasil; ketuk baris itu untuk mengubah pencarian.
function foldForm(on) {
  $('vc').classList.toggle('fold', on);
  $('fsr').hidden = !on;
}
function formLine() {
  const auto = DAY == autoDay();
  const day = DAY == 'L' ? 'Akhir Pekan/Libur' : 'Hari Kerja';
  const time = t3.value
    ? `Tiba paling lambat ${t3.value.replace(':', '.')}`
    : `${t1.value.replace(':', '.')}–${t2.value.replace(':', '.')}`;
  $('fsm').classList.toggle('warn', !auto);
  $('fsm').classList.toggle('lain', !!VDATE);
  // Tanggal lain disebut lebih dulu; jenis harinya cukup terwakili oleh tanggalnya.
  const besok = VDATE == addDays(opDate(), 1) && dayNames()[1];
  const tgl = besok ? `${besok}, ${dateShort(VDATE).split(', ')[1]}` : VDATE && dateShort(VDATE);
  const info = !auto
    ? `${time} · Bukan jadwal ${VDATE ? tgl : 'hari ini'}: ${day}`
    : VDATE
      ? `${tgl} · ${time}`
      : `${time} · ${day}`;
  $('fsmt').innerHTML = `<b>${esc(N[ca()])} → ${esc(N[cb()])}</b><small>${esc(info)}</small>`;
}
$('fsm').onclick = () => {
  foldForm(false);
  A.focus();
};
// Cari, ciutkan formulir bila ada hasil, lalu gulir ke hasilnya.
function submit() {
  go();
  if ($('o').querySelector('.r')) {
    foldForm(true);
    $('fsm').focus({ preventScroll: true });
    $('fsr').scrollIntoView({ block: 'start' });
  } else if ($('s').getBoundingClientRect().top > window.innerHeight * 0.6)
    $('s').scrollIntoView({ block: 'center' });
}
$('go').onclick = submit;
function searchNow() {
  setMode('n');
  submit();
}
$('basx').onclick = searchNow;

// ===== Rute favorit =====
// Tersimpan di perangkat ini saja. Satu favorit berlaku untuk dua arah (berangkat dan pulang).
let FAV = LS.get('rute', []);
FAV = (Array.isArray(FAV) ? FAV : []).filter((r) => r && isSt(r.a) && isSt(r.b) && r.a != r.b);
const favAt = (a, b) => FAV.findIndex((r) => (r.a == a && r.b == b) || (r.a == b && r.b == a));
function favUi() {
  const on = favAt(ca(), cb()) >= 0;
  $('fav').setAttribute('aria-pressed', on);
  $('fav').title = on ? 'Hapus dari rute favorit' : 'Simpan sebagai rute favorit';
  $('favs').hidden = !FAV.length;
  $('favl').innerHTML = FAV.map(({ a, b }, n) => {
    const [x, y] = [esc(N[a]), esc(N[b])];
    return `<li><button type="button" data-n="${n}"><span>${x} → ${y}</span></button><button type="button" class="fvr" data-n="${n}" data-r="1" aria-label="Arah sebaliknya: ${y} → ${x}">⇄</button></li>`;
  }).join('');
}
$('fav').onclick = () => {
  const n = favAt(ca(), cb());
  if (n >= 0) FAV.splice(n, 1);
  else FAV.push({ a: ca(), b: cb() });
  LS.set('rute', FAV);
  favUi();
};
// Ketuk favorit: langsung cari KA dari sekarang.
$('favl').onclick = (e) => {
  const x = e.target.closest('button');
  if (!x) return;
  const { a, b } = FAV[x.dataset.n];
  if (x.dataset.r) setRoute(b, a);
  else setRoute(a, b);
  searchNow();
};
favUi();

// Ikon kecil (garis) yang dipakai di kartu.
const IC = {
  more: '<svg class="si" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  info: '<svg class="si" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  clock:
    '<svg class="si" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  card: '<svg class="si" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
  train:
    '<svg class="si" viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="13" rx="3"/><path d="M6 10h12M9 20l1.5-4M15 20l-1.5-4"/></svg>',
  flag: '<svg class="si" viewBox="0 0 24 24"><path d="M5 21V4"/><path d="M5 4h13l-2.5 4L18 12H5"/></svg>',
  share:
    '<svg class="si" viewBox="0 0 24 24"><path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg>',
  cal: '<svg class="si" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  swap: '<svg class="si" viewBox="0 0 24 24"><path d="M7 7h11l-3-3M17 17H6l3 3"/></svg>',
};
const durTxt = (x, y) => dm(y - x);
const badge = (r) => (r.badge ? `<span class="kb ${r.badge[0]}">${esc(r.badge[1])}</span>` : '');
// Baris pertama kartu: jam berangkat, lama perjalanan, jam tiba, hitung mundur.
const times = (x, y) =>
  `<div class="kj"><b class="kjt"><span class="sr">Berangkat </span>${fm(x)}</b><span class="kjd"><span class="sr">, ${durTxt(x, y)}, </span><small aria-hidden="true">${dms(y - x)}</small></span><b class="kjt"><span class="sr">tiba </span>${fm(y)}</b><span class="cdn cd" data-x="${x}"></span></div>`;
// Baris kedua: keterangan KA atau rantai pindah, lencana, dan panah buka/tutup.
const infoRow = (html, r) =>
  `<div class="ki"><div class="kix">${html}</div>${badge(r)}<i class="chv" aria-hidden="true"></i></div>`;
// Alasan mengapa keberangkatan ini kurang menguntungkan.
const domNote = (dom, arr) =>
  dom
    ? `<div class="hidn">${IC.info}<span>${
        dom.arr == arr
          ? `Tiba sama dengan keberangkatan ${fm(dom.dep)}, jadi bisa berangkat lebih lambat.`
          : `Keberangkatan ${fm(dom.dep)} tiba lebih cepat (${fm(dom.arr)}).`
      }</span></div>`
    : '';
const listHead =
  '<div class="oh" aria-hidden="true"><span>Berangkat</span><span>Lama</span><span>Tiba</span></div>';

// Posisi KA saat ini menurut jadwal: indeks perhentian terakhir yang dilewati dan pecahan
// jarak ke perhentian berikutnya (untuk penanda kuning di daftar stasiun).
function trainAt(t) {
  const n = opMin(nowMin());
  const s = t.st;
  const timed = s.map((z, k) => [k, z[1]]).filter((x) => x[1] != null);
  if (n < timed[0][1] || n >= timed[timed.length - 1][1]) return null;
  for (let q = 0; q < timed.length - 1; q++) {
    const [k0, m0] = timed[q];
    const [k1, m1] = timed[q + 1];
    if (n >= m0 && n < m1) {
      const f = (n - m0) / (m1 - m0);
      const pos = k0 + (k1 - k0) * f; // posisi di indeks daftar (stasiun Ls ikut dihitung)
      const k = Math.floor(pos);
      return { k, f: pos - k };
    }
  }
  return null;
}

// Daftar perhentian indeks from..to; i = naik, j = turun. next: KA berikutnya bila turun untuk pindah.
function stopList(t, from, to, i, j, next) {
  const s = t.st;
  let h = '';
  // Lipat stasiun di antara naik dan turun (serta setelah turun) bila ada 2 atau lebih,
  // agar kartu tidak terlalu panjang. Hanya untuk daftar yang memuat stasiun naik.
  const ns = to >= j && from <= i ? nStops(t, i, j) : 0;
  const fold = ns >= 2 ? ns : 0;
  for (let n = from; n <= to; n++) {
    const z = s[n];
    if (t.legs && n == t.cut - 1 && n != i && n != j) continue; // stasiun sambungan cukup sekali
    const ls = z[1] == null;
    if (ls && STL[z[0]] && !serves(t.line, z[0])) continue; // dilintasi, bukan stasiun lin ini
    const inn = n >= i && n <= j;
    const jn = t.legs && n == t.cut;
    const cls = [
      inn ? 'in' : n < i ? 'pre' : 'post',
      n == i ? 'e o' : '',
      n == j ? 'e x' : '',
      ls ? 'ls' : '',
    ].join(' ');
    const lineHere = t.legs ? t.legs[n < t.cut ? 0 : 1].line : t.line;
    const em =
      n == i
        ? '<em class="naik">Naik</em>'
        : n == j
          ? '<em class="turun">Turun</em>'
          : ls
            ? '<em class="lsp">Tidak Berhenti</em>'
            : jn && inn
              ? `<em class="sw2">Lanjut KA ${esc(t.legs[1].no)}</em>`
              : inn && n > i
                ? `<em class="el">+${z[1] - s[i][1]} menit</em>`
                : '';
    // Di stasiun naik tidak perlu keterangan: penumpang sudah memilih KA ini.
    const ic = ls || n == i ? '' : n == j && next ? goChip(next) : xferChips(z[0], lineHere);
    const sub =
      jn && inn
        ? `<small class="sb">Tetap di kereta · berganti nomor menjadi KA ${esc(t.legs[1].no)}</small>`
        : '';
    h += `<li class="${cls}" data-m="${ls ? '' : z[1]}"><b>${ls ? '–' : fm(z[1])}</b><span>${esc(N[z[0]])}${ic ? `<span class="sb tx">${ic}</span>` : ''}${sub}</span>${em}</li>`;
    // Setelah stasiun naik: tombol untuk membuka stasiun singgah yang dilipat.
    if (n == i && fold)
      h += `<li class="in more" data-m=""><button type="button">${IC.more}Lihat ${fold} Stasiun Singgah</button></li>`;
  }
  // data-p: jam di stasiun sebelum daftar ini, agar KA yang sedang menuju stasiun pertama tetap tampil.
  let p = '';
  for (let q = from - 1; q >= 0 && p === ''; q--) if (s[q][1] != null) p = s[q][1];
  return `<ol class="d${fold ? ' fold' : ''}" style="--lc:${lc(t.line)}" data-p="${p}">${h}</ol>`;
}

const lsWarn = (t, i, j) => {
  const l = t.st
    .slice(i, j + 1)
    .filter((z) => z[1] == null && serves(t.line, z[0]))
    .map((z) => N[z[0]]);
  return l.length ? `<span class="lsw">Tidak berhenti di ${esc(l.join(', '))}</span>` : '';
};
const nStops = (t, i, j) =>
  t.st.slice(i + 1, j).filter((s, n) => s[1] != null && !(t.legs && n + i + 1 == t.cut - 1)).length;
// Tujuan yang tertulis di kereta; KA yang berganti nomor menyebut lanjutannya juga.
const signDst = (t) => (t.legs ? `${dst(t.legs[0])} → ${trainDst(t)}` : trainDst(t));

// Rute satu KA (atau KA lanjutan tanpa pindah kereta) beserta daftar stasiunnya.
function legBody(t, i, j, withPre, next) {
  const at = trainAt(t);
  const head = N[t.st[t.cut ? t.cut - 1 : t.st.length - 1][0]];
  let h = `<div class="pk2">${IC.train}<span>Di peron, cari kereta bertuliskan tujuan <b>${esc(head)}</b>${t.legs ? `, lalu tetap di kereta sampai ${esc(trainDst(t))}` : ''}.</span></div>`;
  h += `<div class="dh"><span><b>${esc(N[t.st[i][0]])} → ${esc(N[t.st[j][0]])}</b></span><span>${nStops(t, i, j) || 'tanpa'} ${nStops(t, i, j) ? 'stasiun singgah' : 'singgah'} · ${durTxt(t.st[i][1], t.st[j][1])}</span></div>`;
  if (withPre && i > 0) {
    const coming = at && at.k < i;
    // Judul netral; selama KA belum melewati stasiun naik, ui/trainpos.js menggantinya dengan status KA.
    const from = N[t.st.find((z) => z[1] != null)[0]];
    h += `<details class="pre"${coming ? ' open' : ''}><summary><span class="pt">Stasiun sebelum ${esc(N[t.st[i][0]])}<small> · dari ${esc(from)}</small></span></summary>${stopList(t, 0, i - 1, i, j)}</details>`;
  }
  h += stopList(t, i, withPre ? t.st.length - 1 : j, i, j, next);
  return h;
}

function directCard(z) {
  const t = z.t;
  const lines = legLines(t);
  const cls =
    z.badge && z.badge[0] == 'lo' ? ' last' : z.badge && z.badge[1] == 'KA Pertama' ? ' first' : '';
  const no = t.legs ? t.legs.map((x) => x.no).join(' → ') : t.no;
  const info = `${lines.map((k) => ico(k, 'sm')).join('')}<span><b>KA ${esc(no)}</b> · arah ${esc(signDst(t))}</span>`;
  return `<details class="r${cls}${z.dom ? ' hid' : ''}" style="--lc:${lc(t.line)}" data-no="${esc(t.no)}"><summary>${times(z.x, z.y)}${infoRow(info, z)}${domNote(z.dom, z.y)}${lsWarn(t, z.i, z.j)}</summary>
${tags(t)}${legBody(t, z.i, z.j, true)}</details>`;
}

function journeyCard(j, b) {
  const w = waits(j);
  let body = '';
  j.legs.forEach((l, n) => {
    if (n)
      body += `<div class="tz xf">${IC.swap}<span>Pindah KA di <b>${esc(N[l.t.st[l.i][0]])}</b> · tunggu ${dm(w[n - 1])}</span></div>`;
    body += `<div class="leg"><div class="lgh">${ico(l.t.line, 'sm')}<b>KA ${esc(l.t.no)}</b><span>${esc(LINES[l.t.line].name)} · tujuan ${esc(trainDst(l.t))}</span></div>${tags(l.t)}${lsWarn(l.t, l.i, l.j)}${legBody(l.t, l.i, l.j, false, j.legs[n + 1]?.t)}</div>`;
  });
  // Rantai: ikon lin, lalu stasiun tempat pindah ke lin berikutnya.
  const chain = j.legs
    .map((l, n) => {
      const nx = j.legs[n + 1];
      return `<span>${ico(l.t.line, 'sm')}${nx ? `<b>${esc(N[nx.t.st[nx.i][0]])}</b><i class="ar">›</i>` : ''}</span>`;
    })
    .join('');
  const info = `<span class="kch">${chain}</span><span class="kwt">${j.legs.length - 1} kali pindah · tunggu ${dm(w.reduce((s, x) => s + x, 0))}</span>`;
  return `<details class="r j${j.dom ? ' hid' : ''}" style="--lc:${lc(j.legs[0].t.line)}"><summary>${times(j.dep, j.arr)}${infoRow(info, j)}${domNote(j.dom, j.arr)}</summary>${body}<div class="tz end">${IC.flag}<span>Tiba di <b>${esc(N[b])}</b> pukul ${fm(j.arr)}</span></div></details>`;
}

// Label "Tersingkat" (waktu tempuh paling singkat) bila durasi berbeda-beda.
function markFastest(R, dep, arr) {
  if (R.length < 2) return;
  const d = R.map((r) => arr(r) - dep(r));
  const md = Math.min(...d);
  if (d.some((x) => x > md) && d.filter((x) => x == md).length <= 2)
    R.forEach((r, n) => d[n] == md && !r.badge && (r.badge = ['fast', 'Tersingkat']));
}

// Ringkasan rute: perkiraan tarif.
function showSummary(legs) {
  const f = tripFare(legs.map(({ t, i, j }) => ({ line: t.line, a: t.st[i][0], b: t.st[j][0] })));
  const own = f.unknown.map((k) => (f.sum ? 'tiket ' : 'Tiket ') + LINES[k].name).join(' + ');
  const note = own
    ? `<small>Tarif ${esc(LINES[f.unknown[0]].name)} khusus dan bisa berubah; cek di aplikasi C-Access.</small>`
    : f.own.length && legs.length > 1
      ? `<small>Termasuk ${esc(LINES[f.own[0]].name)} ${rp(LINES[f.own[0]].fare)}.</small>`
      : '';
  const txt = [f.sum ? rp(f.sum) : '', own].filter(Boolean).join(' + ');
  $('sum').innerHTML =
    `<div class="nxl">${IC.card}<span>${f.sum ? 'Perkiraan tarif ' : ''}<b>${esc(txt)}</b>${note}</span><button class="shr" id="shr" type="button">${IC.share}<span role="status">Bagikan</span></button></div>`;
  $('shr').onclick = share;
}
// Bagikan tautan rute: lembar berbagi di ponsel, atau salin ke papan klip.
async function share() {
  const url = location.href;
  const title = `Jadwal Commuter Line ${N[ca()]} → ${N[cb()]}`;
  if (navigator.share) {
    try {
      await navigator.share({ title, text: title, url });
      return;
    } catch (e) {
      if (e.name == 'AbortError') return; // dibatalkan pengguna
    }
  }
  const txt = $('shr').querySelector('span');
  try {
    await navigator.clipboard.writeText(url);
    txt.textContent = 'Tautan Disalin';
  } catch (e) {
    txt.textContent = 'Salin dari bilah alamat';
  }
  setTimeout(() => (txt.textContent = 'Bagikan'), 2500);
}

// Alamat selalu memuat rute yang sedang tampil, agar bisa dibagikan.
function setUrl() {
  try {
    history.replaceState(history.state || { v: VIEW }, '', '#r=' + ca() + '-' + cb());
  } catch (e) {
    /* bingkai tertentu menolak perubahan alamat; pencarian tetap jalan */
  }
}

// Kapan (menit hari operasi) rentang jam ini pertama dicari. KA yang saat itu belum berangkat ditandai
// "Sudah lewat" selamanya; KA yang memang sudah lama lewat dianggap rencana untuk hari lain.
let SAT = 0;
let SKEY = '';
function go() {
  clearTimeout(RERUN);
  const a = ca(),
    b = cb(),
    S = $('s'),
    o = $('o');
  S.className = 'n';
  $('w').textContent = '';
  $('sum').innerHTML = '';
  if (a == b) {
    S.textContent = 'Pilih stasiun asal dan tujuan yang berbeda.';
    o.innerHTML = '';
    return;
  }
  const AR = !!t3.value;
  if (AUTO && !AR) syncNow();
  const T3 = AR ? opMin(mn(t3.value.replace(':', ''))) : 0;
  let [lo, hi] = windowMin();
  let clip = false;
  if (!AR && hi - lo > SPAN) {
    hi = lo + SPAN;
    t2.value = fmIn(hi);
    clip = true;
  }
  LZ = true;
  $('g').hidden = false; // saringan baru berguna setelah ada hasil
  const key = [t1.value, t2.value, t3.value, viewDate()].join();
  if (key != SKEY) SAT = opMin(nowMin());
  SKEY = key;
  setUrl();
  LS.set('last', { a, b });
  formLine();
  favUi();
  const ok = useful(a, b);
  const net = netOf(a, b);
  const far = legsFor(a, b);
  const all = markSlower(direct(a, b, TK.filter(ok), TCK.filter(ok)));
  const gb = document.querySelector('#g [data-v="1"]');
  gb.disabled = !all.length;
  gb.title = all.length ? '' : 'Tidak ada KA langsung untuk rute ini';
  let R = [];
  if (GV != '2') {
    if (AR) R = all.filter((z) => z.y <= T3 && z.y >= T3 - SPAN).sort((p, q) => q.y - p.y);
    else R = all.filter((z) => z.x >= lo && z.x <= hi);
  }
  let J = [];
  if (GV == '2' || (GV == '' && !R.length)) {
    J = AR
      ? journeys(net, a, b, T3 - (far.legs ? 600 : 240), T3, far)
          .filter((x) => x.arr <= T3)
          .slice(-5)
          .reverse()
      : journeys(net, a, b, lo, hi, { keepDominated: true, ...far }).slice(0, 10);
    if (GV == '2') J = J.filter((x) => x.legs.length > 1);
  }
  if (R.length || J.length) showSummary(R.length ? [R[0]] : J[0].legs);

  if (R.length) {
    if (AR) R[0].badge = ['am', 'Paling dekat ' + fm(T3)];
    markFastest(
      R,
      (r) => r.x,
      (r) => r.y,
    );
    const f = all[0],
      l = all[all.length - 1];
    R.forEach((r) => {
      if (r.badge) return;
      if (r === f) r.badge = ['', 'KA Pertama'];
      if (r === l) r.badge = ['lo', 'KA Terakhir'];
    });
    S.textContent = AR
      ? `${R.length} jadwal tiba sebelum pukul ${fm(T3)} · diurutkan dari yang paling dekat dengan jam itu`
      : `${R.length} jadwal ditemukan · ketuk kartu untuk melihat rincian`;
    o.innerHTML = listHead + R.map(directCard).join('');
    lsNote(a, b, lo, hi, AR);
  } else if (J.length) {
    if (AR) J[0].badge = ['am', 'Paling dekat ' + fm(T3)];
    markFastest(
      J.filter((x) => !x.dom),
      (x) => x.dep,
      (x) => x.arr,
    );
    S.textContent =
      GV == '2'
        ? `${J.length} rute dengan pindah KA · ketuk kartu untuk melihat rincian`
        : all.length
          ? 'Tidak ada KA langsung pada jam ini. Pilihan rute dengan pindah KA:'
          : 'Tidak ada KA langsung untuk rute ini. Pilihan rute dengan pindah KA:';
    const cards = J.map((x) =>
      x.legs.length == 1
        ? directCard({
            t: x.legs[0].t,
            i: x.legs[0].i,
            j: x.legs[0].j,
            x: x.dep,
            y: x.arr,
            badge: x.badge,
            dom: x.dom,
          })
        : journeyCard(x, b),
    );
    o.innerHTML = listHead + cards.join('');
  } else {
    const deps = AR ? [] : departuresOf(a, b, all, net);
    const nx = deps.find((x) => x.dep > hi);
    const ed = nx || !deps.length ? {} : nextFirst(a, b);
    const last = deps.length ? deps[deps.length - 1].dep : null;
    S.textContent =
      GV == '1' && !all.length
        ? 'Tidak ada KA langsung untuk rute ini. Pilih "Semua Rute" atau "Pindah KA".'
        : GV == '2' && all.length
          ? 'Tidak ada rute dengan pindah KA pada jam ini. Rute ini bisa ditempuh dengan KA langsung; pilih "Semua Rute".'
          : AR
            ? 'Tidak ada perjalanan yang tiba sebelum pukul ' + fm(T3) + '.'
            : 'Tidak ada jadwal pada rentang jam ini.' +
              (nx
                ? ` Perjalanan berikutnya berangkat ${fm(nx.dep)} (tiba ${fm(nx.arr)}).`
                : last == null
                  ? ''
                  : ` KA terakhir berangkat ${fm(last)}.${ed.dep == null ? '' : ` KA pertama ${ed.day} berangkat ${fm(ed.dep)}.`}`);
    // Jalan keluar dari hasil kosong: satu ketukan langsung menampilkan jadwal yang ada.
    const act =
      GV && (GV == '1') == !all.length
        ? '<button type="button" class="go" data-all>Tampilkan Semua Rute</button>'
        : AR
          ? '<button type="button" class="go" data-noar>Cari Tanpa Batas Jam Tiba</button>'
          : nx
            ? atBtn('Lihat KA Berikutnya', nx.dep, true)
            : (ed.dep == null ? '' : atBtn('Lihat KA Pertama', ed.dep, true, ed.date)) +
              (last == null ? '' : atBtn('KA Terakhir', last));
    S.className = 'n nil';
    o.innerHTML = act && `<div class="nila">${act}</div>`;
  }
  if (clip) S.textContent += ` (Rentang jam paling lama 1 jam, jadi dicari sampai ${fm(hi)}.)`;
  tick();
}

// Tombol yang mencari ulang mulai jam m.
const atBtn = (label, m, main, date = '') =>
  `<button type="button" class="${main ? 'go' : 'ghost'}" data-at="${m}" data-date="${date}">${label} ${fm(m)}</button>`;
// Semua keberangkatan sehari untuk rute ini menurut saringan (semua, langsung, atau pindah KA).
const departuresOf = (a, b, direct1, net) =>
  GV == '1'
    ? direct1.map((z) => ({ dep: z.x, arr: z.y }))
    : journeys(net, a, b, 0, 1440 + DAY_CUT, legsFor(a, b)).filter(
        (x) => GV != '2' || x.legs.length > 1,
      );
// Sesudah KA terakhir: KA pertama pada hari operasi berikutnya. Bila jenis hari dipilih sendiri, jadwal
// yang sama dipakai karena tanggalnya tidak diketahui.
function nextFirst(a, b) {
  const date = DAY == autoDay() ? addDays(viewDate(), 1) : '';
  const d = date ? typeOf(date) : DAY;
  const ok = useful(a, b);
  const [t, tc] = [forDay(T, d, date).filter(ok), forDay(TC, d, date).filter(ok)];
  const x = departuresOf(a, b, GV == '1' ? direct(a, b, t, tc) : [], network([...t, ...tc]))[0];
  return x ? { dep: x.dep, date, day: date ? dateShort(date) : 'pada jenis hari ini' } : {};
}

// Peringatan KA yang melintas tanpa berhenti di stasiun asal/tujuan.
function lsNote(a, b, lo, hi, AR) {
  if (AR) return;
  const ls = new Set();
  let n = 0;
  TK.forEach((t) => {
    if (!serves(t.line, a) || !serves(t.line, b)) return;
    const i = t.st.findIndex((z) => z[0] == a);
    const j = t.st.findIndex((z, k) => k > i && z[0] == b);
    if (i < 0 || j < 0) return;
    const p = t.st[i],
      q = t.st[j];
    if (p[1] != null && q[1] != null) return;
    const m = p[1] != null ? p[1] : q[1];
    if (m != null && m >= lo && m <= hi + 60) {
      n++;
      if (p[1] == null) ls.add(N[a]);
      if (q[1] == null) ls.add(N[b]);
    }
  });
  if (n)
    $('w').textContent =
      `${n} KA melintas tanpa berhenti di ${[...ls].join(' / ')} dan tidak ditampilkan.`;
}

// ===== Hitung mundur =====
function tick() {
  const n = opMin(nowMin());
  const today = isToday(); // hitung mundur hanya masuk akal untuk jadwal hari ini
  let left = 0; // KA yang berangkat setelah hasil ini dicari
  let any = false; // kolom hitung mundur hanya disediakan bila ada isinya
  document.querySelectorAll('#o .cd').forEach((e) => {
    const w = +e.dataset.x - n,
      r = e.closest('details');
    const gone = today && w < 0 && (w >= -60 || +e.dataset.x >= SAT);
    let t = '';
    let full = '';
    if (!today) t = '';
    else if (w > 0 && w <= SPAN) [t, full] = [dms(w) + ' lagi', 'berangkat ' + dm(w) + ' lagi'];
    else if (w == 0) [t, full] = ['Sekarang', 'berangkat sekarang'];
    else if (gone) [t, full] = ['Sudah lewat', 'sudah berangkat'];
    any = any || !!t;
    e.innerHTML = t ? `<span class="sr">, ${full}</span><span aria-hidden="true">${t}</span>` : '';
    e.classList.toggle('on', !!t && w >= 0);
    if (r) r.classList.toggle('gone', gone);
    if (gone && +e.dataset.x >= SAT) left++;
  });
  // Hasil mulai basi: tawarkan pencarian baru, tanpa mengubah daftar yang mungkin sedang dibaca.
  const all = document.querySelectorAll('#o .cd').length;
  $('bas').hidden = !(left >= 3 || (left && left == all));
  $('bast').textContent =
    left == all
      ? 'Semua KA di daftar ini sudah berangkat.'
      : `${left} KA di daftar ini sudah berangkat.`;
  $('o').classList.toggle('cdx', any);
}
setInterval(tick, 20000);
// Aplikasi dilihat lagi setelah ditinggal: hasil "mulai sekarang" dicari ulang, kecuali ada kartu yang
// sedang dibuka (mungkin dipakai memantau perjalanan).
function refreshStale() {
  if (!LZ) {
    if (AUTO && ![t1, t2].includes(document.activeElement)) syncNow();
  } else if (
    AUTO &&
    !t3.value &&
    $('o').querySelector('.gone') &&
    !$('o').querySelector('.r[open]')
  )
    go();
  else tick();
}

// Buka stasiun singgah yang dilipat.
$('o').addEventListener('click', (e) => {
  const x = e.target.closest('.nila button');
  if (x) {
    if (x.dataset.at) {
      if (x.dataset.date) setDate(x.dataset.date);
      setMode('d');
      AUTO = false;
      t1.value = fmIn(+x.dataset.at);
      plus2();
    } else if ('noar' in x.dataset) {
      setMode(AUTO ? 'n' : 'd');
    } else document.querySelector('#g [data-v=""]').click();
    submit();
    return;
  }
  const m = e.target.closest('li.more button');
  if (!m) return;
  unfold(m.closest('ol'));
});
