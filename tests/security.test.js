import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { build } from '../scripts/build.js';
import { CSP, SECURITY, cspHeader } from '../scripts/headers.js';

const r = build();
const dist = (p) => readFileSync(new URL('../dist/' + p, import.meta.url), 'utf8');
const html = dist('index.html');

test('HTML: tanpa skrip inline dan tanpa penangan on*= (CSP script-src self berlaku)', () => {
  const scripts = html.match(/<script\b[^>]*>/g) ?? [];
  for (const s of scripts) assert.match(s, /\bsrc=/, 'skrip inline: ' + s);
  assert.ok(
    !/\son[a-z]+\s*=/i.test(html.replace(/<style[\s\S]*?<\/style>/g, '')),
    'penangan inline',
  );
  assert.match(html, /http-equiv="Content-Security-Policy"/);
});

test('CSP: ketat, tanpa eval, inline hanya untuk gaya', () => {
  const h = cspHeader();
  assert.ok(!h.includes('unsafe-eval'));
  assert.deepEqual(CSP['script-src'], ["'self'"]);
  assert.match(h, /frame-ancestors 'none'/);
  assert.match(h, /object-src 'none'/);
  assert.match(h, /base-uri 'none'/);
  assert.match(h, /connect-src 'self'/);
  for (const [k, v] of Object.entries(CSP)) {
    if (k !== 'style-src') assert.ok(!v.includes("'unsafe-inline'"), k);
    assert.ok(!v.includes('*'), k);
  }
});

test('header keamanan ada di vercel.json dan _headers', () => {
  const vj = JSON.parse(dist('vercel.json'));
  const keys = vj.headers[0].headers.map((x) => x.key);
  const hf = dist('_headers');
  for (const k of Object.keys(SECURITY)) {
    assert.ok(keys.includes(k), 'vercel.json ' + k);
    assert.ok(hf.includes(k + ':'), '_headers ' + k);
  }
  for (const k of ['Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy']) {
    assert.ok(Object.hasOwn(SECURITY, k));
  }
});

test('version.json memuat SHA-256 yang cocok dengan berkas data', () => {
  const ver = JSON.parse(dist('data/version.json'));
  const data = readFileSync(new URL('../dist/data/' + ver.file, import.meta.url));
  assert.equal(createHash('sha256').update(data).digest('hex'), ver.sha256);
  assert.ok(Buffer.byteLength(JSON.stringify(ver)) < 130);
  assert.ok(r.html > 0);
});

test('kode aplikasi tidak memakai eval, new Function, document.write', () => {
  const js = dist(r.name.js);
  assert.ok(!/\beval\s*\(/.test(js));
  assert.ok(!/new Function\s*\(/.test(js));
  assert.ok(!/document\.write\s*\(/.test(js));
});

test('vercel.json di akar proyek: build, folder keluaran, dan header sinkron', async () => {
  const { readFileSync } = await import('node:fs');
  const { vercelJson } = await import('../scripts/headers.js');
  const root = readFileSync(new URL('../vercel.json', import.meta.url), 'utf8');
  assert.equal(root, vercelJson(true));
  const j = JSON.parse(root);
  assert.equal(j.outputDirectory, 'dist');
  assert.equal(j.buildCommand, 'npm run build');
});
