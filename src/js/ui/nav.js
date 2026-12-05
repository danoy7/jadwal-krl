const VW = ['v1', 'v3', 'v4', 'v5'];
function showV(m) {
  document
    .querySelectorAll('#mn button')
    .forEach((y) => y.classList.toggle('on', y.dataset.m == m));
  VW.forEach((v) => (document.getElementById(v).hidden = v != m));
  if (m == 'v3') {
    document.getElementById('pbd')._sig = null;
    ppr();
  }
  if (m == 'v5') mapUpd();
  window.scrollTo({ top: 0 });
}
document.querySelectorAll('#mn button').forEach((x) => (x.onclick = () => showV(x.dataset.m)));
document.querySelectorAll('.lnk').forEach((x) => (x.onclick = () => showV(x.dataset.go)));
let V = '';
A.addEventListener('change', syV);
B.addEventListener('change', syV);
document.querySelectorAll('#g button').forEach(
  (x) =>
    (x.onclick = () => {
      V = x.dataset.v;
      document.querySelectorAll('#g button').forEach((y) => y.classList.toggle('on', y == x));
      go();
    }),
);
document.getElementById('sw').onclick = () => {
  const a0 = A.value,
    b0 = B.value;
  A.value = b0;
  fillB();
  B.value = a0;
  syA();
  syB();
  rfv();
};
function fillB() {
  const old = B.value;
  B.innerHTML = '';
  ALFA.filter((c) => c != A.value).forEach((c) => B.add(new Option(N[c], c)));
  if (old && old != A.value) B.value = old;
  syB();
}
A.onchange = fillB;
document.getElementById('go').onclick = go;
fillB();
B.value = 'THB';
syA();
syB();
document.getElementById('s').textContent = 'Pilih stasiun dan jam, lalu tekan Lihat jadwal.';
