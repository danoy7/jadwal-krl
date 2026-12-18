// ===== Fitur tambahan: favorit, bagikan, info rute, tema, offline =====
const LS = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : d;
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  },
};
let FV = LS.get('krl_fav', []);
if (!Array.isArray(FV)) FV = [];
FV = FV.filter((f) => Array.isArray(f) && N[f[0]] && N[f[1]]);
const isFav = () => FV.some((f) => f[0] == A.value && f[1] == B.value);
function rfv() {
  document.getElementById('fv').innerHTML = FV.map(
    (f, i) =>
      `<span class="chip"><button class="cg" data-i="${i}">${esc(N[f[0]])} \u2192 ${esc(N[f[1]])}</button><button class="cx" data-r="${i}" aria-label="Hapus favorit">\u00d7</button></span>`,
  ).join('');
  document.getElementById('fvb').innerHTML = isFav()
    ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg> Rute tersimpan'
    : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg> Simpan rute';
}
function setRoute(a, b) {
  A.value = a;
  fillB();
  B.value = b;
  syA();
  syB();
  rfv();
}
document.getElementById('fv').onclick = (e) => {
  const g = e.target.closest('.cg'),
    x = e.target.closest('.cx');
  if (g) {
    const f = FV[+g.dataset.i];
    if (f) {
      setRoute(f[0], f[1]);
      go();
    }
  } else if (x) {
    FV.splice(+x.dataset.r, 1);
    LS.set('krl_fav', FV);
    rfv();
  }
};
document.getElementById('fvb').onclick = () => {
  if (A.value == B.value) return;
  if (isFav()) FV = FV.filter((f) => !(f[0] == A.value && f[1] == B.value));
  else FV = FV.concat([[A.value, B.value]]).slice(-8);
  LS.set('krl_fav', FV);
  rfv();
};
// Hitung mundur otomatis
function tick() {
  nxl();
  const n = nowMin(),
    els = [...document.querySelectorAll('.cdn')],
    ws = els.map((e) => +e.dataset.x - n).filter((w) => w >= 0 && w <= 180),
    mw = ws.length ? Math.min(...ws) : -1;
  // Hitung mundur hanya untuk KA yang paling dekat; kartu lain tidak diberi teks tambahan.
  els.forEach((e) => {
    const w = +e.dataset.x - n,
      r = e.closest('details');
    e.textContent =
      mw >= 0 && w === mw ? (w ? 'Berangkat dalam ' + dm(w) : 'Berangkat sekarang') : '';
    if (r) r.classList.toggle('gone', w < 0 && w >= -60);
  });
}
setInterval(tick, 20000);
// KA pertama/terakhir, interval, simpan pencarian terakhir
function afterGo() {
  const a = A.value,
    b = B.value;
  LS.set('krl_last', { a, b });
  rfv();
  if (!LZ || !LZ.length || a == b) return;
  const Q = LZ,
    f = Q[0],
    l = Q[Q.length - 1];
  document.querySelectorAll('#o details.r').forEach((d) => {
    const c = d.querySelector('.cdn');
    if (!c) return;
    const x = +c.dataset.x,
      m = d.dataset.no;
    [
      [f, 'first', 'KA pertama'],
      [l, 'last', 'KA terakhir'],
    ].forEach(([z, k, lb]) => {
      if (z.x == x && m === z.t.no) {
        d.classList.add(k);
        const t = d.querySelector('.tr');
        t.insertAdjacentHTML(
          'beforebegin',
          '<span class="kb">' + (k == 'last' ? '\u2605 ' : '') + lb + '</span>',
        );
      }
    });
  });
}
