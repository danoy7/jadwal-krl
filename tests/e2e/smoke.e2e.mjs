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
  assert.equal(await page.locator('#lns .lnc').count(), 8);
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
    assert.match(await page.textContent('#s'), /tiba sebelum pukul 07\.30/);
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
    assert.match(await p6.textContent('#pbd .stt:not(.sg):not(.go)'), /^dalam \d+ menit$/);
    assert.match(await p6.textContent('#pbd'), /Kampung Bandan → (Bekasi|Cikarang)/);
    assert.doesNotMatch(await p6.textContent('#pbd'), /Tetap di kereta(?! · menjadi KA)/);
    await p6.click('#pm [data-pm="L"]');
    await p6.waitForSelector('#pp .tb');
    assert.equal(await p6.locator('#pg .pgl').count(), 3, 'pilihan arah per lin');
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
    /^KA belum berangkat dari Jakarta Kota · berangkat pukul 16\.12, dalam 7 menit$/,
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
      /KA terakhir berangkat pukul 2\d\.\d\d\. KA pertama Sabtu, 26 Desember berangkat pukul 0\d\.\d\d/,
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
  assert.match(await card.locator('.kix').textContent(), /arah .*→ Cikarang/);
  // Jam tiba sejajar di semua kartu.
  const xs = await p8.$$eval('#o .kjt:nth-of-type(2)', (l) =>
    l.map((e) => Math.round(e.getBoundingClientRect().x)),
  );
  assert.ok(xs.length > 3 && new Set(xs).size === 1, xs.join());
  // Judul kolom "Tiba" tepat di atas jamnya, dan kartu langsung tetap ringkas.
  const head = await p8.locator('#o .oh span').nth(2).boundingBox();
  assert.ok(Math.abs(head.x - xs[0]) <= 1, `${head.x} vs ${xs[0]}`);
  assert.ok((await p8.locator('#o details.r:not(.hid)').first().boundingBox()).height <= 100);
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
const fresh = async (t, d, o = {}) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, ...o });
  await fakeTiles(c);
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.clock.install({ time: at(t, d) });
  await p.goto(server.url);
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
  await p.context().close();
});

await check('rute pindah KA hanya menyuruh pindah ke KA berikutnya', async () => {
  const p = await fresh('17:45:00');
  await p.goto(server.url + '#r=BKS-JAKK');
  await p.reload();
  await p.click('#g [data-v="2"]');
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
      isi: q('#mn').top - q('.hd').bottom,
      go: getComputedStyle(document.getElementById('go')).position,
    };
  });
  assert.ok(r.isi >= 240, 'ruang isi ' + r.isi);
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
      /KA terakhir berangkat pukul 23\.47\. KA pertama Selasa, 29 Desember berangkat pukul 04\.25/,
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
  assert.match(await p.textContent('#pbd'), /dalam \d+ menit/);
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
    const n = await p.locator('#o details.j').count();
    assert.equal(await p.locator('#o details.j .hidn', { hasText: '18.20' }).count(), n);
    assert.doesNotMatch(await p.textContent('#o'), /tersingkat/);
    await p.locator('#o details.j > summary').first().click();
    await p.locator('#o details.j[open] [data-at]').click();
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

await check('tidak ada error konsol atau pelanggaran CSP', async () => {
  assert.deepEqual(errors, []);
});

await browser.close();
await server.close?.();
process.exit(0);
