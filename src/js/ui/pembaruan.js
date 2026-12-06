// ===== Pengumuman perubahan jadwal: tampil satu kali per pembaruan =====
// Pengguna baru tidak melihatnya (tidak ada yang dibandingkan). Pengguna lama melihatnya sekali
// setiap `pembaruan.id` di jadwal.json berubah, sampai menekan "Mengerti".
{
  const box = document.getElementById('upd');
  const seen = LS.get('krl_upd', null);
  if (box && UPD) {
    if (typeof seen !== 'string') LS.set('krl_upd', UPD.id);
    else if (seen !== UPD.id) {
      box.innerHTML = `<b>${esc(UPD.judul)}</b><small>${esc(UPD.tanggal)}</small><ul>${UPD.poin.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><button type="button" id="updx">Mengerti</button>`;
      box.hidden = false;
      document.getElementById('updx').onclick = () => {
        box.hidden = true;
        LS.set('krl_upd', UPD.id);
      };
    }
  }
}
