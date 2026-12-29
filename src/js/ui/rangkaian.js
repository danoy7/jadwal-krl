// ===== Rangkaian KRL tampak atas di peta =====
// Digambar di satu kanvas di antara titik stasiun dan nama stasiun. Tiap kereta (gerbong) diletakkan
// sendiri di sepanjang rel, jadi rangkaian menekuk di tikungan. Ukuran dan letaknya di core/rangkaian.js.
let TCV = null; // kanvas
let TRIPS = []; // KA yang sedang berjalan; diperbarui tiap detik oleh mapUpd
let TBASE = [0, 0]; // [menit hari operasi, Date.now()] saat diperbarui
let TRAF = 0;
let TLAST = 0;
let TDRAWN = []; // [nomor KA, titik tengah tiap kereta] untuk ketukan
const TPATH = new Map(); // urutan stasiun -> lintasan
const CALM = matchMedia('(prefers-reduced-motion: reduce)');

// Letak tiap kereta di layar peta, dari depan: [x, y, sudut].
function trainCars(p, z) {
  const c = p.t.st.map((x) => x[0]);
  const key = p.t.line + c.join('-');
  let path = TPATH.get(key);
  if (!path) {
    path = trainPath(p.t.line, c, MGEO.stations, railPts, (at) => {
      const q = MAP.project(at, 0);
      return [q.x, q.y];
    });
    TPATH.set(key, path);
  }
  const o = MAP.getPixelOrigin();
  return carsAt(path, p, z).map(([x, y, r]) => [x - o.x, y - o.y, r]);
}

const trainNow = () => TBASE[0] + (Date.now() - TBASE[1]) / 60000;
let TINK = null; // warna dari token CSS
function inks() {
  const s = getComputedStyle(document.documentElement);
  const v = (n) => s.getPropertyValue(n).trim();
  return {
    atap: v('--bd'),
    tepi: v('--card'),
    gelap: v('--tx'),
    ac: v('--mu'),
    lampu: v('--yel'),
    ekor: v('--bad'),
  };
}

// Satu kereta, menghadap ke kanan, titik tengah di (0, 0). end: 1 kepala, -1 ekor, 0 tengah.
// Badan perak dengan garis warna lin di kedua sisi; muka kabin berwarna lin.
// loco: lokomotif, badan berwarna lin dengan kabin di kedua ujung dan tanpa pantograf.
function drawCar(g, l, w, color, end, no, loco, hauled) {
  const h = w / 2;
  const box = (x, y, bw, bh, r, fill) => {
    g.beginPath();
    g.roundRect(x, y, bw, bh, r);
    g.fillStyle = fill;
    g.fill();
  };
  const nose = Math.min(h * 0.85, l * 0.4);
  const c = Math.min(1.5, w * 0.12);
  const R = end > 0 ? [c, nose, nose, c] : end < 0 ? [nose, c, c, nose] : c;
  box(-l / 2, -h, l, w, R, color);
  // Atap perak; di kabin menyisakan muka berwarna lin.
  const face = end ? Math.max(l * 0.3, 1) : 0;
  const x0 = -l / 2 + (end < 0 ? face : 0);
  const x1 = l / 2 - (end > 0 ? face : 0);
  const side = Math.max(0.8, w * 0.15);
  if (loco) {
    if (w < 6) return;
    box(-l * 0.22, -h * 0.55, l * 0.44, h * 1.1, c * 0.5, TINK.ac); // kisi mesin
    for (const e of [-1, 1])
      box(e * l * 0.34 - l * 0.04, -h * 0.66, l * 0.08, h * 1.32, 0, TINK.gelap);
    if (w >= 8)
      for (const y of [-h * 0.5, h * 0.5])
        box(l / 2 - w * 0.2, y - w * 0.09, w * 0.16, w * 0.18, w * 0.05, TINK.lampu);
    return;
  }
  box(x0, -h + side, x1 - x0, w - 2 * side, c * 0.5, TINK.atap);
  if (w < 6) return;
  if (w >= 9) {
    // Garis tengah atap yang lebih terang memberi kesan melengkung
    box(x0, -h * 0.2, x1 - x0, h * 0.4, 0, TINK.tepi);
    // Dua unit pendingin udara
    for (const f of [0.26, 0.74]) {
      const cx = x0 + (x1 - x0) * f;
      box(cx - l * 0.1, -h * 0.42, l * 0.2, h * 0.84, w * 0.05, TINK.ac);
      if (w >= 13) {
        g.fillStyle = TINK.atap;
        for (const k of [-0.05, 0, 0.05]) g.fillRect(cx + l * k - 0.4, -h * 0.3, 0.8, h * 0.6);
      }
    }
    // Pantograf di sebagian kereta
    if (!end && !hauled && no % 3 == 1) {
      const cx = (x0 + x1) / 2;
      const d = l * 0.1;
      g.beginPath();
      g.moveTo(cx - d, 0);
      g.lineTo(cx, -h * 0.5);
      g.lineTo(cx + d, 0);
      g.lineTo(cx, h * 0.5);
      g.closePath();
      g.moveTo(cx, -h * 0.66);
      g.lineTo(cx, h * 0.66);
      g.strokeStyle = TINK.gelap;
      g.lineWidth = Math.max(0.8, w * 0.07);
      g.stroke();
    }
  }
  if (end) {
    // Kaca kabin, lalu lampu: kuning di kepala, merah di ekor
    const gl = Math.max(1, l * 0.11);
    box(
      end * (l / 2 - face * 0.62) - gl / 2,
      -h * 0.66,
      gl,
      h * 1.32,
      gl * 0.3,
      w < 8 && end > 0 ? TINK.lampu : TINK.gelap,
    );
    if (w < 8) return;
    const q = Math.max(0.8, w * 0.09);
    for (const y of [-h * 0.5, h * 0.5]) {
      g.beginPath();
      g.arc(end * (l / 2 - q * 1.2), y, q, 0, 7);
      g.fillStyle = end > 0 ? TINK.lampu : TINK.ekor;
      g.fill();
    }
  }
}

// Satu langkah mengikuti KA: sebagian jarak tiap gambar, supaya geraknya halus.
function followStep(part) {
  if (!MFOL || MFOL != MSEL || MZ) return;
  const c = TDRAWN.find((x) => x[0] == MFOL)?.[1];
  if (!c) return;
  const [x, y] = c[c.length >> 1];
  followPan(x, y, part);
}

function drawTrains() {
  if (!MAP || !TCV) return;
  const L = window.L;
  const size = MAP.getSize();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (TCV.width != Math.round(size.x * dpr) || TCV.height != Math.round(size.y * dpr)) {
    TCV.width = Math.round(size.x * dpr);
    TCV.height = Math.round(size.y * dpr);
    TCV.style.width = size.x + 'px';
    TCV.style.height = size.y + 'px';
  }
  const tl = MAP.containerPointToLayerPoint([0, 0]);
  L.DomUtil.setPosition(TCV, tl);
  TINK ||= inks();
  const g = TCV.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, size.x, size.y);
  const z = MAP.getZoom();
  const { l, w } = carSize(z);
  TDRAWN = [];
  const P = positions(TRIPS, trainNow(), DWELL);
  P.sort((a, b) => (a.t.no == MSEL) - (b.t.no == MSEL)); // yang dipilih paling atas
  for (const p of P) {
    const cars = trainCars(p, z).map(([x, y, r]) => [x - tl.x, y - tl.y, r]);
    if (
      p.t.no != MFOL &&
      !cars.some(([x, y]) => x > -l && y > -l && x < size.x + l && y < size.y + l)
    )
      continue;
    TDRAWN.push([p.t.no, cars]);
    // Alas: garis tepi gelap tipis (kuning bila dipilih) agar lepas dari garis lin
    const sel = p.t.no == MSEL;
    // Dari jauh satu kereta lebih pendek daripada lebarnya: cukup garis lewat titik tengahnya.
    const far = w < 5;
    const cut = far ? Math.max(0, Math.round((w - l) / (2 * l))) : 0;
    const mid = cars.slice(cut, cars.length - cut);
    const line = (width, color) => {
      g.beginPath();
      if (far) mid.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      else
        cars.forEach(([x, y, r], i) => {
          // Ujung garis bulat, jadi ditarik masuk setengah lebar agar pas dengan hidung kereta.
          const f = l / 2 - (i ? 0 : w / 2);
          const e = l / 2 - (i == cars.length - 1 ? w / 2 : 0);
          const c = Math.cos(r);
          const s = Math.sin(r);
          if (!i) g.moveTo(x + c * f, y + s * f);
          else g.lineTo(x + c * f, y + s * f);
          g.lineTo(x - c * e, y - s * e);
        });
      g.lineWidth = width;
      g.strokeStyle = color;
      g.stroke();
    };
    g.lineJoin = g.lineCap = 'round';
    line(w + (sel ? 7 : Math.min(3.4, w * 0.45)), sel ? TINK.lampu : TINK.tepi);
    line(w + Math.min(1.4, w * 0.3), TINK.gelap);
    const color = lc(p.t.line);
    // Dari jauh: satu badan utuh, atap perak bertepi warna lin, dengan lampu kuning di kepala
    if (far) {
      line(w, color);
      line(w * 0.5, TINK.atap);
      const [x, y] = mid[0];
      g.beginPath();
      g.arc(x, y, w * 0.36, 0, 7);
      g.fillStyle = TINK.lampu;
      g.fill();
      continue;
    }
    cars.forEach(([x, y, r], i) => {
      g.save();
      g.translate(x, y);
      g.rotate(r);
      const hauled = HAULED.has(p.t.line); // ditarik lokomotif, jadi keretanya tanpa kabin
      const end = !i ? 1 : i == cars.length - 1 && !hauled ? -1 : 0;
      drawCar(g, l, w, color, end, i, hauled && !i, hauled);
      g.restore();
    });
  }
}

// Gambar ulang secukupnya: gerak halus saat diperbesar, hemat baterai saat dilihat dari jauh.
function trainLoop(now) {
  TRAF = 0;
  if ($('vp').hidden || document.hidden || !MAP || CALM.matches) return;
  if (now - TLAST >= (MAP.getZoom() >= 15 ? 32 : 80)) {
    TLAST = now;
    drawTrains();
    followStep(0.15);
  }
  TRAF = requestAnimationFrame(trainLoop);
}

function trainLayer() {
  TCV = document.createElement('canvas');
  TCV.className = 'mtc';
  TCV.setAttribute('aria-hidden', 'true');
  MAP.getPane('markerPane').appendChild(TCV);
  MAP.on('move zoom resize', drawTrains);
  MAP.on('zoomanim', () => (TCV.hidden = true));
  MAP.on('zoomend', () => {
    TCV.hidden = false;
    drawTrains();
  });
  // Rangkaian panjang bisa diketuk di kereta mana pun, bukan hanya di tengahnya.
  MAP.on('click', (e) => {
    let best = Math.max(14, carSize(MAP.getZoom()).w);
    let no = null;
    for (const [n, cars] of TDRAWN)
      for (const [x, y] of cars) {
        const d = Math.hypot(x - e.containerPoint.x, y - e.containerPoint.y);
        if (d < best) [best, no] = [d, n];
      }
    if (no == null) return;
    MSEL = no;
    mapUpd();
  });
}

function trainsSet(trips, n) {
  TRIPS = trips;
  TBASE = [n, Date.now()];
  drawTrains();
  if (CALM.matches) followStep(1);
  if (!TRAF) TRAF = requestAnimationFrame(trainLoop);
}
