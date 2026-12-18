// Geometri peta: jarak tiap rel dari garis tengah dan batas sisi lingkar.
const RAIL = 7.5,
  MAPX = { E: 300, W: 60, TOP: 50, JY: 302 };
(function () {
  const sv = document.getElementById('mps'),
    E = 300,
    Wx = 60,
    TOP = 50,
    JY = 302,
    BOT = 698,
    KX = 180,
    r = 34,
    g = RAIL,
    ML = ['MTR', 'MRI', 'SUD', 'SUDB', 'THB', 'DU', 'AK'],
    PL = ['POK', 'KMT', 'GST', 'PSE', 'KMO', 'RJW'];
  // Garis tengah dan rel sejajar. o > 0 ke sisi dalam lingkar, o < 0 ke sisi luar.
  const A = (rr, x, y) => `A${rr} ${rr} 0 0 0 ${x} ${y}`,
    east = (o) => `M${E - o},${JY} L${E - o},${TOP + r} ${A(r - o, E - r, TOP + o)}`,
    top = (o, x2) => `L${x2},${TOP + o}`,
    west = (o) =>
      `${A(r - o, Wx + o, TOP + r)} L${Wx + o},${JY - r} ${A(r - o, Wx + r, JY - o)} L${E},${JY - o}`,
    dP = (o) => east(o) + ' ' + top(o, KX),
    dM = (o) => `M${KX},${TOP + o} L${Wx + r},${TOP + o} ` + west(o),
    d = east(0) + ' ' + top(0, Wx + r) + ' ' + west(0),
    dT = (o) => `M${E + o},${BOT} L${E + o},${JY}`;
  let h = '';
  // Latar wilayah di sisi kiri batang, dengan nama wilayah dan jarak dari Jatinegara.
  [
    ['KAB. BEKASI', 'CKR', 'TB'],
    ['KOTA BEKASI', 'BKST', 'KRI'],
    ['JAKARTA TIMUR', 'KLD', 'CUK'],
  ].forEach(([nm, a, b], k) => {
    const y1 = Math.min(MP[a][1], MP[b][1]) - 18,
      y2 = Math.max(MP[a][1], MP[b][1]) + 18;
    h +=
      `<rect class="bnd${k % 2 ? ' alt' : ''}" x="128" y="${y1}" width="164" height="${y2 - y1}" rx="10"/>` +
      `<text class="rg2" transform="translate(143,${(y1 + y2) / 2}) rotate(-90)" text-anchor="middle">${nm}</text>`;
  });
  h += `<text class="ttl" x="-4" y="24">Lin Cikarang</text><text class="sub" x="-4" y="38">${Object.keys(MP).length} stasiun</text>`;
  const rail = (path, c) =>
    `<path d="${path}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  h +=
    `<path d="${d}" fill="none" class="bed" stroke-width="${2 * g + 7}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${dT(0)}" fill="none" class="bed" stroke-width="${2 * g + 7}" stroke-linecap="round"/>` +
    [g, -g]
      .map((o) => rail(dT(o), 'var(--ct)') + rail(dP(o), 'var(--cp)') + rail(dM(o), 'var(--cm)'))
      .join('') +
    `<path id="pr" d="${d}" fill="none" stroke="none"/><path id="pl" d="${dT(0)}" fill="none" stroke="none"/>`;
  const bd = (k, x, y) => {
    const L = LNM[k],
      sm = k.length > 1;
    return (
      '<g transform="translate(' +
      x +
      ',' +
      y +
      ')"><title>' +
      L[1] +
      '</title><circle r="7.6" fill="#fff" stroke="' +
      L[0] +
      '" stroke-width="2.6"/><text class="bt' +
      (sm ? ' s' : '') +
      '" y="' +
      (sm ? 2.1 : 2.9) +
      '">' +
      k +
      '</text></g>'
    );
  };
  const PB = {
    KPB: [180, 72],
    DU: [84, 210, 'h'],
    THB: [26, 284, 'v'],
    SUDB: [115, 322],
    SUD: [170, 344],
    MRI: [225, 262],
  };
  let ov = '';
  for (const c in MP) {
    const [x, y, ps, bg] = MP[c],
      nm = N[c],
      tr = TRN[c];
    const col = ML.includes(c) ? 'var(--cm)' : PL.includes(c) ? 'var(--cp)' : 'var(--ct)';
    // Penanda stasiun: batang tipis tegak lurus jalur yang melintasi kedua rel.
    const vert = Math.abs(x - MAPX.E) < 1 || Math.abs(x - MAPX.W) < 1,
      lw = 2 * RAIL + 7,
      lh = bg ? 8 : 5.5,
      [bw, bh] = vert ? [lw, lh] : [lh, lw],
      rd = (vert ? bw : bh) / 2;
    h +=
      `<rect class="sc${bg ? ' bg' : ''}" x="${x - bw / 2}" y="${y - bh / 2}" width="${bw}" height="${bh}" rx="2.5"` +
      (bg ? '' : ` style="stroke:${col}"`) +
      '/>';

    const lf = ps == 'l',
      tx = ps == 'r' ? x + rd + 6 : lf ? x - rd - 6 : x,
      ty = ps == 't' ? y - rd - 6 : ps == 'b' ? y + rd + 13 : y + 4,
      an = ps == 'r' ? 'start' : lf ? 'end' : 'middle';
    h +=
      '<text class="sn' +
      (bg ? ' bg' : '') +
      '" x="' +
      tx +
      '" y="' +
      ty +
      '" text-anchor="' +
      an +
      '">' +
      nm +
      '</text>';
    if (tr) {
      const [bx, by, o] = PB[c],
        n = tr.length,
        gap = 19;
      let bs = '';
      tr.forEach((k, i) => {
        const px = o == 'h' ? bx + i * gap : bx - ((n - 1) * gap) / 2 + i * gap;
        bs += bd(k, px, by);
      });
      ov += '<g class="ic" data-c="' + c + '">' + bs + '</g>';
      h += '<circle class="hit" data-c="' + c + '" cx="' + x + '" cy="' + y + '" r="12"/>';
    }
  }
  h += ov + '<g id="mtr"></g>';
  sv.innerHTML = h;
})();
document.getElementById('mpg').innerHTML =
  '<details><summary>Arti ikon pindah moda</summary><div class="mpgl">' +
  Object.keys(LNM)
    .map(
      (k) =>
        '<span><b style="border:2.4px solid ' +
        LNM[k][0] +
        '">' +
        k +
        '</b>' +
        LNM[k][1].replace(/ Lin .*/, '') +
        ' ' +
        (LNM[k][1].match(/Lin (.*)/) || ['', ''])[1] +
        '</span>',
    )
    .join('') +
  '</div></details>';
let MST = null;
function mapSt(c, on) {
  document
    .querySelectorAll('#mps .ic')
    .forEach((g) => g.classList.toggle('on', on && g.dataset.c == c));
}
document.querySelectorAll('#mps .hit').forEach((el) => {
  const c = el.dataset.c;
  el.onmouseenter = () => {
    if (MST !== c) mapSt(c, true);
  };
  el.onmouseleave = () => {
    if (MST !== c) mapSt(c, false);
  };
  const ic = document.querySelector('#mps .ic[data-c=' + c + ']');
  if (ic) {
    ic.onclick = el.onclick = (ev) => {
      ev.stopPropagation();
      MST = MST === c ? null : c;
      mapSt(c, MST === c);
      if (MST === c) MSEL = null;
      mapUpd();
    };
    ic.onmouseenter = el.onmouseenter;
    ic.onmouseleave = el.onmouseleave;
  }
  el.onclick = (ev) => {
    ev.stopPropagation();
    MST = MST === c ? null : c;
    mapSt(c, MST === c);
    if (MST === c) MSEL = null;
    mapUpd();
  };
});
document.getElementById('mps').addEventListener('click', () => {
  if (MST) {
    mapSt(MST, false);
    MST = null;
    mapUpd();
  }
});
let MT = null;
function mapInit() {
  if (MT) return;
  const pr = document.getElementById('pr'),
    pl = document.getElementById('pl'),
    Lr = pr.getTotalLength(),
    Ll = pl.getTotalLength(),
    sr = {},
    sl = {};
  const near = (pa, L, xy) => {
    let b = 0,
      bd = 1e9;
    for (let l = 0; l <= L; l += 1) {
      const q = pa.getPointAtLength(l),
        d = (q.x - xy[0]) ** 2 + (q.y - xy[1]) ** 2;
      if (d < bd) {
        bd = d;
        b = l;
      }
    }
    return b;
  };
  for (const c in MP) {
    if (c == 'JNG') continue;
    if (LOW.includes(c)) sl[c] = near(pl, Ll, MP[c]);
    else sr[c] = near(pr, Lr, MP[c]);
  }
  const zf = (c, pe) => (c == 'JNG' ? 0 : LOW.includes(c) ? sl[c] - Ll : pe ? sr[c] : Lr - sr[c]);
  const pt = (z, pe) => {
    const q =
      z < 0
        ? pl.getPointAtLength(Math.max(0, Ll + z))
        : pr.getPointAtLength(pe ? Math.min(z, Lr) : Math.max(0, Lr - z));
    return q;
  };
  MT = {
    Lr,
    Ll,
    pt,
    tp: T.map((t) => {
      const pe = /Senen/.test(t.via),
        an = t.st
          .filter((z) => z[1] != null && MP[z[0]])
          .map((z) => ({ m: z[1], z: zf(z[0], pe), c: z[0] }));
      return an.length > 1 ? { t, pe, an, m0: an[0].m, m1: an[an.length - 1].m } : null;
    }).filter(Boolean),
    el: new Map(),
  };
}
let MSEL = null;
function mapUpd() {
  if (document.getElementById('v5').hidden) return;
  mapInit();
  const g = document.getElementById('mtr'),
    now = Date.now();
  const base = nowF(),
    n = base;
  let act = 0,
    cm = 0,
    cp = 0,
    seen = new Set();
  MT.tp.forEach((o, i) => {
    for (const off of [0, 1440]) {
      const tt = n + off;
      if (tt < o.m0 || tt > o.m1) continue;
      let k = 1;
      while (k < o.an.length - 1 && tt > o.an[k].m) k++;
      const a = o.an[k - 1],
        b = o.an[k],
        f = b.m > a.m ? (tt - a.m) / (b.m - a.m) : 1,
        z = a.z + (b.z - a.z) * Math.min(1, Math.max(0, f)),
        dir = b.z >= a.z ? 1 : -1,
        p0 = MT.pt(z, o.pe),
        p2 = MT.pt(z + dir * 3 * (o.pe ? 1 : 1), o.pe),
        q = MT.pt(z - dir * 3, o.pe);
      let ang = (Math.atan2(p2.y - q.y, p2.x - q.x) * 180) / Math.PI + 90;
      const vl = Math.hypot(p2.x - q.x, p2.y - q.y);
      if (vl < 0.1) ang = 0;
      // Lalu lintas kiri: KA berada di rel sisi kiri arah geraknya, jadi dua arah memakai rel berbeda.
      const p =
        vl < 0.1
          ? p0
          : { x: p0.x + (RAIL * (p2.y - q.y)) / vl, y: p0.y - (RAIL * (p2.x - q.x)) / vl };
      const key = i;
      let e = MT.el.get(key);
      if (!e) {
        e = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        e.setAttribute('class', 'tr ' + (o.pe ? 'p' : 'm'));
        e.innerHTML =
          '<line class="ld" x1="0" y1="0" x2="0" y2="0"/><g class="ro"><circle r="6.5"/><path d="M0,-4.2 L3.2,2.8 L-3.2,2.8 Z"/></g><circle class="hl" r="0"/><g class="lb"><rect rx="5" height="15" y="-7.5"/><text y="3.2"><tspan class="nb">' +
          o.t.no +
          '</tspan><tspan> \u00b7 ' +
          dst(o.t) +
          '</tspan></text></g>';
        e.onclick = (ev) => {
          ev.stopPropagation();
          if (MST) {
            mapSt(MST, false);
            MST = null;
          }
          MSEL = i;
          mapUpd();
        };
        e.style.transition = 'none';
        g.appendChild(e);
        MT.el.set(key, e);
        e._f = 1;
        const tx = e.querySelector('.lb text');
        e._w = tx.getComputedTextLength() + 12;
        const rc = e.querySelector('.lb rect');
        rc.setAttribute('width', e._w);
        tx.setAttribute('x', 6);
      }
      e.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)';
      e.querySelector('.ro').style.transform = 'rotate(' + ang + 'deg)';
      e.style.display = '';
      if (e._f) {
        void e.getBoundingClientRect();
        e.style.transition = 'transform 1s linear';
        e._f = 0;
      }
      e.classList.toggle('sel', MSEL === i);
      seen.add(key);
      act++;
      if (o.pe) cp++;
      else cm++;
      e._p = p;
      if (MSEL === i) MT.sel = { o, b, tt };
    }
  });
  MT.el.forEach((e, k) => {
    if (!seen.has(k)) {
      e.style.display = 'none';
      e._f = 1;
    }
  });
  if (!MT.ob) {
    MT.ob = [...document.querySelectorAll('#mps text.sn, #mps .ic')].map((t) => {
      const b = t.getBBox();
      return { x: b.x - 1, y: b.y, w: b.width + 2, h: b.height };
    });
  }
  const pl = [],
    ord = [...seen]
      .map((k) => MT.el.get(k))
      .sort(
        (a, b) => (b.classList.contains('sel') ? 1 : 0) - (a.classList.contains('sel') ? 1 : 0),
      ),
    mk = ord.map((e) => ({ e, x: e._p.x - 9, y: e._p.y - 9, w: 18, h: 18 })),
    H = 15;
  const ov = (a, b) =>
    a.x < b.x + b.w + 2 && a.x + a.w + 2 > b.x && a.y < b.y + b.h + 1 && a.y + a.h + 1 > b.y;
  ord.forEach((e) => {
    const p = e._p,
      w = e._w,
      sl = e.classList.contains('sel');
    let C;
    if (p.x >= MAPX.E - RAIL - 1) {
      C =
        Math.abs(p.y - MAPX.JY) < 24
          ? [
              [-14 - w, -38],
              [-14 - w, -56],
              [-14 - w, 38],
              [-14 - w, 58],
              [-14 - w, -74],
              [-14 - w, 78],
            ]
          : [
              0,
              ...Array.from(
                { length: 12 },
                (_, i) => (i % 2 ? 1 : -1) * 17 * (Math.floor(i / 2) + 1),
              ),
            ].map((dy) => [-14 - w, dy]);
    } else if (p.y <= MAPX.TOP + RAIL + 1)
      C = [
        [-w / 2, 20],
        [-w / 2, 38],
        [-w / 2, 56],
        [-w / 2, -22],
      ];
    else if (p.x <= MAPX.W + RAIL + 1)
      C = [
        [14, 0],
        [14, -17],
        [14, 17],
        [14, -34],
        [14, 34],
        [14, -51],
        [14, 51],
      ];
    else
      C = [
        [-w / 2, 64],
        [-w / 2, -40],
        [-w / 2, 82],
        [-w / 2, -58],
        [-w / 2, 100],
        [-w / 2, 118],
        [-w / 2, 136],
        [-w / 2, -76],
        [-w / 2, 154],
        [-w / 2, 172],
        [-w / 2, -94],
        [-w / 2, 190],
        [-w / 2, 208],
        [-w / 2, 226],
        [-w / 2, 244],
      ];
    let pick = null,
      best = null,
      bs = 1e9;
    for (const c of C) {
      let dx = c[0],
        dy = c[1];
      const ax = p.x + dx;
      if (ax < -10) dx = -10 - p.x;
      if (ax + w > 416) dx = 416 - w - p.x;
      const bx = { x: p.x + dx, y: p.y + dy - H / 2, w: w, h: H };
      const n =
        pl.filter((q) => ov(bx, q)).length +
        MT.ob.filter((q) => ov(bx, q)).length +
        mk.filter((q) => q.e !== e && ov(bx, q)).length;
      if (!n) {
        pick = { dx, dy, bx };
        break;
      }
      if (n < bs) {
        bs = n;
        best = { dx, dy, bx };
      }
    }
    const use = pick || best,
      lb = e.querySelector('.lb'),
      ld = e.querySelector('.ld');
    if (use) {
      lb.setAttribute('transform', 'translate(' + use.dx + ',' + use.dy + ')');
      lb.style.display = '';
      pl.push(use.bx);
      const rx = use.dx,
        ry = use.dy - H / 2,
        nx = Math.min(Math.max(0, rx), rx + w),
        ny = Math.min(Math.max(0, ry), ry + H),
        dd = Math.hypot(nx, ny);
      ld.setAttribute('x2', nx);
      ld.setAttribute('y2', ny);
      ld.style.display = dd > 13 ? '' : 'none';
    } else {
      lb.style.display = 'none';
      ld.style.display = 'none';
    }
  });
  const pi = document.getElementById('mpi'),
    fmT = (m) => fm(((m % 1440) + 1440) % 1440);
  let ht =
    '<b>' +
    fmT(Math.floor(n)) +
    '</b> · ' +
    act +
    ' KA sedang berjalan' +
    '<div class="cns"><span><i class="dm"></i>' +
    cm +
    ' via Manggarai</span><span><i class="dp2"></i>' +
    cp +
    ' via Pasar Senen</span></div>';
  if (MST) {
    ht =
      '<b>' +
      N[MST] +
      '</b> \u00b7 pindah ke moda lain:' +
      TRN[MST].map(
        (k) =>
          '<br><span class="ln" style="--c:' +
          LNM[k][0] +
          '">' +
          k +
          '</span> ' +
          LNM[k][1] +
          ' <span style="color:var(--mu)">(' +
          LNM[k][2] +
          ')</span>',
      ).join('');
  } else if (MSEL !== null && MT.sel && seen.has(MSEL)) {
    const { o, b } = MT.sel;
    ht +=
      '<br>KA <b>' +
      o.t.no +
      '</b> · ' +
      o.t.via +
      ' · ' +
      N[o.t.st[0][0]] +
      ' → ' +
      dst(o.t) +
      '<br>Menuju <b>' +
      N[b.c] +
      '</b> pukul ' +
      fmT(b.m);
  } else {
    if (MSEL !== null) MSEL = null;
    ht += '<br><span style="color:var(--mu)">Ketuk salah satu KA untuk melihat detailnya.</span>';
  }
  pi.innerHTML = ht;
}
setInterval(mapUpd, 1000);
