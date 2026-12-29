// ===== Peta OpenStreetMap dengan jalur rel asli dan perkiraan posisi KA =====
// Leaflet dan geo.json (koordinat stasiun, jalur rel) baru diunduh saat menu Peta pertama dibuka.
let MPF = new Set(LK); // lintas yang ditampilkan
let MSEL = null; // nomor KA yang dipilih
let MFOL = null; // nomor KA yang diikuti; berlaku selama KA itu juga yang dipilih
let MZ = false; // sedang diperbesar atau diperkecil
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

// Koordinat stasiun dan jalur rel; dipakai peta dan pencarian stasiun terdekat.
let GEOP = null;
const geoData = () =>
  (GEOP ||= fetch('{{GEO_URL}}')
    .then((r) => {
      if (!r.ok) throw new Error('geo ' + r.status);
      return r.json();
    })
    .catch((e) => {
      GEOP = null; // boleh dicoba lagi
      throw e;
    }));

// Memuat Leaflet dan data rel sekali saja. Bila gagal, tampilkan tombol untuk mencoba lagi.
function mapReady() {
  if (MWAIT) return MWAIT;
  $('mpm').hidden = false;
  $('mpm').textContent = 'Memuat peta…';
  const slow = setTimeout(
    () => ($('mpm').textContent = 'Koneksi lambat. Peta masih dimuat…'),
    8000,
  );
  MWAIT = Promise.all([
    geoData(),
    window.L || loadTag('script', { src: '{{LEAFLET_JS}}' }),
    loadTag('link', { rel: 'stylesheet', href: '{{LEAFLET_CSS}}' }),
  ]).then(([g]) => {
    clearTimeout(slow);
    MGEO = g;
    drawMap();
    $('mpm').hidden = true;
  });
  MWAIT.catch(() => {
    clearTimeout(slow);
    MWAIT = null;
    // Tab lama setelah versi baru terbit: berkas petanya sudah tidak ada, hanya muat ulang yang menolong.
    $('mpm').innerHTML =
      'Peta belum bisa dimuat. Coba lagi atau muat ulang halaman ini.<br><button type="button">Coba Lagi</button>';
    $('mpm').querySelector('button').onclick = mapUpd;
  });
  return MWAIT;
}

// Contoh rangkaian tampak atas untuk keterangan peta.
const krlSvg =
  '<svg viewBox="0 0 54 14" aria-hidden="true"><path class="bd" d="M1 5a3 3 0 0 1 3-3h13v10H4a3 3 0 0 1-3-3zM19 2h15v10H19zM36 2h10a7 5 0 0 1 0 10H36z"/><path class="at" d="M6 4.5h10v5H6zM20 4.5h13v5H20zM37 4.5h7v5h-7z"/><path class="gl" d="M46 4h2.5v6H46z"/></svg>';

// Papan ketik: semua stasiun menjadi satu pemberhentian Tab, begitu pula semua KA. Tombol panah memindahkan
// fokus ke penanda terdekat searah panah. Tanpa ini ada lebih dari 180 pemberhentian di peta.
const kindOf = (e) => (e.classList.contains('mt') ? 'mt' : 'ms');
const ARROW = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
function rovePins() {
  const box = MAP.getPane('markerPane');
  const only = (e) => {
    box.querySelectorAll(`.${kindOf(e)}[tabindex="0"]`).forEach((x) => (x.tabIndex = -1));
    e.tabIndex = 0;
  };
  only(box.querySelector(`.ms[aria-label="Stasiun ${N.MRI}"]`)); // mulai dari tengah peta
  box.addEventListener('focusin', (ev) => only(ev.target));
  box.addEventListener('keydown', (ev) => {
    const to = ARROW[ev.key];
    if (!to) return;
    ev.preventDefault();
    ev.stopPropagation(); // peta tidak ikut bergeser
    const mid = (e) => {
      const r = e.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    };
    const [x, y] = mid(ev.target);
    let best = null;
    let least = Infinity;
    for (const e of box.querySelectorAll(`.${kindOf(ev.target)}[tabindex]`)) {
      const [p, q] = mid(e);
      const ahead = (p - x) * to[0] + (q - y) * to[1];
      const side = Math.abs((p - x) * to[1] + (q - y) * to[0]);
      if (ahead < 1 || side > 2 * ahead) continue;
      if (ahead + 2 * side < least) [best, least] = [e, ahead + 2 * side];
    }
    best?.focus();
  });
}

// Penanda berbasis HTML: warna mengikuti tema dan bisa dijangkau papan ketik.
function mapPin(at, cls, html, label, size, onTap) {
  const first = !$('mpbox').querySelector(`.${cls.split(' ')[0]}[tabindex="0"]`);
  const m = window.L.marker(at, {
    icon: window.L.divIcon({ className: cls, html, iconSize: [size, size] }),
    keyboard: !!onTap,
    interactive: !!onTap,
  }).addTo(MAP);
  if (onTap) {
    const e = m.getElement();
    e.setAttribute('aria-label', label);
    e.tabIndex = first ? 0 : -1;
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
  rovePins();
  const lod = () => {
    const z = MAP.getZoom();
    $('mpbox').classList.toggle('z1', z < 13);
    $('mpbox').classList.toggle('z0', z < 11);
    $('zi').disabled = z >= MAP.getMaxZoom();
    $('zo').disabled = z <= MAP.getMinZoom();
  };
  MAP.on('zoomstart', () => {
    MZ = true;
    $('mpbox').classList.remove('run');
  });
  MAP.on('zoomend', () => {
    MZ = false;
    lod();
  });
  // Peta digeser sendiri (jari, tetikus, atau tombol panah): berhenti mengikuti KA.
  MAP.on('dragstart', () => follow(null));
  $('mpbox').addEventListener('keydown', (e) => ARROW[e.key] && follow(null));
  lod();
}
$('mpbox').setAttribute(
  'aria-label',
  'Peta OpenStreetMap jalur KRL. Tombol panah memindahkan pilihan antarstasiun atau antar-KA.',
);
$('zi').onclick = () => MAP && MAP.zoomIn();
$('zo').onclick = () => MAP && MAP.zoomOut();

// Pilihan lin: satu baris ikon. Nama lin yang dipilih tampil di bilah status di bawahnya.
$('mpf').innerHTML =
  '<button class="on" type="button" data-l="" aria-pressed="true">Semua</button>' + lineBtns('l');
// Di ponsel pilihan "Semua" tidak ada di baris ikon; gantinya tombol di atas peta selama ada lin yang disaring.
$('mpm').insertAdjacentHTML(
  'afterend',
  '<button id="mpa" type="button" hidden>Tampilkan Semua Lin</button>',
);
$('mpa').onclick = () => pickLine('');
$('mpf').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) pickLine(b.dataset.l);
});
function pickLine(k) {
  if (!k) MPF = new Set(LK);
  else if (MPF.size == LK.length) MPF = new Set([k]);
  else if (MPF.has(k)) MPF.delete(k);
  else MPF.add(k);
  if (!MPF.size) MPF = new Set(LK);
  const all = MPF.size == LK.length;
  $('mpf').classList.toggle('sebagian', !all);
  $('mpa').hidden = all;
  showNames($('mpn'), $('mpf'), false);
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
}
$('mlg').innerHTML =
  `<span><svg viewBox="-16 -16 32 32" aria-hidden="true"><circle r="11" class="k-st"/></svg>Stasiun</span>` +
  `<span class="k-tr">${krlSvg}KA berjalan (ukuran ilustrasi)</span>` +
  `<span><svg viewBox="-16 -16 32 32" aria-hidden="true"><circle r="11" class="k-st fd"/></svg>Pudar: tidak dilayani</span>${nameBtn('mpn')}` +
  `<span>${MOWN.map((k) => ico(k, 'xs')).join('')}Transit Lin ${MOWN.map((k) => LINES[k].short)
    .join(', ')
    .replace(/,( \w+)$/, ', dan$1')}</span>`;

$('mpn').onclick = () => showNames($('mpn'), $('mpf'));

// Ikuti KA: peta bergeser bersama KA yang dipilih, juga sesudah diperbesar atau diperkecil.
function follow(no) {
  if (MFOL == no) return;
  MFOL = no;
  if (no && MAP.getZoom() < 15) {
    MZ = true; // sampai zoomend
    MAP.setView(MTRN.get(no).getLatLng(), 15, { animate: !CALM.matches });
  }
  mapUpd();
}

// Dari kartu jadwal: buka peta dan langsung ikuti KA itu.
async function trackKa(no) {
  if (!WIDE.matches) showV('vp');
  pickLine('');
  await mapUpd();
  if (!MTRN.has(no)) return;
  MSEL = no;
  follow(no);
}

// Menggeser peta agar titik [x, y] (piksel di layar peta) menuju tengah ruang di atas kartu rincian.
function followPan(x, y, part) {
  const z = MAP.getZoom();
  const half = MAP.getSize().divideBy(2);
  const to = MAP.containerPointToLatLng([x, y + half.y - $('mpi').offsetTop / 2]);
  // Dibatasi tepi peta, supaya tidak berebut dengan batas geser Leaflet.
  const at = MAP._limitCenter(to, z, MAP.options.maxBounds);
  const d = MAP.latLngToContainerPoint(at).subtract(half).multiplyBy(part).round();
  if (d.x || d.y) MAP.panBy(d, { animate: false });
}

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
      if (m.getElement() == document.activeElement) $('mpbox').focus({ preventScroll: true });
      m.remove();
      MTRN.delete(no);
    }
  const pins = [...MTRN.values()].map((m) => m.getElement());
  if (pins.length && !pins.some((e) => e.tabIndex == 0)) pins[0].tabIndex = 0;
  const only = [...MPF];
  const which =
    only.length == 1
      ? ` di ${LINES[only[0]].name}`
      : only.length < LK.length
        ? ` di ${only.length} lin`
        : '';
  const sum =
    `${fm(Math.floor(n0))} · ` +
    (P.length
      ? `${P.length} KA berjalan${which}`
      : `Tidak ada KA berjalan${which}. KA berikutnya pukul ${fm(nextStart(n))}`);
  if ($('mpc').textContent != sum) $('mpc').textContent = sum;
  if (MSEL) mapInfo(MSEL, P);
}

// Tidak ada KA di jalur: keberangkatan pertama sesudah menit n, hari ini atau pada hari operasi berikutnya.
function nextStart(n) {
  const after = (list, m) =>
    Math.min(
      ...list
        .filter((t) => MPF.has(t.line))
        .map((t) => t.st.find((s) => s[1] != null)[1])
        .filter((x) => x > m),
    );
  const m = after(nowTrips(), n);
  if (m < Infinity) return m;
  const iso = addDays(opDate(), 1);
  return after(forDay(T, typeOf(iso), iso), 0);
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
    const end = s[s.length - 1];
    const nx = p.next;
    // Stasiun berikutnya disebut sekali; tujuan akhir ada di judul, jadi di sini cukup jam tibanya.
    const go = `<b>${esc(N[nx[0]])}</b>, tiba <b>${fm(nx[1])}</b>`;
    const way =
      (p.at
        ? `Berhenti di <b>${esc(N[p.at])}</b> · berikutnya ${go}`
        : `Dari <b>${esc(N[p.a])}</b> menuju ${go}`) +
      (nx[0] == end[0] ? '' : ` · tujuan akhir <b>${fm(end[1])}</b>`);
    h = `<div class="mic" style="--lc:${lc(t.line)}"><div class="mih">${ico(t.line, 'sm')}<b>KA ${esc(t.no)}</b><span>${esc(N[s[0][0]])} → ${esc(dst(t))}</span>${close}</div>
<div class="mib"><span>${way}</span><button id="mif" type="button">${MFOL == no ? 'Berhenti Mengikuti' : 'Ikuti KA'}</button></div>${tags(t)}</div>`;
  } else follow(null);
  if (h == MINF) return;
  const id = document.activeElement.id;
  e.innerHTML = MINF = h;
  if (/^mi/.test(id)) $(id)?.focus({ preventScroll: true });
  if (p) $('mif').onclick = () => follow(MFOL == no ? null : no);
  $('mix').onclick = () => {
    MSEL = MFOL = null;
    e.innerHTML = MINF = '';
    mapUpd();
  };
}
setInterval(() => MAP && !document.hidden && mapUpd(), 1000);
