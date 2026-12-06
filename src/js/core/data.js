// Data statis aplikasi. Sumber: src/data/*.json (diedit di sana, bukan di sini).
import jadwal from '../../data/jadwal.json' with { type: 'json' };
import transit from '../../data/transit.json' with { type: 'json' };
import peta from '../../data/peta.json' with { type: 'json' };

export const N = jadwal.stations; // kode stasiun -> nama
export const ORDER = jadwal.order; // urutan sepanjang jalur
export const ALFA = [...jadwal.order].sort((x, y) =>
  jadwal.stations[x].localeCompare(jadwal.stations[y], 'id'),
); // urutan A-Z untuk semua pilihan stasiun
export const { PRE, C, SN, SQ, VM, VP } = jadwal.sequences; // urutan stasiun per jenis KA
export const FR = jadwal.fullRacket; // nomor KA Full Racket
export const BF = jadwal.boardFrom; // KA -> stasiun pertama yang boleh dipakai naik (sebelumnya tanpa penumpang)
export const UPD = jadwal.pembaruan || null; // pengumuman perubahan jadwal (tampil sekali per id)
export const CCTV = jadwal.cctv; // kode stasiun -> nama di cctv-stasiun.kemenhub.go.id (hanya yang sudah terbukti)
export const NT = jadwal.notes; // catatan khusus per KA
export const EX = jadwal.partner; // pasangan KA Full Racket
export const EK = jadwal.distance.express; // km kumulatif lintas Cikarang
export const LC = jadwal.distance.loop; // km kumulatif lintas loop
export const LT = jadwal.distance.loopTotal; // panjang loop
export const ROWS = jadwal.rows; // baris Gapeka mentah
export const LNM = transit.lines; // data moda transit
export const TRN = transit.stations; // moda transit per stasiun
export const MP = peta.positions; // koordinat stasiun di peta
export const LOW = peta.lowerBranch; // stasiun lintas bawah peta
