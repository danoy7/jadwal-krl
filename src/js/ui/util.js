// ===== Utilitas bersama lapisan tampilan =====
const $ = (id) => document.getElementById(id);
const LS = {
  get(k, d) {
    try {
      const v = localStorage.getItem('jkrl_' + k);
      return v ? JSON.parse(v) : d;
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('jkrl_' + k, JSON.stringify(v));
    } catch (e) {}
  },
};
// Fitur "Simpan rute" sudah dihapus: bersihkan sisa data lamanya dari perangkat.
try {
  localStorage.removeItem('jkrl_fav');
} catch (e) {}

// Layar lebar: menu di kiri dan peta selalu tampil di kanan (css/wide.css). Yang bergulir adalah
// <main>, bukan halaman.
const WIDE = matchMedia('(min-width: 1000px)');
const scroller = () => (WIDE.matches ? document.querySelector('main') : document.scrollingElement);

// Riwayat browser: tiap pindah menu dan pemilih stasiun mendapat satu entri, sehingga tombol Kembali
// di ponsel bekerja seperti yang diharapkan. Bingkai tertentu menolak riwayat; aplikasi tetap jalan.
let VIEW = 'vc'; // menu yang sedang tampil
let HOK = true; // riwayat bisa dipakai
function histPush(extra) {
  try {
    history.pushState({ v: VIEW, ...(LZ && { r: [ca(), cb()] }), ...extra }, '');
  } catch (e) {
    HOK = false;
  }
  return HOK;
}

// Jenis hari aktif ('K' hari kerja, 'L' Sabtu/Minggu/libur) dan data turunannya.
let DAY = dayType();
let DAYAUTO = true; // jenis hari mengikuti tanggal (belum diganti pengguna)
let VDATE = ''; // tanggal yang dipilih pengguna; '' = hari ini
let GESER = false; // VDATE digeser sendiri oleh dawnDate, bukan dipilih pengguna
const viewDate = () => VDATE || opDate();
const autoDay = () => typeOf(viewDate());
// Jadwal yang dilihat benar-benar berlaku hari ini: baru hitung mundur dan posisi KA bermakna.
const isToday = () => !VDATE && DAY == dayType();
// KLB hanya tampil bila jenis harinya sesuai dengan tanggal yang dilihat.
const evDate = () => (DAY == autoDay() ? viewDate() : '');
// Papan keberangkatan dan peta selalu tentang saat ini, walau pencarian memakai tanggal atau jenis hari lain.
const nowTrips = () => (isToday() ? TK : forDay(T, dayType(), opDate()));
let TK = forDay(T, DAY, evDate());
let TCK = forDay(TC, DAY, evDate());
// Lin bertiket khusus (KA Bandara) hanya ditawarkan bila asal atau tujuan cuma dilayani lin itu;
// selain itu penumpang KRL akan diarahkan ke kereta yang tiketnya berbeda. Pengecualiannya di directOf.
const useful = (a, b) => (t) =>
  !LINES[t.line].only || [a, b].some((c) => STL[c].length == 1 && STL[c][0] == t.line);
// KA langsung a-b. KA Bandara juga ditawarkan bila hanya itu yang langsung, mis. Sudirman Baru-Bogor.
function directOf(a, b, t, tc) {
  const ok = useful(a, b);
  const z = direct(a, b, t.filter(ok), tc.filter(ok));
  return z.length ? z : direct(a, b, t, tc);
}
const NETS = new Map(); // jaringan pencarian per susunan lin, dibuat saat diperlukan
function netOf(a, b, av = detour(a, b)) {
  const ok = useful(a, b);
  const key = LK.filter((k) => ok({ line: k })).join('') + [...av][0];
  if (!NETS.has(key)) NETS.set(key, network([...TK, ...TCK].filter(ok), av));
  return NETS.get(key);
}
// Dari ujung Lin Merak, Lin Walahar, dan Lin Bandara sebagian stasiun butuh lebih dari 3 KA. Terbanyak 5: ke JIS,
// yang hanya disinggahi KA arah Jakarta Kota sehingga harus lewat Tanjung Priok dulu. Ke sana dari Lin Tangerang
// dan Lin Rangkasbitung pun perlu 4 KA, jadi batasnya juga dinaikkan bila dengan 3 KA tidak ada rute.
const FARS = new Map();
function legsFor(a, b) {
  const k = a + b;
  if (!FARS.has(k))
    FARS.set(
      k,
      [a, b].some((c) => STL[c].length == 1 && LINES[STL[c][0]].extra) ||
        !lastJourney(netOf(a, b), a, b),
    );
  return FARS.get(k) ? { legs: 5 } : {};
}
// KA sesudah semua pilihan lain habis, untuk rute yang menghindari salah satu cabang.
const LAST = new Map();
function lateOf(a, b, Z) {
  if (!detour(a, b).size) return [];
  const k = a + b;
  if (!LAST.has(k)) LAST.set(k, lastResort(netOf(a, b), netOf(a, b, new Set()), a, b, Z));
  return LAST.get(k);
}
// Perjalanan terakhir hari itu, KA langsung atau dengan pindah KA: { x: berangkat, y: tiba, n: jumlah KA }.
const ENDS = new Map();
function endOf(a, b, direct1) {
  const k = a + b;
  if (!ENDS.has(k)) {
    const z = direct1[direct1.length - 1];
    const j = lastJourney(netOf(a, b), a, b, legsFor(a, b));
    const last = j && (!z || j.dep > z.x) ? { x: j.dep, y: j.arr, n: j.legs.length } : null;
    ENDS.set(k, last || (z ? { x: z.x, y: z.y, n: 1 } : null));
  }
  return ENDS.get(k);
}
const DAYCB = [];
function setDay(d) {
  DAY = d;
  DAYAUTO = d == autoDay();
  TK = forDay(T, d, evDate());
  TCK = forDay(TC, d, evDate());
  NETS.clear();
  LAST.clear();
  ENDS.clear();
  FARS.clear();
  DAYCB.forEach((f) => f());
}
function setDate(iso, geser = false) {
  GESER = geser;
  VDATE = isIso(iso) && iso > opDate() ? iso : '';
  setDay(autoDay());
}
// Dini hari sebelum pukul 03.00 masih jadwal malam sebelumnya, jadi sebutannya ikut bergeser.
const dayNames = () => (nowMin() < DAY_CUT ? ['Malam Ini', 'Hari Ini'] : ['Hari Ini', 'Besok']);
// Dini hari, jadwal seharian yang dicari orang adalah jadwal hari yang akan dimulai, bukan hari operasi
// semalam yang hampir habis. '' pada jam lain, atau bila tanggal atau jenis harinya dipilih sendiri.
const dawnDay = () => (!VDATE && DAYAUTO && nowMin() < DAY_CUT ? addDays(opDate(), 1) : '');
const dateTxt = (iso) => `${weekday(iso)}, ${fdate(iso)}`;
const dateShort = (iso) => dateTxt(iso).replace(/ \d{4}$/, '');

// Kode stasiun yang sah (milik sendiri, bukan warisan prototipe seperti "__proto__").
const isSt = (c) => typeof c === 'string' && own(STL, c);
const lc = (k) => LINES[k].color;
// Ikon layanan: lingkaran bercincin warna dengan huruf (B, C, R, T, TP, A, M, S, BK, CB).
const icoRaw = (txt, color, title, cls = '') =>
  `<span class="ic${txt.length > 1 ? ' w2' : ''}${cls ? ' ' + cls : ''}" style="--c:${color}" title="${esc(title)}" aria-label="${esc(title)}">${esc(txt)}</span>`;
const ico = (k, cls) => icoRaw(LINES[k].icon, lc(k), LINES[k].name, cls);
const modeIco = (m, cls) => icoRaw(m, LNM[m][0], LNM[m][1] + ' (' + LNM[m][2] + ')', cls);
// Saringan lin di Peta dan pemilih stasiun: satu baris ikon. Namanya tampil setelah "Nama Lin" diketuk.
const lineBtns = (d) =>
  LK.map(
    (k) =>
      `<button type="button" data-${d}="${k}" title="${esc(LINES[k].name)}" aria-pressed="false">${ico(k)}<span class="nl" aria-hidden="true">${esc(LINES[k].short)}</span></button>`,
  ).join('');
const nameBtn = (id) =>
  `<button id="${id}" class="nlb" type="button" aria-expanded="false">Nama Lin<i class="chv" aria-hidden="true"></i></button>`;
function showNames(btn, row, on = !row.classList.contains('nama')) {
  row.classList.toggle('nama', on);
  btn.setAttribute('aria-expanded', on);
  if (on) row.scrollIntoView({ block: 'nearest' });
}
// Ikon lintas KRL yang singgah di stasiun.
// Lin yang ditampilkan sebagai ikon di stasiun (tanpa yang disembunyikan di transit.json).
const stl = (c) => (STL[c] || []).filter((k) => !(HIDEL[c] || []).includes(k));
const dots = (c) =>
  stl(c)
    .map((k) => ico(k, 'sm'))
    .join('');
// Ikon layanan lain (MRT, LRT).
const modes = (c) => (TRN[c] || []).map((m) => modeIco(m, 'sm')).join('');
// Lintas KRL lain di stasiun c (penanda tempat pindah), selain lintas `own`.
const otherLines = (c, own) =>
  stl(c)
    .filter((k) => k != own)
    .map((k) => ico(k, 'xs'))
    .join('');
// Layanan lain di stasiun c, dengan nama yang terbaca (bukan hanya ikon huruf):
// "Terhubung (C) Lin Cikarang (M) MRT Jakarta". Ini info stasiun, bukan perintah pindah; perintahnya
// hanya dari goChip, untuk KA berikutnya pada rute. Nama moda dipendekkan, mis. "MRT Jakarta".
const modeChips = (c) => {
  const seen = new Set();
  return (TRN[c] || [])
    .map((m) => {
      const nm = LNM[m][1].replace(/ Lin .*$/, '');
      if (seen.has(nm)) return '';
      seen.add(nm);
      return `<span class="xc">${modeIco(m, 'xs')}${esc(nm)}</span>`;
    })
    .join('');
};
const xferChips = (c, own) => {
  const out =
    stl(c)
      .filter((k) => k != own)
      .map((k) => `<span class="xc">${ico(k, 'xs')}Lin ${esc(LINES[k].short)}</span>`)
      .join('') + modeChips(c);
  return out ? `<span class="xl">Terhubung</span>${out}` : '';
};
// Kode stasiun peta resmi, mis. "B9 · C13".
const scode = (c) => {
  const m = MCODE[c] || {};
  // Stasiun tanpa nomor di peta resmi memakai kode stasiunnya, mis. BST dan MER.
  return (
    stl(c)
      .map((k) => m[k])
      .filter(Boolean)
      .join(' · ') || c
  );
};
const trainDst = (t) => (t.legs ? N[t.legs[1].st[t.legs[1].st.length - 1][0]] : dst(t));
// Penanda jalur Lin Cikarang; kosong bila tidak ada yang perlu dibedakan.
const viaTag = (c) => (c ? ` <span class="via ${c}">via ${N[c]}</span>` : '');
const JLR = new Map();
// Jalur KA dari perhentian i ke j, hanya bila rute itu dilayani lewat kedua jalur.
function viaOf(t, i, j) {
  const [a, b] = [t.st[i][0], t.st[j][0]];
  const id = [a, b, DAY, viewDate()].join();
  if (!JLR.has(id)) JLR.set(id, duaJalur(directOf(a, b, TK, TCK).map((z) => lewat(z.t, z.i, z.j))));
  return JLR.get(id) ? viaTag(lewat(t, i, j)) : '';
}
const legLines = (t) => (t.legs ? [...new Set(t.legs.map((x) => x.line))] : [t.line]);
const tags = (t) => {
  const c = [];
  if (t.legs) c.push('Tetap di Kereta');
  // KA lanjutan (fr tanpa pasangan) tidak diberi label: bagi penumpang, itu KA biasa.
  if (t.wd) c.push('Hanya Hari Kerja');
  if (t.ev) c.push(t.ev.name);
  (t.legs ? t.legs.map((x) => x.no) : [t.no]).forEach((n) => NT[n] && c.push(NT[n]));
  return c.length ? `<div class="tg">${c.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : '';
};

// Nama arah yang panjang boleh turun baris setelah garis miring.
const lab = (x) => esc(x).replaceAll('/', '/<wbr>');

// Teks kaki setiap tampilan. Tanggal berlaku, sumber, dan info gangguan ada di Bantuan.
document
  .querySelectorAll('[data-foot]')
  .forEach(
    (e) =>
      (e.innerHTML =
        '<p>Jadwal yang berlaku mengikuti Gapeka 2026. Aplikasi tidak berafiliasi dengan PT Kereta Commuter Indonesia.</p><p>Versi {{VERSI}}</p>'),
  );
document
  .querySelectorAll('[data-upd]')
  .forEach(
    (e) => (e.textContent = (EFF ? 'berlaku sejak ' + EFF + ', ' : '') + 'versi berkas ' + INFO),
  );
// Daftar ikon layanan di Bantuan.
$('hl').innerHTML =
  LK.map((k) => `<span class="i">${ico(k, 'sm')}${esc(LINES[k].name)}</span>`).join('') +
  Object.keys(LNM)
    .map((m) => `<span class="i">${modeIco(m, 'sm')}${esc(LNM[m][1])}</span>`)
    .join('');
