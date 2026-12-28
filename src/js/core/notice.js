// Pemberitahuan (info gangguan, perubahan jadwal, dll.) dari data/pemberitahuan.json.
// Berkas ini kecil dan tidak di-cache lama; diubah di src/data/ lalu di-deploy.
// Validasi ketat; isi selalu ditampilkan lewat esc(), tidak pernah sebagai markup.

import { own } from './escape.js';

export const LEVELS = {
  info: 'Informasi',
  penting: 'Penting',
  gangguan: 'Gangguan',
};
export const THEMES = ['bts', 'tahunbaru']; // warna khusus acara; lihat .tm-* di css/pemberitahuan.css
const DATE = /^\d{4}-\d{2}-\d{2}$/;
// `until` boleh memakai jam (WIB): pengumuman hilang tepat pada jam itu.
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const wib = (s) => Date.parse(s + ':00+07:00');
const ID = /^[a-z0-9-]{1,40}$/;
// Tanpa karakter kendali selain baris baru.
const CLEAN = /^[^\u0000-\u0009\u000b-\u001f\u007f]*$/;

function bad(msg) {
  throw new Error('pemberitahuan tidak valid: ' + msg);
}
const str = (v, max, what, min = 0) =>
  typeof v === 'string' && v.length >= min && v.length <= max && CLEAN.test(v) ? v : bad(what);

// Validasi satu pemberitahuan; kode lintas yang dikenal diberikan oleh pemanggil.
// `event`: nama acara di jadwal.json; daftar KA dan tanggalnya ditampilkan otomatis dari sana.
export function validateNotice(n, lines = [], events = []) {
  if (!n || typeof n !== 'object' || Array.isArray(n)) bad('butir');
  if (!ID.test(n.id || '')) bad('id');
  if (!own(LEVELS, n.level)) bad('tingkat ' + n.id);
  str(n.title, 90, 'judul ' + n.id, 1);
  str(n.short || '', 32, 'judul singkat ' + n.id);
  str(n.body || '', 600, 'isi ' + n.id);
  const ln = n.lines || [];
  if (!Array.isArray(ln) || ln.some((k) => !lines.includes(k))) bad('lintas ' + n.id);
  if (n.from && !DATE.test(n.from)) bad('from ' + n.id);
  if (n.until && !DATE.test(n.until) && !(STAMP.test(n.until) && wib(n.until)))
    bad('until ' + n.id);
  if (n.event && !events.includes(n.event)) bad('acara ' + n.id);
  // `dates`: tanggal acaranya, bila berbeda dari masa tampil pengumuman (from–until).
  const dates = n.dates || [];
  if (!Array.isArray(dates) || dates.length > 10 || dates.some((d) => !DATE.test(d)))
    bad('tanggal acara ' + n.id);
  if (n.theme && !THEMES.includes(n.theme)) bad('tema ' + n.id);
  if (n.from && n.until && n.until < n.from) bad('rentang tanggal ' + n.id);
  return {
    id: n.id,
    level: n.level,
    title: n.title.trim(),
    short: (n.short || '').trim(), // dipakai bila ada beberapa pengumuman sekaligus
    body: (n.body || '').trim(),
    lines: ln,
    event: n.event || '',
    theme: n.theme || '',
    dates,
    from: n.from || '',
    until: n.until || '',
  };
}

export function validateNotices(d, lines = [], events = []) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.items)) bad('bentuk');
  if (d.items.length > 30) bad('terlalu banyak');
  const items = d.items.map((n) => validateNotice(n, lines, events));
  if (new Set(items.map((n) => n.id)).size != items.length) bad('id ganda');
  return { updated: typeof d.updated === 'string' && DATE.test(d.updated) ? d.updated : '', items };
}

// Pemberitahuan yang berlaku pada tanggal tertentu, gangguan dan penting lebih dulu.
export function activeNotices(items, day, now = Date.now()) {
  const live = (u) => !u || (STAMP.test(u) ? wib(u) > now : u >= day);
  const rank = { gangguan: 0, penting: 1, info: 2 };
  return items
    .filter((n) => (!n.from || n.from <= day) && live(n.until))
    .sort((a, b) => rank[a.level] - rank[b.level]);
}

// Tanggal tampilan, mis. "6 Desember 2026" (nama bulan ditulis lengkap).
const BLN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
// Beberapa tanggal, mis. "26, 27, dan 29 Desember 2026"; bulan ditulis sekali bila sama.
export function fdates(list) {
  const a = [...list].sort();
  const same = a.every((x) => x.slice(0, 7) == a[0].slice(0, 7));
  const p = a.map((x, i) => (same && i < a.length - 1 ? String(+x.slice(8)) : fdate(x)));
  if (p.length < 3) return p.join(' dan ');
  return `${p.slice(0, -1).join(', ')}, dan ${p[p.length - 1]}`;
}
// Isi pemberitahuan: baris berawalan "- " menjadi daftar, baris lain menjadi paragraf.
export function bodyParts(body) {
  const out = [];
  for (const l of body.split('\n').map((x) => x.trim())) {
    if (!l) continue;
    const li = l.startsWith('- ');
    const prev = out[out.length - 1];
    if (li && prev && prev.list) prev.list.push(l.slice(2));
    else out.push(li ? { list: [l.slice(2)] } : { p: l });
  }
  return out;
}
export const fdate = (s) =>
  DATE.test(s || '') ? `${+s.slice(8)} ${BLN[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}` : '';
