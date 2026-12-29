// ===== Mode Perjalanan (berkas terpisah, dimuat oleh ui/jalan.js) =====
// Menuntun penumpang selama perjalanan: naik di mana, berapa stasiun lagi, kapan bersiap turun, pindah ke
// mana, dan KA pengganti bila tertinggal. Semuanya dihitung dari jadwal, bukan dari lokasi ponsel.
let trip = null; // { d: tanggal hari operasi, legs: [{ t, i, j }], late: [menit] }
let nets = null; // jaringan jadwal hari ini untuk mencari KA pengganti
let was = ''; // tahap terakhir, untuk getar saat berganti
let lock = null; // kunci layar menyala
let wantLock = false;
const code = (l, k) => l.t.st[k][0];
const time = (l, k) => l.t.st[k][1];
// KA dengan semua waktunya digeser d menit (keterlambatan), untuk daftar stasiunnya
const shift = (t, d) =>
  d ? { ...t, st: t.st.map(([c, m, ...x]) => [c, m == null ? m : m + d, ...x]) } : t;
const today = () => [T, TC].flatMap((x) => forDay(x, dayType(), opDate()));
const goal = () => {
  const l = trip.legs[trip.legs.length - 1];
  return code(l, l.j);
};

// ---- Tampilan: satu halaman tersendiri dan satu baris di Cari Jadwal ----
$('vh').insertAdjacentHTML(
  'beforebegin',
  `<section id="vj" hidden aria-label="Mode Perjalanan">
<h2 class="vt" id="jh" tabindex="-1"></h2>
<div id="jx">
<div class="jp" id="jp"><b id="jt" role="status"></b><p id="js"></p></div>
<div id="jw"></div>
<div class="jl" id="jl" role="group" aria-label="Keterlambatan KA"><span>KA terlambat?</span><button type="button" data-n="-1" aria-label="Kurangi 1 menit">−</button><output id="jn"></output><button type="button" data-n="1" aria-label="Tambah 1 menit">+</button></div>
<div class="r jr" id="jd"></div>
<p class="n">Perkiraan menurut jadwal, bukan GPS. Biarkan aplikasi terbuka dan tetap perhatikan pengumuman di kereta dan stasiun.</p>
<div class="ja"><button class="ghost" id="jk" type="button" aria-pressed="false">Jaga Layar Tetap Menyala</button><button class="ghost" id="je" type="button">Akhiri Perjalanan</button></div>
</div>
<button class="lnk" id="jc" type="button">‹ Cari Jadwal</button>
</section>`,
);
$('nban').insertAdjacentHTML('beforebegin', '<button id="jb" type="button" hidden></button>');
VW.push('vj');
viewEnd('vj');
// Digambar lagi sesudah tampil: penanda posisi KA butuh letak daftar stasiunnya.
const tampil = (...x) => {
  showV('vj', ...x);
  draw();
};
$('jb').onclick = () => tampil();
$('jc').onclick = () => showV('vc');
$('je').onclick = () => {
  stop();
  showV('vc');
};
$('jk').hidden = !navigator.wakeLock;
$('jk').onclick = () => {
  wantLock = !wantLock;
  awake();
};
async function awake() {
  $('jk').setAttribute('aria-pressed', wantLock);
  $('jk').classList.toggle('on', wantLock);
  try {
    if (!wantLock) await lock?.release();
    else if (!document.hidden) lock = await navigator.wakeLock.request('screen');
  } catch (e) {
    wantLock = false; // ditolak, mis. mode hemat daya
    $('jk').setAttribute('aria-pressed', false);
    $('jk').classList.remove('on');
  }
}

// ---- Data ----
const save = () =>
  LS.set(
    'jalan',
    trip && {
      ok: trip.ok,
      m: trip.legs.reduce((x, l) => x + time(l, l.j) - time(l, l.i), 0),
      d: trip.d,
      late: trip.late,
      legs: trip.legs.map((l) => [l.t.no, l.i, l.j, code(l, l.i), code(l, l.j)]),
    },
  );
function load() {
  try {
    const s = LS.get('jalan', null);
    if (s.d != opDate()) {
      // Aplikasi ditutup sebelum tiba dan baru dibuka hari berikutnya
      if (!s.ok) catat(s.d, s.legs[0][3], s.legs[s.legs.length - 1][4], s.m);
      LS.set('jalan', null);
      return null;
    }
    const by = new Map(today().map((t) => [t.no, t]));
    const legs = s.legs.map(([no, i, j, a, b]) => {
      const l = { t: by.get(no), i, j };
      // Jadwal bisa berganti sejak disimpan
      if (code(l, i) != a || code(l, j) != b || !(time(l, i) < time(l, j))) throw 0;
      return l;
    });
    return legs.length ? { ok: s.ok, d: s.d, legs, late: s.late.map((x) => +x || 0) } : null;
  } catch (e) {
    return null;
  }
}
function stop() {
  trip = nets = null;
  if (wantLock) {
    wantLock = false;
    awake();
  }
  save();
  draw();
}
function start(legs) {
  trip = { d: opDate(), legs, late: [] };
  nets = null;
  was = '';
  save();
  draw();
  tampil();
}
const mine = () => {
  if (!nets) {
    const [a, b] = [code(trip.legs[0], trip.legs[0].i), goal()];
    const ts = today().filter(useful(a, b));
    nets = [network(ts, detour(a, b)), network(ts)];
  }
  return nets;
};

// "KA 1203 pukul 07.50, tiba 08.22 (pindah di Citayam)"
const say = (j) => {
  const [f, x] = j.legs;
  return `<b>KA ${esc(f.t.no)} pukul ${fm(j.dep)}</b>, tiba di ${esc(N[code(j.legs[j.legs.length - 1], j.legs[j.legs.length - 1].j)])} pukul ${fm(j.arr)}${x ? ` (pindah di ${esc(N[code(x, x.i)])})` : ''}`;
};
const none = 'tidak ada KA pengganti lagi hari ini';

// ---- Isi halaman ----
const put = (id, h) => {
  if ($(id)._h !== h) $(id).innerHTML = $(id)._h = h;
};
let sub = null; // KA pengganti yang sedang ditawarkan
function draw() {
  const n = tpNow();
  if (trip && !trip.ok && tripState(trip.legs, trip.late, n).f == 'tiba') {
    trip.ok = 1;
    save();
    const { m } = LS.get('jalan', {});
    catat(trip.d, code(trip.legs[0], trip.legs[0].i), goal(), m);
  }
  if (trip && (trip.d != opDate() || n > tripState(trip.legs, trip.late, 1e9).arr + 60)) {
    trip = nets = null;
    save();
  }
  $('jb').hidden = !trip;
  $('jx').hidden = !trip;
  put('jh', trip ? `Perjalanan ke ${esc(N[goal()])}` : 'Tidak Ada Perjalanan');
  if (!trip) return;
  const { legs, late } = trip;
  const s = tripState(legs, late, n);
  const l = legs[s.k];
  const nx = legs[s.k + 1];
  const at = (c) => esc(N[c]);
  const wait = (m) => {
    const w = Math.ceil(m - n);
    return w > 0 ? `${dm(w)} lagi` : 'sekarang';
  };
  const off = at(code(l, l.j));
  const kaOf = (x) =>
    `${ico(x.t.line, 'sm')}<span>${esc(LINES[x.t.line].name)} · tujuan ${esc(signDst(x.t))}</span>`;
  let t, d;
  if (s.f == 'naik') {
    t = `${s.k ? 'Pindah' : 'Naik'} ke KA ${esc(l.t.no)} di ${at(code(l, l.i))}`;
    d = `${kaOf(l)}<span>Berangkat pukul <b>${fm(s.dep)}</b> (${wait(s.dep)})</span>`;
  } else if (s.f == 'tiba') {
    t = `Anda sudah tiba di ${off}`;
    d = '<span>Periksa kembali barang bawaan Anda sebelum turun.</span>';
  } else if (s.f == 'lepas') {
    t = `KA ${esc(nx.t.no)} sudah berangkat`;
    d = `<span>KA itu berangkat dari ${off} sebelum Anda tiba.</span>`;
  } else {
    const go = nx ? ` Lalu pindah ke ${esc(LINES[nx.t.line].name)}.` : '';
    t =
      s.f == 'siap'
        ? `Bersiap turun di ${off}`
        : `Turun di ${off}, ${s.left > 1 ? s.left + ' stasiun lagi' : 'stasiun berikutnya'}`;
    d =
      (s.left > 1
        ? `<span>Berikutnya <b>${at(s.next[0])}</b> pukul ${fm(s.next[1] + (late[s.k] || 0))}</span>`
        : '') + `<span>Tiba di ${off} pukul <b>${fm(s.arr)}</b> (${wait(s.arr)}).${go}</span>`;
  }
  $('jp').className = 'jp ' + s.f;
  put('jt', t);
  put('js', d);
  put('jb', `<b>Perjalanan ke ${at(goal())}</b><span>${t}</span>`);
  if (was && was != s.f + s.k && (s.f == 'siap' || (s.f == 'naik' && s.k)))
    navigator.vibrate?.([200, 100, 200]);
  was = s.f + s.k;

  // KA pengganti: sambungan yang tidak terkejar, atau KA yang sedang ditunggu (atau baru saja berangkat).
  const fresh = s.f == 'naik' || (s.next && s.next === firstOf(l));
  const m = s.miss ? s.k + 1 : fresh ? s.k : -1;
  let w = '';
  sub = null;
  if (m >= 0) {
    const x = legs[m];
    const from = Math.max(
      time(x, x.i) + 1,
      Math.ceil(s.miss && s.f != 'lepas' ? s.arr + PINDAH : n),
    );
    const key = [m, x.t.no, from].join();
    if (key != draw.key)
      [draw.key, draw.j] = [key, backup(bestJourney, mine(), code(x, x.i), goal(), from)];
    const j = draw.j;
    if (j) sub = { m, legs: j.legs };
    const why = s.miss
      ? s.f == 'lepas'
        ? 'Penggantinya'
        : `Karena terlambat, KA ${esc(x.t.no)} pukul ${fm(time(x, x.i))} di ${off} tidak terkejar. Penggantinya`
      : 'Tertinggal KA ini?';
    w = `<div class="jg${m > s.k ? ' warn' : ''}"><span>${why} ${j ? say(j) : none}.</span>${j ? `<button class="ghost" type="button">Ganti ke KA ${esc(j.legs[0].t.no)}</button>` : ''}</div>`;
  }
  put('jw', w);

  // Keterlambatan berlaku untuk KA yang ditunggu atau dinaiki; terlihat juga pada penanda posisi.
  $('jl').hidden = s.f == 'tiba' || s.f == 'lepas';
  const dl = late[s.k] || 0;
  $('jn').textContent = dl ? `${dl} menit` : 'Tepat waktu';
  $('jl').querySelector('button').disabled = !dl;

  put(
    'jd',
    legs
      .slice(s.k)
      .map((x, q) => {
        const nxt = legs[s.k + q + 1];
        return `${q ? `<div class="tz xf">${IC.swap}<span>Pindah KA di <b>${at(code(x, x.i))}</b></span></div>` : ''}<div class="leg" style="--lc:${lc(x.t.line)}"><div class="lgh">${kaOf(x).replace('<span>', `<b>KA ${esc(x.t.no)}</b><span>`)}</div>${stopList(shift(x.t, late[s.k + q]), x.i, x.j, x.i, x.j, nxt?.t)}</div>`;
      })
      .join(''),
  );
  const ol = $('jd').querySelector('ol');
  unfold(ol);
  if (!$('vj').hidden) tpOne(ol, n);
}
const firstOf = (l) => ahead(l, time(l, l.i))[0];
$('jw').onclick = (e) => {
  if (!e.target.closest('button') || !sub) return;
  trip.legs = [...trip.legs.slice(0, sub.m), ...sub.legs];
  trip.late.length = Math.min(trip.late.length, sub.m);
  save();
  draw();
  $('jh').focus({ preventScroll: true });
};
$('jl').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const { k } = tripState(trip.legs, trip.late, tpNow());
  trip.late[k] = Math.min(90, Math.max(0, (trip.late[k] || 0) + +b.dataset.n));
  save();
  draw();
};
$('jd').onclick = (e) => {
  if (e.target.closest('li.more button')) unfold(e.target.closest('ol'));
};

trip = load();
draw();
setInterval(() => trip && !document.hidden && draw(), 5000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  draw();
  if (wantLock) awake(); // browser melepas kunci layar saat aplikasi ditinggal
});
// Halaman dimuat ulang di tengah perjalanan: langsung kembali ke Mode Perjalanan.
if (trip) {
  const { f, dep } = tripState(trip.legs, trip.late, tpNow());
  if (f != 'tiba' && dep - tpNow() < 15) tampil(false, true);
}

// Melengkapi kartu hasil yang dibuka; dipanggil ui/jalan.js.
const lengkapi = (card, legs) => {
  if (!legs || card.querySelector('.jm')) return;
  const e = legs[legs.length - 1];
  const b = code(e, e.j);
  const now = isToday();
  if (now && time(e, e.j) > tpNow()) {
    // KA pertama di rute ini yang sedang berjalan, untuk diikuti di peta
    const jln = legs.flatMap(({ t }) => t.legs || [t]).find(trainAt);
    card
      .querySelector('summary')
      .insertAdjacentHTML(
        'afterend',
        `<div class="jmr"><button class="ghost jm" type="button">Mulai Perjalanan</button>${jln ? '<button class="ghost jpt" type="button">Lihat di Peta</button>' : ''}</div>${petunjuk('kartu', 'Mulai Perjalanan memandu Anda: kapan bersiap turun, pindah ke mana, dan KA penggantinya jika tertinggal.')}`,
      );
    card.querySelector('.jm').onclick = () => start(legs);
    if (jln) card.querySelector('.jpt').onclick = () => trackKa(jln.no);
  }
  if (card.querySelector('.jt')) return;
  const a = code(legs[0], legs[0].i);
  card.querySelectorAll('.xf').forEach((x, k) => {
    const l = legs[k + 1];
    const j = backup(
      bestJourney,
      [netOf(a, b), netOf(a, b, new Set())],
      code(l, l.i),
      b,
      time(l, l.i) + 1,
    );
    x.insertAdjacentHTML(
      'afterend',
      `<p class="jt">Jika tertinggal, ${j ? 'naik ' + say(j) : none}.</p>`,
    );
  });
};
