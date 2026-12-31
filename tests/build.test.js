import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { build, bundleJs, bundleTrip, siteUrl } from '../scripts/build.js';

const dist = (p) => new URL('../dist/' + p, import.meta.url);
const r = build();
const html = readFileSync(dist('index.html'), 'utf8');

test('index.html: kerangka kecil, tanpa penanda tersisa, merujuk aset berhash yang ada', () => {
  assert.ok(!html.includes('{{'));
  assert.ok(r.html < 19_000, `kerangka ${r.html} byte`); // isi Bantuan ikut di HTML
  for (const id of [
    'vc',
    'vs',
    'vp',
    'vl',
    'vn',
    'vh',
    'pbd',
    'mpbox',
    'go',
    'boot',
    'pk',
    'day',
  ]) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /<html lang="id">/);
  for (const f of Object.values(r.name).filter((n) => n.startsWith('assets/'))) {
    assert.ok(html.includes(f), f);
    assert.ok(existsSync(dist(f)), f);
  }
});

test('peta dan Mode Perjalanan: berkasnya terpisah, dirujuk dari kode, tidak dimuat di halaman awal', () => {
  const js = readFileSync(dist(r.name.js), 'utf8');
  assert.ok(!js.includes('{{'));
  const files = js.match(/assets\/(leaflet|geo|jalan)\.[0-9a-f]{8}\.(json|js|css)/g);
  assert.equal(new Set(files).size, 5);
  for (const f of files) {
    assert.ok(existsSync(dist(f)), f);
    assert.ok(!html.includes(f), f);
  }
});

test('data jadwal dipisah: tidak tertanam di JavaScript, dirujuk lewat version.json', () => {
  const js = readFileSync(dist(r.name.js), 'utf8');
  assert.ok(!js.includes('1125 B1 DP'), 'baris Gapeka masih tertanam di kode');
  const ver = JSON.parse(readFileSync(dist('data/version.json'), 'utf8'));
  assert.match(ver.file, /^jadwal\.[0-9a-f]{8}\.json$/);
  const data = JSON.parse(readFileSync(dist('data/' + ver.file), 'utf8'));
  assert.equal(data.rows.length, 1219);
  assert.ok(readFileSync(dist('data/version.json')).length < 130);
});

test('bundel JavaScript valid dan tanpa import/export tersisa', () => {
  const js = bundleJs();
  assert.doesNotThrow(() => new Function(js));
  assert.ok(!/^\s*(import|export)\s/m.test(js));
});

test('anggaran kuota: kunjungan pertama < 90 KB terkompresi, tanpa service worker', () => {
  const wire = (f, text = true) => {
    const b = readFileSync(dist(f));
    return text ? gzipSync(b).length : b.length;
  };
  const total = [
    wire('index.html'),
    wire(r.name.css),
    wire(r.name.js),
    wire('data/' + r.name.data),
  ].reduce((a, b) => a + b, 0);
  assert.ok(total < 90_000, `total ${total} byte`);
  const sw = readFileSync(dist('sw.js'), 'utf8');
  assert.ok(!sw.includes('addAll') && sw.includes('unregister'), 'sw.js harus kill-switch');
  const js = readFileSync(dist(r.name.js), 'utf8');
  assert.ok(!js.includes('serviceWorker.register'));
});

test('pemberitahuan.json ikut ke dist dengan nama tetap dan tidak di-cache lama', async () => {
  const { readFileSync } = await import('node:fs');
  const { cacheControl: cacheFor } = await import('../scripts/headers.js');
  const d = JSON.parse(readFileSync(new URL('../dist/data/pemberitahuan.json', import.meta.url)));
  assert.ok(Array.isArray(d.items));
  if (cacheFor) assert.equal(cacheFor('/data/pemberitahuan.json'), 'no-cache');
});

test('identitas: satu nama, warna manifest sama dengan aplikasi, dan pratinjau tautan lengkap', () => {
  const m = JSON.parse(readFileSync(dist('manifest.webmanifest'), 'utf8'));
  const css = readFileSync(new URL('../src/css/base.css', import.meta.url), 'utf8');
  assert.equal(m.name, 'Jadwal Commuter Line');
  assert.ok(html.includes(`<title>${m.name}`) && html.includes(`og:title" content="${m.name}"`));
  assert.ok(
    !html.includes('Jadwal KRL Jabodetabek') && !html.includes('Jadwal Commuter Line Jabodetabek'),
  );
  assert.ok(
    css.includes(`--hd1: ${m.theme_color};`) && css.includes(`--bg: ${m.background_color};`),
  );
  assert.ok(html.includes(`theme-color" content="${m.theme_color}"`));
  assert.match(html, /tidak berafiliasi dengan KAI Commuter/);
  for (const f of [
    '404.html',
    'robots.txt',
    'og.jpg',
    'favicon.svg',
    'icon-192.png',
    'icon-512.png',
  ])
    assert.ok(existsSync(dist(f)), f);
  assert.equal(
    siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'contoh.vercel.app' }),
    'https://contoh.vercel.app/',
  );
  assert.equal(siteUrl({ SITE_HOST: 'x"><script>' }), '');
  assert.equal(siteUrl({}), '');
});

test('gaya: ukuran huruf, sudut, dan jarak hanya memakai skala', () => {
  const dir = new URL('../src/css/', import.meta.url);
  for (const f of readdirSync(dir)) {
    const css = readFileSync(new URL(f, dir), 'utf8');
    for (const [, v] of css.matchAll(/font-size:\s*([^;]+);/g))
      assert.match(
        v,
        /^(var\(--f-|min\(var\(--f-|calc|max\(calc\(var\(--s|inherit)/,
        `${f}: font-size ${v}`,
      );
    for (const [, v] of css.matchAll(/border-radius:\s*([^;]+);/g))
      assert.match(v, /^(0|50%|var\(--r-|inherit)/, `${f}: border-radius ${v}`);
    // jarak genap; 1px untuk garis tipis, nilai negatif dan calc() untuk penempatan khusus
    for (const [, v] of css.matchAll(
      /\s(?:padding|margin|gap|row-gap|column-gap)[a-z-]*:\s*([^;(]+);/g,
    ))
      for (const [, n] of v.matchAll(/(?<![-\d.])(\d+)px/g))
        assert.ok([0, 1, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28].includes(+n), `${f}: jarak ${v}`);
  }
});

test('warna dan skala: kode warna hanya di daftar token, dan semua token terdefinisi serta terpakai', () => {
  const dir = new URL('../src/css/', import.meta.url);
  const files = readdirSync(dir).map((f) => [
    f,
    readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[^]*?\*\//g, ''),
  ]);
  const js = bundleJs() + bundleTrip();
  const all = files.map(([, c]) => c).join('\n');
  const root = /:root \{([^}]*)\}/.exec(files.find(([f]) => f == 'base.css')[1])[1];
  for (const [f, css] of files) {
    const body = css.replace(root, '');
    assert.deepEqual(
      body.match(/#[0-9a-f]{3,8}(?=[\s;,)])|\b(rgb|hsl)a?\(/gi) || [],
      [],
      `${f}: warna langsung`,
    );
    for (const [, v] of body.matchAll(/[\s;{]opacity:\s*([^;]+);/g))
      assert.match(v, /^([01]$|var\(--o-)/, `${f}: opacity ${v}`);
    for (const [, v] of body.matchAll(/font-weight:\s*([^;]+);/g))
      assert.match(v, /^[4-7]00$/, `${f}: font-weight ${v}`);
    for (const [, v] of body.matchAll(/z-index:\s*([^;]+);/g))
      assert.match(v, /^([1-5]$|var\(--z-)/, `${f}: z-index ${v}`);
  }
  // --c dan --w diisi langsung oleh kode tampilan
  for (const [, name] of all.matchAll(/var\((--[\w-]+)/g))
    assert.ok(all.includes(`${name}:`) || js.includes(`${name}:`), `${name} tidak terdefinisi`);
  for (const [, name] of root.matchAll(/(--[\w-]+):/g))
    assert.ok(all.includes(`var(${name}`), `${name} tidak terpakai`);
});

test('kontras token: teks minimal 4,5:1, batas kolom dan garis fokus minimal 3:1', () => {
  const css = readFileSync(new URL('../src/css/base.css', import.meta.url), 'utf8');
  const hex = (n) => {
    const v = new RegExp(`--${n}: #([0-9a-f]+);`).exec(css)[1];
    return v.length == 3 ? [...v].map((x) => x + x).join('') : v;
  };
  const lum = (n) => {
    const [r, g, b] = [0, 2, 4]
      .map((i) => parseInt(hex(n).slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  for (const [min, a, on] of [
    [4.5, 'tx', ['card', 'bg', 'soft', 'yel', 'yel-m']],
    [4.5, 'mu', ['card', 'bg', 'soft']],
    [4.5, 'hl', ['card', 'bg', 'soft']],
    [
      4.5,
      'on',
      ['pri', 'hd1', 'hd2', 'ok', 'warn', 'bad', 'ungu', 'bts-4', 'bts-5', 'thb-4', 'thb-5'],
    ],
    [3, 'bdk', ['card', 'bg']],
  ])
    for (const b of on)
      assert.ok(ratio(a, b) >= min, `--${a} di atas --${b}: ${ratio(a, b).toFixed(2)}`);
});

test('gambar pratinjau tautan cukup kecil untuk WhatsApp', () => {
  assert.ok(readFileSync(new URL('../public/og.jpg', import.meta.url)).length < 300_000);
});

test('tidak ada berkas uji yang kosong', () => {
  const dir = new URL('./', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.test.js')))
    assert.match(readFileSync(new URL(f, dir), 'utf8'), /\btest\(/, f);
});
