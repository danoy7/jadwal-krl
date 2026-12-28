// Stasiun terdekat dari sebuah titik. Jaraknya garis lurus, bukan jarak jalan kaki.
const RAD = Math.PI / 180;
export function km([la1, ln1], [la2, ln2]) {
  const s = Math.sin(((la2 - la1) * RAD) / 2);
  const t = Math.sin(((ln2 - ln1) * RAD) / 2);
  return 12742 * Math.asin(Math.sqrt(s * s + Math.cos(la1 * RAD) * Math.cos(la2 * RAD) * t * t));
}
// at: [lintang, bujur]; stations: { kode: [lintang, bujur] }. Hasil: [kode, km], terdekat lebih dulu.
export const nearest = (at, stations) =>
  Object.entries(stations)
    .map(([c, p]) => [c, km(at, p)])
    .sort((x, y) => x[1] - y[1]);
export const kmTxt = (d) =>
  d < 1 ? `${Math.max(1, Math.round(d * 10)) * 100} m` : `${d.toFixed(1).replace('.', ',')} km`;
