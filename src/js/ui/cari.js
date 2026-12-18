const A = document.getElementById('a'),
  B = document.getElementById('b'),
  t1 = document.getElementById('t1'),
  t2 = document.getElementById('t2');
ALFA.forEach((c) => A.add(new Option(N[c], c)));
A.value = 'BKS';
const syA = () => {},
  syB = () => {};
let LZ = null;
function go() {
  go0();
  tick();
  afterGo();
}
const LOOP = ['MRI', 'SUD', 'SUDB', 'THB', 'DU', 'AK', 'KPB'];
function syV() {
  const SEN = ['POK', 'KMT', 'GST', 'PSE', 'KMO', 'RJW'],
    lp =
      (LOOP.includes(A.value) && LOOP.includes(B.value)) ||
      SEN.includes(A.value) ||
      SEN.includes(B.value);
  if (lp && V) {
    V = '';
    document.querySelectorAll('#g button').forEach((y) => y.classList.toggle('on', !y.dataset.v));
  }
  document.getElementById('g').style.display = lp ? 'none' : '';
}
// Rentang jam pencarian paling lebar, dalam menit.
const JAM = 60;
function go0() {
  syV();
  LZ = null;
  const a = A.value,
    b = B.value,
    lo = mn(t1.value.replace(':', '') || '0000'),
    hi = mn(t2.value.replace(':', '') || '2359'),
    R = [],
    Z = [],
    AR = !!t3.value,
    T3 = AR ? mn(t3.value.replace(':', '')) : 0;
  const S = document.getElementById('s');
  S.style.color = '';
  showFare(a, b);
  if (!AR && (hi < lo || hi - lo > JAM)) {
    S.textContent =
      hi < lo ? 'Jam akhir harus setelah jam awal' : 'Rentang jam yang dapat dipilih hanya 1 jam';
    S.style.color = '#c62828';
    document.getElementById('o').innerHTML = '';
    document.getElementById('w').textContent = '';
    return;
  }
  const TZ = ['SUD', 'SUDB', 'THB', 'DU', 'AK'],
    useC =
      !V || V == 'via Pasar Senen'
        ? TZ.includes(a) && TW.includes(b)
          ? 'M'
          : TW.includes(a) && ['DU', 'AK'].includes(b)
            ? 'P'
            : ''
        : '';
  (useC ? T.concat(TC.filter((c) => c.k == useC)) : T).forEach((t) => {
    const xi = t.st.findIndex((s) => s[0] == a && s[1] != null && canBoard(t, a)),
      x = t.st[xi],
      y = xi < 0 ? null : t.st.find((s, i) => i > xi && s[0] == b && s[1] != null);
    if ((!V || t.via == V) && x && y && y[1] > x[1]) Z.push({ t, x: x[1], y: y[1] });
  });
  Z.sort((p, q) => p.x - q.x);
  LZ = Z;
  if (AR) {
    Z.filter((z) => z.y <= T3 && z.y >= T3 - JAM)
      .sort((p, q) => q.y - p.y)
      .forEach((z) => R.push(z));
  } else
    Z.forEach((z) => {
      if (z.x >= lo && z.x <= hi) R.push(z);
    });
  const nx = Z.find((z) => z.x > hi),
    pv2 = [...Z].reverse().find((z) => z.x < lo);
  const ls = new Set();
  let ln = 0;
  T.forEach((t) => {
    if (V && t.via != V) return;
    const i = t.st.findIndex((z) => z[0] == a),
      j = t.st.findIndex((z) => z[0] == b);
    if (i < 0 || j <= i) return;
    const p = t.st[i],
      q = t.st[j];
    if (p[1] != null && q[1] != null) return;
    const m = p[1] != null ? p[1] : q[1];
    if (m != null && m >= lo && m <= hi + 60) {
      ln++;
      if (p[1] == null) ls.add(N[a]);
      if (q[1] == null) ls.add(N[b]);
    }
  });
  document.getElementById('w').textContent =
    ln && !AR
      ? ln +
        ' KA melintas tanpa berhenti (Ls) di ' +
        [...ls].join(' / ') +
        ' dan tidak ditampilkan.'
      : '';
  const o = document.getElementById('o');
  const ar0 = Z.filter((z) => z.y <= T3).sort((p, q) => q.y - p.y)[0];
  document.getElementById('s').textContent =
    a == b
      ? 'Pilih stasiun yang berbeda.'
      : AR
        ? R.length
          ? R.length +
            ' KA tiba sebelum jam ' +
            t3.value +
            ' \u00b7 diurutkan dari yang paling mepet \u00b7 ketuk untuk detail'
          : 'Tidak ada KA yang tiba antara ' +
            fm(Math.max(T3 - JAM, 0)) +
            ' dan ' +
            t3.value +
            '.' +
            (ar0
              ? ' KA terakhir yang tiba sebelumnya: ' +
                fm(ar0.y) +
                ' (KA ' +
                ar0.t.no +
                ', berangkat ' +
                fm(ar0.x) +
                ').'
              : '')
        : R.length
          ? R.length + ' jadwal ditemukan · ketuk untuk lihat detail'
          : Z.length
            ? 'Tidak ada jadwal pada rentang jam ini.' +
              (nx ? ' KA berikutnya berangkat ' + fm(nx.x) + ' (KA ' + nx.t.no + ').' : '') +
              (pv2 ? ' KA sebelumnya berangkat ' + fm(pv2.x) + ' (KA ' + pv2.t.no + ').' : '')
            : 'Tidak ada KA yang berhenti di kedua stasiun ini untuk rute/arah tersebut.';
  if (R.length > 1) {
    const md = Math.min(...R.map((r) => r.y - r.x));
    if (R.some((r) => r.y - r.x > md) && R.filter((r) => r.y - r.x == md).length <= 3) {
      const bs = R.filter((r) => r.y - r.x == md),
        vs = new Set(bs.map((r) => r.t.via)),
        ov = vs.size == 1 ? R.filter((r) => r.t.via != bs[0].t.via) : [];
      let tx = 'Tercepat';
      if (ov.length) {
        const d = Math.min(...ov.map((r) => r.y - r.x)) - md;
        if (d > 0) tx += ', hemat ' + d + ' mnt';
      }
      bs.forEach((r) => (r.fs = tx));
    }
  }
  if (AR && R.length) R[0].am = 'Paling mepet ke jam ' + t3.value;
  o.innerHTML = R.map(
    (r) =>
      `<details class="r" data-no="${r.t.no}"><summary><div class="rc"><div class="rl">${r.am ? '<span class="kb am">' + r.am + '</span>' : ''}${r.fs ? '<span class="kb fast">' + r.fs + '</span>' : ''}${jam2(r.x, r.y, b)}${cd(r.x)}</div><div class="rr"><b class="no" title="Nomor kereta">KA ${r.t.no}</b>${vi(r.t.via)}<span class="to">${ke(r.t, b)}</span></div></div></summary>${hint(r.t)}${tg(r.t)}${dl(r, a, b)}</details>`,
  ).join('');
  if (
    !AR &&
    !R.length &&
    a != b &&
    !(
      V == 'via Pasar Senen' &&
      ((TZ.includes(a) && ['MRI', 'MTR', 'JNG', 'KLD', 'BUA', 'KLDB'].includes(b)) ||
        ([
          'CKR',
          'TLM',
          'CIT',
          'TB',
          'BKST',
          'BKS',
          'KRI',
          'CUK',
          'KLDB',
          'BUA',
          'KLD',
          'JNG',
        ].includes(a) &&
          ['MRI', 'SUD', 'SUDB', 'THB'].includes(b)))
    )
  ) {
    const X = transfers(a, b, lo, hi);
    if (X.length) {
      document.getElementById('s').textContent =
        'Tidak ada KA langsung pada rentang jam ini. Saran dengan 1 kali pindah KA:';
      o.innerHTML = X.map((x) => tr(x, a, b)).join('');
    }
  }
}
const PKI =
  '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l1.5-4M15 21l-1.5-4"/></svg>';
const hint = (t) =>
  `<div class="pk">${PKI}<span>Di peron, cari kereta bertuliskan tujuan <b>${dst(t)}</b></span></div>`;
const rt = (t) => t.rl || N[t.st[0][0]] + ' → ' + N[t.st[t.st.length - 1][0]];
// Tujuan akhir KA, ditambah stasiun turun pengguna bila berbeda, agar tidak tertukar dengan tujuan pengguna.
const ke = (t, b) => {
  if (t.rl) return esc(t.rl);
  const e = N[t.st[t.st.length - 1][0]];
  return e == N[b] ? 'ke ' + esc(e) : 'ke ' + esc(e) + ', turun di ' + esc(N[b]);
};
const jam2 = (x, y, b) =>
  `<div class="tr"><div class="tt"><small>Berangkat</small><b>${fm(x)}</b></div><div class="tw"><small>${dm(y - x)}</small><span>→</span></div><div class="tt"><small>Tiba</small><b>${fm(y)}</b></div></div>`;
const cd = (x) => `<div class="m cdn" data-x="${x}"></div>`;
const vi = (v) => `<span class="vi ${/Senen/.test(v) ? 'ps' : 'mg'}"><i></i>${v}</span>`;
const lsb = (r, a, b) => {
  const s = r.t.st,
    i = s.findIndex((z) => z[0] == a),
    j = s.findIndex((z, n) => n > i && z[0] == b),
    l = s
      .slice(i, j + 1)
      .filter((z) => z[1] == null)
      .map((z) => N[z[0]]);
  return l.join(', ');
};
const tg = (t) => {
  const c = [];
  if ((/^(55|60)/.test(t.no) && !['6089', '6091', '6093'].includes(t.no)) || FR.includes(t.no))
    c.push('Full Racket');
  if (NT[t.no]) c.push(NT[t.no]);
  if (t.note) c.push(t.note);
  return c.length ? `<div class="tg">${c.map((x) => `<span>${x}</span>`).join('')}</div>` : '';
};
const plus2 = () => {
  const q = (t1.value || '').split(':').map(Number);
  if (q.length < 2 || isNaN(q[0]) || isNaN(q[1])) return;
  t2.value = fm(Math.min(q[0] * 60 + q[1] + JAM, 1439));
};
t1.addEventListener('input', plus2);
t1.addEventListener('change', plus2);
document.getElementById('now').onclick = () => {
  const m = nowMin();
  t1.value = fm(m);
  t2.value = fm(Math.min(m + JAM, 1439));
  go();
};
function showFare(a, b) {
  const e = document.getElementById('fr');
  if (a == b) {
    e.style.display = 'none';
    return;
  }
  const d = dist(a, b);
  e.style.display = 'flex';
  e.innerHTML =
    '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg><span>Perkiraan tarif <b>Rp' +
    fare(d).toLocaleString('id-ID') +
    '</b> · ' +
    N[a] +
    ' → ' +
    N[b] +
    '</span>';
}
const TW = ['CUK', 'KRI', 'BKS', 'BKST', 'TB', 'CIT', 'TLM', 'CKR'];
const ln = (k) =>
  '<span class="ln' +
  (k.length > 1 ? ' s2' : '') +
  '" style="--c:' +
  LNM[k][0] +
  '" tabindex="0" role="img" aria-label="' +
  LNM[k][1] +
  ': ' +
  LNM[k][2] +
  '" data-tip="' +
  LNM[k][1] +
  '&#10;' +
  LNM[k][2] +
  '">' +
  k +
  '</span>';
const tzs = () => '';
const dl = (r, a, b) => {
  const s = r.t.st,
    i = s.findIndex((z) => z[0] == a && z[1] == r.x),
    j = s.findIndex((z, n) => n > i && z[0] == b && z[1] == r.y),
    k = s.slice(i + 1, j).filter((z) => z[1] != null && z[2] != 'dep').length,
    sp = (z) => z[2] == 'dep' || (r.t.ty == 'C' && z[0] == 'KPB'),
    mid = (z, n) => n > i && n < j && z[1] != null && !sp(z) && !TRN[z[0]],
    nm = s.filter(mid).length,
    hid = s.filter((z, n) => mid(z, n) || n < i || n > j).length,
    lw = lsb(r, a, b);
  const sk = nm ? `<li class="in sk"><b></b><span>${nm} stasiun singgah</span></li>` : '';
  return (
    `<div class="dh"><span><b>${esc(N[a])}</b> \u2192 <b>${esc(N[b])}</b></span><span>${k} stasiun singgah \u00b7 ${dm(r.y - r.x)}</span></div>${lw ? `<div class="lsn">Tidak berhenti di ${esc(lw)}</div>` : ''}${tzs(s, i, j)}<div class="trs"></div><ol class="d${hid ? ' cmp' : ''}">` +
    s
      .map((z, n) => {
        const ls = z[1] == null,
          inn = n >= i && n <= j,
          c = [
            inn ? 'in' : '',
            n == i ? 'e o' : '',
            n == j ? 'e x' : '',
            ls ? 'ls' : '',
            n < i ? 'pre' : '',
            n > j ? 'post' : '',
            mid(z, n) ? 'mid' : '',
          ].join(' ');
        return `<li class="${c}" data-m="${z[1] == null ? '' : z[1]}"><b>${ls ? 'Ls' : fm(z[1])}</b><span>${esc(N[z[0]])}${z[2] == 'dep' ? ' \u00b7 berangkat sebagai KA ' + r.t.no.split(' \u2192 ')[1] : r.t.ty == 'C' && z[0] == 'KPB' ? ' \u00b7 tiba (KA ' + r.t.no.split(' \u2192 ')[0] + ')' : ''}${inn && !ls && TRN[z[0]] ? '<small class="sb tx">' + TRN[z[0]].map(ln).join('') + '</small>' : ''}</span>${z[2] == 'dep' ? '<em class="sw2">Jeda ' + (z[1] - s[n - 1][1]) + ' mnt</em>' : r.t.ty == 'C' && z[0] == 'KPB' && n == s.findIndex((q) => q[0] == 'KPB') && n != i && n != j ? '<em class="sw2">Lanjut KA ' + r.t.no.split(' \u2192 ')[1] + '</em>' : n == i ? '<em class="naik">Naik</em>' : n == j ? '<em class="turun">Turun</em>' : inn && !ls ? '<em class="el">+' + (z[1] - r.x) + ' mnt</em>' : ls ? '<em class="lsp" tabindex="0" data-tip="Ls (langsung): KA melintas tanpa berhenti di stasiun ini">Tidak berhenti</em>' : ''}</li>${n == i ? sk : ''}`;
      })
      .join('') +
    '</ol>' +
    (hid ? '<button type="button" class="more">Lihat semua stasiun</button>' : '')
  );
};
const tr = (o, a, b) =>
  `<details class="r"><summary><div class="rc"><div class="rl">${jam2(o.dep, o.arr, b)}${cd(o.dep)}</div><div class="rr"><span>${o.cont ? 'Tetap di kereta' : 'Pindah kereta'} \u00b7 ${esc(N[o.c])}</span><span title="Nomor kereta">KA ${o.t.no} ${o.cont ? '\u2192' : '+'} ${o.u.no}</span></div></div></summary><ol class="d"><li class="in e"><b>${fm(o.dep)}</b><span>${esc(N[a])} \u00b7 naik KA ${o.t.no} (${rt(o.t)})<br><small class="sb">Cari kereta tujuan ${dst(o.t)}</small></span><em class="naik">Naik</em></li>${o.cont ? `<li class="in"><b>${fm(o.ar)}</b><span>Tiba di ${esc(N[o.c])} \u00b7 kereta lanjut sebagai KA ${o.u.no}<br><small class="sb">Tetap di kereta, tidak perlu pindah</small></span><em class="sw2">Jeda ${o.d2 - o.ar} menit</em></li>` : `<li class="in"><b>${fm(o.ar)}</b><span>Turun di ${esc(N[o.c])}<br><small class="sb">Pindah ke peron KA berikutnya</small></span><em class="turun">Turun</em></li><li class="in"><b>${fm(o.d2)}</b><span>Naik KA ${o.u.no} (${rt(o.u)})<br><small class="sb">Tunggu ${o.d2 - o.ar} menit \u00b7 cari kereta tujuan ${dst(o.u)}</small></span><em class="naik">Naik</em></li>`}<li class="in e"><b>${fm(o.arr)}</b><span>Tiba di ${esc(N[b])}</span></li></ol></details>`;

// Daftar stasiun lengkap atas permintaan.
document.getElementById('o').addEventListener('click', (e) => {
  const m = e.target.closest('.more');
  if (!m) return;
  const all = m.previousElementSibling.classList.toggle('all');
  m.textContent = all ? 'Sembunyikan stasiun lain' : 'Lihat semua stasiun';
  trainPos();
});
// Hanya satu detail KA terbuka pada satu waktu, agar hasil lain tidak terdorong jauh ke bawah.
document.getElementById('o').addEventListener(
  'toggle',
  (e) => {
    if (!e.target.open || !e.target.matches('details.r')) return;
    document.querySelectorAll('#o details.r[open]').forEach((d) => {
      if (d !== e.target) d.open = false;
    });
  },
  true,
);
