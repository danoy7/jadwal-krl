// ===== Daftar Lin: ringkasan headway, grafik KA per jam, dan daftar stasiun tiap lin =====
const H0 = 4,
  H1 = 24; // jam yang digambar: 04.00 sampai 24.59
const hw = (p) => (p.hw ? p.hw.avg : null);
let LV = {}; // jenis hari dan KA yang sedang diringkas
let LPICK = null; // { d, key }: jenis hari yang dipilih di sini; pencarian, papan, dan peta tidak ikut berubah

// Grafik batang KA per jam untuk satu arah. Skala y dipakai bersama oleh kedua arah satu lin.
const hourTxt = (h, v) => {
  const p = String(h).padStart(2, '0');
  return `${p}.00–${p}.59: ${v} KA`;
};
function hourBars(d, ymax, color) {
  const n = H1 - H0 + 1,
    W = 300,
    H = 58,
    bw = W / n;
  const peak = (LV.day == 'K' ? PERIODS : [])
    .filter((p) => p.k == 'pagi' || p.k == 'sore')
    .map(
      (p) =>
        `<rect class="pk" x="${((p.from / 60 - H0) * bw).toFixed(1)}" y="0" width="${(((p.to - p.from) / 60) * bw).toFixed(1)}" height="${H}"/>`,
    )
    .join('');
  const top = Math.max(...d.hours.slice(H0, H1 + 1));
  let lab = false;
  const bars = d.hours
    .slice(H0, H1 + 1)
    .map((v, i) => {
      if (!v) return '';
      const h = Math.max(2, (v / ymax) * (H - 12));
      const x = i * bw + 1;
      const t = `<title>${hourTxt(H0 + i, v)}</title>`;
      // Satu label nilai saja, di jam tersibuk pertama.
      const l =
        v == top && !lab
          ? ((lab = true),
            `<text x="${(x + bw / 2 - 1).toFixed(1)}" y="${(H - h - 3).toFixed(1)}">${v} KA</text>`)
          : '';
      return `<g data-h="${H0 + i}" data-v="${v}"><rect class="hit" x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}"/><path d="M${x.toFixed(1)} ${H}V${(H - h + 2).toFixed(1)}q0 -2 2 -2h${(bw - 6).toFixed(1)}q2 0 2 2V${H}z" fill="${color}"/>${t}</g>${l}`;
    })
    .join('');
  const ticks = [5, 9, 13, 17, 21, 24]
    .map(
      (h) =>
        `<text class="ax" x="${((h - H0 + 0.5) * bw).toFixed(1)}" y="${H + 11}">${String(h).padStart(2, '0')}</text>`,
    )
    .join('');
  // Bagi keyboard dan pembaca layar, grafik adalah penggeser jam: panah kiri/kanan, Home, End.
  const busy = d.hours.indexOf(top, H0);
  return `<svg class="hb" viewBox="0 0 ${W} ${H + 14}" tabindex="0" role="slider" aria-label="Jumlah KA per jam, arah ${esc(d.dir)}" aria-valuemin="${H0}" aria-valuemax="${H1}" aria-valuenow="${busy}" aria-valuetext="${hourTxt(busy, top)}, paling banyak">${peak}<line class="bl" x1="0" x2="${W}" y1="${H}" y2="${H}"/>${bars}${ticks}</svg>`;
}

// Stasiun pilihan pengguna untuk menghitung headway, per lin ('' = otomatis, stasiun tersibuk).
const HWAT = {};
const DSEL = {}; // arah yang dipilih per lin
const LOPEN = new Set(); // lin yang sedang dibuka

// Daftar relasi (stasiun awal -> akhir): jumlah KA, porsi, jam, dan apakah ikut terhitung.
function relRows(d) {
  const ref = N[d.ref];
  const max = d.rel[0] ? d.rel[0].n : 1;
  const row = (r) => {
    const verb = d.arrive ? 'tiba di' : 'berangkat dari';
    const note =
      r.via == 0
        ? `tidak ${verb} ${esc(ref)}, tidak dihitung`
        : r.via < r.n
          ? `${r.via} KA ${verb} ${esc(ref)}`
          : '';
    return `<li class="${r.via ? '' : 'nv'}"><span class="rn">${esc(N[r.from])} → ${esc(N[r.to])}</span><span class="rb"><i style="--w:${((r.n / max) * 100).toFixed(1)}%"></i></span><b>${r.n} KA</b><small>${fm(r.first)}${r.n > 1 ? '–' + fm(r.last) : ''}${note ? ' · ' + note : ''}</small></li>`;
  };
  const top = d.rel.slice(0, 4),
    more = d.rel.slice(4);
  return `<div class="rel"><p class="relh">Waktu di bawah rute: keberangkatan pertama dan terakhir dari stasiun awal.</p><ul>${top.map(row).join('')}</ul>${
    more.length
      ? `<details><summary>${more.length} rute lainnya · ${more.reduce((n, r) => n + r.n, 0)} KA</summary><ul>${more.map(row).join('')}</ul></details>`
      : ''
  }</div>`;
}

const pLabel = (p) => (LV.day == 'K' ? p.label : p.label.replace('Sibuk ', ''));

// Grafik hampir rata (selisih KA per jam paling banyak 1): cukup satu kalimat.
function flatNote(d, src) {
  const hs = d.hours.slice(H0, H1 + 1);
  const a = hs.findIndex((v) => v),
    b = hs.length - 1 - [...hs].reverse().findIndex((v) => v);
  const act = hs.slice(a, b + 1);
  if (a < 0 || Math.max(...act) - Math.min(...act) > 1 || d.counted < 2) return '';
  const avg = Math.round((d.last - d.first) / (d.counted - 1));
  return `<p class="hflat">KA datang kira-kira <b>tiap ${avg} menit</b> sepanjang hari, pukul ${fm(d.first)}–${fm(d.last)}. ${src}</p>`;
}

// Bagian yang dilipat di dalam kartu lin; pilihan buka/tutup diingat selama aplikasi terbuka.
const LSUB = new Set();
const fold = (k, title, html) =>
  `<details class="lsd" data-s="${k}"${LSUB.has(k) ? ' open' : ''}><summary>${title} <i class="chev"></i></summary>${html}</details>`;

const SPARSE = 10; // KA sehari di satu stasiun

// Satu arah: selang antar-KA selalu tampil; grafik per jam dan daftar rute dilipat. Stasiun hitungan dan
// jumlah KA disebut sekali saja, tepat di bawah angka yang memakainya.
function dirBlock(k, d, ymax, n) {
  const cells = d.periods
    .map(
      (p) =>
        `<div title="${p.hw ? `Rata-rata ${p.hw.avg} menit, paling lama ${p.hw.max} menit, ${p.hw.n} KA (${p.txt})` : p.n ? p.n + ' KA' : 'Tidak ada KA'}"><small>${esc(pLabel(p))}</small><small class="pr">${p.txt}</small><b>${p.hw ? `<i>Rata-rata </i>${p.hw.avg}<i> menit</i>` : '–'}</b><small class="mx">${p.hw ? `paling lama ${p.hw.max} menit` : p.n ? p.n + ' KA' : 'tidak ada KA'}</small></div>`,
    )
    .join('');
  const want = HWAT[k];
  const verb = d.arrive ? 'tiba di' : 'berangkat dari';
  // KA sedikit (mis. Lin Merak dan Lin Walahar): daftar jamnya lebih jelas daripada rata-rata selang.
  if (d.counted <= SPARSE)
    return `<div class="hd2" data-l="${k}"${n ? ' hidden' : ''}><p class="hflat">Sebanyak ${d.counted} dari ${d.trips} KA arah ini ${verb} <b>Stasiun ${esc(N[d.ref])}</b>, pukul <b>${d.times.map(fm).join(', ')}</b>.${
      want && d.auto ? ` Tidak ada KA arah ini di Stasiun ${esc(N[want])}.` : ''
    }</p>${fold('r', `Rute KA Arah Ini (${d.rel.length})`, relRows(d))}</div>`;
  const src =
    want && !d.auto
      ? `Dihitung di <b>Stasiun ${esc(N[d.ref])}</b> (${d.counted} dari ${d.trips} KA arah ini ${verb} sini).`
      : `Dihitung di <b>Stasiun ${esc(N[d.ref])}</b>, tempat paling banyak KA arah ini berangkat (${d.counted} dari ${d.trips} KA).` +
        (want ? ` Tidak ada KA arah ini di Stasiun ${esc(N[want])}.` : '');
  const flat = flatNote(d, src);
  // Jadwal rata: bila keempat rentang jam pun sama persis, kalimatnya sudah cukup.
  const same = flat && new Set(d.periods.map((p) => p.hw && p.hw.avg + '|' + p.hw.max)).size == 1;
  const chart = flat
    ? ''
    : `${hourBars(d, ymax, LINES[k].color)}<p class="hcap">${LV.day == 'K' ? 'Area yang diarsir: jam sibuk. ' : ''}Ketuk batang atau gunakan tombol panah untuk melihat angkanya.</p>`;
  return `<div class="hd2" data-l="${k}"${n ? ' hidden' : ''}>${flat}${same ? '' : `<div class="hw4">${cells}</div>`}${flat ? '' : `<p class="hsrc">Rata-rata selang antar-KA. ${src}</p>`}${flat ? '' : fold('g', 'Grafik KA per Jam', chart)}${fold('r', `Rute KA Arah Ini (${d.rel.length})`, relRows(d))}</div>`;
}

// Pilihan stasiun hitung: urut sepanjang lin (ruas utama lalu cabang).
function hwOptions(k) {
  const seen = new Set();
  const list = lineSections(k)
    .flatMap((x) => x.st.map((y) => y[0]))
    .filter((c) => !seen.has(c) && seen.add(c));
  return (
    `<option value="">Otomatis (Stasiun Paling Ramai)</option>` +
    list
      .map(
        (c) =>
          `<option value="${c}"${HWAT[k] == c ? ' selected' : ''}>${esc((MCODE[c] || {})[k] || '')} ${esc(N[c])}</option>`,
      )
      .join('')
  );
}

function lineCard(k) {
  const L = LINES[k];
  const ds = lineHeadway(LV.trips, k, HWAT[k] || undefined);
  const ymax = Math.max(...ds.flatMap((d) => d.hours));
  const secs = lineSections(k);
  const nst = new Set(secs.flatMap((x) => x.st.map((y) => y[0]))).size;
  const li = (c, j) =>
    `<li${j ? ' class="jn"' : ''}><button type="button" data-c="${c}"><span class="cd2">${esc((MCODE[c] || {})[k] || '')}</span><span class="nm">${esc(N[c])}</span><span class="ics">${otherLines(c, k)}${modes(c)}</span></button></li>`;
  const body = secs
    .map((x, n) => {
      const ends = x.st.filter((y) => y[1]).map((y) => N[y[0]]);
      const h = n
        ? `<div class="bh">Cabang${ends.length ? ', bergabung di ' + esc(ends.join(' dan ')) : ''}</div>`
        : '';
      return h + `<ol class="lst">${x.st.map(([c, j]) => li(c, j)).join('')}</ol>`;
    })
    .join('');
  const tot = ds.reduce((a, d) => a + d.trips, 0);
  const f = Math.min(...ds.map((d) => d.first ?? 1e9)),
    l = Math.max(...ds.map((d) => d.last ?? 0));
  const dsel = DSEL[k] || 0;
  return `<details class="lnc" data-l="${k}" style="--lc:${L.color}"${LOPEN.has(k) ? ' open' : ''}><summary><header>${ico(k)}<span><b role="heading" aria-level="3">${esc(L.name)}</b><small>${lab(L.route)} · ${nst} stasiun</small><small class="lsum">${tot} KA · pukul ${fm(f)}–${fm(l)}</small></span><i class="chev"></i></header></summary><div class="lnb">${fold('s', 'Daftar Stasiun', `<div class="lsw2">${body}</div>`)}<div class="seg sm ldir" role="group" aria-label="Pilih arah">${ds
    .map(
      (d, n) =>
        `<button type="button" data-dir="${n}" class="${n == dsel ? 'on' : ''}">ke ${lab(d.dir)}</button>`,
    )
    .join(
      '',
    )}</div><label class="hsel"><span>Lihat di Stasiun</span><select data-l="${k}" aria-label="Stasiun untuk menghitung selang antar-KA ${esc(L.name)}">${hwOptions(k)}</select></label>${ds.map((d, n) => dirBlock(k, d, ymax, n != dsel)).join('')}</div></details>`;
}

// hari: jenis hari yang aktif di aplikasi ('K' atau 'L').
function lintas(hari) {
  const pagi = dawnDay();
  const iso = pagi || viewDate();
  const key = hari + iso; // pilihan di sini berlaku sampai hari atau jenis harinya berganti
  if (LPICK?.key != key) LPICK = null;
  const day = LPICK ? LPICK.d : pagi ? typeOf(iso) : hari;
  LV = { day, key, hari, trips: forDay(T, day, day == typeOf(iso) ? iso : '') };
  document
    .querySelectorAll('#lday button')
    .forEach((b) => b.classList.toggle('on', b.dataset.d == day));
  $('lns').innerHTML = LK.map(lineCard).join('');
}
$('lns').addEventListener('change', (e) => {
  const sel = e.target.closest('select[data-l]');
  if (!sel) return;
  const k = sel.dataset.l;
  HWAT[k] = isSt(sel.value) ? sel.value : '';
  const old = sel.closest('details.lnc');
  old.outerHTML = lineCard(k);
  const nw = $('lns').querySelector(`details.lnc[data-l="${k}"]`);
  nw.querySelector('select').focus();
});
$('lday').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-d]');
  if (!b || b.dataset.d == LV.day) return;
  LPICK = { d: b.dataset.d, key: LV.key };
  lintas(LV.hari);
});
$('lns').addEventListener(
  'toggle',
  (e) => {
    const d = e.target;
    if (d.matches('.lsd')) return void LSUB[d.open ? 'add' : 'delete'](d.dataset.s);
    if (!d.matches('details.lnc')) return;
    if (d.open) LOPEN.add(d.dataset.l);
    else LOPEN.delete(d.dataset.l);
  },
  true,
);
$('lns').addEventListener('click', (e) => {
  const dr = e.target.closest('.ldir button[data-dir]');
  if (dr) {
    const card = dr.closest('details.lnc');
    DSEL[card.dataset.l] = +dr.dataset.dir;
    card.querySelectorAll('.ldir button').forEach((x) => x.classList.toggle('on', x == dr));
    card
      .querySelectorAll(':scope > .lnb > .hd2')
      .forEach((x, n) => (x.hidden = n != +dr.dataset.dir));
    return;
  }
  const b = e.target.closest('button[data-c]');
  if (b) {
    showStation(b.dataset.c);
    showV('vs');
    return;
  }
  const g = e.target.closest('g[data-h]');
  if (g) pickHour(g);
});

function pickHour(g) {
  const box = g.closest('.hd2');
  const svg = g.closest('svg');
  const { h, v } = g.dataset;
  box.querySelectorAll('g.on').forEach((x) => x.classList.remove('on'));
  g.classList.add('on');
  const every = `rata-rata tiap ${Math.round(60 / v)} menit`;
  box.querySelector('.hcap').textContent = `Pukul ${hourTxt(h, v)} (${every}).`;
  svg.setAttribute('aria-valuenow', h);
  svg.setAttribute('aria-valuetext', `${hourTxt(h, v)}, ${every}`);
}
$('lns').addEventListener('keydown', (e) => {
  const svg = e.target.closest('svg.hb');
  if (!svg) return;
  const all = [...svg.querySelectorAll('g[data-h]')];
  // Belum ada yang dipilih: mulai dari jam yang disebut pembaca layar (jam tersibuk).
  const i = all.findIndex((x) => x.dataset.h == svg.getAttribute('aria-valuenow'));
  const to = {
    ArrowRight: i + 1,
    ArrowUp: i + 1,
    ArrowLeft: i - 1,
    ArrowDown: i - 1,
    Home: 0,
    End: all.length - 1,
  }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  const first = !svg.querySelector('g.on') && e.key.startsWith('Arrow');
  pickHour(first ? all[i] : all[Math.min(Math.max(to, 0), all.length - 1)]);
});
