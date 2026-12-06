#!/usr/bin/env node
// Build tanpa dependensi. Hasil (dist/):
//   index.html                 kerangka kecil, selalu divalidasi ulang (no-cache)
//   assets/app.<hash>.js|css   kode dan gaya, di-cache lama (nama berhash)
//   assets/logo.<hash>.png
//   data/version.json          penunjuk versi data, ~100 byte, tidak di-cache
//   data/jadwal.<hash>.json    Gapeka (dimini-fikasi), di-cache lama, diunduh ulang hanya jika berubah
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cspMeta, vercelJson, headersFile } from './headers.js';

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
  'js/core/fare.js',
  'js/core/transfers.js',
  'js/core/board.js',
  'js/ui/cari.js',
  'js/ui/station.js',
  'js/ui/map.js',
  'js/ui/nav.js',
  'js/ui/extras.js',
  'js/ui/trainpos.js',
  'js/ui/misc.js',
  'js/ui/pembaruan.js',
];
export const STYLES = ['base.css', 'board.css', 'map.css', 'components.css'];

// Mengubah modul ESM menjadi satu skrip: JSON kecil diinline, jadwal.json dimuat saat berjalan,
// import dibuang, export dilepas. Seluruhnya dibungkus fungsi async agar bisa menunggu data.
export function bundleJs(modules = MODULES) {
  const body = modules
    .map((m) => {
      let code = read(m);
      code = code.replace(
        /import\s+(\w+)\s+from\s+'([^']+\.json)'\s+with\s+\{\s*type:\s*'json'\s*\};?/g,
        (_, name, file) => {
          if (file.endsWith('/jadwal.json')) return ''; // `jadwal` disediakan pemuat di bawah
          const json = JSON.stringify(
            JSON.parse(readFileSync(join(dirname(src(m)), file), 'utf8')),
          );
          return `const ${name}=${json};`;
        },
      );
      code = code.replace(/^import\s[^;]+;\s*$/gm, '');
      code = code.replace(/^export\s+(?=(const|let|function|class|async)\b)/gm, '');
      return `/* ${m} */\n${code}`;
    })
    .join('\n');
  const prelude = `/* pemuat */\n`;
  const loader =
    'installErrorBanner();\nlet jadwal;\ntry {\n  jadwal = await loadJadwal();\n} catch (e) {\n  showBootError(e);\n  return;\n}\n';
  const first = body.indexOf('/* js/core/data.js */');
  return (
    '(async () => {\n' +
    prelude +
    body.slice(0, first) +
    loader +
    body.slice(first) +
    '\nbootDone();\n})();\n'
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
  try {
    return execFileSync(bin, ['--minify', `--loader=${loader}`], {
      input: code,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  } catch (e) {
    // esbuild rusak atau untuk sistem operasi lain (mis. node_modules dari Mac ikut ter-commit): lanjut tanpa minifikasi
    console.warn(
      'peringatan: esbuild gagal dijalankan, memakai kode tanpa minifikasi (' +
        (e.code || e.status) +
        ')',
    );
    return code;
  }
}

export function build() {
  const out = join(root, 'dist');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'assets'), { recursive: true });
  mkdirSync(join(out, 'data'), { recursive: true });

  const css = minify(STYLES.map((f) => read('css', f)).join('\n'), 'css');
  const js = minify(bundleJs(), 'js');
  const logo = readFileSync(src('assets/logo.png'));
  const jadwal = JSON.stringify(JSON.parse(read('data/jadwal.json')));
  const sha256 = createHash('sha256').update(jadwal).digest('hex');

  const name = {
    css: `assets/app.${hash(css)}.css`,
    js: `assets/app.${hash(js)}.js`,
    logo: `assets/logo.${hash(logo)}.png`,
    data: `jadwal.${hash(jadwal)}.json`,
  };
  writeFileSync(join(out, name.css), css);
  writeFileSync(join(out, name.js), js);
  writeFileSync(join(out, name.logo), logo);
  writeFileSync(join(out, 'data', name.data), jadwal);
  writeFileSync(join(out, 'data/version.json'), JSON.stringify({ file: name.data, sha256 }));

  const html = read('index.html')
    .replace('{{CSS_URL}}', name.css)
    .replace('{{JS_URL}}', name.js)
    .replace('{{LOGO_URL}}', name.logo)
    .replace('{{CSP}}', cspMeta());
  writeFileSync(join(out, 'index.html'), html);
  writeFileSync(join(out, 'vercel.json'), vercelJson());
  // Vercel membaca pengaturan dan header dari vercel.json di akar proyek, bukan dari dist/.
  writeFileSync(join(root, 'vercel.json'), vercelJson(true));
  writeFileSync(join(out, '_headers'), headersFile());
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
