const SH = {
  KPB: 'Kampung Bandan',
  AK: 'Angke',
  DU: 'Duri',
  MRI: 'Manggarai',
  JAKK: 'Jakarta Kota',
};
const ps = document.getElementById('ps'),
  pp = document.getElementById('pp'),
  pn = document.getElementById('pn');
ALFA.forEach((c) => ps.add(new Option(N[c], c)));
ps.value = 'MRI';
let PD = 'J';
function ppr(jump) {
  brd();
  if (PM == 'B') return;
  const o = ps.value,
    cnt = {},
    gs = {};
  ['J', 'C'].forEach((d) => {
    gs[d] = {};
    cnt[d] = 0;
    T.forEach((t) => {
      if (!PTY[d].includes(t.ty)) return;
      const i = t.st.findIndex((z) => z[0] == o && z[1] != null && canBoard(t, o));
      if (i < 0 || i == t.st.length - 1) return;
      (gs[d][t.via] = gs[d][t.via] || []).push({
        m: t.st[i][1],
        no: t.no,
        t,
        ar: t.st[t.st.length - 1][1],
        ls: t.st
          .slice(i + 1)
          .filter((z) => z[1] == null)
          .map((z) => N[z[0]]),
        e: t.st[t.st.length - 1][0],
      });
      cnt[d]++;
    });
  });
  if (!cnt[PD] && cnt[PD == 'J' ? 'C' : 'J']) PD = PD == 'J' ? 'C' : 'J';
  document.querySelectorAll('#pd button').forEach((b) => {
    b.classList.toggle('on', b.dataset.d == PD);
    b.style.display = cnt[b.dataset.d] ? '' : 'none';
  });
  const g = gs[PD],
    all = Object.values(g).flat(),
    n = nowMin();
  if (!all.length) {
    pn.textContent = 'Tidak ada KA yang berangkat dari ' + N[o] + '.';
    pp.innerHTML = '';
    return;
  }
  const mi = Math.min(...all.map((x) => x.m)),
    ma = Math.max(...all.map((x) => x.m)),
    nm = all.filter((x) => x.m >= n).sort((a, b) => a.m - b.m)[0];
  pn.textContent =
    all.length +
    ' KA berhenti di ' +
    N[o] +
    ' arah ' +
    (PD == 'J' ? 'Jakarta' : 'Cikarang') +
    ', dikelompokkan menurut jalur.';
  const blk = (h, a) => {
    if (!a) return '';
    a.sort((x, y) => x.m - y.m);
    return `<div class="vt"><div class="vh">${h}</div><div class="tb"><div><span>Jam</span><span>Relasi</span><span>KA</span></div>${a
      .map((x, k) => {
        const gp = k ? x.m - a[k - 1].m : 0,
          t = x.t,
          no = x.no,
          f = (/^(55|60)/.test(no) && !['6089', '6091', '6093'].includes(no)) || FR.includes(no),
          past = x.m < n,
          isn = x === nm,
          fi = x.m == mi,
          la = x.m == ma;
        return `<div class="${past ? 'gone' : ''}${isn ? ' nxt' : ''}${fi ? ' fst' : ''}${la ? ' lst' : ''}"><span class="jm">${fm(x.m)}</span><span>${esc(N[t.st[0][0]])} - ${dst(t)}${f || fi || la || isn ? '<br>' : ''}${f ? '<span class="kb ol">Full Racket</span>' : ''}${fi ? '<span class="kb">KA pertama</span>' : ''}${la ? '<span class="kb lo">KA terakhir</span>' : ''}${isn ? '<span class="kb fast">Berikutnya, ' + (x.m - n ? 'dalam ' + dm(x.m - n) : 'sekarang') + '</span>' : ''}<small class="sb">Tiba ${fm(x.ar)} di ${dst(t)}, ${dm(x.ar - x.m)}</small>${x.ls.length ? '<span class="lsw">Tidak berhenti di ' + x.ls.join(', ') + '</span>' : ''}</span><b class="k">${no}</b></div>`;
      })
      .join('')}</div></div>`;
  };
  pp.innerHTML =
    blk('via Manggarai', g['via Manggarai']) + blk('via Pasar Senen', g['via Pasar Senen']);
  if (jump) jumpNext();
}
// Gulir ke KA berikutnya agar pengguna tidak mencari sendiri di daftar sehari penuh.
function jumpNext() {
  const e = pp.querySelector('.nxt') || pp.querySelector('.tb > div:not(:first-child):not(.gone)');
  if (e) e.scrollIntoView({ block: 'center' });
}
document.getElementById('pjump').onclick = jumpNext;

let PM = 'B',
  BPV = {};
function brd() {
  const bx = document.getElementById('pbd');
  if (document.getElementById('v3').hidden || PM != 'B') return;
  const o = ps.value,
    n0 = nowMin(),
    clk = fm(n0);
  bx.querySelectorAll('.fbc').forEach((e) => (e.textContent = clk));
  let sig = '';
  const parts = [];
  [
    ['C', 'Arah Cikarang'],
    ['J', 'Arah Jakarta'],
  ].forEach(([d, nmb]) => {
    const r = boardRows(o, d, n0, nowF());
    if (!r) return;
    const { rows, first, n } = r;
    sig += d + JSON.stringify(rows);
    parts.push({ d, nmb, rows, first, n });
  });
  if (bx._sig !== sig) {
    bx._sig = sig;
    bx.innerHTML = parts.length
      ? parts
          .map(({ d, nmb, rows, first, n }) => {
            const prev = BPV[d] || [];
            BPV[d] = rows.map((r) => r.k);
            const body = rows.length
              ? rows
                  .map((r, i) => {
                    const pk = prev[i] || '',
                      tl = r.k
                        .split('')
                        .map((c, j) =>
                          c == ':'
                            ? '<span style="color:var(--hl);font-weight:700">:</span>'
                            : '<i class="tl' +
                              (c != pk[j] ? ' fp' : '') +
                              '" style="--d:' +
                              (i * 0.05 + j * 0.04) +
                              's">' +
                              c +
                              '</i>',
                        )
                        .join('');
                    return (
                      '<div class="fbr"><div class="fr1"><div class="ti">' +
                      tl +
                      '</div><div class="ds"><b>' +
                      esc(r.dst) +
                      ' <span class="no">KA ' +
                      r.no +
                      '</span></b><div class="tg2">' +
                      vi(r.via) +
                      (r.f ? '<span class="kb ol">Full Racket</span>' : '') +
                      (r.la ? '<span class="kb lo">KA terakhir</span>' : '') +
                      '</div></div><span class="stt ' +
                      r.st[0] +
                      '">' +
                      r.st[1] +
                      '</span></div>' +
                      (r.ls.length
                        ? '<div class="fi"><div class="lsw">Tidak berhenti di ' +
                          esc(r.ls.join(', ')) +
                          '</div></div>'
                        : '') +
                      '</div>'
                    );
                  })
                  .join('')
              : '<div class="fbe">Tidak ada KA lagi hari ini.<br>KA pertama besok ' +
                fm(first) +
                '</div>';
            return (
              '<div class="fb"><div class="fbh"><b>' +
              nmb +
              '</b><span class="fbc"></span></div><div class="fbg"><span>Jam</span><span>Tujuan</span><span style="text-align:right">Status</span></div>' +
              body +
              '</div>'
            );
          })
          .join('')
      : '<div class="n">Tidak ada KA yang berangkat dari ' + N[o] + '.</div>';
    bx.querySelectorAll('.fbc').forEach((e) => (e.textContent = clk));
  }
}
document.querySelectorAll('#pm button').forEach(
  (b) =>
    (b.onclick = () => {
      PM = b.dataset.pm;
      document.querySelectorAll('#pm button').forEach((y) => y.classList.toggle('on', y == b));
      document.getElementById('pbd').hidden = PM != 'B';
      document.getElementById('pls').hidden = PM != 'L';
      if (PM == 'B') {
        document.getElementById('pbd')._sig = null;
        BPV = {};
        brd();
      } else ppr(true);
    }),
);
setInterval(brd, 1000);
// Tautan CCTV resmi Kemenhub (DJKA) hanya untuk stasiun yang sudah terbukti punya halaman siaran.
function cctvLink() {
  const box = document.getElementById('cc'),
    slug = CCTV[ps.value];
  box.hidden = !slug;
  if (slug)
    box.innerHTML = `<a href="https://cctv-stasiun.kemenhub.go.id/public/stasiun/live/${slug}" target="_blank" rel="noopener noreferrer">Lihat CCTV ${esc(N[ps.value])} (Kemenhub)</a>`;
}
cctvLink();
ps.onchange = () => {
  cctvLink();
  BPV = {};
  document.getElementById('pbd')._sig = null;
  ppr(true);
};
document.querySelectorAll('#pd button').forEach(
  (b) =>
    (b.onclick = () => {
      PD = b.dataset.d;
      ppr(true);
    }),
);
setInterval(() => {
  if (!document.getElementById('v3').hidden) ppr();
}, 30000);
