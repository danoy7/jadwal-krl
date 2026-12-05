// Utilitas waktu. Semua menit dihitung dari tengah malam, zona Asia/Jakarta.
export const mn = (x) => +x.slice(0, 2) * 60 + +x.slice(2);

export const fm = (m) => {
  m %= 1440;
  return String((m / 60) | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};

const jakarta = (now) => new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));

export const nowMin = (now = new Date()) => {
  const d = jakarta(now);
  return d.getHours() * 60 + d.getMinutes();
};

export function nowF(now = new Date()) {
  const d = jakarta(now);
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
}

export const dm = (m) =>
  m > 59 ? ((m / 60) | 0) + ' jam' + (m % 60 ? ' ' + (m % 60) + ' menit' : '') : m + ' menit';
