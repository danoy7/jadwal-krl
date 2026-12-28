// Membuat ikon aplikasi (icon-192/512.png) dan gambar pratinjau tautan (og.png) dari favicon.svg.
// Jalankan dari akar proyek: node tools/merek.mjs (butuh Playwright, lihat devDependencies).
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const svg = readFileSync('public/favicon.svg', 'utf8');
const lines = Object.values(JSON.parse(readFileSync('src/data/jadwal.json', 'utf8')).lines);
const b = await chromium.launch();
const shot = async (w, h, body, path) => {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.setContent(
    `<body style="margin:0;font-family:system-ui,-apple-system,sans-serif">${body}`,
  );
  await p.screenshot({ path });
  await p.close();
};
// Ikon: lingkaran 78% agar tetap utuh saat Android memotongnya menjadi bulat (zona aman 80%).
for (const s of [192, 512])
  await shot(
    s,
    s,
    `<div style="height:100vh;display:grid;place-items:center;background:#0c6fd6"><div style="width:78vw;line-height:0">${svg}</div></div>`,
    `public/icon-${s}.png`,
  );
await shot(
  1200,
  630,
  `<div style="height:630px;box-sizing:border-box;padding:0 80px;display:flex;align-items:center;gap:64px;color:#fff;background:linear-gradient(120deg,#0b63ce,#0b74c0);position:relative">
  <div style="flex:none;width:280px;line-height:0">${svg}</div>
  <div><div style="font-size:76px;font-weight:800;line-height:1.08;letter-spacing:-.02em">Jadwal Commuter Line Jabodetabek</div>
  <div style="font-size:35px;line-height:1.35;margin-top:24px">Cari KRL berikutnya, lengkap dengan tempat pindahnya.</div>
  <div style="font-size:26px;margin-top:28px;opacity:.92">8 lin · Gapeka 2026 · Aplikasi tidak resmi</div></div>
  <div style="position:absolute;inset:auto 0 0;height:18px;display:flex">${lines.map((l) => `<i style="flex:1;background:${l.color}"></i>`).join('')}</div></div>`,
  'public/og.png',
);
await b.close();
