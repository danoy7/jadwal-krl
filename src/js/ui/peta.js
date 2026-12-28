// ===== Peta OpenStreetMap dengan jalur rel asli dan perkiraan posisi KA =====
// Leaflet dan geo.json (koordinat stasiun, jalur rel) baru diunduh saat menu Peta pertama dibuka.
let MPF = new Set(LK); // lintas yang ditampilkan
let MSEL = null; // nomor KA yang dipilih
let MAP = null; // peta Leaflet setelah siap
let MGEO = null; // { stations: { kode: [lintang, bujur] }, tracks: { 'A-B': [[lintang, bujur], ...] } }
let MWAIT = null; // janji pemuatan peta, dipakai bersama
const MLN = []; // garis rel: { line, el }
const MTRN = new Map(); // nomor KA -> penanda KA
const MOWN = LK.filter((k) => LINES[k].extra); // lin di luar KRL: tempat transitnya diberi ikon
const OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

// Stasiun yang namanya tetap tampil saat peta diperkecil.
const BOLD = new Set(
  ['TNG', 'DU', 'THB', 'KPB', 'JAKK', 'TPK', 'MRI', 'JNG', 'BKS', 'CKR'].concat(
    ['CTA', 'DP', 'BOO', 'NMO', 'SRP', 'RK', 'BST', 'SG', 'CLG', 'MER', 'KW', 'CKP', 'PWK'], // ujung lin dan stasiun besar di luar pusat kota
  ),
);

const FARL = new Set([
  'TNG',
  'TPK',
  'THB',
  'BKS',
  'CKR',
  'DP',
  'BOO',
  'RK',
  'BST',
  'SG',
  'MER',
  'KW',
  'PWK',
]); // tampil juga dari jauh
// Letak nama: kiri atau bawah titik bila di kanan akan menimpa tetangganya.
const LBL = {
  JAKK: 'lf',
  SUDB: 'lf',
  DU: 'lf',
  THB: 'lf',
  MRI: 'lf',
  AK: 'lf',
  TNG: 'lf',
  PWK: 'lf',
  MTR: 'dn',
};

// Titik-titik rel antara dua stasiun bertetangga, searah a ke b.
function railPts(a, b) {
  const g = MGEO.tracks;
  if (g[a + '-' + b]) return g[a + '-' + b];
  if (g[b + '-' + a]) return [...g[b + '-' + a]].reverse();
  return [MGEO.stations[a], MGEO.stations[b]];
}

const loadTag = (tag, props) =>
  new Promise((ok, no) => {
    const e = Object.assign(document.createElement(tag), props, { onload: ok, onerror: no });
    document.head.appendChild(e);
  });

// Memuat Leaflet dan data rel sekali saja. Bila gagal, tampilkan tombol untuk mencoba lagi.
function mapReady() {
  if (MWAIT) return MWAIT;
  $('mpm').hidden = false;
  $('mpm').textContent = 'Memuat peta…';
  MWAIT = Promise.all([
    fetch('{{GEO_URL}}').then((r) => {
      if (!r.ok) throw new Error('geo ' + r.status);
      return r.json();
    }),
    window.L || loadTag('script', { src: '{{LEAFLET_JS}}' }),
    loadTag('link', { rel: 'stylesheet', href: '{{LEAFLET_CSS}}' }),
  ]).then(([g]) => {
    MGEO = g;
    drawMap();
    $('mpm').hidden = true;
  });
  MWAIT.catch(() => {
    MWAIT = null;
    $('mpm').innerHTML = 'Peta belum bisa dimuat. <button type="button">Coba Lagi</button>';
    $('mpm').querySelector('button').onclick = mapUpd;
  });
  return MWAIT;
}

// Contoh rangkaian tampak atas untuk keterangan peta.
const krlSvg =
  '<svg viewBox="0 0 54 14" aria-hidden="true"><path class="bd" d="M1 5a3 3 0 0 1 3-3h13v10H4a3 3 0 0 1-3-3zM19 2h15v10H19zM36 2h10a7 5 0 0 1 0 10H36z"/><path class="at" d="M6 4.5h10v5H6zM20 4.5h13v5H20zM37 4.5h7v5h-7z"/><path class="gl" d="M46 4h2.5v6H46z"/></svg>';

// Penanda berbasis HTML: warna mengikuti tema dan bisa dijangkau papan ketik.
function mapPin(at, cls, html, label, size, onTap) {
  const m = window.L.marker(at, {
    icon: window.L.divIcon({ className: cls, html, iconSize: [size, size] }),
    keyboard: !!onTap,
    interactive: !!onTap,
  }).addTo(MAP);
  if (onTap) {
    m.getElement().setAttribute('aria-label', label);
    m.on('click', onTap);
    m.on('keypress', (e) => /^(Enter| )$/.test(e.originalEvent.key) && onTap());
  }
  return m;
}

function drawMap() {
  const L = window.L;
  const tight = $('mpbox').clientWidth < 600;
  MAP = L.map('mpbox', {
    zoomControl: false,
    minZoom: 9,
    maxZoom: 18,
    maxBounds: [
      [-6.95, 105.75],
      [-5.75, 107.85],
    ],
    maxBoundsViscosity: 0.8,
  }).setView([-6.2, 106.835], tight ? 12 : 13);
  MAP.attributionControl.setPrefix(false);
  // Hanya ubin peta yang mengirim nama situs (bukan alamat lengkap); diwajibkan oleh OpenStreetMap.
  const tiles = L.tileLayer(OSM, {
    maxZoom: 19,
    referrerPolicy: 'strict-origin-when-cross-origin',
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">Kontributor OpenStreetMap</a>',
  }).addTo(MAP);
  tiles.on('tileload', () => ($('mpe').hidden = true));
  tiles.on('tileerror', () => ($('mpe').hidden = false));

  // Petak yang dipakai dua lin digambar berlapis: lin pertama lebih tebal, berikutnya di atasnya.
  // Garis Lin Bandara dibuat tipis di sana agar warna lin KRL tetap dominan.
  const seg = {};
  for (const p of Object.values(PAT))
    p.st.slice(1).forEach((b, i) => {
      const k = [p.st[i], b].sort().join('-');
      (seg[k] ||= new Set()).add(p.line);
    });
  for (const [k, ls] of Object.entries(seg)) {
    const pts = railPts(...k.split('-'));
    [...ls].forEach((line, i) => {
      const el = L.polyline(pts, {
        color: lc(line),
        weight: ls.size < 2 ? 5 : i ? (line == 'A' ? 2 : 4) : 9,
        opacity: 0.9,
        interactive: false,
      }).addTo(MAP);
      MLN.push({ line, el });
    });
  }
  for (const [c, at] of Object.entries(MGEO.stations)) {
    const on = STL[c] || [];
    const own = on.length > 1 ? on.filter((k) => MOWN.includes(k)).map((k) => ico(k, 'xs')) : [];
    const open = on.length
      ? () => {
          showStation(c);
          showV('vs');
        }
      : null;
    const pin = mapPin(
      at,
      `ms${on.length > 1 ? ' tr2' : ''}${on.length ? '' : ' fd'}`,
      `<i style="--lc:${on.length ? lc(on[0]) : 'var(--mu)'}"></i>`,
      'Stasiun ' + N[c],
      30,
      open,
    ).getElement();
    // Nama stasiun di lapisan tersendiri di atas ikon KRL, supaya tidak tertutup.
    const name = L.marker(at, {
      icon: L.divIcon({
        className: `ml${BOLD.has(c) ? ' bd' : ''}${FARL.has(c) ? ' mj' : ''} ${LBL[c] || ''}${on.length ? '' : ' fd'}`,
        html: `<span>${esc(N[c])}${own.join('')}</span>`,
        iconSize: [0, 0],
      }),
      keyboard: false,
      interactive: !!open,
    }).addTo(MAP);
    if (open) name.on('click', open);
    name.getElement().setAttribute('aria-hidden', 'true');
    // Dari jauh hanya stasiun besar yang bernama; yang lain muncul saat ditunjuk atau difokus.
    const show = (v) => () => name.getElement().classList.toggle('show', v);
    pin.addEventListener('mouseenter', show(true));
    pin.addEventListener('focus', show(true));
    pin.addEventListener('mouseleave', show(false));
    pin.addEventListener('blur', show(false));
  }
  trainLayer();
  const lod = () => {
    const z = MAP.getZoom();
    $('mpbox').classList.toggle('z1', z < 13);
    $('mpbox').classList.toggle('z0', z < 11);
    $('zi').disabled = z >= MAP.getMaxZoom();
    $('zo').disabled = z <= MAP.getMinZoom();
  };
  MAP.on('zoomstart', () => $('mpbox').classList.remove('run'));
  MAP.on('zoomend', lod);
  lod();
}
$('zi').onclick = () => MAP && MAP.zoomIn();
$('zo').onclick = () => MAP && MAP.zoomOut();

// Pilihan lin: satu baris ikon. Nama lin yang dipilih tampil di bilah status di bawahnya.
$('mpf').innerHTML =
  '<button class="on" type="button" data-l="" aria-pressed="true">Semua</button>' +
  LK.map(
    (k) =>
      `<button type="button" data-l="${k}" title="${esc(LINES[k].name)}" aria-pressed="false">${ico(k)}</button>`,
  ).join('');
$('mpf').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const k = b.dataset.l;
  if (!k) MPF = new Set(LK);
  else if (MPF.size == LK.length) MPF = new Set([k]);
  else if (MPF.has(k)) MPF.delete(k);
  else MPF.add(k);
  if (!MPF.size) MPF = new Set(LK);
  const all = MPF.size == LK.length;
  $('mpf').classList.toggle('sebagian', !all);
  $('mpf')
    .querySelectorAll('button')
    .forEach((x) => {
      const on = x.dataset.l ? !all && MPF.has(x.dataset.l) : all;
      x.classList.toggle('on', on);
      x.setAttribute('aria-pressed', on);
    });
  for (const { line, el } of MLN) el.setStyle({ opacity: MPF.has(line) ? 0.9 : 0.15 });
  // Lin yang dipilih di luar layar (mis. Lin Merak dan Lin Walahar): peta digeser agar seluruh jalurnya terlihat.
  const el = MLN.filter((x) => MPF.has(x.line)).map((x) => x.el);
  if (el.length && !el.some((x) => MAP.getBounds().intersects(x.getBounds())))
    MAP.fitBounds(window.L.featureGroup(el).getBounds(), { padding: [24, 24] });
  mapUpd();
});
$('mlg').innerHTML =
  `<span><svg viewBox="-16 -16 32 32" aria-hidden="true"><circle r="11" class="k-st"/></svg>Stasiun</span>` +
  `<span class="k-tr">${krlSvg}KA berjalan (ukuran ilustrasi)</span>` +
  `<span><svg viewBox="-16 -16 32 32" aria-hidden="true"><circle r="11" class="k-st fd"/></svg>Pudar: tidak dilayani</span>` +
  `<span>${MOWN.map((k) => ico(k, 'xs')).join('')}Transit Lin ${MOWN.map((k) => LINES[k].short)
    .join(', ')
    .replace(/,( \w+)$/, ', dan$1')}</span>`;

async function mapUpd() {
  if ($('vp').hidden) return;
  try {
    await mapReady();
  } catch (e) {
    return; // pesan dan tombol coba lagi sudah tampil
  }
  if ($('vp').hidden) return;
  MAP.invalidateSize({ animate: false });
  const n0 = nowF();
  const n = opMin(Math.floor(n0)) + (n0 % 1);
  const P = positions(
    nowTrips().filter((t) => MPF.has(t.line)),
    n,
    DWELL,
  );
  trainsSet(
    P.map((p) => p.t),
    n,
  );
  // Gambar KA ada di kanvas (ui/rangkaian.js). Penanda tak terlihat di tengah rangkaian membuat KA bisa
  // diketuk dan dijangkau papan ketik; ia meluncur mengikuti gambar, dimatikan selama peta diperbesar atau diperkecil.
  $('mpbox').classList.add('run');
  const seen = new Set();
  for (const p of P) {
    const no = p.t.no;
    seen.add(no);
    const cars = trainCars(p, MAP.getZoom());
    const mid = cars[cars.length >> 1];
    const at = MAP.layerPointToLatLng([mid[0], mid[1]]);
    let m = MTRN.get(no);
    if (!m) {
      m = mapPin(at, 'mt', '', `KA ${no} tujuan ${dst(p.t)}`, 34, () => {
        MSEL = no;
        mapUpd();
      });
      m.getElement().dataset.no = no;
      m.getElement().dataset.l = p.t.line;
      MTRN.set(no, m);
    }
    m.setLatLng(at);
    const e = m.getElement();
    e.classList.toggle('sel', MSEL == no);
  }
  for (const [no, m] of MTRN)
    if (!seen.has(no)) {
      m.remove();
      MTRN.delete(no);
    }
  const only = [...MPF];
  const which =
    only.length == 1
      ? ` di ${LINES[only[0]].name}`
      : only.length < LK.length
        ? ` di ${only.length} lin`
        : '';
  const sum = `${fm(Math.floor(n0))} · ${P.length} KA berjalan${which}`;
  if ($('mpc').textContent != sum) $('mpc').textContent = sum;
  if (MSEL) mapInfo(MSEL, P);
}

let MINF = ''; // isi rincian terakhir: hanya ditulis ulang bila berubah
function mapInfo(no, P) {
  const p = P.find((x) => x.t.no == no);
  const e = $('mpi');
  const close = `<button class="pkx" id="mix" type="button" aria-label="Tutup">✕</button>`;
  let h = `<div class="mic"><div class="mih"><span>KA ${esc(no)} sudah tiba, belum berangkat, atau linnya disembunyikan.</span>${close}</div></div>`;
  if (p) {
    const t = p.t;
    const s = t.st.filter((z) => z[1] != null);
    const nx = p.next;
    // Stasiun berikutnya disebut sekali; tujuan akhir ada di judul, jadi di sini cukup jam tibanya.
    const go = `<b>${esc(N[nx[0]])}</b>, tiba <b>${fm(nx[1])}</b>`;
    const way =
      (p.at
        ? `Berhenti di <b>${esc(N[p.at])}</b> · berikutnya ${go}`
        : `Dari <b>${esc(N[p.a])}</b> menuju ${go}`) +
      (nx[0] == s.at(-1)[0] ? '' : ` · tujuan akhir <b>${fm(s.at(-1)[1])}</b>`);
    h = `<div class="mic" style="--lc:${lc(t.line)}"><div class="mih">${ico(t.line, 'sm')}<b>KA ${esc(t.no)}</b><span>${esc(N[s[0][0]])} → ${esc(dst(t))}</span>${close}</div>
<div class="mib">${way}</div>${tags(t)}</div>`;
  }
  if (h == MINF) return;
  e.innerHTML = MINF = h;
  $('mix').onclick = () => {
    MSEL = null;
    e.innerHTML = MINF = '';
    mapUpd();
  };
}
setInterval(() => MAP && !document.hidden && mapUpd(), 1000);
