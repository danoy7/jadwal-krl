#!/usr/bin/env node
// Build tanpa dependensi. Hasil (dist/):
//   index.html                 kerangka kecil, selalu divalidasi ulang (no-cache)
//   assets/app.<hash>.js|css   kode dan gaya, di-cache lama (nama berhash)
//   assets/jalan               Mode Perjalanan, diunduh sesudah pencarian pertama
//   assets/leaflet, geo        pustaka peta dan jalur rel, diunduh hanya saat menu Peta dibuka
//   data/version.json          penunjuk versi data, ~100 byte, tidak di-cache
//   data/jadwal.<hash>.json    Gapeka (dimini-fikasi), di-cache lama, diunduh ulang hanya jika berubah
//   data/pemberitahuan.json    pemberitahuan, nama tetap, tidak di-cache lama (bisa diganti tanpa build)
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cspMeta, vercelJson, headersFile, rootVercelJson } from './headers.js';
import { validateNotices } from '../src/js/core/notice.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = (...p) => join(root, 'src', ...p);
const read = (...p) => readFileSync(src(...p), 'utf8');
const hash = (buf) => createHash('sha1').update(buf).digest('hex').slice(0, 8);

// Urutan modul = urutan dependensi (boot dan inti dulu, lalu UI sesuai urutan eksekusi semula).
export const MODULES = [
  'js/core/validate.js',
  'js/boot.js',
  'js/core/escape.js',
  'js/core/data.js',
  'js/core/time.js',
  'js/core/trips.js',
  'js/core/route.js',
  'js/core/board.js',
  'js/core/position.js',
  'js/core/rangkaian.js',
  'js/core/notice.js',
  'js/core/cocok.js',
  'js/core/jarak.js',
  'js/ui/util.js',
  'js/ui/picker.js',
  'js/ui/jalan.js',
  'js/ui/cari.js',
  'js/ui/trainpos.js',
  'js/ui/stasiun.js',
  'js/ui/rangkaian.js',
  'js/ui/peta.js',
  'js/ui/noticecard.js',
  'js/ui/notice.js',
  'js/ui/nav.js',
];
// Mode Perjalanan dan Daftar Lin: satu berkas sendiri, dimuat oleh ui/jalan.js.
export const TRIP_MODULES = [
  'js/core/perjalanan.js',
  'js/ui/hidup.js',
  'js/ui/perjalanan.js',
  'js/core/headway.js',
  'js/ui/lintas.js',
];
// Nama dari aplikasi yang dipakai berkas itu (dijaga tests/perjalanan.test.js).
export const TRIP_NAMES =
  '$ LS VW viewEnd showV isToday netOf useful detour network bestJourney forDay T TC dayType opDate tpNow N LINES esc fm dm ico signDst stopList tpOne unfold IC lc STL isSt ca cb setStp openPicker refresh awTop trainAt trackKa positions DWELL nowMin fdate BARU HAB half arah setRoute searchNow dateShort LK MCODE lab otherLines modes dawnDay viewDate typeOf showStation lineSections'.split(
    ' ',
  );
export const STYLES = [
  'base.css',
  'components.css',
  'board.css',
  'map.css',
  'skin.css',
  'pemberitahuan.css',
  'cards.css',
  'wide.css',
  'mendatar.css',
  'huruf-besar.css',
];

// Mengubah modul ESM menjadi satu skrip: JSON kecil diinline, jadwal.json dimuat saat berjalan,
// import dibuang, export dilepas. Seluruhnya dibungkus fungsi async agar bisa menunggu data.
function transform(m) {
  let code = read(m);
  code = code.replace(
    /import\s+(\w+)\s+from\s+'([^']+\.json)'\s+with\s+\{\s*type:\s*'json'\s*\};?/g,
    (_, name, file) => {
      if (file.endsWith('/jadwal.json')) return ''; // `jadwal` disediakan pemuat di bawah
      const json = JSON.stringify(JSON.parse(readFileSync(join(dirname(src(m)), file), 'utf8')));
      return `const ${name}=${json};`;
    },
  );
  code = code.replace(/^import\s[^;]+;\s*$/gm, '');
  code = code.replace(/^export\s+(?=(const|let|function|class|async)\b)/gm, '');
  return `/* ${m} */\n${code}`;
}

export const bundleTrip = () =>
  `window.modePerjalanan = (${TRIP_NAMES}) => {\n${TRIP_MODULES.map(transform).join('\n')}\nreturn Object.assign(lengkapi, { lintas });\n};\n`;

export function bundleJs(modules = MODULES) {
  const body = modules.map(transform).join('\n');
  const prelude = `/* pemuat */\n`;
  const loader =
    'installErrorBanner();\nprivateVisits();\nrequestNotices();\nlet jadwal;\nconst slow = bootSlow();\ntry {\n  jadwal = await loadJadwal();\n} catch (e) {\n  showBootError(e);\n  return;\n} finally {\n  clearTimeout(slow);\n}\n';
  const first = body.indexOf('/* js/core/data.js */');
  return (
    '(async () => {\n' +
    prelude +
    body.slice(0, first) +
    loader +
    body.slice(first) +
    '\nawait Promise.race([Promise.all([noticeReady, (LS.get("last") && LS.get("baru") == BARU) || sapaReady]), new Promise((ok) => setTimeout(ok, 400))]);\nbootDone();\n})();\n'
  );
}

// Minifikasi memakai esbuild bila ada (PATH, node_modules, atau ESBUILD_BIN); jika tidak, apa adanya.
function findEsbuild() {
  const c = [
    process.env.ESBUILD_BIN,
    join(root, 'node_modules/.bin/esbuild'),
    '/opt/npm-tools/node_modules/.bin/esbuild',
  ];
  return c.find((p) => p && existsSync(p)) ?? null;
}
export function minify(code, loader) {
  const bin = findEsbuild();
  if (!bin || process.env.NO_MINIFY) return code;
  // esbuild sesekali macet saat dinyalakan; dihentikan setelah 20 detik lalu dicoba sekali lagi.
  const run = () =>
    execFileSync(bin, ['--minify', `--loader=${loader}`], {
      input: code,
      encoding: 'utf8',
      timeout: 20_000,
      killSignal: 'SIGKILL',
    });
  try {
    return run();
  } catch (e) {
    if (e.code !== 'ETIMEDOUT') throw e;
    return run();
  }
}

// Kedaluwarsa satu tahun sejak build, sesuai RFC 9116.
export const securityTxt = (now = new Date()) =>
  [
    'Contact: https://github.com/danoy7/jadwal-krl/security/advisories/new',
    `Expires: ${new Date(now.getTime() + 365 * 864e5).toISOString().slice(0, 19)}Z`,
    'Preferred-Languages: id, en',
    'Policy: https://github.com/danoy7/jadwal-krl/blob/main/SECURITY.md',
    '',
  ].join('\n');

// Alamat situs untuk gambar pratinjau tautan (WhatsApp dll. butuh alamat lengkap). Di Vercel terisi
// sendiri; di tempat lain isi SITE_HOST, mis. SITE_HOST=contoh.com npm run build.
export function siteUrl(env = process.env) {
  const h = env.SITE_HOST || env.VERCEL_PROJECT_PRODUCTION_URL || '';
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(h) ? `https://${h}/` : '';
}

export function build() {
  const out = join(root, 'dist');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'assets'), { recursive: true });
  mkdirSync(join(out, 'data'), { recursive: true });

  const css = minify(STYLES.map((f) => read('css', f)).join('\n'), 'css');
  // Berkas peta: diunduh hanya saat menu Peta dibuka, jadi namanya ditulis di kode aplikasi.
  const map = {
    LEAFLET_JS: [
      'leaflet',
      'js',
      read('vendor/leaflet.js').replace(/\/\/# sourceMappingURL=.*/, ''),
    ],
    LEAFLET_CSS: [
      'leaflet',
      'css',
      minify(read('vendor/leaflet.css') + read('css', 'peta-isi.css'), 'css'),
    ],
    JALAN_JS: ['jalan', 'js', minify(bundleTrip(), 'js')],
    JALAN_CSS: [
      'jalan',
      'css',
      minify(read('css', 'daftar-lin.css') + read('css', 'perjalanan.css'), 'css'),
    ],
    GEO_URL: ['geo', 'json', JSON.stringify(JSON.parse(read('data/geo.json')))],
  };
  let app = bundleJs().replace('...PINJAMAN', TRIP_NAMES.join());
  for (const [k, [n, ext, body]] of Object.entries(map)) {
    const f = `assets/${n}.${hash(body)}.${ext}`;
    writeFileSync(join(out, f), body);
    app = app.replace(`{{${k}}}`, f);
  }
  // Nomor versi di footer berasal dari package.json.
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const js = minify(app.replace('{{VERSI}}', version), 'js');
  const isi = JSON.parse(read('data/jadwal.json'));
  // Tidak dipakai aplikasi: hanya untuk memeriksa data sumber.
  delete isi.distance;
  delete isi._info;
  isi.fullRacket = [];
  const jadwal = JSON.stringify(isi);
  const sha256 = createHash('sha256').update(jadwal).digest('hex');

  const name = {
    css: `assets/app.${hash(css)}.css`,
    js: `assets/app.${hash(js)}.js`,
    data: `jadwal.${hash(jadwal)}.json`,
  };
  writeFileSync(join(out, name.css), css);
  writeFileSync(join(out, name.js), js);
  writeFileSync(join(out, 'data', name.data), jadwal);
  writeFileSync(join(out, 'data/version.json'), JSON.stringify({ file: name.data, sha256 }));
  // Pemberitahuan: ditulis di src/data/pemberitahuan.json lalu di-deploy. Isi yang salah (tanggal,
  // tingkat, kode lin) menghentikan build, sehingga situs yang sedang tayang tidak ikut rusak.
  const notices = JSON.parse(read('data/pemberitahuan.json'));
  const jd = JSON.parse(jadwal);
  validateNotices(
    notices,
    Object.keys(jd.lines),
    (jd.events || []).map((e) => e.name),
  );
  writeFileSync(join(out, 'data/pemberitahuan.json'), JSON.stringify(notices, null, 2) + '\n');

  const html = read('index.html')
    .replace(/\n\s+/g, '\n') // indentasi hanya untuk sumbernya; tidak ikut dikirim
    .replace(/\s+\/>/g, '/>')
    .replace(/(<[\w-]+|")\n(?=[\w-]+=")/g, '$1 ')
    .replace('{{CSS_URL}}', name.css)
    .replace('{{JS_URL}}', name.js)
    .replaceAll('{{SITE}}', siteUrl())
    .replace('{{CSP}}', cspMeta());
  writeFileSync(join(out, 'index.html'), html);

  writeFileSync(join(out, 'vercel.json'), vercelJson());
  writeFileSync(join(root, 'vercel.json'), rootVercelJson());
  writeFileSync(join(out, '_headers'), headersFile());
  // security.txt (RFC 9116): saluran pelaporan celah keamanan.
  mkdirSync(join(out, '.well-known'), { recursive: true });
  writeFileSync(join(out, '.well-known/security.txt'), securityTxt());
  for (const f of readdirSync(join(root, 'public')))
    copyFileSync(join(root, 'public', f), join(out, f));
  return { html: html.length, css: css.length, js: js.length, data: jadwal.length, name };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = build();
  console.log('dist/ siap:', JSON.stringify(r.name));
  console.log(
    `html ${r.html} B, css ${r.css} B, js ${r.js} B, data ${r.data} B (belum dikompresi)`,
  );
}
