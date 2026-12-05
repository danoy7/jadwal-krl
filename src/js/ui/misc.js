// Jam tiba, berikutnya
const t3 = document.getElementById('t3'),
  tmBox = document.querySelector('.f.tm');
const arM = () => tmBox.classList.toggle('ar', !!t3.value);
t3.addEventListener('input', arM);
t3.addEventListener('change', arM);
document.getElementById('t3x').onclick = () => {
  t3.value = '';
  arM();
};
const clrAr = () => {
  if (t3.value) {
    t3.value = '';
    arM();
  }
};
t1.addEventListener('input', clrAr);
t2.addEventListener('input', clrAr);
document.getElementById('now').addEventListener('click', clrAr, true);
function nxl() {
  const e = document.getElementById('nxl');
  if (!LZ || !LZ.length || A.value == B.value) {
    e.style.display = 'none';
    return;
  }
  const n = nowMin(),
    f = LZ.find((z) => z.x >= n);
  e.innerHTML =
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>' +
    (f
      ? '<span>Berikutnya <b>' +
        fm(f.x) +
        '</b> \u00b7 KA ' +
        f.t.no +
        ' \u00b7 ' +
        (f.x - n ? 'dalam ' + dm(f.x - n) : 'berangkat sekarang') +
        '</span>'
      : '<span>Tidak ada KA lagi hari ini \u00b7 pertama besok <b>' +
        fm(LZ[0].x) +
        '</b> (KA ' +
        LZ[0].t.no +
        ')</span>');
  e.style.display = 'flex';
}
// Mode gelap
{
  const tr0 = document.getElementById('tour');
  if (!LS.get('krl_tour', 0)) tr0.hidden = false;
  document.getElementById('tourx').onclick = () => {
    tr0.hidden = true;
    LS.set('krl_tour', 1);
  };
}
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  document.getElementById('th').textContent = t == 'dark' ? '\u2600' : '\u263e';
  LS.set('krl_theme', t);
}
{
  let t = LS.get('krl_theme', null);
  if (t !== 'dark' && t !== 'light')
    t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  applyTheme(t);
}
document.getElementById('th').onclick = () =>
  applyTheme(document.documentElement.getAttribute('data-theme') == 'dark' ? 'light' : 'dark');
// Tanpa mode offline: bersihkan service worker dan cache versi lama yang pernah terpasang.
try {
  if ('serviceWorker' in navigator)
    navigator.serviceWorker
      .getRegistrations()
      .then((rs) => rs.forEach((r) => r.unregister()))
      .catch(() => {});
  if (window.caches)
    caches
      .keys()
      .then((ks) => ks.filter((k) => k.startsWith('krl-')).forEach((k) => caches.delete(k)))
      .catch(() => {});
} catch (e) {}
// Pulihkan pencarian terakhir
try {
  const l = LS.get('krl_last', null);
  if (l && N[l.a] && N[l.b] && l.a != l.b) setRoute(l.a, l.b);
} catch (e) {}
t1.value = fm(nowMin());
plus2();
rfv();

// Aksesibilitas: status tombol segmen (kelas .on) disalin ke atribut ARIA.
{
  const sync = (btn) => {
    const on = btn.classList.contains('on') ? 'true' : 'false';
    btn.setAttribute(btn.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed', on);
  };
  const obs = new MutationObserver((list) => list.forEach((m) => sync(m.target)));
  document.querySelectorAll('.seg button').forEach((btn) => {
    sync(btn);
    obs.observe(btn, { attributes: true, attributeFilter: ['class'] });
  });
}
