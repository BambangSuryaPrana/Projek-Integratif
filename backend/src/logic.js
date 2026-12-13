// Aturan bisnis: perhitungan kas, data laporan harian, riwayat revisi.
// Setiap fungsi menerima `c` (koneksi dalam transaksi) dari db.tx().
const TZ = process.env.TZ_WARUNG || 'Asia/Jakarta';

function todayKey(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
function shiftKey(n) {
  return todayKey(new Date(Date.now() + n * 86400000));
}
function jam(d = new Date()) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace('.', ':');
}

class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const labelSumber = (v) => ({ laci: 'Uang laci', transfer: 'Transfer', pribadi: 'Uang pribadi owner' }[v] || v);

// Pastikan baris laporan tanggal ini ada. kunci=true mengunci baris selama transaksi (cegah dua kasir bertabrakan).
async function pastikanHari(c, tanggal, kunci = false) {
  await c.q('INSERT INTO laporan_harian (tanggal) VALUES ($1) ON CONFLICT (tanggal) DO NOTHING', [tanggal]);
  return c.one(`SELECT * FROM laporan_harian WHERE tanggal=$1${kunci ? ' FOR UPDATE' : ''}`, [tanggal]);
}

async function ambilTransaksi(c, dari, sampai = dari, hanyaDisetujui = false) {
  const join = hanyaDisetujui ? `JOIN laporan_harian l ON l.tanggal=t.tanggal AND l.status='disetujui'` : '';
  const trx = await c.q(`SELECT t.* FROM transaksi t ${join} WHERE t.tanggal BETWEEN $1 AND $2 ORDER BY t.tanggal, t.id`, [dari, sampai]);
  const items = await c.q(`SELECT i.* FROM transaksi_item i JOIN transaksi t ON t.id=i.transaksi_id ${join} WHERE t.tanggal BETWEEN $1 AND $2 ORDER BY i.id`, [dari, sampai]);
  const per = {};
  items.forEach((i) => { (per[i.transaksi_id] = per[i.transaksi_id] || []).push(i); });
  return trx.map((t) => ({ ...t, items: per[t.id] || [] }));
}

// Kas seharusnya = modal awal + penjualan tunai - pengeluaran dari uang laci.
// QRIS, Shopee, pengeluaran transfer, dan uang pribadi owner tidak memengaruhi laci.
function ringkas(h, trx, keluar) {
  const ok = trx.filter((t) => t.status === 'selesai');
  const m = (k) => ok.filter((t) => t.metode === k).reduce((a, t) => a + t.total, 0);
  const laci = keluar.filter((k) => k.sumber === 'laci').reduce((a, k) => a + k.nominal, 0);
  const semua = keluar.reduce((a, k) => a + k.nominal, 0);
  const shopeeBersih = ok
    .filter((t) => t.metode === 'shopee' && t.shopee_potongan != null)
    .reduce((a, t) => a + t.total - t.shopee_potongan, 0);
  const tunai = m('tunai'), qris = m('qris'), shopee = m('shopee');
  const kas = (h.modal_awal || 0) + tunai - laci;
  return {
    tunai, qris, shopee, shopeeBersih,
    total: tunai + qris + shopee,
    laci, lain: semua - laci, kas,
    selisih: h.uang_fisik == null ? null : h.uang_fisik - kas,
  };
}

async function hariLengkap(c, tanggal) {
  const h = await pastikanHari(c, tanggal);
  const trx = await ambilTransaksi(c, tanggal);
  const keluar = await c.q('SELECT * FROM pengeluaran WHERE tanggal=$1 ORDER BY id', [tanggal]);
  const koreksi = await c.q('SELECT * FROM permintaan_koreksi WHERE tanggal=$1 ORDER BY id', [tanggal]);
  const riwayat = await c.q('SELECT * FROM riwayat_revisi WHERE tanggal=$1 ORDER BY id', [tanggal]);
  return { ...h, transaksi: trx, pengeluaran: keluar, koreksi, riwayat, ringkasan: ringkas(h, trx, keluar) };
}

async function catatRiwayat(c, tanggal, pengguna, field, lama, baru, alasan) {
  await c.q('INSERT INTO riwayat_revisi (tanggal,waktu,pengguna,field,nilai_lama,nilai_baru,alasan) VALUES ($1,$2,$3,$4,$5,$6,$7)',
    [tanggal, jam(), pengguna, field, String(lama), String(baru), alasan || '']);
}

// Data boleh diubah selama kasir dibuka, atau saat laporan diminta revisi / dibuka kembali
function bisaUbah(h) {
  return h.sesi === 'buka' || ['revisi', 'dibuka'].includes(h.status);
}

async function buatTransaksi(c, tanggal, { metode, pekerja, items, diterima, kembalian, shopee, waktu, status, alasan }) {
  // Kunci per tanggal agar nomor TRX tidak ganda saat dua kasir menyimpan bersamaan
  await c.q('SELECT pg_advisory_xact_lock(hashtext($1))', ['trx-' + tanggal]);
  const n = (await c.one('SELECT COUNT(*)::int n FROM transaksi WHERE tanggal=$1', [tanggal])).n + 1;
  const kode = 'TRX-' + tanggal.replace(/-/g, '') + '-' + String(n).padStart(3, '0');
  const total = items.reduce((a, i) => a + i.harga * i.qty, 0);
  const t = await c.one(`INSERT INTO transaksi (kode,tanggal,waktu,pekerja,metode,total,diterima,kembalian,status,alasan_batal,shopee_no,shopee_potongan,shopee_status,shopee_tgl_cair)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`, [
    kode, tanggal, waktu || jam(), pekerja, metode, total,
    diterima || 0, kembalian || 0, status || 'selesai', alasan || '',
    shopee ? shopee.no : null, shopee ? shopee.potongan : null,
    shopee ? shopee.status : null, shopee ? shopee.tgl : null,
  ]);
  for (const i of items) {
    await c.q('INSERT INTO transaksi_item (transaksi_id,menu_id,nama,harga,qty) VALUES ($1,$2,$3,$4,$5)', [t.id, i.menu_id, i.nama, i.harga, i.qty]);
  }
  return t.id;
}

// Ubah daftar [nama menu, jumlah] menjadi item transaksi (dipakai data contoh)
async function itemsDariNama(c, list) {
  const out = [];
  for (const [nama, qty] of list) {
    const m = await c.one('SELECT * FROM menu WHERE nama=$1 ORDER BY id LIMIT 1', [nama]);
    if (m) out.push({ menu_id: m.id, nama: m.nama, harga: m.harga, qty });
  }
  return out;
}

async function tambahPengeluaran(c, tanggal, { ket, nominal, sumber, pekerja, nota, waktu }) {
  const r = await c.one('INSERT INTO pengeluaran (tanggal,waktu,pekerja,keterangan,nominal,sumber,nota) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',
    [tanggal, waktu || jam(), pekerja, ket, nominal, sumber, nota || null]);
  return r.id;
}

module.exports = {
  todayKey, shiftKey, jam, AppError, rp, labelSumber, pastikanHari, ambilTransaksi, ringkas,
  hariLengkap, catatRiwayat, bisaUbah, buatTransaksi, itemsDariNama, tambahPengeluaran,
};
