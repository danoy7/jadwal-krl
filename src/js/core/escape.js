// Pelindung XSS lapis kedua: setiap teks dari data yang masuk ke innerHTML harus lewat esc().
export function esc(v) {
  return String(v).replace(
    /[&<>"'`]/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' })[c],
  );
}
// Milik objek itu sendiri, bukan warisan prototipe. (Object.hasOwn belum ada di Safari sebelum 15.4.)
export const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
