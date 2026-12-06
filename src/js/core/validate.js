// Validasi ketat data jadwal sebelum dipakai (gagal tertutup). Lapis pertama pelindung XSS dan
// data rusak: teks dari data tidak boleh memuat karakter markup, dan setiap baris harus berbentuk Gapeka.
const CODE = /^[A-Z0-9]{2,6}$/;
const NAME = /^[\p{L}\p{N} .'()/-]{1,40}$/u;
const NOTE = /^[\p{L}\p{N} .,-]{1,120}$/u;
const NO = /^\d{4}[A-Z]?$/;
const ROW = /^\d{4}[A-Z]?\s+[MPNQ]\s+[A-Z0-9]{2,6}(\s+(\d{4}|Ls))+$/;

function fail(msg) {
  throw new Error('data jadwal tidak valid: ' + msg);
}
const obj = (v, what) => (v && typeof v === 'object' && !Array.isArray(v) ? v : fail(what));
const arr = (v, what) => (Array.isArray(v) ? v : fail(what));

export function validateJadwal(d) {
  obj(d, 'bukan objek');
  const st = obj(d.stations, 'stations');
  for (const [c, n] of Object.entries(st)) {
    if (!CODE.test(c)) fail('kode stasiun ' + c);
    if (typeof n !== 'string' || !NAME.test(n)) fail('nama stasiun ' + c);
  }
  const known = (c, what) => (CODE.test(c) && st[c] ? c : fail(what + ' ' + c));
  arr(d.order, 'order').forEach((c) => known(c, 'order'));
  const seq = obj(d.sequences, 'sequences');
  for (const k of ['PRE', 'C', 'SN', 'SQ', 'VM', 'VP']) {
    arr(seq[k], 'sequences.' + k).forEach((c) => known(c, 'sequences.' + k));
  }
  arr(d.fullRacket, 'fullRacket').forEach((n) => NO.test(n) || fail('fullRacket ' + n));
  if (d.pembaruan !== undefined) {
    const u = obj(d.pembaruan, 'pembaruan');
    const txt = (x, w) => (typeof x === 'string' && NOTE.test(x) ? x : fail('pembaruan ' + w));
    if (typeof u.id !== 'string' || !/^[0-9A-Za-z-]{1,24}$/.test(u.id)) fail('pembaruan id');
    txt(u.tanggal, 'tanggal');
    txt(u.judul, 'judul');
    const pts = arr(u.poin, 'pembaruan.poin');
    if (pts.length > 6) fail('pembaruan poin');
    pts.forEach((x) => txt(x, 'poin'));
  }
  for (const [n, t] of Object.entries(obj(d.notes, 'notes'))) {
    if (!NO.test(n) || typeof t !== 'string' || !NOTE.test(t)) fail('catatan ' + n);
  }
  for (const [n, c] of Object.entries(obj(d.boardFrom, 'boardFrom'))) {
    if (!NO.test(n)) fail('boardFrom ' + n);
    known(c, 'boardFrom ' + n);
  }
  for (const [c, slug] of Object.entries(obj(d.cctv, 'cctv'))) {
    known(c, 'cctv');
    if (typeof slug !== 'string' || !/^[a-z0-9-]{2,30}$/.test(slug)) fail('cctv ' + c);
  }
  for (const [a, b] of Object.entries(obj(d.partner, 'partner'))) {
    if (!NO.test(a) || !NO.test(String(b))) fail('partner ' + a);
  }
  const dist = obj(d.distance, 'distance');
  const nums = (o, what) =>
    Object.values(obj(o, what)).forEach(
      (x) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 && x < 500) || fail(what),
    );
  nums(dist.express, 'distance.express');
  nums(dist.loop, 'distance.loop');
  if (typeof dist.loopTotal !== 'number' || !(dist.loopTotal > 0 && dist.loopTotal < 500)) {
    fail('distance.loopTotal');
  }
  const rows = arr(d.rows, 'rows');
  if (rows.length < 1 || rows.length > 5000) fail('jumlah baris');
  rows.forEach((r) =>
    typeof r === 'string' && ROW.test(r.trim()) ? 0 : fail('baris ' + String(r).slice(0, 30)),
  );
  return d;
}
