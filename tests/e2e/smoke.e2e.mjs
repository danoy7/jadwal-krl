// Uji ujung-ke-ujung di browser sungguhan (Playwright). Jalankan: npm run build && npm run test:e2e
// Butuh paket "playwright" (devDependency); jam dibekukan agar hasil deterministik.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../../scripts/serve.js';

const require = createRequire(import.meta.url);
let pw;
try {
  pw = require('playwright');
} catch {
  pw = require('/opt/node22/lib/node_modules/playwright');
}
const server = await startServer();
const url = server.url;
const at = (t) => new Date(`2026-12-04T${t}+07:00`);

const browser = await pw.chromium.launch();
const mainCtx = await browser.newContext({ viewport: { width: 390, height: 900 } });
const page = await mainCtx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  // Skrip analitik /_vercel/... hanya ada di Vercel; 404 di server lokal wajar.
  if (/\/_vercel\//.test(m.location().url)) return;
  if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) {
    errors.push(m.text() + ' ' + m.location().url);
  }
});
await page.clock.install({ time: at('16:07:00') });
await page.goto(url);
await page.waitForSelector('main:not(.booting)');
await page.clock.pauseAt(at('16:07:30'));

const check = async (name, fn) => {
  await fn();
  console.log('ok  -', name);
};

await check('pencarian rute menampilkan kartu jadwal dan tarif', async () => {
  await page.selectOption('#a', 'BKS');
  await page.selectOption('#b', 'THB');
  await page.fill('#t1', '06:00');
  await page.fill('#t2', '07:00');

  assert.ok((await page.locator('#o details.r').count()) > 0);
  assert.match(await page.textContent('#fr'), /Rp3\.000|Rp4\.000/);
  assert.ok(
    (await page.locator('#o details.r .kb').count()) > 0,
    'label KA pertama/terakhir hilang',
  );
});

await check('rentang jam paling lebar 1 jam', async () => {
  await page.selectOption('#a', 'BKS');
  await page.selectOption('#b', 'THB');
  await page.fill('#t1', '06:00');
  assert.equal(await page.inputValue('#t2'), '07:00', 'jam akhir otomatis satu jam setelah awal');
  await page.fill('#t2', '07:30');

  assert.match(await page.textContent('#s'), /hanya 1 jam/);
  assert.equal(await page.locator('#o details.r').count(), 0);
  await page.fill('#t2', '07:00');

  assert.ok((await page.locator('#o details.r').count()) > 0);
});

await check('baris stasiun yang dilewati tanpa berhenti tidak menyempit', async () => {
  await page.selectOption('#a', 'KMT');
  await page.selectOption('#b', 'BKS');
  await page.fill('#t1', '17:30');
  await page.fill('#t2', '18:30');

  const kartu = page.locator('#o details.r', { hasText: '5572A' }).first();
  await kartu.locator('summary').click();
  if (await kartu.locator('.more').count()) await kartu.locator('.more').click();
  const lebar = await kartu
    .locator('li.ls span')
    .first()
    .evaluate((e) => e.getBoundingClientRect().width);
  assert.ok(lebar > 100, 'nama stasiun terbungkus sempit: ' + lebar);
});

await check('filter via disembunyikan untuk pasangan Manggarai-Kampung Bandan', async () => {
  await page.selectOption('#a', 'MRI');
  await page.selectOption('#b', 'SUD');
  assert.equal(await page.locator('#g').isVisible(), false);
});

await check('papan keberangkatan: maksimal 5 KA per arah dan status benar', async () => {
  await page.click('#mn button[data-m=v3]');
  await page.selectOption('#ps', 'BKS');
  await page.clock.runFor(1500);
  const boards = page.locator('#pbd .fb');
  assert.equal(await boards.count(), 2);
  for (let i = 0; i < 2; i++) assert.ok((await boards.nth(i).locator('.fbr').count()) <= 5);
  assert.equal(await page.locator('#pm button.on').getAttribute('data-pm'), 'B');
});

await check('Berangkat hilang 1 menit setelah jam berangkat', async () => {
  const first = async () => page.locator('#pbd .fb').first().locator('.fbr').first().innerText();
  const t0 = await first();
  const [, hh, mm] = t0.match(/(\d\d):(\d\d)/) ?? [];
  assert.ok(hh, 'jam KA pertama terbaca');
  await page.clock.pauseAt(at(`${hh}:${mm}:10`));
  await page.clock.runFor(1500);
  assert.match(await first(), /Berangkat/i);
  await page.clock.pauseAt(at(`${hh}:${String(+mm + 1).padStart(2, '0')}:05`));
  await page.clock.runFor(1500);
  assert.doesNotMatch(await first(), /Berangkat/i);
});

await check('peta menampilkan KA berjalan', async () => {
  await page.click('#mn button[data-m=v5]');
  await page.clock.runFor(2000);
  assert.ok((await page.locator('#mps .tr').count()) > 0);
});

await check('tab memakai ARIA dan tema mengikuti sistem', async () => {
  assert.equal(await page.locator('#mn button.on').getAttribute('aria-selected'), 'true');
  assert.equal(await page.locator('#th').count(), 0);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, {
    polling: 50,
  });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, {
    polling: 50,
  });
});

assert.deepEqual(errors, [], 'tidak ada error JavaScript');

await check('kunjungan kedua: aset dan data berhash tidak diunduh ulang', async () => {
  const p2 = await mainCtx.newPage();
  await p2.goto(url);
  await p2.waitForSelector('main:not(.booting)');
  await p2.close();
  const s = server.stats;
  const hashed = Object.keys(s).filter((k) => /^\/(assets\/|data\/jadwal\.)/.test(k));
  assert.ok(hashed.length >= 4, 'aset berhash terdeteksi');
  for (const k of hashed) assert.equal(s[k].n, 1, `${k} diunduh ${s[k].n}x`);
  assert.equal(s['/data/version.json'].n, 2, 'version.json diminta tiap kunjungan');
  assert.ok(
    s['/data/version.json'].bytes / s['/data/version.json'].n < 130,
    'version.json sangat kecil',
  );
});

await check('versi data baru: hanya berkas data yang diunduh ulang', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'krl-'));
  cpSync(new URL('../../dist', import.meta.url), dir, { recursive: true });
  const ver = JSON.parse(readFileSync(join(dir, 'data/version.json'), 'utf8'));
  const baru = 'jadwal.baru0001.json';
  writeFileSync(join(dir, 'data', baru), readFileSync(join(dir, 'data', ver.file)));
  const s2 = await startServer({ dir });
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto(s2.url);
  await p.waitForSelector('main:not(.booting)');
  writeFileSync(join(dir, 'data/version.json'), JSON.stringify({ file: baru, sha256: ver.sha256 }));
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
  assert.equal(s2.stats['/data/' + baru].n, 1);
  assert.equal(s2.stats['/data/' + ver.file].n, 1);
  assert.equal(
    s2.stats[
      '/assets/' +
        Object.keys(s2.stats)
          .find((k) => /app\..*\.js$/.test(k))
          .split('/')
          .pop()
    ].n,
    1,
  );
  await ctx.close();
  await s2.close();
});

await check('data tidak terjangkau: pesan jelas dan tombol coba lagi', async () => {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await ctx.route('**/data/version.json', (r) => r.abort('internetdisconnected'));
  await p.goto(url);
  await p.waitForSelector('#boot.bootErr');
  assert.match(await p.textContent('#boot'), /memerlukan internet/);
  assert.equal(await p.locator('#v1').isVisible(), false);
  await ctx.unroute('**/data/version.json');
  await p.click('#bootRetry');
  await p.waitForSelector('main:not(.booting)');
  await ctx.close();
});

await check('offline total: halaman tidak bisa dibuka ulang (tanpa cache offline)', async () => {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto(url);
  await p.waitForSelector('main:not(.booting)');
  await ctx.setOffline(true);
  await assert.rejects(p.reload(), /ERR_INTERNET_DISCONNECTED|net::ERR/);
  await ctx.close();
});

await check('header keamanan terkirim dan tidak ada pelanggaran CSP', async () => {
  const res = await mainCtx.request.get(url);
  const h = res.headers();
  assert.match(h['content-security-policy'], /script-src 'self'/);
  assert.equal(h['x-content-type-options'], 'nosniff');
  assert.equal(h['x-frame-options'], 'DENY');
  assert.equal(h['referrer-policy'], 'no-referrer');
});

await check('data bermuatan markup atau hash salah ditolak (tidak dirender)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'krl-'));
  cpSync(new URL('../../dist', import.meta.url), dir, { recursive: true });
  const ver = JSON.parse(readFileSync(join(dir, 'data/version.json'), 'utf8'));
  const d = JSON.parse(readFileSync(join(dir, 'data', ver.file), 'utf8'));
  d.stations.BKS = '<img src=x onerror=window.__xss=1>';
  const evil = JSON.stringify(d);
  writeFileSync(join(dir, 'data', ver.file), evil);
  const s2 = await startServer({ dir });
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  // 1) hash tidak cocok
  await p.goto(s2.url);
  await p.waitForSelector('#boot.bootErr');
  // 2) hash cocok tetapi isi berbahaya: validator menolak
  const { createHash } = await import('node:crypto');
  writeFileSync(
    join(dir, 'data/version.json'),
    JSON.stringify({ file: ver.file, sha256: createHash('sha256').update(evil).digest('hex') }),
  );
  await p.reload();
  await p.waitForSelector('#boot.bootErr');
  assert.equal(await p.evaluate(() => window.__xss), undefined);
  assert.equal(await p.locator('img[src="x"]').count(), 0);
  await ctx.close();
  await s2.close();
});

await check('isi localStorage yang dirusak tidak dieksekusi', async () => {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.addInitScript(() => {
    localStorage.setItem(
      'krl_fav',
      JSON.stringify([['<img src=x onerror=window.__xss=1>', 'BKS']]),
    );
    localStorage.setItem(
      'krl_last',
      JSON.stringify({ a: '<svg onload=window.__xss=1>', b: 'BKS' }),
    );
  });
  await p.goto(url);
  await p.waitForSelector('main:not(.booting)');
  assert.equal(await p.evaluate(() => window.__xss), undefined);
  assert.ok(
    ['dark', 'light'].includes(await p.evaluate(() => document.documentElement.dataset.theme)),
  );
  await ctx.close();
});

await check('pengumuman perubahan jadwal tampil sekali saja', async () => {
  const { readFileSync } = await import('node:fs');
  const pb = JSON.parse(
    readFileSync(new URL('../../src/data/jadwal.json', import.meta.url), 'utf8'),
  ).pembaruan;
  if (!pb) return; // tidak ada pengumuman di data: tidak ada yang diuji
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(url);
  await p.waitForSelector('main:not(.booting)');
  assert.equal(await p.locator('#upd').isVisible(), false, 'pengguna baru tidak perlu pengumuman');
  await p.evaluate(() => localStorage.setItem('krl_upd', JSON.stringify('lama')));
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
  assert.equal(await p.locator('#upd').isVisible(), true);
  assert.ok((await p.locator('#upd summary').innerText()).includes(pb.tanggal));
  assert.equal(
    await p.locator('#tour').isVisible(),
    false,
    'panduan tidak tampil bersama pengumuman',
  );
  await p.click('#upd summary');
  assert.ok((await p.locator('#upd').innerText()).includes(pb.judul));
  await p.click('#updx');
  assert.equal(await p.locator('#upd').isVisible(), false);
  await p.reload();
  await p.waitForSelector('main:not(.booting)');
  assert.equal(await p.locator('#upd').isVisible(), false, 'tidak muncul lagi');
  await ctx.close();
});

await check('hasil muncul otomatis dan pilihan Tiba menyembunyikan jam berangkat', async () => {
  assert.equal(await page.locator('#go').count(), 0, 'tombol Lihat jadwal sudah dihapus');
  await page.click('#mn button[data-m=v1]');
  await page.selectOption('#a', 'BKS');
  await page.selectOption('#b', 'THB');
  await page.fill('#t1', '06:00');
  assert.ok((await page.locator('#o details.r').count()) > 0, 'hasil otomatis');
  await page.click('#md button[data-md=a]');
  assert.equal(await page.locator('#t1').isVisible(), false);
  assert.equal(await page.locator('#t3').isVisible(), true);
  await page.click('#md button[data-md=d]');
  assert.equal(await page.locator('#t1').isVisible(), true);
  assert.equal(await page.locator('#t3').inputValue(), '');
});

await check(
  'kartu hasil: tujuan akhir jelas, tanpa peringatan merah, satu detail terbuka',
  async () => {
    await page.selectOption('#a', 'KMT');
    await page.selectOption('#b', 'BKS');
    await page.fill('#t1', '17:30');
    const kartu = page.locator('#o details.r');
    assert.ok((await kartu.count()) > 1);
    assert.equal(await page.locator('#o details.r summary .lsw').count(), 0);
    assert.match(await kartu.first().locator('.rr .to').innerText(), /^ke /);
    await kartu.nth(0).locator('summary').click();
    await kartu.nth(1).locator('summary').click();
    await page.waitForFunction(() => document.querySelectorAll('#o details.r[open]').length === 1);
    const buka = page.locator('#o details.r[open]');
    assert.ok((await buka.locator('.pk').count()) === 1, 'petunjuk peron ada');
    const sebelum = await buka.locator('ol.d li:visible').count();
    if (await buka.locator('.more').count()) {
      await buka.locator('.more').click();
      assert.ok(
        (await buka.locator('ol.d li:visible').count()) > sebelum,
        'lihat semua menambah baris',
      );
    }
  },
);

await check(
  'Per Stasiun: papan tanpa huruf kapital, Seharian langsung ke KA berikutnya',
  async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click('#mn button[data-m=v3]');
    await page.selectOption('#ps', 'MRI');
    await page.clock.runFor(1500);
    assert.equal((await page.locator('#pbd .fbh b').first().innerText()).startsWith('Arah '), true);
    assert.match(await page.locator('#pbd .fbc').first().innerText(), /^\d\d:\d\d$/, 'tanpa detik');
    assert.equal(await page.locator('#pbd .fbs').count(), 0);
    await page.click('#pm button[data-pm=L]');
    assert.ok(await page.locator('#pls .tb > div.nxt').count(), 'ada KA berikutnya');
    const y = await page
      .locator('#pls .tb > div.nxt')
      .first()
      .evaluate((e) => e.getBoundingClientRect().top);
    assert.ok(y > 0 && y < 844, 'KA berikutnya terlihat di layar: ' + y);
    const nav = await page.locator('#mn').evaluate((e) => getComputedStyle(e).position);
    assert.equal(nav, 'fixed', 'menu utama di bawah pada ponsel');
    await page.setViewportSize({ width: 1280, height: 720 });
  },
);

await check('Peta: legenda ikon dilipat dan tanpa catatan ganda', async () => {
  await page.click('#mn button[data-m=v5]');
  assert.equal(await page.locator('#mpg details').count(), 1);
  assert.equal(
    await page
      .locator('.mpn')
      .innerText()
      .then((x) => /Ketuk/.test(x)),
    false,
  );
  await page.click('#mn button[data-m=v1]');
});

await check('tautan CCTV resmi muncul hanya untuk stasiun yang terbukti', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(url);
  await p.waitForSelector('main:not(.booting)');
  await p.click('#mn button[data-m="v3"]');
  await p.selectOption('#ps', 'BKS');
  const a = p.locator('#cc a');
  assert.equal(
    await a.getAttribute('href'),
    'https://cctv-stasiun.kemenhub.go.id/public/stasiun/live/bekasi',
  );
  assert.equal(await a.getAttribute('rel'), 'noopener noreferrer');
  await p.selectOption('#ps', 'CKR');
  assert.equal(await p.locator('#cc').isVisible(), false);
  await ctx.close();
});

await check('tidak ada service worker terdaftar', async () => {
  const n = await page.evaluate(
    async () => (await navigator.serviceWorker.getRegistrations()).length,
  );
  assert.equal(n, 0);
});

await browser.close();
await server.close();
console.log('semua uji e2e lolos');
