// ===== Halaman pertama yang hidup (berkas terpisah, satu paket dengan ui/perjalanan.js) =====
// Sambutan untuk pengguna baru, Yang Baru untuk pengguna lama, petunjuk sekali tampil, posisi KA di kartu
// teratas, dan catatan perjalanan. Semuanya hanya tersimpan di perangkat.
const daftar = (k) => {
  const v = LS.get(k, []);
  return Array.isArray(v) ? v : [];
};

// ---- Petunjuk: tiap petunjuk hanya muncul sekali ----
function petunjuk(id, teks) {
  const l = daftar('tips');
  if (l.includes(id)) return '';
  LS.set('tips', [...l, id]);
  return `<p class="tip" data-tip="${id}"><span>${teks}</span><button type="button" data-tutup aria-label="Tutup petunjuk">✕</button></p>`;
}
document.addEventListener('click', (e) => {
  const x = e.target.closest('[data-tutup]');
  if (x) x.closest('.tip, .sapa, .baru').remove();
});
// Rute yang sama dicari lagi pada kesempatan lain: tawarkan bintang.
new MutationObserver(() => {
  const n = LS.get('arah', null)?.[ca() + '-' + cb()];
  if (!Array.isArray(n) || n[0] + n[1] < 2 || $('fsr').hidden) return;
  if ($('fav').getAttribute('aria-pressed') == 'true') return;
  $('fsr').insertAdjacentHTML(
    'afterend',
    petunjuk(
      'bintang',
      'Sering lewat sini? Ketuk bintang agar rute ini langsung tampil saat dibuka.',
    ),
  );
}).observe($('o'), { childList: true });
// Peta dibuka pertama kali. Tempatnya sama dengan rincian KA, jadi hilang begitu satu KA diketuk.
{
  const lihat = () => {
    if ($('vp').hidden || $('mpi').innerHTML) return;
    $('mpi').insertAdjacentHTML(
      'afterend',
      petunjuk(
        'peta',
        'Ketuk salah satu kereta, lalu tekan Ikuti KA agar peta bergerak bersamanya.',
      ),
    );
  };
  new MutationObserver(lihat).observe($('vp'), { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(() => document.querySelector('[data-tip=peta]')?.remove()).observe(
    $('mpi'),
    { childList: true },
  );
  lihat();
}

// ---- Arah pagi dan sore: dicatat setiap kali pengguna mencari (dipakai arah() di ui/cari.js) ----
function ingatArah() {
  const [a, b, h] = [ca(), cb(), half()];
  const id = [opDate(), h, a, b].join();
  if (!$('tmd').hidden || !$('tma').hidden || !isToday() || a == b || HAB.t == id) return; // sekali per paruh hari
  HAB.t = id;
  for (const [k, d] of [
    [a + '-' + b, 1],
    [b + '-' + a, -1],
  ]) {
    HAB[k] ||= [0, 0];
    HAB[k][h] = Math.min(9, Math.max(0, HAB[k][h] + d));
  }
  LS.set('arah', HAB);
}
$('go').addEventListener('click', ingatArah);
$('favl').addEventListener('click', ingatArah);
$('aw').addEventListener('click', ingatArah);

// ---- Sambutan (pengguna baru) atau Yang Baru (pengguna lama, sekali per pembaruan) ----
if (LS.get('baru', '') != BARU) {
  const lama = LS.get('last', null) || daftar('rute').length;
  if (lama)
    $('nban').insertAdjacentHTML(
      'afterend',
      `<div class="baru"><details><summary>Yang Baru di Aplikasi Ini</summary><ul>
<li><b>Mode Perjalanan</b>: buka kartu jadwal, lalu tekan Mulai Perjalanan.</li>
<li><b>Posisi KA</b> yang akan datang tampil di kartu teratas.</li>
<li><b>Arah pulang otomatis</b>: rute yang biasa Anda cari berbalik sendiri pagi dan sore.</li>
<li><b>Jika tertinggal</b>: KA penggantinya ada di setiap tempat pindah.</li>
</ul></details><button type="button" data-tutup aria-label="Tutup Yang Baru">✕</button></div>`,
    );
  // Tampil sampai ditutup atau dibaca; pengguna baru tidak perlu melihatnya.
  const sudah = () => LS.set('baru', BARU);
  if (lama) {
    const e = document.querySelector('.baru');
    e.querySelector('[data-tutup]').addEventListener('click', sudah);
    e.querySelector('details').addEventListener('toggle', sudah);
  } else sudah();
}
if (
  !LS.get('last', null) &&
  !daftar('rute').length &&
  !LS.get('sapa', 0) &&
  $('o').innerHTML == ''
) {
  $('form').insertAdjacentHTML(
    'afterbegin',
    `<div class="sapa"><b>Biasanya naik dari mana?</b><button type="button" data-tutup aria-label="Tutup sambutan">✕</button><div><button type="button" class="ghost" id="sp1">Stasiun Terdekat</button><button type="button" class="ghost" id="sp2">Pilih Stasiun</button></div></div>`,
  );
  const sapa = document.querySelector('.sapa');
  const selesai = () => {
    LS.set('sapa', 1);
    sapa.remove();
  };
  const tujuan = () =>
    openPicker('Stasiun Tujuan', '', ca(), (c) => {
      setStp($('b'), c);
      refresh();
      selesai();
    });
  const asal = () =>
    openPicker('Stasiun Asal', '', null, (c) => {
      if (c == cb()) setStp($('b'), ca());
      setStp($('a'), c);
      refresh();
      sapa.querySelector('b').textContent = `Dari ${N[c]} mau ke mana?`;
      sapa.querySelector('div').innerHTML =
        '<button type="button" class="ghost" id="sp3">Pilih Tujuan</button>';
      $('sp3').onclick = tujuan;
    });
  $('sp2').onclick = asal;
  $('sp1').onclick = () => {
    asal();
    $('pkn').click();
  };
  sapa.querySelector('[data-tutup]').addEventListener('click', selesai);
  $('go').addEventListener('click', selesai, { once: true });
}

// ---- Kartu hidup: posisi KA yang akan datang, pada kartu teratas KA Berikutnya ----
const KRL =
  '<svg viewBox="0 0 26 14" aria-hidden="true"><rect x="1" y="1" width="24" height="10" rx="3"/><path d="M5 4h4v3H5zM11 4h4v3h-4zM17 4h5v3h-5z"/><circle cx="7" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';
function hidup() {
  const box = $('aw').querySelector('.r');
  const z = awTop();
  if (!box || !z || $('vc').hidden || document.hidden) return;
  const { t, i } = z.t ? z : z.jn.legs[0];
  // Perhentian dari awal sampai stasiun naik
  const st = t.st.slice(0, i + 1).filter((s) => s[1] != null);
  const n = tpNow();
  const [naik, awal] = [N[t.st[i][0]], N[st[0][0]]];
  const p = st.length > 1 && positions([{ ...t, st }], n, DWELL)[0];
  let teks, x;
  if (st.length < 2) teks = `KA ini berawal dari ${naik}`;
  else if (!p) teks = `Berangkat dari ${awal} pukul ${fm(st[0][1])}`;
  else {
    const sisa = st.length - 1 - p.i;
    teks =
      sisa == 1 && p.at != p.a
        ? `Menuju ${naik}, stasiun berikutnya`
        : `${p.at == p.a ? 'Berhenti di' : 'Menuju'} ${N[p.at == p.a ? p.a : p.b]}, ${sisa} stasiun lagi`;
    // Garis memuat paling banyak empat ruas terakhir
    const dari = Math.max(0, st.length - 5);
    const ruas = st.length - 1 - dari;
    x = [(Math.max(0, p.i + p.f - dari) / ruas) * 100, ruas];
  }
  let e = box.querySelector('.posk');
  if (!e) {
    box.insertAdjacentHTML(
      'beforeend',
      '<span class="posk"><span></span><small>perkiraan</small></span>',
    );
    e = box.querySelector('.posk');
  }
  if (e.firstChild.textContent != teks) e.firstChild.textContent = teks;
  const g = box.querySelector('.posg');
  if (!x) return g?.remove();
  const kini = x[0].toFixed(1) + '%';
  if (g) g.style.setProperty('--x', kini);
  else
    e.insertAdjacentHTML(
      'beforebegin',
      `<span class="posg" style="--lc:${lc(t.line)};--r:${x[1]};--x:${kini}" aria-hidden="true"><i>${KRL}</i></span>`,
    );
}
new MutationObserver(hidup).observe($('aw'), { childList: true });
setInterval(hidup, 5000);
document.addEventListener('visibilitychange', hidup);
hidup();

// ---- Catatan perjalanan: diisi Mode Perjalanan setiap kali tiba ----
function catat(d, a, b, m) {
  if (!isSt(a) || !isSt(b) || !(m > 0 && m < 600)) return;
  LS.set('catat', [...daftar('catat'), [d, a, b, m]].slice(-500));
  catatUi();
}
function catatUi() {
  document.querySelector('.ctt')?.remove();
  const ok = daftar('catat').filter(
    (x) => Array.isArray(x) && isSt(x[1]) && isSt(x[2]) && x[3] > 0,
  );
  if (!ok.length) return;
  const ini = ok.filter((x) => x[0].slice(0, 7) == opDate().slice(0, 7));
  const jml = (l) => `${l.length} perjalanan, ${dm(l.reduce((s, x) => s + x[3], 0))} di kereta`;
  const per = {};
  for (const [, a, b] of ok) {
    const k = [N[a], N[b]].sort().join('–');
    per[k] = (per[k] || 0) + 1;
  }
  const [top] = Object.entries(per).sort((p, q) => q[1] - p[1]);
  $('o').insertAdjacentHTML(
    'afterend',
    `<details class="ctt"><summary><b>Catatan Perjalanan</b><small>Bulan ini ${ini.length ? jml(ini) : 'belum ada'}</small></summary>
<p>Sejak ${fdate(ok[0][0])}: ${jml(ok)}.<br>Rute tersering: ${esc(top[0])}, ${top[1]} kali.</p>
<p>Dihitung dari Mode Perjalanan dan hanya tersimpan di perangkat ini.</p>
<button type="button" class="ghost">Hapus Catatan</button></details>`,
  );
  document.querySelector('.ctt button').onclick = (e) => {
    const x = e.target;
    if (x.dataset.y) {
      LS.set('catat', []);
      catatUi();
    } else {
      x.dataset.y = 1;
      x.textContent = 'Ketuk Lagi untuk Menghapus';
    }
  };
}
catatUi();
