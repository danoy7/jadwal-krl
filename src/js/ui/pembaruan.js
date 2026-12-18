// ===== Pengumuman perubahan jadwal: tampil satu kali per pembaruan =====
// Pengguna baru tidak melihatnya (tidak ada yang dibandingkan). Pengguna lama melihatnya sekali
// setiap `pembaruan.id` di jadwal.json berubah, sampai menekan "Mengerti".
{
  const box = document.getElementById('upd');
  const seen = LS.get('krl_upd', null);
  if (box && UPD) {
    if (typeof seen !== 'string') LS.set('krl_upd', UPD.id);
    else if (seen !== UPD.id) {
      box.innerHTML = `<details><summary>Pembaruan jadwal ${esc(UPD.tanggal)}: ${UPD.poin.length} perubahan</summary><b>${esc(UPD.judul)}</b><ul>${UPD.poin.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details><button type="button" id="updx" aria-label="Tutup pengumuman">Tutup</button>`;
      box.hidden = false;
      // Satu pesan pada satu waktu: panduan pengguna baru tidak tampil bersama pengumuman.
      const tur = document.getElementById('tour');
      if (tur) tur.hidden = true;
      document.getElementById('updx').onclick = () => {
        box.hidden = true;
        LS.set('krl_upd', UPD.id);
      };
    }
  }
}
