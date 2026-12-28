import { test } from 'node:test';
import assert from 'node:assert/strict';
import middleware, { config, parseBasic } from '../middleware.js';

const env = { ADMIN_USER: 'admin', ADMIN_PASSWORD: 'sandi-uji-panjang-1' };
const req = (auth) =>
  new Request('https://contoh.vercel.app/pengelola', {
    headers: auth ? { authorization: auth } : {},
  });
const basic = (u, p) => 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64');

test('middleware hanya untuk /pengelola', () => {
  assert.deepEqual(config.matcher, ['/pengelola', '/pengelola/:path*']);
});

test('tanpa kredensial di Vercel: tertutup (503), bukan terbuka', async () => {
  for (const e of [{}, { ADMIN_USER: 'a', ADMIN_PASSWORD: 'pendek' }]) {
    const r = await middleware(req(basic('a', 'pendek')), e);
    assert.equal(r.status, 503);
    assert.equal(r.headers.get('cache-control'), 'no-store');
  }
});

test('tanpa login atau sandi salah: 401 dengan tantangan Basic', async () => {
  for (const a of [null, basic('admin', 'salah'), basic('bukan', env.ADMIN_PASSWORD), 'Bearer x']) {
    const r = await middleware(req(a), env);
    assert.equal(r.status, 401, String(a));
    assert.match(r.headers.get('www-authenticate'), /^Basic realm=/);
  }
});

test('login benar: diteruskan ke halaman statis', async () => {
  assert.equal(await middleware(req(basic('admin', env.ADMIN_PASSWORD)), env), undefined);
});

test('sandi harus sama persis: awalan, tambahan, huruf besar, dan karakter nol ditolak', async () => {
  const p = env.ADMIN_PASSWORD;
  for (const x of [p.slice(0, -1), p + 'x', p + '\0', p.toUpperCase(), ' ' + p, ''])
    assert.equal((await middleware(req(basic('admin', x)), env)).status, 401, JSON.stringify(x));
  const e = { ADMIN_USER: 'pengelola', ADMIN_PASSWORD: 'sandi-é-panjang-ü' };
  assert.equal(await middleware(req(basic(e.ADMIN_USER, e.ADMIN_PASSWORD)), e), undefined);
  // Sandi di Vercel yang melebihi batas kiriman tidak boleh cocok dengan potongannya
  const long = { ADMIN_USER: 'admin', ADMIN_PASSWORD: 'a'.repeat(1100) };
  assert.equal((await middleware(req(basic('admin', 'a'.repeat(700))), long)).status, 401);
});

test('pengurai Basic menolak bentuk aneh', () => {
  assert.equal(parseBasic(''), null);
  assert.equal(parseBasic('Basic !!!'), null);
  assert.equal(parseBasic('Basic ' + Buffer.from('tanpa-titik-dua').toString('base64')), null);
  assert.equal(parseBasic('Basic ' + 'A'.repeat(2000)), null);
  assert.deepEqual(parseBasic(basic('a', 'b:c')), { user: 'a', pass: 'b:c' });
});
