// Animasi posisi kereta pada detail stasiun
function trainPos() {
  document.querySelectorAll('details.r[open]').forEach((d) => {
    const ol = d.querySelector('ol.d'),
      st = d.querySelector('.trs');
    if (!ol || !st) return;
    const L = [...ol.querySelectorAll('li[data-m]')].filter((l) => l.dataset.m !== ''),
      M = L.map((l) => +l.dataset.m);
    if (L.length < 2) return;
    const nm = (l) => l.querySelector('span').firstChild.textContent.split(' \u00b7 ')[0];
    let t = nowF();
    if (t < M[0] && t + 1440 <= M[M.length - 1]) t += 1440;
    let tr = ol.querySelector('.trn');
    if (t < M[0] || t > M[M.length - 1]) {
      if (tr) tr.remove();
      ol.querySelectorAll('.sgm,.fill,.fm').forEach((x) => x.remove());
      st.innerHTML = t < M[0] ? '' : 'Sudah tiba di ' + nm(L[L.length - 1]);
      return;
    }
    let k = 0;
    while (k < M.length - 2 && t >= M[k + 1]) k++;
    const c = (l) => l.offsetTop + l.offsetHeight / 2,
      f = Math.min(1, Math.max(0, (t - M[k]) / (M[k + 1] - M[k]))),
      y = c(L[k]) + (c(L[k + 1]) - c(L[k])) * f - 8;
    st.innerHTML =
      t - M[k] < 1
        ? '\u25bc Berangkat dari ' +
          nm(L[k]) +
          ' <span class="est" tabindex="0" role="img" aria-label="Perkiraan sesuai jadwal" data-tip="Perkiraan sesuai jadwal"><svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 4.4V8l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></span>'
        : '\u25bc Menuju ' +
          nm(L[k + 1]) +
          ' <span class="est" tabindex="0" role="img" aria-label="Perkiraan sesuai jadwal" data-tip="Perkiraan sesuai jadwal"><svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 4.4V8l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></span>';
    // Daftar ringkas: tanpa animasi posisi, cukup teks status di atas.
    if (ol.classList.contains('cmp') && !ol.classList.contains('all')) {
      ol.querySelectorAll('.sgm,.fill,.fm,.trn').forEach((x) => x.remove());
      delete ol.dataset.k;
      return;
    }
    const nk = ol.dataset.k != String(k);
    ol.dataset.k = k;
    let sg = ol.querySelector('.sgm');
    if (!sg) {
      sg = document.createElement('div');
      sg.className = 'sgm';
      ol.appendChild(sg);
    }
    sg.style.top = c(L[k]) + 'px';
    sg.style.height = c(L[k + 1]) - c(L[k]) + 'px';
    let fl = ol.querySelector('.fill');
    const fh = Math.max(0, y + 8 - c(L[k])),
      hf = fh / 2;
    let fm2 = ol.querySelector('.fm');
    const nw = !fl;
    if (nw) {
      fl = document.createElement('div');
      fl.className = 'fill';
      ol.appendChild(fl);
      fm2 = document.createElement('div');
      fm2.className = 'fm';
      ol.appendChild(fm2);
    }
    if (!tr) {
      tr = document.createElement('i');
      tr.className = 'trn';
      ol.appendChild(tr);
    }
    if (nw || nk || !tr.dataset.i) {
      [fl, fm2, tr].forEach((x) => (x.style.transition = 'none'));
      fl.style.top = c(L[k]) + 'px';
      fl.style.height = hf + 'px';
      fm2.style.top = c(L[k]) + hf + 'px';
      fm2.style.height = Math.max(0, hf - 6) + 'px';
      tr.style.top = y + 'px';
      tr.dataset.i = 1;
      tr.offsetHeight;
      [fl, fm2, tr].forEach((x) => (x.style.transition = ''));
    } else {
      fl.style.top = c(L[k]) + 'px';
      fl.style.height = hf + 'px';
      fm2.style.top = c(L[k]) + hf + 'px';
      fm2.style.height = Math.max(0, hf - 6) + 'px';
      tr.style.top = y + 'px';
    }
  });
}
document.addEventListener(
  'toggle',
  (e) => {
    if (e.target.matches && e.target.matches('details.r')) trainPos();
  },
  true,
);
setInterval(trainPos, 5000);
