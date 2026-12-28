// Pencocokan nama stasiun yang memaafkan salah ketik ringan dan mengenali singkatan umum.
import { own } from './escape.js';

export const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '');

const SHORT = {
  jkt: 'jakarta',
  tj: 'tanjung',
  tjg: 'tanjung',
  tnh: 'tanah',
  kp: 'kampung',
  kpg: 'kampung',
  ps: 'pasar',
  psr: 'pasar',
  bks: 'bekasi',
  bgr: 'bogor',
  dpk: 'depok',
  tng: 'tangerang',
  mgr: 'manggarai',
  st: '',
  sta: '',
  stasiun: '',
};
// "jkt kota" menjadi "jakartakota"; kata "stasiun" di depan diabaikan.
export const expand = (q) =>
  q
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((w) => (own(SHORT, w) ? SHORT[w] : w))
    .join('');

// Jumlah huruf yang salah bila q dianggap awalan s (huruf hilang, lebih, tertukar, atau keliru).
export function prefixDist(q, s) {
  let p2 = [];
  let p = Array.from({ length: s.length + 1 }, (_, j) => j);
  for (let i = 1; i <= q.length; i++) {
    const c = [i];
    for (let j = 1; j <= s.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (q[i - 1] != s[j - 1]));
      if (i > 1 && j > 1 && q[i - 1] == s[j - 2] && q[i - 2] == s[j - 1])
        c[j] = Math.min(c[j], p2[j - 2] + 1);
    }
    [p2, p] = [p, c];
  }
  return Math.min(...p);
}

// Sebutan lain yang umum dipakai penumpang.
const ALIAS = {
  'Bandara Soekarno-Hatta': ['soetta', 'cgk', 'cengkareng', 'airport', 'basoetta'],
  'Sudirman Baru': ['bnicity'],
};

// 0 = memuat kata kunci, 1 atau 2 = jumlah salah ketik, Infinity = tidak cocok.
// Kurang dari 4 huruf harus tepat; mulai 8 huruf boleh salah dua.
export function matchName(query, name) {
  const n = norm(name);
  const qs = [...new Set([norm(query), expand(query)])].filter(Boolean);
  if (!qs.length) return norm(query) ? Infinity : 0;
  const also = own(ALIAS, name) ? ALIAS[name] : [];
  if (qs.some((q) => n.includes(q) || (q.length > 2 && also.some((x) => x.startsWith(q)))))
    return 0;
  const words = name.split(/[^A-Za-z0-9]+/).filter(Boolean);
  let best = Infinity;
  for (const q of qs) {
    const max = q.length < 4 ? 0 : q.length < 8 ? 1 : 2;
    for (let i = 0; i < words.length; i++) {
      const d = prefixDist(q, norm(words.slice(i).join('')));
      if (d <= max && d < best) best = d;
    }
  }
  return best;
}
