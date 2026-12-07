// Parsing Gapeka menjadi daftar perjalanan (T) dan rangkaian Full Racket (TC).
import { N, PRE, SN, SQ, VM, VP, EX, BF, ROWS } from './data.js';
import { mn } from './time.js';

// Baris: "<no KA> <jenis M|P|N|Q> <stasiun awal> <jam...>"; "Ls" = KA tidak berhenti.
export const parseTrips = (rows) =>
  rows
    .map((l) => l.trim())
    .filter((l) => /^\S+\s+[MPNQ]\s/.test(l))
    .map((l) => {
      const p = l.split(/\s+/);
      const seq = {
        M: [...PRE, ...VM, 'KPB', 'JAKK'],
        P: [...PRE, ...VP, 'KPB', 'JAKK'],
        N: SN,
        Q: SQ,
      }[p[1]];
      const i = seq.indexOf(p[2]);
      let pv = -1;
      return {
        no: p[0],
        ty: p[1],
        via: 'MN'.includes(p[1]) ? 'via Manggarai' : 'via Pasar Senen',
        st: p.slice(3).map((x, k) => {
          if (x == 'Ls') return [seq[i + k], null];
          let m = mn(x);
          if (m < pv) m += 1440;
          pv = m;
          return [seq[i + k], m];
        }),
      };
    });

export const T = parseTrips(ROWS);

// Penumpang boleh naik di stasiun ini? KA tertentu baru melayani penumpang mulai stasiun tertentu.
export const canBoard = (t, code) => {
  const first = BF[t.no];
  if (!first) return true;
  return t.st.findIndex((s) => s[0] == code) >= t.st.findIndex((s) => s[0] == first);
};

export const dst = (t) => (t.ty == 'C' ? 'Kampung Bandan' : N[t.st[t.st.length - 1][0]]);

export const partner = (t) => {
  if (!/^(55|60)/.test(t.no) || ['6089', '6091', '6093'].includes(t.no)) return null;
  const m = /^(\d{4})([A-Z]?)$/.exec(t.no);
  if (!m) return null;
  const n = +m[1];
  if (EX[t.no]) return String(EX[t.no]);
  // Nomor ganjil berpasangan dengan nomor berikutnya, akhiran huruf ikut (6057A dengan 6058A).
  return n % 2 ? String(n + 1) + m[2] : null;
};

export const buildCombined = (trips) => {
  const out = [];
  trips.forEach((t) => {
    const k = t.ty == 'P' && /^60/.test(t.no) ? 'P' : t.ty == 'M' && /^55/.test(t.no) ? 'M' : '';
    if (!k) return;
    const pr = partner(t);
    const u = trips.find((x) => x.no == pr && x.ty == (k == 'P' ? 'N' : 'Q'));
    if (!u) return;
    out.push({
      k,
      no: t.no + ' → ' + u.no,
      ty: 'C',
      via: 'via Pasar Senen',
      rl: N[t.st[0][0]] + ' → Kampung Bandan → ' + N[u.st[u.st.length - 1][0]],
      note:
        'Tetap di kereta · lanjut KA ' +
        u.no +
        ' di Kampung Bandan · jeda ' +
        (u.st[0][1] - t.st[t.st.length - 1][1]) +
        ' menit',
      st: [...t.st, [...u.st[0], 'dep'], ...u.st.slice(1)],
    });
  });
  return out;
};

export const TC = buildCombined(T);
