// Kartu pemberitahuan. Butuh esc, ico, fdate, LEVELS, dan jadwal (untuk daftar KA suatu acara).
const NLV_IC = { info: 'i', penting: '!', gangguan: '⚠' };

const nLines = (n) => n.lines.map((k) => ico(k, 'xs')).join('');
const nTheme = (n) => (n.theme ? ' tm tm-' + n.theme : '');
const nEvent = (n) => EV.find((e) => e.name == n.event);
const nWhen = (n) =>
  n.dates.length
    ? fdates(n.dates)
    : nEvent(n)
      ? `Malam ${fdates(nEvent(n).dates)}`
      : n.from && n.until
        ? `${fdate(n.from)}–${fdate(n.until.slice(0, 10))}`
        : n.from
          ? `Mulai ${fdate(n.from)}`
          : n.until
            ? `Sampai ${fdate(n.until.slice(0, 10))}`
            : '';
// Daftar KA suatu acara dari jadwal.json: dikelompokkan per lin, satu baris per rute.
function nTrips(n) {
  const ev = nEvent(n);
  if (!ev) return '';
  const by = new Map();
  T.filter((t) => t.ev && t.ev.name == ev.name)
    .sort((x, y) => x.st[0][1] - y.st[0][1])
    .forEach((t) => {
      const k = `${t.st[0][0]}|${last(t)[0]}`;
      if (!by.has(t.line)) by.set(t.line, new Map());
      const g = by.get(t.line);
      g.set(k, [...(g.get(k) || []), [t.st[0][1], last(t)[1]]]);
    });
  return LK.filter((k) => by.has(k))
    .map(
      (k) =>
        `<section class="ntl"><h4>${ico(k, 'sm')}${esc(LINES[k].name)}</h4><ul>${[...by.get(k)]
          .map(([r, ms]) => {
            const [a, b] = r.split('|');
            return `<li><span>${esc(N[a])} → ${esc(N[b])}</span><span class="ntj">${ms.map(([m, z]) => `<span><b>${fm(m)}</b>–${fm(z)}</span>`).join('')}</span></li>`;
          })
          .join('')}</ul></section>`,
    )
    .join('');
}
const nPart = (x) =>
  x.list
    ? `<ul class="ntu">${x.list.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`
    : `<p>${esc(x.p)}</p>`;
// Paragraf pertama = inti; daftar KA menyusul, lalu sisanya sebagai catatan.
function nCard(n) {
  const [first, ...rest] = bodyParts(n.body).map(nPart);
  const trips = nTrips(n);
  return `<article class="nt lv-${n.level}${nTheme(n)}"><div class="nth"><span class="nlv"><i aria-hidden="true">${NLV_IC[n.level]}</i>${esc(LEVELS[n.level])}</span>${trips ? '' : `<span class="ics">${nLines(n)}</span>`}</div><h3>${esc(n.title)}</h3>${nWhen(n) ? `<p class="nwh">${IC.cal}${esc(nWhen(n))}</p>` : ''}${first || ''}${trips ? `<p class="ntk">Waktu berangkat dan tiba</p>${trips}` : ''}${rest.join('')}</article>`;
}
