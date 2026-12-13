// Data contoh: 6 hari laporan disetujui (Tabel 4.4) dan data hari ini untuk uji coba
const L = require('./logic');

async function seedHariLalu(c) {
  for (let n = 1; n <= 6; n++) {
    const k = L.shiftKey(-n);
    const ada = await c.one('SELECT sesi FROM laporan_harian WHERE tanggal=$1', [k]);
    if (ada && ada.sesi) continue;
    await L.pastikanHari(c, k);
    await c.q(`UPDATE laporan_harian SET sesi='tutup',modal_awal=500000,dibuka_oleh='Pekerja A',jam_buka='07:00',ditutup_oleh='Pekerja B',jam_tutup='21:00' WHERE tanggal=$1`, [k]);
    const pagi = n % 2 ? 'Pekerja A' : 'Pekerja B', sore = n % 2 ? 'Pekerja B' : 'Pekerja A';
    await L.buatTransaksi(c, k, { metode: 'tunai', pekerja: pagi, items: await L.itemsDariNama(c, [['Seblak Original', 2 + (n % 3)]]), waktu: '09:30' });
    await L.buatTransaksi(c, k, { metode: 'qris', pekerja: sore, items: await L.itemsDariNama(c, [['Seblak Ceker', 1], ['Es Teh Manis', 1]]), waktu: '13:10' });
    await L.buatTransaksi(c, k, { metode: 'shopee', pekerja: pagi, items: await L.itemsDariNama(c, [['Seblak Komplit', 2]]), waktu: '15:20',
      shopee: { no: 'SHP-' + k.replace(/-/g, '') + '-01', potongan: 10000, status: 'Dicairkan', tgl: k } });
    await L.buatTransaksi(c, k, { metode: 'tunai', pekerja: sore, items: await L.itemsDariNama(c, [['Seblak Komplit', 1], ['Es Jeruk', 1]]), waktu: '19:45' });
    await L.tambahPengeluaran(c, k, { ket: 'Belanja bahan baku', nominal: 90000 + n * 5000, sumber: 'laci', pekerja: pagi, waktu: '08:30' });
    await L.tambahPengeluaran(c, k, { ket: 'Bayar gas', nominal: 75000, sumber: 'transfer', pekerja: sore, waktu: '17:00' });
    const h = await L.hariLengkap(c, k);
    await c.q(`UPDATE laporan_harian SET uang_fisik=$1,status='disetujui' WHERE tanggal=$2`, [h.ringkasan.kas, k]);
  }
}

// Dimuat sekali saat database baru dibuat (matikan dengan SEED=0)
async function seedJikaKosong(c) {
  if (process.env.SEED === '0') return;
  const n = (await c.one('SELECT COUNT(*)::int n FROM laporan_harian')).n;
  if (!n) await seedHariLalu(c);
}

async function muatContohHariIni(c) {
  const k = L.todayKey();
  const h = await L.pastikanHari(c, k, true);
  const n = (await c.one('SELECT COUNT(*)::int n FROM transaksi WHERE tanggal=$1', [k])).n;
  if (h.sesi || n) throw new L.AppError(409, 'Data hari ini sudah ada.');
  await c.q(`UPDATE laporan_harian SET sesi='buka',modal_awal=500000,dibuka_oleh='Pekerja A',jam_buka=$1 WHERE tanggal=$2`, [L.jam(), k]);
  const it = (l) => L.itemsDariNama(c, l);
  await L.buatTransaksi(c, k, { metode: 'tunai', pekerja: 'Pekerja A', items: await it([['Seblak Original', 10]]), diterima: 150000 });
  await L.buatTransaksi(c, k, { metode: 'qris', pekerja: 'Pekerja A', items: await it([['Seblak Ceker', 1], ['Es Teh Manis', 1]]), diterima: 25000 });
  await L.buatTransaksi(c, k, { metode: 'shopee', pekerja: 'Pekerja A', items: await it([['Seblak Komplit', 4]]), shopee: { no: 'SHP-UJI-0001', potongan: null, status: 'Menunggu', tgl: null } });
  await L.buatTransaksi(c, k, { metode: 'tunai', pekerja: 'Pekerja A', items: await it([['Es Jeruk', 1]]), status: 'batal', alasan: 'Pembeli tidak jadi membeli' });
  await L.buatTransaksi(c, k, { metode: 'tunai', pekerja: 'Pekerja B', items: await it([['Seblak Ceker', 7], ['Es Teh Manis', 2]]), diterima: 150000 });
  await L.tambahPengeluaran(c, k, { ket: 'Belanja bahan baku', nominal: 100000, sumber: 'laci', pekerja: 'Pekerja A' });
  await L.tambahPengeluaran(c, k, { ket: 'Bayar listrik', nominal: 50000, sumber: 'pribadi', pekerja: 'Pekerja A' });
  await L.tambahPengeluaran(c, k, { ket: 'Beli gas', nominal: 75000, sumber: 'transfer', pekerja: 'Pekerja B' });
}

module.exports = { seedHariLalu, seedJikaKosong, muatContohHariIni };
