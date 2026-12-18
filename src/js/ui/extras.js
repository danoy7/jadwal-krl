// ===== Fitur tambahan: hitung mundur, pencarian terakhir =====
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
function setRoute(a, b) {
  A.value = a;
  fillB();
  B.value = b;
  syA();
  syB();
}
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
