// Uji ujung-ke-ujung di browser sungguhan (Playwright). Jalankan: npm run build && npm run test:e2e
// Butuh paket "playwright" (devDependency); jam dibekukan agar hasil deterministik.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from '../../scripts/serve.js';

const require = createRequire(import.meta.url);
let pw;
try {
  pw = require('playwright');
} catch {
  pw = require('/opt/node22/lib/node_modules/playwright');
}
const server = await startServer();
const at = (t, d = '2026-12-07') => new Date(`${d}T${t}+07:00`); // Senin

const browser = await pw.chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
// Ubin peta dipalsukan: uji tidak bergantung pada, dan tidak membebani, server OpenStreetMap.
const tiles = []; // Referer tiap permintaan ubin
const PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
// Pemberitahuan juga dipalsukan, supaya isi src/data/pemberitahuan.json bebas diubah kapan saja.
const NOTICES = {
  updated: '2026-12-06',
  items: [
    {
      id: 'uji-info',
      level: 'info',
      title: 'Jadwal Mengikuti Gapeka 2026 yang Berlaku sejak 1 Desember 2026',
    },
    {
      id: 'uji-malam',
      level: 'penting',
      title: 'Acara Malam',
      body: 'Kereta tambahan.\n- satu\n- dua',
      event: 'KLB Konser BTS',
      from: '2026-12-29',
      until: '2026-12-29',
    },
    {
      id: 'uji-tarif',
      level: 'penting',
      title: 'Tarif Khusus Dua Hari',
      short: 'Tarif Khusus',
      body: 'Isi.\n- satu',
      dates: ['2026-12-31', '2027-01-01'],
      theme: 'tahunbaru',
      from: '2026-12-29',
      until: '2027-01-01',
    },
  ],
};
const fakeTiles = async (c) => {
  await c.route('https://tile.openstreetmap.org/**', async (r) => {
    tiles.push((await r.request().allHeaders()).referer);
    await r.fulfill({ contentType: 'image/png', body: PX });
  });
  await c.route('**/data/pemberitahuan.json', (r) => r.fulfill({ json: NOTICES }));
};
await fakeTiles(ctx);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (/\/_vercel\//.test(m.location().url)) return; // analitik hanya ada di Vercel
  if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) {
    errors.push(m.text() + ' ' + m.location().url);
  }
});
await page.clock.install({ time: at('07:20:00') });
await page.goto(server.url);
await page.waitForSelector('main:not(.booting)');
await page.clock.pauseAt(at('07:20:30'));

const check = async (name, fn) => {
  await fn();
  console.log('ok  -', name);
};
// Kolom jam baru tampil setelah "Pilih Jam" dipilih.
const jam = async (p) => {
  if (!(await p.isVisible('#t1'))) await p.click('#tmk [data-k="d"]');
};
// Formulir menciut setelah ada hasil; buka lagi sebelum mengubah pencarian.
const openForm = async (p = page) => {
  if (await p.locator('#fsm').isVisible()) await p.click('#fsm');
};
const pick = async (btn, q, code) => {
  await openForm();
  await page.click(btn);
  await page.fill('#pkq', q);
  await page.click(`#pkl li[data-c="${code}"]`);
  assert.equal(await page.isHidden('#pk'), true);
};

await check('hari kerja dipilih otomatis pada hari Senin', async () => {
  assert.equal(await page.getAttribute('#day [data-d="K"]', 'aria-pressed'), 'true');
});

await check('KA langsung Bogor - Jakarta Kota: kartu, detail perhentian', async () => {
  await pick('#a', 'bogor', 'BOO');
  await pick('#b', 'jakarta kota', 'JAKK');
  await jam(page);
  await page.fill('#t1', '07:00');
  await page.fill('#t2', '08:00');
  await page.click('#go');
  const n = await page.locator('#o details.r').count();
  assert.ok(n > 5, 'kartu ' + n);
  await page.click('#o details.r summary');
  assert.ok((await page.locator('#o details.r[open] ol.d li').count()) >= 20);
  assert.match(await page.textContent('#o details.r[open]'), /Naik[\s\S]*Turun/);
  assert.ok(!/Gambir/.test(await page.textContent('#o details.r summary')));
});

await check('rute antarlintas Tangerang - Nambo disusun dengan pindah KA', async () => {
  await pick('#a', 'tangerang', 'TNG');
  await pick('#b', 'nambo', 'NMO');
  await page.click('#go');
  assert.match(await page.textContent('#s'), /pindah KA/);
  const j = page.locator('#o details.r.j').first();
  await j.locator(':scope > summary').click();
  assert.match(await j.textContent(), /Pindah KA di Duri/);
  assert.match(await j.textContent(), /Pindah KA di Manggarai/);
  assert.doesNotMatch(page.url(), /#/, 'rute tidak muncul di alamat');
});

await check('tukar asal dan tujuan', async () => {
  await openForm();
  await page.click('#sw');
  assert.equal(await page.getAttribute('#a', 'data-c'), 'NMO');
});

await check('pemilih stasiun bisa disaring per lintas dan ditutup dengan Escape', async () => {
  await page.click('#a');
  await page.click('#pkf [data-f="P"]');
  const codes = await page.$$eval('#pkl li[data-c]', (l) => l.map((x) => x.dataset.c));
  assert.deepEqual(codes, ['AC', 'JIS', 'JAKK', 'KPB', 'TPK']); // urut abjad
  // Jakarta Kota tidak ditampilkan sebagai stasiun Lin Cikarang (ikon transit disembunyikan).
  await page.click('#pkf [data-f="K"]');
  const kc = await page.$$eval('#pkl li[data-c]', (l) => l.map((x) => x.dataset.c));
  assert.ok(!kc.includes('JAKK') && kc.includes('KPB'));
  await page.click('#pkf [data-f="P"]');
  const jk = page.locator('#pkl li[data-c="JAKK"]');
  assert.equal(await jk.locator('.ic[style*="#27AAE1" i]').count(), 0);
  await page.keyboard.press('Escape');
  assert.equal(await page.isHidden('#pk'), true);
});

await check('Sabtu/Minggu/libur: KA berakhiran F hilang', async () => {
  await pick('#a', 'bogor', 'BOO');
  await pick('#b', 'jakarta kota', 'JAKK');
  await jam(page);
  await page.fill('#t1', '06:00');
  await page.fill('#t2', '06:30');
  await page.click('#go');
  assert.ok(await page.locator('#o details[data-no="1175F"]').count());
  await openForm();
  await page.click('#dyd > summary');
  await page.click('#day [data-d="L"]');
  assert.equal(await page.locator('#o details[data-no="1175F"]').count(), 0);
  await page.click('#day [data-d="K"]');
});

await check('papan keberangkatan Manggarai per lintas dan arah', async () => {
  await page.click('#mn [data-m="vs"]');
  await page.click('#ps');
  await page.fill('#pkq', 'manggarai');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#pbd .fb');
  assert.equal(await page.locator('#pbd .fb').count(), 6); // Bogor, Cikarang, Bandara
  assert.ok((await page.locator('#pbd .fbr').count()) >= 8);
  await page.click('#pm [data-pm="L"]');
  assert.ok((await page.locator('#pp .tr').count()) > 50);
  assert.equal(await page.locator('#pp .tr.nxt').count(), 1);
});

await check('peta menampilkan KA berjalan dan detail saat diketuk', async () => {
  await page.click('#mn [data-m="vp"]');
  await page.waitForSelector('.mt');
  assert.ok((await page.locator('.mt').count()) > 40);
  assert.equal(await page.locator('.ms').count(), 105);
  assert.match(await page.textContent('#mpbox'), /OpenStreetMap/); // atribusi wajib
  assert.ok(tiles.length > 0);
  // OpenStreetMap menolak permintaan tanpa asal situs; yang dikirim hanya nama situsnya.
  for (const t of tiles) assert.equal(t, server.url);
  await page.locator('.mt').first().dispatchEvent('click');
  assert.match(await page.textContent('#mpi'), /KA \d{3,5}/);
  await page.click('#mix');
  await page.click('#mpf [data-l="T"]');
  const lines = await page.$$eval('.mt', (l) => [...new Set(l.map((e) => e.dataset.l))]);
  assert.deepEqual(lines, ['T']);
  assert.match(await page.textContent('#mpc'), /KA berjalan di Lin Tangerang$/);
  assert.equal(await page.getAttribute('#mpf [data-l=""]', 'aria-pressed'), 'false');
  await page.click('#mpf [data-l="T"]'); // kembali ke semua lin
  assert.match(await page.textContent('.mpw #mlg'), /Pudar: tidak dilayani/);
  // Rangkaian digambar di satu kanvas; tanpa kontrol cari stasiun dan jam.
  const cat = await page.evaluate(() => {
    const c = document.querySelector('.mtc');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++;
    return n;
  });
  assert.ok(cat > 1500, 'piksel rangkaian ' + cat);
  assert.equal(await page.locator('#vp input').count(), 0);
  assert.match(await page.textContent('#mpc'), /^\d\d\.\d\d · \d+ KA berjalan$/);
  // Ketuk stasiun membuka papan stasiun itu
  await page.locator('.ms[aria-label="Stasiun Bekasi"]').dispatchEvent('click');
  assert.equal(await page.isVisible('#vs'), true);
  assert.equal(await page.getAttribute('#ps', 'data-c'), 'BKS');
});

await check(
  'peta: tetap berguna tanpa gambar ubin, dan bisa dicoba lagi bila gagal dimuat',
  async () => {
    const c = await browser.newContext({ viewport: { width: 375, height: 812 } });
    let down = true;
    await c.route('https://tile.openstreetmap.org/**', (r) => r.abort());
    await c.route('**/assets/geo.*', (r) => (down ? r.abort() : r.continue()));
    const q = await c.newPage();
    await q.clock.install({ time: at('07:20:00') });
    await q.goto(server.url);
    await q.waitForSelector('main:not(.booting)');
    await q.click('#mn [data-m="vp"]');
    await q.waitForSelector('#mpm button');
    down = false;
    await q.click('#mpm button');
    await q.waitForSelector('.mt');
    await q.waitForSelector('#mpe:not([hidden])');
    assert.equal(await q.isHidden('#mpm'), true);
    await c.close();
  },
);

await check('layar lebar: menu di kiri, peta tetap di kanan dengan KA bergerak', async () => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await fakeTiles(c);
  const q = await c.newPage();
  await q.clock.install({ time: at('07:20:00') });
  await q.goto(server.url);
  await q.waitForSelector('.mt');
  const box = (s) => q.locator(s).boundingBox();
  const [nav, pane, map] = [await box('#mn'), await box('main'), await box('#vp')];
  assert.ok(nav.x === 0 && nav.height > 600, 'menu di kiri');
  assert.ok(pane.x >= nav.x + nav.width && map.x >= pane.x + pane.width, 'urutan kolom');
  assert.ok(map.x + map.width === 1280 && map.width > 600 && map.y + map.height === 800);
  assert.equal(await q.isHidden('#mn [data-m="vp"]'), true);
  // Peta tetap tampil di setiap menu, dan stasiun di peta membuka papan di panel kiri.
  for (const m of ['vs', 'vl', 'vc']) {
    await q.click(`#mn [data-m="${m}"]`);
    assert.ok((await q.isVisible('#' + m)) && (await q.isVisible('#mpbox')), m);
  }
  await q.locator('.ms[aria-label="Stasiun Bekasi"]').dispatchEvent('click');
  assert.ok((await q.isVisible('#vs')) && (await q.isVisible('#mpbox')));
  // KA bergerak seiring waktu
  const pos = () => q.$$eval('.mt', (l) => l.map((e) => e.dataset.no + e.style.transform));
  const p0 = await pos();
  await q.clock.runFor(20_000);
  const p1 = new Set(await pos());
  assert.ok(p0.filter((x) => !p1.has(x)).length > 20, 'KA tidak bergerak');
  // Panel kiri bergulir sendiri; Kembali memulihkan posisinya
  await q.click('#mn [data-m="vl"]');
  await q.evaluate(() => document.querySelector('main').scrollTo(0, 200));
  await q.click('#mn [data-m="vc"]');
  await q.goBack();
  assert.equal(await q.evaluate(() => document.querySelector('main').scrollTop), 200);
  // Disempitkan: kembali ke tata letak ponsel
  await q.setViewportSize({ width: 390, height: 800 });
  await q.waitForSelector('#vp', { state: 'hidden' });
  await q.click('#mn [data-m="vp"]');
  assert.equal(await q.isVisible('#mpbox'), true);
  await q.setViewportSize({ width: 1280, height: 800 });
  await q.waitForSelector('#vc:not([hidden])');
  assert.equal(await q.isVisible('#mpbox'), true);
  await c.close();
});

await check('daftar lin: headway, grafik per jam, dan stasiun membuka papan', async () => {
  await page.click('#mn [data-m="vl"]');
  assert.equal((await page.textContent('#mn [data-m="vl"]')).trim(), 'Daftar Lin');
  await page.waitForSelector('#lns .lnc');
  assert.equal(await page.title(), 'Daftar Lin · Jadwal Commuter Line');
  assert.equal(await page.locator('#lns .lnc').count(), 8);
  assert.match(await page.textContent('#lns .hw4'), /Rata-rata \d+ menit/);
  assert.equal(await page.locator('#lns .ov').count(), 0);
  assert.equal(await page.locator('#lns .hw4').count(), 8); // Priok dan Bandara satu kalimat, Merak dan Walahar daftar jam
  assert.match(
    await page.textContent('#lns .lnc[data-l="W"] .hflat'),
    /Stasiun Cikarang, pukul 06\.14, 08\.05, 11\.03, 13\.25, 15\.34, 18\.50, 21\.05/,
  );
  // Kartu lin tertutup sampai diketuk.
  assert.equal(await page.locator('#lns details.lnc[open]').count(), 0);
  await page.click('#lns details.lnc[data-l="B"] > summary');
  assert.equal(await page.locator('#lns details.lnc[data-l="B"][open]').count(), 1);
  // Satu arah tampil; tombol arah menggantinya.
  assert.equal(await page.locator('#lns details.lnc[data-l="B"] .hd2:visible').count(), 1);
  await page.locator('#lns .lnc').first().locator('[data-s="g"] > summary').first().click();
  await page.locator('#lns .lnc').first().locator('g[data-h="7"]').first().click();
  assert.match(await page.textContent('#lns .lnc .hcap'), /^Pukul 07\.00–07\.59: \d+ KA/);
  assert.match(await page.textContent('#lns .lnc .hsrc'), /Dihitung di Stasiun Citayam/);
  assert.ok((await page.locator('#lns .lnc').first().locator('.rel li').count()) >= 4);
  await page.selectOption('#lns select[data-l="B"]', 'BOO');
  assert.match(await page.textContent('#lns .lnc .hsrc'), /Dihitung di Stasiun Bogor/);
  assert.equal(await page.locator('#lns details.lnc[data-l="B"][open]').count(), 1);
  // Lin dengan jadwal rata (Tanjung Priok) cukup satu kalimat, tanpa grafik.
  await page.locator('#lns details.lnc[data-l="P"] > summary').click();
  assert.match(
    await page.textContent('#lns details.lnc[data-l="P"]'),
    /KA datang kira-kira tiap \d+ menit sepanjang hari/,
  );
  // Jenis hari bisa diganti di sini; label "Sibuk" hanya untuk hari kerja.
  await page.click('#lday [data-d="L"]');
  assert.doesNotMatch(await page.textContent('#lns'), /Sibuk/);
  await page.click('#lday [data-d="K"]');
  assert.match(await page.textContent('#lns .hw4'), /Sibuk Pagi/);
  await page.locator('#lns .lnc').first().locator('[data-s="s"] > summary').click();
  await page.locator('#lns button[data-c="DP"]').click();
  assert.equal(await page.isVisible('#vs'), true);
  assert.equal(await page.getAttribute('#ps', 'data-c'), 'DP');
});

await check('pemberitahuan tampil untuk penumpang, tanpa menu pengelola', async () => {
  await page.click('#mn [data-m="vc"]');
  assert.equal(await page.locator('#nban .nbn').count(), 1);
  await page.click('#nban .nbn');
  assert.ok((await page.locator('#nls .nt').count()) >= 1);
  assert.equal(await page.locator('#nban .nbn.lama').count(), 1);
  assert.equal(await page.locator('.hd button').count(), 0);
  assert.equal(await page.locator('#nkf, #nkb').count(), 0);
});

await check('menu pengelola sudah tidak ada', async () => {
  for (const p of ['pengelola', 'pengelola/', 'pengelola/index.html'])
    assert.equal((await page.request.get(server.url + p)).status(), 404, p);
});

await check('KLB konser tampil pada malam acara saja, termasuk lewat tengah malam', async () => {
  const open = async (d, t) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await fakeTiles(c);
    const p = await c.newPage();
    await p.clock.install({ time: at(t, d) });
    await p.goto(server.url + '#r=JAKK-BOO');
    await p.waitForSelector('main:not(.booting)');
    if (!(await p.locator('#o .r').count())) await p.click('#go');
    return { c, p };
  };
  const klb = '#o .r[data-no="D1/10436"]';
  // Selasa 29 Desember 23.50 dan Rabu 30 Desember 00.10: malam operasi yang sama.
  for (const [d, t] of [
    ['2026-12-29', '23:50:00'],
    ['2026-12-30', '00:10:00'],
  ]) {
    const { c, p } = await open(d, t);
    assert.equal(await p.locator(klb).count(), 1, d);
    assert.match(await p.textContent(klb), /00\.20[\s\S]*01\.47/);
    await p.locator(klb + ' > summary').click();
    assert.match(await p.textContent(klb + ' .tg'), /KLB Konser BTS/);
    // Pemberitahuan bertanggal 29 tetap tampil sampai hari operasi berakhir pukul 03.00.
    assert.match(await p.textContent('#nban'), /Acara Malam/);
    // Memilih jenis hari lain berarti bukan malam ini: KLB tidak ikut.
    await p.evaluate(() => document.querySelector('#day [data-d="L"]').click());
    assert.equal(await p.locator(klb).count(), 0);
    await c.close();
  }
  for (const [d, t] of [
    ['2026-12-28', '23:50:00'],
    ['2026-12-30', '23:50:00'],
  ]) {
    const { c, p } = await open(d, t);
    assert.ok((await p.locator('#o').count()) == 1);
    assert.equal(await p.locator('#o .r[data-no^="D1/"]').count(), 0, d);
    assert.doesNotMatch(await p.textContent('#nban'), /Acara Malam/);
    await c.close();
  }
});

await check('rentang jam paling lama 1 jam', async () => {
  await page.click('#mn [data-m="vc"]');
  await openForm();
  await jam(page);
  await page.fill('#t1', '06:00');
  await page.fill('#t2', '09:00');
  await page.click('#go');
  assert.equal(await page.inputValue('#t2'), '07:00');
  assert.match(await page.textContent('#s'), /paling lama 1 jam/);
});

await check(
  'Tiba Sebelum menampilkan jam tiba; Sekarang menyembunyikannya, dan menu ada di bawah layar',
  async () => {
    await openForm();
    assert.equal(await page.locator('#t3').isVisible(), false);
    await page.click('#tmk [data-k="a"]');
    await page.fill('#t3', '07:30');
    await page.click('#go');
    assert.match(await page.textContent('#s'), /^\d+ jadwal, dari yang tibanya paling dekat$/);
    assert.match(await page.textContent('#fsm'), /Tiba paling lambat pukul 07\.30/);
    await openForm();
    await page.click('#tmk [data-k="n"]');
    assert.equal(await page.isVisible('#t1'), false);
    assert.equal(await page.locator('#t3').isVisible(), false);
    const nav = await page.locator('#mn').boundingBox();
    const vh = page.viewportSize().height;
    const sisa = vh - nav.y - nav.height;
    assert.ok(sisa >= 8 && sisa <= 24 && nav.x >= 8, 'menu utama mengambang di bawah: ' + sisa);
  },
);

await check('KA yang sedang berjalan dianimasikan di daftar perhentian', async () => {
  const p3 = await ctx.newPage();
  await p3.clock.install({ time: at('07:31:00') });
  await p3.goto(server.url + '#r=DP-JAKK');
  await p3.waitForSelector('#o details.r');
  await p3.locator('#o details.r').first().locator(':scope > summary').click();
  await p3.waitForSelector('#o details[open] .trn');
  assert.equal(await p3.locator('#o .trn').count(), 1);
  assert.equal(await p3.locator('#o details[open] .sgm').count(), 1);
  assert.match(
    await p3.textContent('#o details.r[open] details.pre > summary'),
    /^▼ Menuju Citayam · perkiraan menurut jadwal$/,
  );
  assert.equal(await p3.locator('#o details.r[open] .trs').count(), 0);
  assert.ok(
    (await p3.locator('#o details[open] li.lw').count()) > 0,
    'stasiun terlewati diredupkan',
  );
  await p3.locator('#o details.r').first().locator(':scope > summary').click();
  await p3.waitForTimeout(100);
  assert.equal(await p3.locator('#o .trn').count(), 0);
  await p3.close();
});

await check('tombol utama selalu terlihat dan hasil kosong punya jalan keluar', async () => {
  const c = await browser.newContext({ viewport: { width: 375, height: 667 } });
  await fakeTiles(c);
  const p = await c.newPage();
  await p.clock.install({ time: at('07:20:00') });
  await p.goto(server.url);
  await p.waitForSelector('main:not(.booting)');
  const top = (sel) => p.locator(sel).evaluate((e) => e.getBoundingClientRect().top);
  const go = await p.locator('#go').boundingBox();
  assert.ok(go.y + go.height <= (await top('#mn')), 'tertutup menu bawah');
  await jam(p);
  await p.fill('#t1', '02:00');
  await p.click('#go');
  assert.match(await p.textContent('#s'), /Tidak ada jadwal/);
  await p.click('.nila .go');
  assert.match(await p.locator('#o details.r .kjt').first().textContent(), /04\.25/);
  assert.equal(await p.locator('#form').isVisible(), false);
  // jam tiba yang mustahil: tombol melepas batasnya
  await p.click('#fsm');
  await p.click('#tmk [data-k="a"]');
  await p.fill('#t3', '03:10');
  await p.click('#go');
  await p.click('.nila [data-noar]');
  assert.equal(await p.inputValue('#t3'), '');
  assert.ok(await p.locator('#o details.r').count());
  // peta: kedelapan lin dalam satu baris, nama stasiun di atas ikon KRL
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  const tops = await p
    .locator('#mpf button:visible')
    .evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)));
  assert.equal(tops.length, 8);
  assert.equal(new Set(tops).size, 1, 'filter lin lebih dari satu baris');
  await p.locator('#mpf [data-l="P"]').click();
  const z = (sel) => p.locator(sel).evaluateAll((l) => l.map((e) => +getComputedStyle(e).zIndex));
  assert.ok(Math.min(...(await z('.ml'))) > Math.max(...(await z('.mt'))));
  await c.close();
});

await check(
  'rencana hari lain: tanpa stasiun pudar, ada peringatan, singgah dilipat, Langsung nonaktif',
  async () => {
    const p5 = await ctx.newPage();
    await p5.clock.install({ time: at('21:18:00', '2026-12-19') }); // Sabtu malam
    await p5.goto(server.url + '#r=TPK-JMU');
    await p5.waitForSelector('main:not(.booting)');
    await openForm(p5);
    await p5.click('#dyd > summary');
    await p5.click('#day [data-d="K"]');
    assert.match(await p5.textContent('#dayn'), /Bukan jadwal hari ini/);
    await jam(p5);
    await p5.fill('#t1', '07:16');
    await p5.fill('#t2', '08:16');
    await p5.click('#go');
    await p5.waitForSelector('#o details.r');
    assert.equal(await p5.isVisible('#g'), false, 'tidak ada pilihan, tidak ada saringan');
    await p5.locator('#o details.r').first().locator(':scope > summary').click();
    await p5.waitForTimeout(200);
    assert.equal(await p5.locator('#o details[open] li.lw').count(), 0, 'tidak ada stasiun pudar');
    assert.equal(await p5.locator('#o details[open] .trn').count(), 0);
    const more = p5.locator('#o details[open] li.more button').first();
    assert.match(await more.textContent(), /Lihat Stasiun Singgah/);
    const before = await p5.locator('#o details[open] ol.d > li:visible').count();
    await more.click();
    assert.ok((await p5.locator('#o details[open] ol.d > li:visible').count()) > before);
    assert.match(await p5.textContent('#o details[open]'), /Terhubung/);
    assert.match(await p5.textContent('#fsm.warn'), /Bukan jadwal hari ini: Hari Kerja/);
    await openForm(p5);
    await p5.click('#dayr');
    assert.doesNotMatch(await p5.textContent('#dayn'), /Bukan jadwal hari ini/);
    await p5.close();
  },
);

await check(
  'Per Stasiun: satu jam, judul arah sesuai isi, seharian mulai dari KA berikutnya',
  async () => {
    const p6 = await ctx.newPage();
    await p6.clock.install({ time: at('21:33:00', '2026-12-19') });
    await p6.addInitScript(() => localStorage.setItem('jkrl_st', JSON.stringify('MRI')));
    await p6.goto(server.url);
    await p6.waitForSelector('main:not(.booting)');
    await p6.click('#mn [data-m="vs"]');
    await p6.waitForSelector('#pbd .fb');
    assert.equal(await p6.locator('#pbd .fbc').count(), 1, 'jam hanya sekali');
    const heads = await p6.$$eval('#pbd .fbh b', (l) => l.map((x) => x.textContent.trim()));
    assert.ok(
      heads.every((h) => /Lin \S.* · ke /.test(h)),
      heads.join(' | '),
    );
    assert.ok(
      heads.some((h) => /Angke/.test(h)),
      'arah Cikarang menyebut Angke',
    );
    assert.match(await p6.textContent('#pbd .stt:not(.sg):not(.go)'), /^\d+ menit lagi$/);
    assert.match(await p6.textContent('#pbd'), /Kampung Bandan → (Bekasi|Cikarang)/);
    assert.doesNotMatch(await p6.textContent('#pbd'), /Tetap di kereta(?! · menjadi KA)/);
    await p6.click('#pm [data-pm="L"]');
    await p6.waitForSelector('#pp .tb');
    assert.equal(await p6.locator('#pg [aria-label="Pilih lin"] button').count(), 3);
    assert.equal(await p6.locator('#pg [aria-label="Pilih arah"] button').count(), 2);
    await p6.click('#pg [aria-label="Pilih lin"] button:nth-child(2)');
    assert.equal(await p6.locator('#pg .on').count(), 2, 'satu lin dan satu arah terpilih');
    await p6.click('#pg [aria-label="Pilih lin"] button:first-child');
    assert.ok(
      (await p6.locator('#pp .tr').first().boundingBox()).y < 760,
      'jadwal langsung terlihat',
    );
    assert.equal(await p6.locator('#pp .tr.gone').count(), 0, 'KA yang sudah lewat disembunyikan');
    await p6.click('#pxb');
    assert.ok((await p6.locator('#pp .tr.gone').count()) > 100);
    await p6.click('#pp .hj button[data-j="08"]');
    assert.equal(await p6.locator('#pp .tr[data-h="08"]').count(), 1);
    await p6.close();
  },
);

await check('masukan berbahaya di alamat & penyimpanan lokal diabaikan dengan aman', async () => {
  const p4 = await ctx.newPage();
  await p4.addInitScript(() => {
    localStorage.setItem('jkrl_last', JSON.stringify({ a: '__proto__', b: 'constructor' }));
    localStorage.setItem('jkrl_recent', JSON.stringify(['toString', 'BOO']));
    localStorage.setItem('jkrl_ndraft', JSON.stringify({ items: [{ id: 'x', level: 'evil' }] }));
    localStorage.setItem('jkrl_nseen', '{"a":1}');
  });
  await p4.goto(server.url + '#r=%3Cimg%20src=x%20onerror=alert(1)%3E');
  await p4.waitForSelector('main:not(.booting)');
  assert.equal(await p4.getAttribute('#a', 'data-c'), 'BKS'); // rute bawaan
  assert.equal(await p4.getAttribute('#b', 'data-c'), 'MRI');
  assert.equal(await p4.locator('img[src="x"]').count(), 0);
  await p4.close();
});

await check('KA yang belum berangkat dari stasiun awal tidak ditandai sudah lewat', async () => {
  const p5 = await ctx.newPage();
  await p5.clock.install({ time: at('16:05:00') });
  await p5.goto(server.url + '#r=CKI-BOO');
  await p5.waitForSelector('#o details.r');
  const card = p5.locator('#o details.r[data-no="1308"]');
  await card.locator(':scope > summary').click();
  const pre = card.locator('details.pre');
  if (!(await pre.evaluate((d) => d.open))) await pre.locator(':scope > summary').click();
  await p5.waitForTimeout(200);
  assert.equal(await card.locator('li.lw').count(), 0);
  assert.equal(await card.locator('.trn').count(), 0);
  assert.match(
    await card.locator('details.pre > summary').textContent(),
    /^KA belum berangkat dari Jakarta Kota · berangkat pukul 16\.12, 7 menit lagi$/,
  );
  assert.equal(await card.locator('.trs').count(), 0);
  await p5.close();
});

await check('KA yang kalah tetap tampil redup dengan alasan (Cakung 05:36, Sabtu)', async () => {
  const p6 = await ctx.newPage();
  await p6.clock.install({ time: new Date('2026-12-19T05:00:00+07:00') });
  await p6.goto(server.url + '#r=CUK-RU');
  await p6.waitForSelector('main:not(.booting)');
  await openForm(p6);
  await jam(p6);
  await p6.fill('#t1', '05:00');
  await p6.fill('#t2', '06:00');
  await p6.click('#go');
  const hid = p6.locator('#o details.r.hid');
  assert.equal(await hid.count(), 1);
  assert.match(await hid.locator('.kjt').first().textContent(), /05\.36/);
  assert.match(await hid.locator('.hidn').textContent(), /Bisa berangkat pukul 05\.42, tiba tetap/);
  await p6.close();
});

await check(
  'libur nasional dipilih otomatis; rentang tanpa KA menyebut KA pertama & terakhir',
  async () => {
    const p7 = await ctx.newPage();
    await p7.clock.install({ time: new Date('2026-12-25T23:30:00+07:00') });
    await p7.goto(server.url + '#r=BOO-JAKK');
    await p7.waitForSelector('main:not(.booting)');
    assert.match(await p7.textContent('#dayn'), /libur nasional Natal/);
    assert.match(await p7.textContent('#day .on'), /Sabtu, Minggu/);
    await openForm(p7);
    await jam(p7);
    await p7.fill('#t1', '23:30');
    await p7.fill('#t2', '23:59');
    await p7.click('#go');
    assert.match(
      await p7.textContent('#s'),
      /KA terakhir sudah berangkat pukul 2\d\.\d\d\. KA pertama Sabtu, 26 Desember berangkat pukul 0\d\.\d\d/,
    );
    await p7.close();
  },
);

await check('KA langsung yang kalah ditandai; arah KA beda dari tujuan penumpang', async () => {
  const p8 = await ctx.newPage();
  await p8.clock.install({ time: at('16:26:00', '2026-12-27') }); // Minggu
  await p8.goto(server.url + '#r=BKS-DU');
  const card = p8.locator('#o details.r.hid', { hasText: 'KA 6057' });
  await card.waitFor();
  assert.match(
    await card.locator('.hidn').textContent(),
    /Berangkat pukul 16\.51, tiba lebih cepat/,
  );
  assert.match(await card.locator('.dh').first().textContent(), /Tujuan KA: .*→ Cikarang/);
  // Jam tiba sejajar di semua kartu.
  const xs = await p8.$$eval('#o .kjt:nth-of-type(2)', (l) =>
    l.map((e) => Math.round(e.getBoundingClientRect().x)),
  );
  assert.ok(xs.length > 3 && new Set(xs).size === 1, xs.join());
  // Judul kolom "Tiba" tepat di atas jamnya, dan kartu langsung tetap ringkas.
  const head = await p8.locator('#o .oh span').nth(2).boundingBox();
  assert.ok(Math.abs(head.x - xs[0]) <= 1, `${head.x} vs ${xs[0]}`);
  assert.ok(
    (await p8.locator('#o details.r:not(.hid):not(:has(.posk))').first().boundingBox()).height <=
      100,
  );
  await p8.close();
});

await check('formulir menciut setelah mencari; mengubah jam memperbarui hasil', async () => {
  const p9 = await ctx.newPage();
  await p9.clock.install({ time: at('05:50:00') });
  await p9.goto(server.url);
  await p9.waitForSelector('main:not(.booting)');
  assert.equal(await p9.locator('#fsm').isVisible(), false);
  await p9.click('#go');
  assert.equal(await p9.locator('#form').isVisible(), false);
  const box = await p9.locator('#o details.r').first().boundingBox();
  assert.ok(box.y < 450, 'kartu pertama langsung terlihat: ' + box.y);
  await p9.click('#fsm');
  await jam(p9);
  await p9.fill('#t1', '18:00');
  await p9.clock.runFor(1000);
  assert.match(await p9.locator('#o .kjt').first().textContent(), /18\.\d\d/);
  assert.doesNotMatch(await p9.textContent('#vn'), /berjalan sesuai jadwal/);
  await p9.close();
});

await check('tombol Kembali: antar-menu, pemilih stasiun, dan posisi gulir', async () => {
  const q = await ctx.newPage();
  await q.clock.install({ time: at('07:20:00') });
  await q.goto(server.url + '#r=BOO-JAKK');
  await q.waitForSelector('#o details.r');
  await q.evaluate(() => window.scrollTo(0, 300));
  await q.click('#mn [data-m="vs"]');
  await q.click('#mn [data-m="vl"]');
  await q.goBack();
  assert.equal(await q.isVisible('#vs'), true);
  assert.equal(await q.getAttribute('#mn [data-m="vs"]', 'aria-current'), 'page');
  // Kembali menutup pemilih stasiun, bukan pindah menu.
  await q.click('#ps');
  await q.goBack();
  assert.equal(await q.isHidden('#pk'), true);
  assert.equal(await q.isVisible('#vs'), true);
  await q.goBack();
  assert.equal(await q.isVisible('#vc'), true);
  assert.equal(await q.evaluate(() => window.scrollY), 300);
  assert.doesNotMatch(q.url(), /#/);
  // Memilih stasiun membuang entri pemilih, dan rute baru ikut tersimpan.
  await q.click('#fsm');
  await q.click('#b');
  await q.click('#pkl li[data-c="DP"]');
  await q.waitForFunction(() => !history.state.pk && history.state.r?.join() === 'BOO,DP');
  // Tautan Kembali di halaman Bantuan pulang ke menu asal.
  await q.click('#mn [data-m="vp"]');
  await q.click('#vp [data-go="vh"]');
  await q.click('#vh [data-back]');
  await q.waitForSelector('#vp:not([hidden])');
  // Alamat diganti saat aplikasi terbuka.
  await q.evaluate(() => (location.hash = '#r=BKS-THB'));
  await q.waitForFunction(() => document.querySelector('#a').dataset.c === 'BKS');
  assert.equal(await q.isVisible('#o'), true);
  await q.close();
});

await check('rute favorit: simpan, buka dari sekarang, arah pulang, hapus', async () => {
  const c = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await fakeTiles(c);
  const q = await c.newPage();
  await q.clock.install({ time: at('07:20:00') });
  await q.goto(server.url + '#r=BKS-THB');
  await q.waitForSelector('#o details.r');
  assert.equal(await q.getAttribute('#fav', 'aria-pressed'), 'false');
  await q.click('#fav');
  assert.equal(await q.getAttribute('#fav', 'aria-pressed'), 'true');
  await q.goto('about:blank'); // kunjungan baru, bukan muat ulang
  await q.goto(server.url);
  await q.waitForSelector('#favs:not([hidden])');
  await jam(q);
  await q.fill('#t1', '12:00');
  await q.click('#favl .fvr');
  assert.equal(await q.getAttribute('#a', 'data-c'), 'THB');
  assert.equal(await q.inputValue('#t1'), '07:20');
  assert.equal(await q.getAttribute('#fav', 'aria-pressed'), 'true', 'berlaku dua arah');
  assert.ok((await q.locator('#o details.r').count()) > 0);
  await q.click('#fav');
  await q.click('#fsm');
  assert.equal(await q.isHidden('#favs'), true);
  // Isi penyimpanan yang rusak diabaikan.
  await q.evaluate(() =>
    localStorage.setItem('jkrl_rute', '[null,{"a":"__proto__","b":"BOO"},{"a":"BOO","b":"DP"}]'),
  );
  await q.reload();
  await q.waitForSelector('main:not(.booting)');
  assert.equal(await q.locator('#favl li').count(), 1);
  await c.close();
});

await check('ukuran sentuh: semua tombol minimal 44 px', async () => {
  const c = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await fakeTiles(c);
  const q = await c.newPage();
  await q.clock.install({ time: at('07:20:00') });
  await q.goto(server.url);
  await q.waitForSelector('main:not(.booting)');
  const small = () =>
    q.evaluate(() =>
      [...document.querySelectorAll('button, summary, select, input')]
        .filter((e) => e.checkVisibility() && e.getClientRects().length)
        .map((e) => [e, e.getBoundingClientRect(), 44])
        .filter(([, r, min]) => Math.round(r.height) < min || Math.round(r.width) < 40)
        .map(
          ([e, r]) => `${e.id || e.className || e.textContent.slice(0, 20)} ${r.width}x${r.height}`,
        ),
    );
  assert.deepEqual(await small(), [], 'formulir');
  await q.click('#go');
  await q.locator('#o details.r > summary').nth(1).click();
  assert.deepEqual(await small(), [], 'hasil');
  await q.click('#fsm');
  await q.click('#a');
  assert.deepEqual(await small(), [], 'pemilih stasiun');
  await q.click('#pkx');
  for (const m of ['vs', 'vp', 'vl']) {
    await q.click(`#mn [data-m="${m}"]`);
    if (m == 'vs') {
      await q.locator('#pbd .fbr > summary').first().click();
      assert.deepEqual(await small(), [], 'papan');
      await q.click('#pm [data-pm="L"]');
    }
    if (m == 'vl') {
      await q.click('#lns details.lnc > summary');
      await q.click('#lns .lsd > summary');
    }
    assert.deepEqual(await small(), [], m);
  }
  await c.close();
});

await check(
  'keyboard: fokus terkunci di pemilih, grafik bisa digeser, tombol merespons',
  async () => {
    const c = await browser.newContext({ viewport: { width: 375, height: 812 } });
    await fakeTiles(c);
    const q = await c.newPage();
    await q.clock.install({ time: at('07:20:00') });
    await q.goto(server.url);
    await q.waitForSelector('main:not(.booting)');
    await q.click('#a');
    for (let i = 0; i < 16; i++) {
      await q.keyboard.press('Tab');
      assert.ok(
        await q.evaluate(() => !document.activeElement.closest('main, .hd')),
        `fokus keluar setelah ${i + 1} Tab`,
      );
    }
    await q.keyboard.press('Escape');
    assert.equal(await q.evaluate(() => document.activeElement.id), 'a');
    assert.equal(await q.locator('[inert]').count(), 0);

    const bg = () =>
      q.evaluate(() => getComputedStyle(document.getElementById('b')).backgroundImage);
    await q.mouse.move(1, 1);
    assert.equal(await bg(), 'none');
    await q.hover('#b');
    await q.mouse.down();
    assert.match(await bg(), /0\.15/);
    await q.mouse.move(1, 1);
    await q.mouse.up();

    await q.click('#mn [data-m="vl"]');
    await q.click('#lns details.lnc > summary');
    await q.click('#lns [data-s="g"] > summary');
    const svg = q.locator('#lns svg.hb').first();
    await svg.focus();
    await q.keyboard.press('End');
    const last = +(await svg.getAttribute('aria-valuenow'));
    await q.keyboard.press('ArrowLeft');
    assert.equal(+(await svg.getAttribute('aria-valuenow')), last - 1);
    assert.match(await svg.getAttribute('aria-valuetext'), /\d+ KA, rata-rata/);
    await c.close();
  },
);

await check('huruf browser 200%: tidak ada gulir mendatar atau tombol terpotong', async () => {
  // Setelan huruf browser yang sebenarnya, supaya satuan rem di @container ikut diuji.
  const big = await pw.chromium.launch({ args: ['--blink-settings=defaultFontSize=32'] });
  const c = await big.newContext({ viewport: { width: 375, height: 812 } });
  await fakeTiles(c);
  const q = await c.newPage();
  await q.clock.install({ time: at('07:20:00') });
  await q.goto(server.url);
  await q.waitForSelector('main:not(.booting)');
  assert.equal(await q.evaluate(() => getComputedStyle(document.documentElement).fontSize), '32px');
  const bad = () =>
    q.evaluate(() => {
      const W = document.documentElement.clientWidth;
      return [
        ...(document.documentElement.scrollWidth > W ? ['halaman melebar'] : []),
        ...[...document.querySelectorAll('button, summary, h2, p, b')]
          .filter(
            (e) =>
              e.checkVisibility() &&
              // Judul pengumuman sengaja dipotong elipsis; lengkapnya di halaman Pemberitahuan.
              !e.closest('.sr, .hj, #mpf, .leaflet-container, .nbn b') &&
              e.clientWidth,
          )
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.right > W + 1 || r.left < -1 || e.scrollWidth > e.clientWidth + 2;
          })
          .map((e) => (e.id || e.className || e.textContent).toString().slice(0, 30)),
      ];
    });
  assert.deepEqual(await bad(), [], 'formulir');
  await q.click('#go');
  await q.locator('#o details.r > summary').first().click();
  assert.deepEqual(await bad(), [], 'hasil');
  const jam = await q.evaluate(() =>
    [...document.querySelector('#o .kj').children].map((e) => e.getBoundingClientRect().toJSON()),
  );
  for (const [i, x] of jam.entries())
    for (const y of jam.slice(i + 1))
      assert.ok(
        x.right <= y.left + 1 ||
          y.right <= x.left + 1 ||
          x.bottom <= y.top + 1 ||
          y.bottom <= x.top + 1,
        'jam di kartu bertumpuk',
      );
  for (const m of ['vs', 'vp', 'vl']) {
    await q.click(`#mn [data-m="${m}"]`);
    if (m == 'vl') await q.click('#lns details.lnc > summary');
    assert.deepEqual(await bad(), [], m);
  }
  // Huruf bawaan sebagian ponsel dan Linux lebih lebar daripada di Mac. Lebarnya disamakan di semua
  // komputer dengan jarak antarhuruf: 0,56 em per huruf, selebar Verdana.
  await q.evaluate(() => {
    const g = document.createElement('canvas').getContext('2d');
    const text = 'Jadwal KRL Jabodetabek Rangkasbitung';
    g.font = '100px ' + getComputedStyle(document.body).fontFamily;
    const add = Math.max(0, 0.56 - g.measureText(text).width / 100 / text.length);
    const css = document.createElement('style');
    css.textContent = `body * { letter-spacing: ${add}em !important }`;
    document.head.append(css);
  });
  for (const m of ['vl', 'vs']) {
    await q.click(`#mn [data-m="${m}"]`);
    assert.deepEqual(await bad(), [], 'huruf lebar: ' + m);
  }
  await big.close();
});

await check('tautan rute (#r=) langsung mencari', async () => {
  const p2 = await ctx.newPage();
  await p2.clock.install({ time: at('07:20:00') });
  await p2.goto(server.url + '#r=RK-BKS');
  await p2.waitForSelector('#o details.r');
  assert.equal(await p2.getAttribute('#a', 'data-c'), 'RK');
  assert.doesNotMatch(p2.url(), /#/, 'alamat dibersihkan');
  // Muat ulang, juga dari menu lain, tetap menampilkan hasil rute yang sama
  await p2.click('#mn [data-m="vs"]');
  await p2.reload();
  await p2.waitForSelector('main:not(.booting)');
  assert.equal(await p2.isVisible('#vs'), true);
  await p2.click('#mn [data-m="vc"]');
  assert.ok((await p2.locator('#o details.r').count()) > 0);
  assert.equal(await p2.getAttribute('#b', 'data-c'), 'BKS');
  await p2.close();
});

// Halaman baru pada jam tertentu, dengan rute awal bawaan.
const fresh = async (t, d, { hash = '', ...o } = {}) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, ...o });
  await fakeTiles(c);
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.clock.install({ time: at(t, d) });
  await p.goto(server.url + hash);
  await p.waitForSelector('main:not(.booting)');
  return p;
};
const wakeUp = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

await check('dibiarkan terbuka sampai besok: jenis hari dan hasil ikut berganti', async () => {
  const p = await fresh('17:00:00', '2026-12-11'); // Jumat
  await p.click('#go');
  await p.clock.fastForward('16:00:00');
  await wakeUp(p);
  assert.match(await p.textContent('#dyl'), /^Sabtu, 12 Desember · Akhir Pekan\/Libur$/);
  assert.match(await p.textContent('#fsmt'), /09\.00–10\.00 · Akhir Pekan/);
  assert.equal(await p.isHidden('#bas'), true);
  await p.context().close();
});

await check('pilihan jenis hari dari pengguna tidak ditimpa saat hari berganti', async () => {
  const p = await fresh('17:00:00', '2026-12-07');
  await p.click('#dyd summary');
  await p.click('#day [data-d="L"]');
  await p.clock.fastForward('16:00:00');
  await wakeUp(p);
  assert.equal(await p.textContent('#dyl'), 'Selasa, 8 Desember · Akhir Pekan/Libur');
  await p.context().close();
});

await check('jam formulir mengikuti waktu sampai diubah pengguna', async () => {
  const p = await fresh('07:20:00');
  await p.clock.runFor(3600e3);
  assert.equal(await p.inputValue('#t1'), '08:20');
  await jam(p);
  await p.fill('#t1', '18:00');
  await p.clock.runFor(3600e3);
  assert.equal(await p.inputValue('#t1'), '18:00');
  await p.click('#go');
  assert.match(await p.textContent('#fsmt'), /18\.00–19\.00/);
  await p.context().close();
});

await check('hasil basi: ditandai, ditawari pembaruan, dan kartu terbuka dibiarkan', async () => {
  const p = await fresh('07:20:00');
  await p.click('#go');
  await p.locator('#o details.r > summary').first().click();
  await p.clock.runFor(1000);
  await p.clock.fastForward('03:00:00');
  await wakeUp(p);
  const n = await p.locator('#o .r').count();
  assert.equal(await p.locator('#o .r.gone').count(), n);
  assert.match(await p.textContent('#bast'), /Semua KA .* sudah berangkat/);
  await p.click('#basx');
  assert.match(await p.textContent('#fsmt'), /10\.20–11\.20/);
  assert.equal(await p.isHidden('#bas'), true);
  // Tanpa kartu terbuka: diperbarui sendiri saat dilihat lagi.
  await p.clock.fastForward('02:00:00');
  await wakeUp(p);
  assert.match(await p.textContent('#fsmt'), /12\.20–13\.20/);
  await p.context().close();
});

await check('pemilih stasiun menerima singkatan dan salah ketik', async () => {
  const p = await fresh('07:20:00');
  await p.click('#a');
  await p.fill('#pkq', 'mangarai');
  assert.equal(await p.locator('#pkl li[data-c]').first().getAttribute('data-c'), 'MRI');
  assert.match(await p.textContent('#pkl'), /Mungkin Maksud Anda/);
  await p.fill('#pkq', 'jkt kota');
  assert.equal(await p.locator('#pkl li[data-c]').count(), 1);
  await p.fill('#pkq', 'surabaya');
  assert.match(await p.textContent('#pkl'), /tidak ditemukan/);
  await p.click('.pk0 button');
  assert.equal(await p.inputValue('#pkq'), '');
  assert.ok((await p.locator('#pkl li[data-c]').count()) > 80);
  // Tidak ada di lin yang disaring: tunjukkan bahwa stasiunnya ada di lin lain
  await p.click('#pkf [data-f="T"]');
  await p.fill('#pkq', 'bogor');
  assert.match(await p.textContent('#pkl'), /Tidak ada di Lin Tangerang\. Ada di lin lain/);
  assert.equal(await p.locator('#pkl li[data-c]').first().getAttribute('data-c'), 'BOO');
  await p.context().close();
});

await check('rute pindah KA hanya menyuruh pindah ke KA berikutnya', async () => {
  const p = await fresh('17:45:00');
  await p.goto(server.url + '#r=BKS-JAKK');
  await p.reload();
  assert.equal(await p.isVisible('#g'), false, 'KA langsung baru ada pukul 21.09');
  assert.match(
    await p.textContent('#s'),
    /Tidak ada KA langsung pada waktu ini; berikutnya pukul 21\.09/,
  );
  await p.locator('#o details.j > summary').first().click();
  const r = await p.evaluate(() => {
    const legs = [...document.querySelectorAll('#o details.j[open] .leg')];
    const tx = (l, q) => l.querySelector(q + ' .sb')?.textContent ?? '';
    return legs.map((l) => ({
      ka: l.querySelector('.lgh b').textContent,
      naik: tx(l, 'li.o'),
      turun: tx(l, 'li.x'),
    }));
  });
  assert.ok(r.length > 1);
  r.forEach((l, n) => {
    assert.equal(l.naik, '');
    if (r[n + 1]) assert.equal(l.turun, ''); // cukup baris "Pindah KA di …" sesudahnya
  });
  await p.context().close();
});

await check('peta: rangkaian bergerak dan bisa diketuk di luar titik tengahnya', async () => {
  const p = await fresh('07:20:00');
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  const shot = () => p.evaluate(() => document.querySelector('.mtc').toDataURL());
  const before = await shot();
  await p.clock.runFor(4000);
  assert.notEqual(await shot(), before);
  // Ketuk melingkar 24 px dari tengah satu rangkaian (sasaran .mt hanya 17 px): harus kena badannya.
  const c = await p.evaluate(() => {
    const m = document.getElementById('mpbox').getBoundingClientRect();
    const mid = (e) => {
      const r = e.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    };
    return [...document.querySelectorAll('.mt')]
      .map(mid)
      .find(([x, y]) => x > m.left + 60 && x < m.right - 60 && y > m.top + 60 && y < m.bottom - 60);
  });
  let hit = '';
  for (let i = 0; i < 12 && !hit; i++) {
    const t = (i * Math.PI) / 6;
    await p.evaluate(
      ([x, y]) => {
        const o = { bubbles: true, clientX: x, clientY: y };
        document.querySelector('#mpbox').dispatchEvent(new MouseEvent('click', o));
      },
      [c[0] + 24 * Math.cos(t), c[1] + 24 * Math.sin(t)],
    );
    hit = await p.textContent('#mpi');
  }
  assert.match(hit, /KA \d{4}/);
  await p.context().close();
});

await check('peta: Ikuti KA menjaga KA di tengah, dan berhenti saat peta digeser', async () => {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const p = await fresh('07:20:00', undefined, { reducedMotion });
    await p.click('#mn [data-m="vp"]');
    await p.waitForSelector('.mt[data-l="B"]');
    await p.locator('.mt[data-l="B"]').first().dispatchEvent('click');
    const no = await p.getAttribute('.mt.sel', 'data-no');
    await p.click('#mif');
    assert.equal(await p.textContent('#mif'), 'Berhenti Mengikuti');
    // Jarak penanda KA dari tengah ruang di atas kartu rincian
    const off = async () => {
      await p.waitForTimeout(400); // animasi CSS memakai waktu nyata
      return p.evaluate((n) => {
        const r = (s) => document.querySelector(s).getBoundingClientRect();
        const [t, m, c] = [r(`.mt[data-no="${n}"]`), r('#mpbox'), r('#mpi')];
        const dx = t.x + t.width / 2 - m.x - m.width / 2;
        const dy = t.y + t.height / 2 - (m.y + c.y) / 2;
        return Math.hypot(dx, dy);
      }, no);
    };
    for (let i = 0; i < 3; i++) {
      await p.clock.runFor(20000);
      const d = await off();
      assert.ok(d < 25, `${reducedMotion}: KA ${no} ${d} px dari tengah`);
    }
    await p.click('#zo'); // perbesaran pilihan pengguna dipertahankan
    await p.waitForTimeout(400);
    await p.clock.runFor(8000);
    assert.ok((await off()) < 25, 'lepas setelah diperkecil');
    const b = await p.locator('#mpbox').boundingBox();
    await p.mouse.move(b.x + 40, b.y + 40);
    await p.mouse.down();
    await p.mouse.move(b.x + 120, b.y + 100, { steps: 5 });
    await p.mouse.up();
    assert.equal(await p.textContent('#mif'), 'Ikuti KA');
    await p.clock.runFor(5000);
    assert.ok((await off()) > 40, 'peta kembali sendiri');
    await p.context().close();
  }
});

await check('layar awal ringkas: tombol Lihat Jadwal terlihat tanpa menggulir', async () => {
  const p = await fresh('07:20:00', undefined, { viewport: { width: 375, height: 667 } });
  const go = await p.locator('#go').evaluate((e) => {
    e.style.position = 'static'; // letak aslinya, bukan letak menempel
    return e.getBoundingClientRect().bottom;
  });
  assert.ok(go <= (await p.locator('#mn').boundingBox()).y, 'tombol di ' + go);
  assert.equal(await p.isVisible('#g'), false);
  const warna = await p.locator('#go').evaluate((e) => {
    const c = getComputedStyle(e);
    return [c.backgroundColor, c.color];
  });
  assert.notEqual(warna[0], warna[1], 'tulisan tombol utama harus terbaca');
  await p.click('#go');
  await p.waitForSelector('#o > details.r');
  assert.equal(await p.isVisible('#g'), false, 'Bekasi-Manggarai hanya punya KA langsung');
  // Menu Bantuan: bagian dilipat, yang pertama terbuka
  await p.locator('#vc [data-go="vh"]').click();
  assert.equal(await p.locator('.bts').count(), 5);
  assert.equal(await p.locator('.bts[open]').count(), 1);
  await p.context().close();
});

// Ukuran layar (piksel CSS) yang benar-benar terlihat: ponsel kecil sampai laptop, tegak dan mendatar,
// termasuk iPhone 17 dengan bilah alamat Chrome (402 × 690).
const LAYAR = [
  [320, 568],
  [344, 882],
  [360, 640],
  [375, 667],
  [390, 664],
  [393, 852],
  [402, 690],
  [402, 874],
  [412, 915],
  [440, 956],
  [568, 320],
  [667, 375],
  [874, 402],
  [956, 440],
  [600, 960],
  [768, 1024],
  [1024, 768],
  [1024, 1366],
  [1280, 720],
  [1920, 1080],
];
const layar = async ([width, height]) => {
  const touch = width < 1100;
  const nama = `${width}x${height}`;
  const c = await browser.newContext({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
  });
  await fakeTiles(c);
  const p = await c.newPage();
  await p.clock.install({ time: at('07:20:00', '2026-12-28') }); // ada spanduk pengumuman
  await p.goto(server.url);
  await p.waitForSelector('main:not(.booting)');
  const lebar = async (di) =>
    assert.deepEqual(
      await p.evaluate(() => {
        const W = document.documentElement.clientWidth;
        const luar = [...document.querySelectorAll('button, summary, h2, h3, p, b, small, input')]
          .filter((e) => e.checkVisibility() && !e.closest('.sr, .hj, #mpf, .leaflet-container'))
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width && (r.right > W + 1 || r.left < -1);
          })
          .map((e) => (e.id || e.className || e.textContent).toString().slice(0, 30));
        return document.documentElement.scrollWidth > W ? ['halaman melebar', ...luar] : luar;
      }),
      [],
      `${nama} ${di}`,
    );
  // Judul, tombol tutup, kolom cari, dan daftar harus utuh di dalam bagian layar yang terlihat.
  const pemilih = (di, atas, tinggi) =>
    p.evaluate(
      ([di, atas, tinggi]) => {
        const kotak = (id) => document.getElementById(id).getBoundingClientRect();
        for (const id of ['pkt', 'pkx', 'pkq']) {
          const r = kotak(id);
          if (
            r.top < atas - 1 ||
            r.bottom > atas + tinggi + 1 ||
            r.left < 0 ||
            r.right > innerWidth + 1
          )
            throw new Error(`${di}: #${id} terpotong ${JSON.stringify(r)}`);
        }
        const d = kotak('pks');
        if (d.bottom > atas + tinggi + 1 || d.height < 90)
          throw new Error(`${di}: daftar terpotong ${JSON.stringify(d)}`);
        const s = document.getElementById('pks');
        s.scrollTop = 1e6;
        const akhir = [...document.querySelectorAll('#pkl li')].at(-1).getBoundingClientRect();
        if (akhir.bottom > d.bottom + 1)
          throw new Error(`${di}: stasiun terakhir tidak terjangkau`);
        s.scrollTop = 0;
      },
      [`${nama} ${di}`, atas, tinggi],
    );
  await lebar('awal');
  for (const btn of ['#a', '#b']) {
    await p.click(btn);
    // tunggu gerakan membuka selesai
    await p.evaluate(() =>
      Promise.all(
        document
          .getElementById('pkb')
          .getAnimations()
          .map((x) => x.finished),
      ),
    );
    await p.waitForTimeout(60);
    await lebar('pemilih');
    await pemilih('pemilih', 0, height);
    // di layar sentuh papan ketik tidak langsung menutupi daftar
    const fokus = await p.evaluate(() => document.activeElement.id);
    assert.equal(fokus, touch ? 'pkb' : 'pkq', nama);
    if (touch) {
      // papan ketik terbuka: iPhone mengecilkan dan menggeser bagian yang terlihat
      const lihat = Math.max(200, Math.round(height * 0.55));
      await p.focus('#pkq');
      const ubah = (h, y) =>
        p.evaluate(
          ([h, y]) => {
            Object.defineProperty(visualViewport, 'height', { value: h, configurable: true });
            Object.defineProperty(visualViewport, 'offsetTop', { value: y, configurable: true });
            visualViewport.dispatchEvent(new Event('resize'));
          },
          [h, y],
        );
      await ubah(lihat, 60);
      await pemilih('papan ketik', 60, lihat);
      // tertutup lagi, tetapi iOS masih melaporkan geseran lama
      await ubah(height, 60);
      await pemilih('papan ketik ditutup', 0, height);
    }
    await p.click('#pkx');
    assert.equal(await p.evaluate(() => scrollY), 0, nama);
  }
  await p.click('#go');
  await p.locator('#o details.r > summary').first().click();
  await lebar('hasil');
  for (const m of ['vs', 'vp', 'vl']) {
    const t = p.locator(`#mn [data-m="${m}"]`);
    if (!(await t.isVisible())) continue; // peta selalu tampil di layar lebar
    await t.click();
    await p.waitForTimeout(250);
    if (m == 'vl') await p.click('#lns details.lnc > summary');
    await lebar(m);
  }
  await p.click('#mn [data-m="vc"]');
  await p.click('#nban .nbn');
  await p.waitForTimeout(250);
  await lebar('pemberitahuan');
  await c.close();
};
await check('semua ukuran layar: pemilih stasiun utuh dan tidak ada yang terpotong', async () => {
  for (let i = 0; i < LAYAR.length; i += 5) await Promise.all(LAYAR.slice(i, i + 5).map(layar));
});

await check('muat ulang tetap di menu yang sama; Kembali tetap berurutan', async () => {
  const p = await fresh('07:20:00');
  await p.click('#mn [data-m="vs"]');
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
  assert.equal(await p.isVisible('#vs'), true);
  await p.goBack();
  assert.equal(await p.isVisible('#vc'), true);
  await p.context().close();
});

await check('pindah menu: sorotan bergeser dan isi berganti halus, tanpa sisa', async () => {
  const p = await fresh('07:20:00');
  const seen = await p.evaluate(() => {
    document.querySelector('#mn [data-m="vl"]').click();
    const q = (s) => document.querySelector(s);
    return [q('#vc').className, q('#vl').className, q('#vc').hidden, q('#vl').hidden];
  });
  assert.deepEqual(seen, ['keluar', 'masuk', true, false]);
  await p.waitForFunction(() => !document.querySelector('.masuk, .keluar'));
  assert.equal(await p.isVisible('#vc'), false);
  await p.waitForTimeout(400);
  const gap = await p.evaluate(() => {
    const m = document.querySelector('#mn');
    const b = m.querySelector('.on').getBoundingClientRect();
    const s = getComputedStyle(m, '::before');
    const x = m.getBoundingClientRect().left + 5 + new DOMMatrix(s.transform).m41;
    return Math.abs(x - b.left);
  });
  assert.ok(gap < 2, 'sorotan meleset ' + gap);
  // Diketuk beruntun: hanya menu terakhir yang tersisa
  await p.evaluate(() =>
    ['vs', 'vp', 'vc', 'vs'].forEach((m) => document.querySelector(`#mn [data-m="${m}"]`).click()),
  );
  await p.waitForFunction(() => !document.querySelector('.masuk, .keluar'));
  const open = await p.$$eval('main > section', (l) =>
    l.filter((e) => e.offsetWidth).map((e) => e.id),
  );
  assert.deepEqual(open, ['vs']);
  // "Kurangi gerakan" di setelan ponsel dihormati
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.click('#mn [data-m="vc"]');
  assert.equal(await p.locator('.masuk, .keluar').count(), 0);
  await p.context().close();
});

await check('ponsel mendatar: ruang isi cukup dan tombol tidak menempel', async () => {
  const p = await fresh('07:20:00', undefined, { viewport: { width: 740, height: 360 } });
  const r = await p.evaluate(() => {
    const q = (s) => document.querySelector(s).getBoundingClientRect();
    return {
      isi: innerHeight - q('.hd').bottom,
      samping: q('main').left + 16 - q('#mn').right, // menu di sisi kiri, tidak menutupi isi
      menu: [q('#mn').top, innerHeight - q('#mn').bottom],
      go: getComputedStyle(document.getElementById('go')).position,
    };
  });
  assert.ok(r.isi >= 300, 'ruang isi ' + r.isi);
  assert.ok(r.samping >= 8, 'jarak menu ' + r.samping);
  assert.ok(Math.min(...r.menu) >= 0, 'menu terpotong ' + r.menu);
  assert.equal(r.go, 'static');
  await p.context().close();
});

await check(
  'larut malam: menawarkan KA pertama pagi berikutnya, termasuk rute pindah KA',
  async () => {
    const p = await fresh('00:30:00', '2026-12-29');
    await p.goto(server.url + '#r=BKS-JAKK');
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    assert.match(
      await p.textContent('#s'),
      /KA terakhir sudah berangkat pukul 23\.47\. KA pertama Selasa, 29 Desember berangkat pukul 04\.25/,
    );
    assert.equal(
      await p.locator('.nila button').count(),
      1,
      'KA terakhir sudah tidak bisa dinaiki',
    );
    await p.click('.nila .go');
    assert.match(await p.locator('#o .kjt').first().textContent(), /04\.25/);
    assert.match(await p.textContent('#fsmt'), /Hari Ini, 29 Desember · 04\.25–05\.25/);
    assert.equal((await p.locator('#o .cd').allTextContents()).join(''), '', 'tanpa hitung mundur');
    await p.context().close();
  },
);

await check('tidak memutar lewat Pasar Senen; hitung mundur menyebut waktu berangkat', async () => {
  const p = await fresh('09:39:00');
  for (const r of ['CKR-THB', 'THB-CKR', 'BKS-SUD', 'MRI-KPB']) {
    await p.goto(server.url + '#r=' + r);
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    const t = await p.locator('#o > details.r').allTextContents();
    assert.ok(t.length >= 2 && !/Pasar Senen/.test(t.join()), r + ' ' + t.length);
    const jam = await p.locator('#o .cd').evaluateAll((e) => e.map((x) => +x.dataset.x));
    assert.deepEqual(
      jam,
      [...jam].sort((x, y) => x - y),
      r,
    );
    // Rute pindah KA yang lebih cepat ikut tampil di "Semua Rute"
    if (r == 'CKR-THB') {
      const c = p.locator('#o > details.r').first();
      assert.match(await c.textContent(), /09\.42[\s\S]*Bekasi[\s\S]*1 kali pindah/);
      // Tepat di bawah waktu berangkat, rata kiri dengannya
      const [jb, hm] = [
        await c.locator('.kjt').first().boundingBox(),
        await c.locator('.cdn').boundingBox(),
      ];
      assert.ok(Math.abs(jb.x - hm.x) < 2 && hm.y >= jb.y + jb.height - 2, 'letak hitung mundur');
      assert.match(await c.locator('.cdn').textContent(), /Berangkat 3 menit lagi$/);
    }
  }
  await p.context().close();
  // Kebalikannya: dari cabang Pasar Senen ke arah Bekasi tidak lewat Manggarai. Berganti-ganti rute
  // di halaman yang sama, supaya jaringan kedua aturan tidak tertukar.
  const s = await fresh('17:28:00');
  for (const [r, via] of [
    ['BKS-THB', 'Pasar Senen'],
    ['KMO-BKS', 'Manggarai'],
    ['PSE-CKR', 'Manggarai'],
    ['CKR-THB', 'Pasar Senen'],
  ]) {
    await s.evaluate((x) => (location.hash = '#r=' + x), r);
    await s.reload();
    await s.waitForSelector('#o > details.r');
    const t = (await s.locator('#o > details.r').allTextContents()).join();
    assert.ok(!t.includes(via), r + ' lewat ' + via);
    if (r == 'PSE-CKR') assert.match(t, /Kemayoran/);
  }
  await s.context().close();
  // Larut malam, sesudah pilihan lain habis, KA yang memutar ditampilkan beserta keterangannya.
  const m = await fresh('22:35:00');
  for (const [r, isi] of [
    ['KMO-BKS', /22\.48[\s\S]*23\.55[\s\S]*KA Terakhir/],
    ['KMO-CKR', /22\.48[\s\S]*00\.42[\s\S]*Kampung Bandan/],
    ['PSE-BKS', /22\.44[\s\S]*23\.55/],
  ]) {
    await m.evaluate((x) => (location.hash = '#r=' + x), r);
    await m.reload();
    await m.waitForSelector('#o > details.r');
    assert.equal(await m.locator('#o > details.r').count(), 1, r);
    const t = await m.textContent('#o > details.r > summary');
    assert.match(t, isi);
    assert.match(t, /Memutar lewat Manggarai: pilihan terakhir/);
  }
  await m.context().close();
  const k = await fresh('22:40:00');
  await k.goto(server.url + '#r=MRI-KPB');
  await k.reload();
  await k.waitForSelector('#o > details.r');
  assert.deepEqual(await k.locator('#o .lsw').allTextContents(), ['Memutar lewat Pasar Senen']);
  await k.clock.setFixedTime(at('23:10:00', '2026-12-28'));
  await k.reload();
  await k.waitForSelector('#o > details.r');
  const akhir = await k.textContent('#o > details.r > summary');
  assert.match(akhir, /23\.52[\s\S]*00\.35[\s\S]*Memutar lewat Pasar Senen: pilihan terakhir/);
  await k.context().close();
  // KA langsung dan rute pindah KA bercampur, urut jam berangkat
  const q = await fresh('13:57:00');
  await q.goto(server.url + '#r=CKR-THB');
  await q.reload();
  await q.waitForSelector('main:not(.booting)');
  assert.deepEqual(await q.locator('#o .kjt:first-child').allTextContents(), [
    'Berangkat 14.00',
    'Berangkat 14.28',
  ]);
  assert.equal(await q.locator('#o > details.r.j').count(), 1);
  await q.context().close();
});

await check('tanggal lain: KLB besok bisa dicari; papan dan peta tetap hari ini', async () => {
  const p = await fresh('17:10:00', '2026-12-28');
  await p.goto(server.url + '#r=DP-JAKK');
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
  await openForm(p);
  await p.click('#dyd > summary');
  await p.click('#dts [data-t="b"]');
  assert.equal(await p.isVisible('#t1'), true, 'beralih ke Pilih Jam');
  await p.fill('#t1', '23:20');
  await p.click('#go');
  assert.equal(await p.locator('#o .r[data-no^="D1/"]').count(), 2);
  assert.match(await p.textContent('#fsmt'), /Besok, 29 Desember · 23\.20–00\.20/);
  // Libur nasional dari kolom tanggal
  await openForm(p);
  await p.click('#dts [data-t="l"]');
  await p.fill('#dt', '2027-01-01');
  assert.match(await p.textContent('#dyl'), /Jumat, 1 Januari · Akhir Pekan\/Libur/);
  assert.match(await p.textContent('#dayn'), /libur nasional Tahun Baru 2027/);
  await p.click('#mn [data-m="vs"]');
  assert.match(await p.textContent('#pbd'), /\d+ menit lagi/);
  assert.equal(await p.getAttribute('#ps', 'data-c'), 'DP', 'mengikuti asal pencarian');
  await p.click('#pm [data-pm="L"]');
  assert.match(await p.textContent('#pn'), /Jumat, 1 Januari 2027/);
  assert.equal(await p.locator('#pp .tr.gone, #pp .tr.nxt').count(), 0);
  await p.click('#pnr');
  assert.match(await p.textContent('#pn'), /hari kerja/);
  assert.equal(await p.locator('#pp .tr.nxt').count(), 1);
  // "Sekarang" kembali ke hari ini
  await p.click('#mn [data-m="vc"]');
  await openForm(p);
  await p.click('#dts [data-t="b"]');
  await p.click('#tmk [data-k="n"]');
  assert.match(await p.textContent('#dyl'), /^Senin, 28 Desember/);
  await p.context().close();
});

await check('Per Stasiun: KA bisa dibuka dan tetap terbuka saat papan diperbarui', async () => {
  const p = await fresh('17:10:00', '2026-12-28');
  await p.click('#mn [data-m="vs"]');
  const row = p.locator('#pbd .fbr').nth(2);
  const no = await row.getAttribute('data-no');
  await row.locator('summary').click();
  await row.locator('ol.d').waitFor();
  assert.ok((await row.locator('ol.d li').count()) > 3);
  await p.clock.runFor(70_000);
  const same = p.locator(`#pbd .fbr[data-no="${no}"]`);
  assert.ok((await same.locator('ol.d li').count()) > 3);
  assert.equal(
    await p.evaluate(() => document.activeElement.closest('details')?.dataset.no),
    no,
    'fokus tidak hilang',
  );
  await same.locator('summary').click();
  assert.equal(await p.locator('#pbd .fbr[open]').count(), 0);
  await p.context().close();
});

await check(
  'pengumuman acara: jam KA per lin; satu baris yang meredup setelah dibaca',
  async () => {
    const p = await fresh('17:10:00', '2026-12-29');
    // Berapa pun jumlahnya, cukup satu baris: judul singkat digabung, jumlah yang baru di lencana.
    const row = p.locator('#nban .nbn');
    assert.equal(await row.count(), 1);
    assert.match(await row.locator('b').textContent(), /^Acara Malam, Tarif Khusus, /);
    assert.equal(await row.locator('i').textContent(), '3');
    assert.ok((await row.boundingBox()).height <= 48);
    await row.click();
    assert.match(
      await p.locator('#nls .nt.tm-tahunbaru .nwh').textContent(),
      /^31 Desember 2026 dan 1 Januari 2027$/,
    );
    assert.equal(await p.locator('#nls .ntl').count(), 4);
    assert.equal(await p.locator('#nls .ntj b').count(), 13);
    assert.match(await p.textContent('#nls .nwh'), /Malam 26, 27, dan 29 Desember 2026/);
    assert.match(await p.textContent('#nls .ntl'), /Depok → Jakarta Kota23\.2723\.50/);
    assert.equal(await p.locator('#nls .ntu li').count(), 3);
    await p.click('#mn [data-m="vc"]');
    assert.equal(await p.locator('#nban .nbn.lama').count(), 1);
    assert.equal(await row.locator('i').count(), 0, 'lencana hilang setelah dibaca');
    await p.context().close();
  },
);

await check('Lin Merak: pindah di Rangkasbitung, dan keretanya bergerak di peta', async () => {
  const p = await fresh('05:30:00', '2026-12-28');
  await p.goto(server.url + '#r=BKS-MER');
  await p.waitForSelector('#o details.r');
  const o = await p.textContent('#o');
  assert.match(o, /Tanah Abang.*Rangkasbitung.*12\.15/);
  await p.locator('#o details.r > summary').first().click();
  assert.match(await p.textContent('#o'), /Pindah KA di Rangkasbitung/);
  await p.clock.setFixedTime(at('07:10:30', '2026-12-28'));
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  await p.locator('#mpf [data-l="L"]').click();
  await p.waitForTimeout(600);
  const m = p.locator('.mt[data-no="358"]');
  const a = await m.boundingBox();
  const box = await p.locator('#mpbox').boundingBox();
  assert.ok(a.x > box.x && a.x < box.x + box.width, 'peta tidak bergeser ke Lin Merak');
  await p.clock.setFixedTime(at('07:16:30', '2026-12-28'));
  await p.waitForTimeout(100);
  await p.clock.runFor(2000);
  await p.waitForTimeout(400);
  const b = await m.boundingBox();
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 3, 'kereta Lin Merak tidak bergerak');
  await p.context().close();
});

await check('Lin Walahar: pindah di Cikarang, KA Jatiluhur, dan kereta di peta', async () => {
  const p = await fresh('05:00:00', '2026-12-28');
  await p.goto(server.url + '#r=BKS-PWK');
  await p.waitForSelector('#o details.r');
  await p.locator('#o details.r > summary').first().click();
  assert.match(await p.textContent('#o'), /Pindah KA di Cikarang/);
  await p.clock.setFixedTime(at('15:10:00', '2026-12-28'));
  await p.goto(server.url + '#r=CKR-CKP');
  await p.reload();
  await p.waitForSelector('#o details.r[data-no="382"]');
  assert.match(await p.textContent('#o details.r[data-no="382"]'), /Commuter Line Jatiluhur/);
  await p.clock.setFixedTime(at('15:55:00', '2026-12-28'));
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  await p.locator('#mpf [data-l="W"]').click();
  await p.waitForTimeout(600);
  const m = await p.locator('.mt[data-no="382"]').boundingBox();
  const box = await p.locator('#mpbox').boundingBox();
  assert.ok(m.x > box.x && m.x < box.x + box.width, 'peta tidak bergeser ke Lin Walahar');
  await p.context().close();
});

await check(
  'tunggu lama: kartu menyebut berangkat paling lambat dan bisa langsung dibuka',
  async () => {
    const p = await fresh('12:59:00', '2026-12-28');
    await p.goto(server.url + '#r=BKS-PWK');
    await p.waitForSelector('#o details.j');
    assert.ok((await p.locator('#o details.j').count()) > 1);
    assert.equal(await p.locator('#o .sar', { hasText: '18.20' }).count(), 1, 'cukup sekali');
    assert.match(await p.innerText('#o .sar'), /18\.20 \(KA terakhir\)/);
    assert.equal(await p.locator('#o details.j .hidn').count(), 0);
    assert.doesNotMatch(await p.textContent('#o'), /tersingkat/);
    await p.click('#o .sar');
    await p.locator('#o details.j .kjt', { hasText: '18.20' }).first().waitFor();
    assert.doesNotMatch(await p.locator('#o details.j').first().textContent(), /Bisa berangkat/);
    await p.context().close();
  },
);

await check(
  'Lin Bandara: ditemukan dengan sebutan umum, ditawarkan untuk bandara atau bila satu-satunya KA langsung',
  async () => {
    const p = await fresh('13:30:00', '2026-12-28');
    await p.click('#b');
    await p.fill('#pkq', 'soetta');
    await p.locator('#pkl [data-c="BST"]').click();
    await p.click('#go');
    await p.waitForSelector('#o details.r');
    assert.match(await p.textContent('#s'), /Tidak ada KA langsung/);
    assert.doesNotMatch(await p.textContent('body'), /Rp ?\d|[Pp]erkiraan tarif/);
    await p.goto(server.url + '#r=MRI-DU');
    await p.waitForSelector('#o details.r');
    assert.doesNotMatch(await p.textContent('#o'), /KA 8\d\d\/8\d\d/);
    // Sudirman Baru-Bogor: KA Bandara satu-satunya yang langsung, tampil bersama rute KRL
    await p.clock.setFixedTime(at('18:34:00', '2026-12-28'));
    await p.goto(server.url + '#r=SUDB-BOO');
    await p.reload();
    await p.waitForSelector('#o > details.r');
    const ka = p.locator('#o > details.r', { hasText: 'KA 899/900' });
    assert.match(await ka.textContent(), /18\.38[\s\S]*19\.46[\s\S]*Memakai tiket KA Bandara/);
    assert.ok((await p.locator('#o > details.j').count()) > 1, 'rute KRL tetap tampil');
    assert.equal(await p.locator('#o .kb', { hasText: 'KA Terakhir' }).count(), 0);
    await p.click('#g [data-v="1"]');
    assert.equal(await p.locator('#o > details.r').count(), 1);
    // Pindah ke rute tanpa pilihan: saringan hilang dan kembali ke semua rute
    for (const x of ['BKS-BOO', 'MRI-BOO']) {
      await p.goto(server.url + '#r=' + x);
      await p.reload();
      await p.waitForSelector('#o > details.r');
      assert.equal(await p.isVisible('#g'), false, x);
    }
    await p.context().close();
  },
);

await check('layar awal: KA berikutnya tampil tanpa menekan Lihat Jadwal', async () => {
  const p = await fresh('17:40:00', '2026-12-28');
  const aw = p.locator('#aw .r');
  assert.equal(await aw.count(), 3);
  assert.match(await aw.first().textContent(), /17\.47.*18\.16.*Berangkat 7 menit lagi.*KA 5575/);
  // Mengikuti pilihan stasiun, dan hilang bila waktunya bukan sekarang
  await p.click('#b');
  await p.locator('#pkl [data-c="JAKK"]').click();
  assert.match(await aw.first().textContent(), /18\.44.*Manggarai.*Tunggu 5 menit/);
  await p.click('#tmk [data-k="d"]');
  assert.equal(await p.isVisible('#aw'), false);
  await p.click('#tmk [data-k="n"]');
  // Ketuk: semua hasil, dengan KA pertama yang sama
  await aw.first().click();
  assert.equal(await p.isVisible('#aw'), false);
  assert.match(await p.locator('#o > details.r').first().textContent(), /17\.47.*18\.44/);
  await p.click('#fsm');
  assert.equal(await p.isVisible('#aw'), false, 'hasil sudah tampil di bawah formulir');
  await p.context().close();
  // Sama dengan hasil pencarian untuk rute memutar, KA Bandara, dan larut malam; kosong bila tidak ada
  for (const [t, a, b, n] of [
    ['18:34:00', 'SUDB', 'BOO', 3],
    ['09:39:00', 'CKR', 'THB', 2],
    ['23:10:00', 'MRI', 'KPB', 1],
    ['01:30:00', 'BKS', 'MRI', 0],
  ]) {
    const q = await fresh(t, '2026-12-28');
    await q.evaluate((r) => localStorage.setItem('jkrl_last', JSON.stringify(r)), { a, b });
    await q.reload();
    await q.waitForSelector('main:not(.booting)');
    const awal = await q.locator('#aw .kjt').allTextContents();
    assert.equal(awal.length, n * 2, a + b);
    if (!n) {
      assert.match(await q.textContent('#aw'), /KA pertama Senin, 28 Desember .* 04\.25/);
      await q.locator('#aw button', { hasText: 'KA Pertama 04.25' }).click();
      assert.match(await q.textContent('#fsmt'), /Hari Ini, 28 Desember · 04\.25–05\.25/);
      assert.match(await q.locator('#o .kjt').first().textContent(), /04\.25/);
    } else {
      await q.click('#go');
      const hasil = await q.locator('#o > .r:not(.hid) .kjt').allTextContents();
      assert.deepEqual(awal, hasil.slice(0, n * 2), a + b);
    }
    await q.context().close();
  }
});

await check('stasiun terdekat, dan kembali ke semua lin dari saringan', async () => {
  const lokasi = { latitude: -6.195, longitude: 106.823 };
  const p = await fresh('07:20:00', undefined, {
    permissions: ['geolocation'],
    geolocation: lokasi,
  });
  await p.click('#a');
  assert.equal(await p.locator('#pkf button').count(), 8);
  await p.click('#pkf [data-f="T"]');
  assert.equal(await p.locator('#pkl li[data-c]').count(), 11);
  await p.click('#pku');
  assert.ok((await p.locator('#pkl li[data-c]').count()) > 80);
  assert.equal(await p.isVisible('#pku'), false);
  await p.click('#pkn');
  const dekat = p.locator('#pkl li[data-c]').first();
  await p.locator('#pkl .gh', { hasText: 'Stasiun Terdekat' }).waitFor();
  assert.match(await dekat.textContent(), /Sudirman.* · 800 m/);
  await dekat.click();
  assert.match(await p.getAttribute('#a', 'data-c'), /^SUDB?$/);
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  await p.click('#mpf [data-l="T"]');
  await p.click('#mpa');
  assert.equal(await p.isVisible('#mpa'), false);
  assert.doesNotMatch(await p.textContent('#mpc'), / di Lin/);
  await p.context().close();
  const q = await fresh('07:20:00');
  await q.click('#a');
  await q.click('#pkn');
  await q.locator('#pkm', { hasText: 'Izin lokasi ditolak' }).waitFor();
  await q.context().close();
});

await check('dini hari: waktu pagi berarti hari ini, bukan hari operasi semalam', async () => {
  const cari = async (tgl, k, jamnya) => {
    const p = await fresh('00:30:00', tgl);
    await p.evaluate(() => localStorage.setItem('jkrl_last', '{"a":"BOO","b":"JAKK"}'));
    await p.reload();
    await p.waitForSelector('main:not(.booting)');
    await p.click(`#tmk [data-k="${k}"]`);
    await p.fill(k == 'a' ? '#t3' : '#t1', jamnya);
    await p.click('#go');
    await p.waitForSelector('#o > .r');
    return p;
  };
  // Minggu malam ke Senin: jadwal hari kerja, termasuk KA yang tidak ada pada hari Minggu
  const p = await cari('2026-12-28', 'd', '06:00');
  assert.match(await p.textContent('#fsmt'), /Hari Ini, 28 Desember · 06\.00–07\.00/);
  assert.match(await p.textContent('#o'), /06\.11/);
  // Waktu diubah kembali ke sesudah tengah malam: hari operasi semalam
  await p.click('#fsm');
  assert.match(await p.textContent('#dyl'), /Senin, 28 Desember · Hari Kerja/);
  await p.fill('#t1', '00:40');
  assert.match(await p.textContent('#dyl'), /Minggu, 27 Desember · Akhir Pekan/);
  // "Malam Ini" bersama waktu pagi tidak masuk akal: kembali ke Sekarang
  await p.fill('#t1', '06:00');
  await p.click('#dyd > summary');
  await p.click('#dts [data-t="h"]');
  assert.equal(await p.getAttribute('#tmk [data-k="n"]', 'aria-pressed'), 'true');
  assert.match(await p.textContent('#dyl'), /Minggu, 27 Desember/);
  await p.context().close();
  // Jumat malam ke Sabtu: KA hari kerja tidak ditawarkan
  const q = await cari('2026-12-19', 'd', '06:00');
  assert.match(await q.textContent('#fsmt'), /Hari Ini, 19 Desember/);
  assert.doesNotMatch(await q.textContent('#o'), /06\.11/);
  await q.context().close();
  const r = await cari('2026-12-28', 'a', '07:30');
  assert.match(await r.textContent('#fsmt'), /Hari Ini, 28 Desember · Tiba paling lambat/);
  await r.context().close();
});

await check('waktu yang sudah lewat: ditandai, dan besok bisa dibuka sekali ketuk', async () => {
  const p = await fresh('17:40:00', '2026-12-28');
  await jam(p);
  await p.fill('#t1', '06:00');
  await p.click('#go');
  assert.match(await p.textContent('#fsmt'), /Hari Ini, 28 Desember · 06\.00–07\.00/);
  assert.equal(await p.locator('#o .r:not(.gone)').count(), 0);
  await p.click('#basb');
  assert.match(await p.textContent('#fsmt'), /Besok, 29 Desember · 06\.00–07\.00/);
  assert.equal(await p.locator('#o .r.gone').count(), 0);
  assert.equal(await p.isHidden('#bas'), true);
  await p.context().close();
});

await check('saringan Langsung/Pindah KA hanya bila keduanya ada pada waktu itu', async () => {
  const p = await fresh('20:40:00', '2026-12-28');
  await p.goto(server.url + '#r=BKS-JAKK');
  await p.reload();
  await p.waitForSelector('#o > .r');
  assert.equal(await p.isVisible('#g'), true);
  for (const v of ['1', '2']) {
    await p.click(`#g [data-v="${v}"]`);
    assert.ok(await p.locator('#o > .r').count(), 'tab ' + v + ' tidak boleh kosong');
  }
  await p.context().close();
});

await check('nama lin bisa ditampilkan; kode lin terbaca; menu tidak berubah tinggi', async () => {
  const p = await fresh('07:20:00', undefined, { viewport: { width: 320, height: 568 } });
  // Ikon lin tidak menimpa tulisan "Tujuan"
  const [t, i] = await p.evaluate(() =>
    ['#b small', '#b .ics'].map((s) => {
      const g = document.createRange();
      g.selectNodeContents(document.querySelector(s));
      return g.getBoundingClientRect().toJSON();
    }),
  );
  assert.ok(i.left >= t.right || i.top >= t.bottom, 'ikon menimpa label');
  await p.click('#a');
  assert.equal(await p.locator('#pkf .nl:visible').count(), 0);
  await p.click('#pkd');
  assert.equal(await p.locator('#pkf .nl:visible').count(), 8);
  const f = await p.locator('#pkf').boundingBox();
  assert.ok(f.y >= (await p.locator('#pkq').boundingBox()).y + 40, 'baris lin tetap terlihat');
  await p.click('#pkf [data-f="L"]');
  assert.equal(await p.locator('#pkf .nl:visible').count(), 0);
  await p.click('#pkx');
  await p.click('#mn [data-m="vp"]');
  await p.waitForSelector('.mt');
  await p.click('#mpn');
  assert.match(await p.locator('#mpf [data-l="W"]').innerText(), /LW\s*Walahar/);
  const kecil = await p.evaluate(() =>
    [...document.querySelectorAll('.ic, #mn span')]
      .filter((e) => e.checkVisibility() && parseFloat(getComputedStyle(e).fontSize) < 12)
      .map((e) => e.textContent),
  );
  assert.deepEqual(kecil, []);
  await p.context().close();
  const w = await fresh('07:20:00', undefined, { viewport: { width: 1366, height: 768 } });
  for (const m of ['vs', 'vl', 'vc']) {
    await w.click(`#mn [data-m="${m}"]`);
    const h = await w
      .locator('#mn button:visible')
      .evaluateAll((l) => l.map((e) => Math.round(e.offsetHeight)));
    assert.equal(new Set(h).size, 1, m + ' ' + h);
  }
  await w.context().close();
});

await check('KA terakhir untuk rute ini disebut di bawah hasil dan bisa dibuka', async () => {
  const p = await fresh('17:40:00', '2026-12-28');
  await p.click('#go');
  assert.match(
    await p.innerText('.akhir'),
    /^KA terakhir berangkat pukul 00\.17, tiba pukul 00\.45$/,
  );
  await p.click('.akhir');
  assert.match(await p.textContent('#fsmt'), /00\.17–01\.17/);
  assert.match(await p.textContent('#o .kb'), /^KA Terakhir$/);
  assert.equal(await p.locator('.akhir').count(), 0, 'sudah ada di daftar');
  // KA langsung terakhir, sedangkan dengan pindah KA masih bisa berangkat lebih malam
  await p.goto(server.url + '#r=PI-MRI');
  await p.reload();
  await p.waitForSelector('#o > .r');
  await openForm(p);
  await jam(p);
  await p.fill('#t1', '20:40');
  await p.click('#go');
  assert.match(await p.innerText('.akhir'), /^KA terakhir \(pindah KA\) berangkat pukul 22\.46/);
  assert.match(await p.textContent('#o .kb.lo'), /^Langsung Terakhir$/);
  await p.click('#g [data-v="1"]');
  assert.equal(await p.locator('.akhir').count(), 0);
  await p.context().close();
});

await check('layar awal menandai KA terakhir', async () => {
  const p = await fresh('23:38:00', '2026-12-28');
  assert.match(await p.innerText('#aw .r'), /00\.17[\s\S]*KA Terakhir/);
  await p.context().close();
  const q = await fresh('17:40:00', '2026-12-28');
  assert.equal(await q.locator('#aw .kb').count(), 0);
  await q.context().close();
});

await check('Per Stasiun: stasiun yang tampil bisa langsung menjadi asal pencarian', async () => {
  const p = await fresh('07:20:00', '2026-12-28');
  await p.click('#mn [data-m="vs"]');
  await p.click('#ps');
  await p.click('#pkl li[data-c="DP"]');
  await p.click('#dari');
  assert.equal(await p.textContent('#pkt'), 'Stasiun Tujuan');
  await p.click('#pkl li[data-c="TNG"]');
  assert.equal(await p.textContent('#a b'), 'Depok');
  assert.equal(await p.textContent('#b b'), 'Tangerang');
  assert.ok(await p.locator('#aw .r').count());
  await p.context().close();
});

await check(
  'tanggal di luar batas ditolak dengan alasan; tombol tidak menutupi kolomnya',
  async () => {
    const p = await fresh('17:40:00', '2026-12-28');
    await p.click('#tmk [data-k="d"]');
    await p.click('#dyd summary');
    await p.click('#dts [data-t="l"]');
    const pilih = (v) =>
      p.evaluate((x) => {
        const d = document.getElementById('dt');
        d.focus();
        d.value = x;
        d.dispatchEvent(new Event('change'));
        d.blur();
      }, v);
    await pilih('2026-12-03');
    assert.match(
      await p.textContent('#dte'),
      /^Tanggal 3 Desember 2026 sudah lewat\. .*Senin, 28 Desember 2026\.$/,
    );
    assert.equal(await p.inputValue('#dt'), '2026-12-28');
    const [pesan, menu] = [
      await p.locator('#dte').boundingBox(),
      await p.locator('#mn').boundingBox(),
    ];
    assert.ok(pesan.y + pesan.height <= menu.y, 'pesan tertutup menu bawah');
    await pilih('2028-01-03');
    assert.match(await p.textContent('#dte'), /paling jauh .* 31 Desember 2027\./);
    await pilih('2026-12-31');
    assert.equal(await p.textContent('#dte'), '');
    assert.match(await p.textContent('#dyl'), /Kamis, 31 Desember/);
    const [d, g] = [await p.locator('#dt').boundingBox(), await p.locator('#go').boundingBox()];
    assert.ok(g.y >= d.y + d.height, 'tombol menutupi kolom tanggal');
    await p.context().close();
  },
);

await check(
  'dini hari: Jadwal Seharian, Daftar Lin, dan Peta memakai hari yang akan dimulai',
  async () => {
    const p = await fresh('01:40:00', '2026-12-28'); // Senin dini hari, hari operasinya masih Minggu
    await p.click('#mn [data-m="vs"]');
    assert.match(
      await p.locator('.fbs').first().textContent(),
      /lagi malam ini\. KA pertama Senin, 28 Desember, pukul 04\.\d\d\./,
    );
    await p.click('#pm [data-pm="L"]');
    assert.match(await p.textContent('#pn'), /^\d+ KA · Senin, 28 Desember 2026\.\s*$/);
    assert.equal(await p.locator('#pp .gone').count(), 0);
    await p.click('#mn [data-m="vl"]');
    const on = () => p.textContent('#lday .on');
    const sum = () => p.locator('.lsum').first().textContent();
    assert.equal(await on(), 'Hari Kerja');
    const kerja = await sum();
    await p.click('#lday [data-d="L"]');
    assert.equal(await on(), 'Sabtu, Minggu, dan Libur');
    assert.notEqual(await sum(), kerja);
    await p.click('#lday [data-d="K"]');
    assert.equal(await sum(), kerja);
    await p.clock.fastForward('00:50:00'); // sesudah KLB konser selesai
    await p.click('#mn [data-m="vp"]');
    await p.waitForFunction(() => /Tidak ada/.test(document.getElementById('mpc').textContent));
    assert.match(
      await p.textContent('#mpc'),
      /Tidak ada KA berjalan\. KA berikutnya pukul 03\.45$/,
    );
    await p.context().close();
  },
);

await check(
  'sinyal lemah: ada pemberitahuan, dan pemuatan tetap selesai bila datanya tiba',
  async () => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await fakeTiles(c);
    let lepas;
    const tunggu = new Promise((ok) => (lepas = ok));
    await c.route('**/data/version.json', async (r) => (await tunggu, r.continue()));
    const p = await c.newPage();
    await p.clock.install({ time: at('07:20:00') });
    await p.goto(server.url);
    await p.waitForFunction(() => window.vaq); // skrip aplikasi sudah berjalan
    assert.match(await p.textContent('#boot'), /Memuat jadwal/);
    await p.clock.runFor(9000);
    assert.match(await p.textContent('#boot'), /Koneksi lambat.*Coba Lagi/);
    lepas();
    await p.waitForSelector('main:not(.booting)');
    assert.equal(await p.locator('#boot').count(), 0);
    await c.close();
  },
);

await check('fokus: pindah ke judul Bantuan, lalu kembali ke tombolnya', async () => {
  const p = await fresh('07:20:00', '2026-12-28');
  const f = () => p.evaluate(() => document.activeElement.textContent.trim());
  await p.focus('#vc [data-go="vh"]');
  await p.keyboard.press('Enter');
  assert.equal(await f(), 'Arti Istilah dan Bantuan');
  assert.equal(await p.evaluate(() => document.activeElement.tagName), 'H2');
  await p.click('#vh [data-back]');
  await p.waitForSelector('#vc:not([hidden])');
  assert.equal(await p.evaluate(() => document.activeElement.dataset.go), 'vh');
  await p.context().close();
});

await check(
  'peta: stasiun dan KA masing-masing satu pemberhentian Tab, panah untuk berpindah',
  async () => {
    const p = await fresh('17:40:00', '2026-12-28');
    await p.click('#mn [data-m="vp"]');
    await p.waitForSelector('.mt');
    const tab = () =>
      p
        .locator('.ms[tabindex="0"], .mt[tabindex="0"]')
        .evaluateAll((l) => l.map((e) => e.className));
    assert.equal((await tab()).length, 2);
    const nama = () => p.evaluate(() => document.activeElement.getAttribute('aria-label'));
    await p.focus('.ms[tabindex="0"]');
    assert.equal(await nama(), 'Stasiun Manggarai');
    await p.keyboard.press('ArrowDown');
    assert.equal(await nama(), 'Stasiun Tebet');
    assert.equal((await tab()).length, 2);
    await p.context().close();
  },
);

await check(
  'tablet: judul sejajar dengan kartu; laptop: jam di Daftar Lin tidak terpotong',
  async () => {
    const p = await fresh('07:20:00', '2026-12-28', { viewport: { width: 768, height: 900 } });
    const x = (s) => p.locator(s).evaluate((e) => e.getBoundingClientRect().x);
    assert.equal(await x('.hi'), await x('.f.route'));
    await p.setViewportSize({ width: 1366, height: 768 });
    await p.click('#mn [data-m="vl"]');
    await p.click('.lnc[data-l="B"] > summary');
    const potong = await p
      .locator('.hw4 small:visible')
      .evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
    assert.deepEqual(potong, []);
    await p.context().close();
  },
);

await check(
  'rute jauh: ke JIS dengan 4 KA, dan Tiba Sebelum untuk perjalanan lebih dari 3 jam',
  async () => {
    const p = await fresh('17:40:00', '2026-12-30', { hash: '#r=BOI-JIS' });
    await p.waitForSelector('#o .r, #o .nila');
    assert.ok((await p.locator('#o .r').count()) || (await p.locator('#o .nila button').count()));
    assert.match(await p.innerText('#o'), /pukul \d\d\.\d\d|\d\d\.\d\d/);
    await p.context().close();
    const q = await fresh('04:30:00', '2026-12-30', { hash: '#r=RK-NMO' });
    await openForm(q);
    await q.click('#tmk [data-k="a"]');
    await q.fill('#t3', '10:00');
    await q.click('#go');
    await q.waitForSelector('#o .r');
    assert.match(await q.textContent('#o .r .kj'), /05\.34[\s\S]*08\.53/);
    await q.context().close();
  },
);

await check(
  'waktu dikosongkan atau di-reset: kembali ke waktu sekarang, bukan pukul 00.00',
  async () => {
    const p = await fresh('17:40:00', '2026-12-30');
    await jam(p);
    await p.fill('#t1', '08:00');
    assert.equal(await p.evaluate(() => document.getElementById('t1').defaultValue), '17:40');
    await p.fill('#t1', '');
    await p.click('#go');
    assert.match(await p.innerText('#fsm'), /17\.40–18\.40/);
    await openForm(p);
    await p.click('#tmk [data-k="a"]');
    await p.fill('#t3', '');
    await p.click('#go');
    assert.match(await p.innerText('#fsm'), /Tiba paling lambat pukul 19\.45/);
    await p.context().close();
  },
);

await check('dini hari: KA terakhir dari hasil pagi ini tetap pada tanggal yang sama', async () => {
  const p = await fresh('01:00:00', '2026-12-30');
  await jam(p);
  await p.fill('#t1', '05:00');
  await p.click('#go');
  await p.click('#o .akhir');
  assert.match(await p.innerText('#fsm'), /Hari Ini, 30 Desember · 00\.17–01\.17/);
  assert.doesNotMatch(await p.innerText('#o'), /Sudah berangkat/);
  await p.context().close();
});

await check('jenis hari di Daftar Lin tidak mengubah pencarian, papan, dan peta', async () => {
  const p = await fresh('17:40:00', '2027-01-02'); // Sabtu
  const papan = async () => {
    await p.click('#mn [data-m="vs"]');
    return p.locator('#pbd .fbr .ti').allTextContents();
  };
  const awal = await papan();
  await p.click('#mn [data-m="vl"]');
  await p.click('#lday [data-d="K"]');
  assert.equal(await p.textContent('#lday .on'), 'Hari Kerja');
  assert.deepEqual(await papan(), awal);
  await p.click('#mn [data-m="vc"]');
  assert.equal(await p.getAttribute('#day [data-d="L"]', 'aria-pressed'), 'true');
  assert.equal(await p.locator('#aw .r').count(), 3);
  // Jenis hari yang diganti di Cari Jadwal pun tidak mengubah papan, yang selalu tentang saat ini.
  await p.click('#dyd summary');
  await p.click('#day [data-d="K"]');
  assert.deepEqual(await papan(), awal);
  await p.context().close();
});

await check(
  'browser terlalu lama: ada penjelasan, tidak berhenti di "Memuat jadwal…"',
  async () => {
    const c = await browser.newContext({ serviceWorkers: 'block' });
    await c.addInitScript('delete Array.prototype.flatMap');
    const p = await c.newPage();
    await p.goto(server.url);
    await p.waitForSelector('#bootRetry');
    assert.match(await p.textContent('#boot'), /perbarui browser/);
    await c.close();
  },
);

// Cari Bekasi-Bogor pukul 17.00, buka kartu pertama (KA 17.02, pindah di Manggarai).
const jalan = async (opt) => {
  const p = await fresh('17:00:00', '2026-12-08', { hash: '#r=BKS-BOO', ...opt });
  await p.waitForSelector('#o .r');
  await p.locator('#o .r summary').first().click();
  return p;
};
const maju = async (p, m) => {
  await p.clock.fastForward(m * 60000);
  await p.clock.runFor(5000);
};

await check('Mode Perjalanan: posisi KA langsung tampil saat halamannya dibuka', async () => {
  const p = await jalan();
  await maju(p, 5);
  await p.locator('#o .r .jm').first().click();
  assert.ok((await p.locator('#jd .trn, #jd .sgm, #jd .fill').count()) > 0);
  await p.context().close();
});

await check(
  'Mode Perjalanan: naik, bersiap turun, pindah, tiba, dan bertahan saat dimuat ulang',
  async () => {
    const p = await jalan();
    assert.match(
      await p.textContent('p.jt'),
      /^Jika tertinggal, naik KA \S+ pukul 17\.46, tiba di Bogor pukul \d\d\.\d\d\.$/,
    );
    await p.click('.jm');
    await p.waitForSelector('#vj:not([hidden])');
    const judul = () => p.textContent('#jt');
    assert.match(await judul(), /^Naik ke KA \S+ di Bekasi$/);
    await maju(p, 9);
    assert.match(await judul(), /^Turun di Manggarai, \d stasiun lagi$/);
    assert.equal(await p.isVisible('#jw button'), false);
    await maju(p, 23);
    assert.equal(await judul(), 'Bersiap turun di Manggarai');
    assert.match(await p.textContent('#js'), /Lalu pindah ke Lin Bogor/);
    await p.reload();
    await p.waitForSelector('#vj:not([hidden])');
    assert.equal(await judul(), 'Bersiap turun di Manggarai');
    await maju(p, 3);
    assert.match(await judul(), /^Pindah ke KA \S+ di Manggarai$/);
    await maju(p, 63);
    assert.equal(await judul(), 'Bersiap turun di Bogor');
    await maju(p, 4);
    assert.equal(await judul(), 'Anda sudah tiba di Bogor');
    await p.click('#je');
    await p.waitForSelector('#vc:not([hidden])');
    assert.equal(await p.isVisible('#jb'), false);
    await p.context().close();
  },
);

await check(
  'Mode Perjalanan: KA terlambat, sambungan tidak terkejar, dan KA pengganti dipakai',
  async () => {
    const p = await jalan();
    await p.click('.jm');
    await p.waitForSelector('#vj:not([hidden])');
    for (let i = 0; i < 6; i++) await p.click('#jl [data-n="1"]');
    assert.match(await p.locator('#jd ol').first().textContent(), /^17\.08Bekasi/);
    assert.match(
      await p.textContent('#jw'),
      /Karena terlambat, KA \S+ pukul 17\.38 di Manggarai tidak terkejar/,
    );
    await p.click('#jw button');
    assert.equal(await p.textContent('#jn'), '6 menit', 'keterlambatan KA pertama tetap');
    assert.doesNotMatch(await p.textContent('#jw'), /terkejar/);
    assert.match(await p.locator('#jd ol').nth(1).textContent(), /^17\.46Manggarai/);
    // Baris di Cari Jadwal membuka halamannya kembali
    await p.click('#jc');
    await p.click('#jb');
    assert.equal(await p.isVisible('#vj'), true);
    await p.context().close();
  },
);

await check(
  'Mode Perjalanan: tidak ada untuk jenis hari lain, dan gagal diunduh tidak merusak kartu',
  async () => {
    const p = await fresh('17:00:00', '2026-12-08', { hash: '#r=BKS-BOO' });
    await p.waitForSelector('#o .r');
    await openForm(p);
    await p.click('#dyd summary');
    await p.click('#day [data-d="L"]');
    await p.locator('#o .r summary').first().click();
    await p.waitForSelector('p.jt');
    assert.equal(await p.locator('.jm').count(), 0);
    await p.context().close();
    const q = await fresh('17:00:00', '2026-12-08');
    await q.route('**/assets/jalan.*', (r) => r.abort());
    await q.reload();
    await q.waitForSelector('main:not(.booting)');
    assert.ok((await q.locator('#aw .r').count()) > 0);
    await q.click('#go');
    await q.locator('#o .r summary').first().click();
    await q.waitForTimeout(200);
    assert.ok(await q.isVisible('#o .r[open] ol'));
    assert.equal(await q.locator('.jm').count(), 0);
    await q.context().close();
  },
);

await check('rute favorit: KA berikutnya tampil dan berganti setelah berangkat', async () => {
  const p = await fresh('17:00:00', '2026-12-08');
  await p.click('#go');
  await p.click('#fav');
  await p.reload();
  await p.click('#fsm'); // hasil dipulihkan, jadi formulirnya menciut
  await p.waitForSelector('#favl small');
  const isi = () => p.textContent('#favl small');
  const awal = await isi();
  assert.match(awal, /^17\.\d\d–17\.\d\d · Berangkat (\d+ menit lagi|sekarang)$/);
  await maju(p, 15);
  await p.clock.runFor(20000);
  assert.notEqual((await isi()).slice(0, 5), awal.slice(0, 5));
  await p.context().close();
  const q = await fresh('02:00:00', '2026-12-09');
  await q.evaluate(
    () => (localStorage.jkrl_rute = '[{"a":"MRI","b":"BKS"},{"a":"BKS","b":"MRI"}]'),
  );
  await q.reload();
  await q.waitForSelector('#favl small');
  assert.match(
    await q.locator('#favl small').first().textContent(),
    /^KA pertama Rabu, 9 Desember: \d\d\.\d\d$/,
  );
  // Rute yang sedang dipilih tidak ditulis dua kali
  assert.equal(await q.locator('#favl small').last().textContent(), 'Lihat KA Berikutnya di bawah');
  await q.context().close();
});

await check('jalur: kartu dan papan membedakan via Manggarai dan via Pasar Senen', async () => {
  const p = await fresh('09:18:00', '2026-12-08', { hash: '#r=BKS-AK' });
  await p.waitForSelector('#o .r');
  const n = await p.locator('#o .r').count();
  assert.equal(await p.locator('#o .r .via').count(), n, 'setiap kartu diberi jalur');
  const warna = (c) =>
    p
      .locator(`#o .via.${c}`)
      .first()
      .evaluate((e) => getComputedStyle(e).backgroundColor);
  assert.notEqual(await warna('MRI'), await warna('PSE'));
  assert.match(
    await p.locator('.r', { hasText: 'KA 6025' }).locator('.via').textContent(),
    /^via Pasar Senen$/,
  );
  // Jalur menggantikan tujuan KA di baris yang sama; tujuannya ada di dalam kartu.
  const k = p.locator('#o .r').first();
  assert.ok((await k.boundingBox()).height <= ((await k.locator('.posk').count()) ? 140 : 100));
  assert.match(await k.locator('.kix').textContent(), /^C? ?KA \S+ via Manggarai$/);
  await k.locator('summary').first().click();
  assert.match(
    await k.locator('.dh').first().textContent(),
    /^Tujuan KA: (Kampung Bandan|Angke) · /,
  );
  // Papan stasiun di layar tersempit: tidak menabrak kolom sebelahnya
  await p.setViewportSize({ width: 320, height: 700 });
  await p.click('#mn [data-m="vs"]');
  await p.waitForSelector('#pbd .via.PSE');
  const tabrak = await p
    .locator('#pbd .fbr:has(.via)')
    .evaluateAll(
      (l) =>
        l.filter(
          (e) =>
            e.querySelector('.via').getBoundingClientRect().right >
            e.querySelector('.stt').getBoundingClientRect().left,
        ).length,
    );
  assert.equal(tabrak, 0);
  await p.context().close();
  // Hanya satu jalur: kartu tetap ringkas
  const q = await fresh('09:18:00', '2026-12-08', { hash: '#r=BKS-MRI' });
  await q.waitForSelector('#o .r');
  assert.equal(await q.locator('.via').count(), 0);
  await q.context().close();
});

// Pengguna lama: isi penyimpanan perangkat, lalu buka lagi.
const buka = async (t, d, isi, opt) => {
  const p = await fresh(t, d, opt);
  await p.evaluate((o) => {
    localStorage.clear();
    for (const k in o) localStorage.setItem('jkrl_' + k, JSON.stringify(o[k]));
  }, isi);
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
  return p;
};
const rute = async (p) => [await p.textContent('#a b'), await p.textContent('#b b')];

await check('sambutan: hanya untuk pengguna baru, dan hilang setelah ditutup', async () => {
  const p = await fresh('07:10:00', '2026-12-08', { viewport: { width: 375, height: 667 } });
  await p.waitForSelector('.sapa');
  assert.equal(await p.locator('.baru').count(), 0);
  await p.click('#sp2');
  await p.click('#pkl li[data-c="TB"]');
  assert.equal(await p.textContent('.sapa b'), 'Dari Tambun mau ke mana?');
  await p.click('#sp3');
  assert.equal(await p.locator('#pkl li[data-c="TB"]').count(), 0);
  await p.click('#pkl li[data-c="THB"]');
  assert.deepEqual(await rute(p), ['Tambun', 'Tanah Abang']);
  assert.equal(await p.locator('.sapa').count(), 0);
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
  await p.waitForSelector('.posk');
  assert.equal(await p.locator('.sapa, .baru').count(), 0);
  await p.context().close();
});

await check('Hal Baru pada Aplikasi: tampil untuk pengguna lama sampai ditutup', async () => {
  const p = await buka('07:10:00', '2026-12-08', { last: { a: 'BKS', b: 'SUD' } });
  await p.waitForSelector('.baru');
  assert.equal(await p.textContent('.baru summary'), 'Hal Baru pada Aplikasi');
  assert.match(await p.textContent('#vc [data-foot]'), /Versi \d+\.\d+\.\d+$/);
  assert.equal(await p.locator('.sapa').count(), 0);
  await p.reload();
  await p.click('.baru [data-tutup]');
  assert.equal(await p.locator('.baru').count(), 0);
  await p.reload();
  await p.waitForSelector('.posk');
  assert.equal(await p.locator('.baru').count(), 0);
  await p.context().close();
});

await check('arah otomatis: dipelajari dari dua pagi, lalu berbalik pada sore hari', async () => {
  const isi = { last: { a: 'BKS', b: 'SUD' }, rute: [{ a: 'BKS', b: 'SUD' }] };
  let p = await buka('17:30:00', '2026-12-08', isi);
  assert.deepEqual(await rute(p), ['Bekasi', 'Sudirman']); // belum ada kebiasaan
  await p.context().close();
  p = await buka('07:10:00', '2026-12-08', isi);
  await p.waitForSelector('.posk');
  await p.click('#go');
  await p.click('#fsm');
  await p.click('#go'); // pagi yang sama hanya dihitung sekali
  const arah = () => p.evaluate(() => JSON.parse(localStorage.jkrl_arah)['BKS-SUD']);
  assert.deepEqual(await arah(), [1, 0]);
  await p.context().close();
  p = await buka('17:30:00', '2026-12-09', { ...isi, arah: { 'BKS-SUD': [2, 0] } });
  assert.deepEqual(await rute(p), ['Sudirman', 'Bekasi']);
  assert.match(await p.textContent('#favl'), /Sudirman → Bekasi/);
  // Kebiasaan sore yang berlawanan mengalahkannya
  await p.context().close();
  p = await buka('17:30:00', '2026-12-09', { ...isi, arah: { 'BKS-SUD': [2, 2] } });
  assert.deepEqual(await rute(p), ['Bekasi', 'Sudirman']);
  await p.context().close();
});

await check('kartu hidup: keterangan posisi KA berganti, hanya di kartu teratas', async () => {
  const p = await buka('07:07:30', '2026-12-08', { last: { a: 'BKS', b: 'SUD' }, baru: 'x' });
  await p.waitForSelector('.posg svg');
  assert.equal(await p.locator('#aw .r').first().locator('.posk').count(), 1);
  assert.equal(await p.textContent('.posk'), 'Menuju BekasiPerkiraan');
  const gerak = () => p.$eval('.posg i', (e) => getComputedStyle(e).animationName);
  assert.equal(await gerak(), 'laju');
  await p.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await gerak(), 'none');
  await maju(p, 11); // KA itu sudah berangkat: kartu teratas berganti
  assert.equal(await p.locator('.posk').count(), 1);
  // "Perkiraan" hanya untuk posisi KA; stasiun awal dan waktu berangkat adalah jadwal.
  const teks = await p.innerText('.posk');
  assert.match(teks, /^(Menuju|Berhenti di|Berangkat dari|KA ini berawal dari) /);
  assert.equal(/Perkiraan/.test(teks), /^(Menuju|Berhenti)/.test(teks));
  await p.context().close();
});

await check('hasil pencarian: posisi KA ada di kartu terdekat yang belum berangkat', async () => {
  const p = await buka('10:19:00', '2026-12-29', { last: { a: 'BUA', b: 'AK' } });
  await p.waitForSelector('.posk');
  await p.click('#go');
  await p.waitForSelector('#o .posk');
  assert.equal(await p.isVisible('.baru'), false);
  const kartu = () => p.$eval('.posk', (e) => e.closest('.r').querySelector('.kj').textContent);
  const awal = await kartu();
  assert.match(awal, /10\.23/);
  assert.ok((await p.locator('#o .r:has(.posk)').boundingBox()).height <= 140);
  await maju(p, 6);
  assert.equal(await p.locator('.posk').count(), 1);
  assert.notEqual(await kartu(), awal);
  // Jadwal hari lain: tidak ada posisi
  await p.click('#fsm');
  await p.click('#dyd summary');
  await p.click('#dts [data-t="b"]');
  await p.waitForSelector('.posk', { state: 'detached' });
  await p.context().close();
});

await check('petunjuk sekali tampil, dan Lihat di Peta langsung mengikuti KA', async () => {
  const p = await buka('07:10:00', '2026-12-08', { last: { a: 'BKS', b: 'SUD' }, baru: 'x' });
  await p.waitForSelector('.posk');
  await p.click('#go');
  const kartu = p.locator('#o .r > summary');
  await kartu.first().click();
  await p.waitForSelector('.tip[data-tip="kartu"]');
  await p.click('.tip [data-tutup]');
  assert.equal(await p.locator('.tip').count(), 0);
  const no = await p.locator('#o .r').first().getAttribute('data-no');
  await p.click('.jpt');
  await p.waitForSelector('#mif');
  assert.equal(await p.textContent('#mif'), 'Berhenti Mengikuti');
  assert.equal(await p.textContent('#mpi .mih b'), 'KA ' + no);
  assert.equal(await p.locator('.tip').count(), 0); // tidak menimpa rincian KA
  await p.click('#mn [data-m="vc"]');
  await kartu.nth(1).click();
  await p.waitForSelector('#o .r:nth-of-type(2) .jm, #o .r[open] ~ .r[open] .jm');
  assert.equal(await p.locator('.tip').count(), 0);
  await p.context().close();
});

await check('catatan perjalanan: bertambah sekali saat tiba, dan bisa dihapus', async () => {
  const p = await jalan();
  await p.click('.jm');
  await p.waitForSelector('#vj:not([hidden])');
  assert.equal(await p.locator('.ctt').count(), 0);
  for (let k = 0; k < 40 && !/sudah tiba/.test(await p.textContent('#jt')); k++) await maju(p, 5);
  await maju(p, 5);
  await p.click('#jc');
  assert.match(
    await p.textContent('.ctt summary'),
    /^Catatan PerjalananBulan ini 1 perjalanan, 1 jam( \d+ menit)? di kereta$/,
  );
  await p.reload();
  await p.waitForSelector('.ctt');
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.jkrl_catat).length), 1);
  await p.evaluate(() => (document.querySelector('.ctt').open = true));
  await p.click('#chp');
  await p.click('#chp');
  assert.equal(await p.locator('.ctt').count(), 0);
  await p.context().close();
});

await check(
  'catatan perjalanan: angka, grafik per hari, ganti bulan, dan rute tersering',
  async () => {
    const catat = [
      ['2026-11-18', 'BKS', 'MRI', 28],
      ['2026-12-07', 'BKS', 'SUD', 34],
      ['2026-12-07', 'SUD', 'BKS', 36],
      ['2026-12-08', 'BKS', 'BOO', 100],
      ['rusak', 'BKS', 'BOO', 100],
      ['2026-12-08', 'XXX', 'BOO', 100],
    ];
    const p = await buka('10:00:00', '2026-12-08', {
      catat,
      last: { a: 'BKS', b: 'MRI' },
      baru: 'x',
    });
    await p.click('.ctt summary');
    assert.deepEqual(await p.locator('.ca b').allTextContents(), ['3', '2 jam 50 menit', '2']);
    const baca = () => p.textContent('.ck b');
    assert.equal(await baca(), 'Selasa, 8 Desember: 1 jam 40 menit');
    assert.equal(await p.locator('.cg i').count(), 31);
    await p.focus('.cg');
    await p.keyboard.press('ArrowLeft');
    assert.equal(await baca(), 'Senin, 7 Desember: 1 jam 10 menit');
    assert.equal(await p.locator('.ck span').count(), 2);
    await p.locator('.cg i').first().click();
    assert.equal(await baca(), 'Selasa, 1 Desember: tidak ada perjalanan');
    assert.equal(await p.locator('.cr button').first().locator('small').textContent(), '2 kali');
    await p.click('.cb [aria-label="Bulan sebelumnya"]');
    assert.equal(await p.textContent('.cb h3'), 'November 2026');
    assert.equal(await p.locator('.cg i').count(), 30);
    assert.ok(await p.locator('.cb [aria-label="Bulan sebelumnya"]').isDisabled());
    await p.click('.cr button');
    await p.waitForSelector('#o .r');
    assert.match(await p.textContent('#fsmt'), /^Bekasi → Manggarai/);
    await p.context().close();
  },
);

await check('tidak ada error konsol atau pelanggaran CSP', async () => {
  assert.deepEqual(errors, []);
});

await browser.close();
await server.close?.();
process.exit(0);
