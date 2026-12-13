// REST API POS Warung Seblak (Express). Dipakai oleh server lokal (server.js) dan fungsi Vercel (../../api/index.js).
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { siap, tx } = require('./db');
const L = require('./logic');
const { seedJikaKosong, muatContohHariIni } = require('./seed');

// Di Vercel JWT_SECRET wajib diisi; saat lokal memakai nilai pengembangan
const JWT_SECRET = process.env.JWT_SECRET || (process.env.VERCEL ? null : 'rahasia-pengembangan-pos-seblak');

const app = express();
app.use(cors(process.env.CORS_ORIGIN ? { origin: process.env.CORS_ORIGIN.split(',') } : undefined));
app.use(express.json({ limit: '4mb' })); // foto nota dikirim sebagai data URL yang sudah diperkecil

const gagal = (status, pesan) => { throw new L.AppError(status, pesan); };
const angka = (v) => (v === '' || v == null ? NaN : Number(v));
const cekTanggal = (t) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(t || '')) gagal(400, 'Format tanggal tidak valid.'); return t; };

// Setiap permintaan berjalan dalam satu transaksi database: berhasil semua atau batal semua
const h = (fn) => async (req, res) => {
  try {
    await siap(seedJikaKosong);
    const out = await tx((c) => fn(req, c));
    res.json(out);
  } catch (e) {
    if (e instanceof L.AppError) return res.status(e.status).json({ pesan: e.message });
    if (e && e.code === '23505') return res.status(409).json({ pesan: 'Data bentrok dengan data lain. Coba lagi.' });
    console.error(e);
    res.status(500).json({ pesan: e && /DATABASE_URL|JWT_SECRET/.test(e.message) ? e.message : 'Terjadi kesalahan pada server.' });
  }
};

// ---------- Autentikasi ----------
function auth(peran) {
  return (req, res, next) => {
    if (!JWT_SECRET) return res.status(500).json({ pesan: 'JWT_SECRET belum diatur di environment variables.' });
    try {
      req.user = jwt.verify((req.headers.authorization || '').replace(/^Bearer /, ''), JWT_SECRET);
    } catch {
      return res.status(401).json({ pesan: 'Sesi berakhir. Silakan masuk lagi.' });
    }
    if (peran && req.user.peran !== peran) return res.status(403).json({ pesan: 'Akses ditolak untuk peran ini.' });
    next();
  };
}

app.get('/api/health', h(async (req, c) => ({ ok: true, waktu: new Date().toISOString(), db: (await c.one('SELECT version() v')).v.split(' ').slice(0, 2).join(' ') })));

app.get('/api/akun', h((req, c) => c.q('SELECT username,nama,peran,(password_hash IS NOT NULL) perlu_sandi FROM pengguna ORDER BY peran DESC, id')));

app.post('/api/auth/login', h(async (req, c) => {
  if (!JWT_SECRET) gagal(500, 'JWT_SECRET belum diatur di environment variables.');
  const { username, password } = req.body || {};
  const u = await c.one('SELECT * FROM pengguna WHERE username=$1', [username || '']);
  if (!u) gagal(401, 'Akun tidak ditemukan.');
  if (u.password_hash && !bcrypt.compareSync(password || '', u.password_hash)) gagal(401, 'Kata sandi salah. Coba lagi.');
  const user = { id: u.id, username: u.username, nama: u.nama, peran: u.peran };
  return { token: jwt.sign(user, JWT_SECRET, { expiresIn: '12h' }), user };
}));

// ---------- Menu ----------
app.get('/api/menu', auth(), h((req, c) => {
  const semua = req.user.peran === 'owner' && req.query.semua === '1';
  return c.q(`SELECT * FROM menu ${semua ? '' : 'WHERE aktif'} ORDER BY CASE kategori WHEN 'Seblak' THEN 1 WHEN 'Topping' THEN 2 ELSE 3 END, id`);
}));
function validMenu(b) {
  const nama = (b.nama || '').trim(), harga = angka(b.harga), kategori = b.kategori, satuan = (b.satuan || '').trim() || 'porsi';
  if (!nama || !(harga > 0)) gagal(400, 'Isi nama dan harga.');
  if (!['Seblak', 'Topping', 'Minuman'].includes(kategori)) gagal(400, 'Kategori tidak valid.');
  return [nama, kategori, Math.round(harga), satuan];
}
app.post('/api/menu', auth('owner'), h((req, c) => c.one('INSERT INTO menu (nama,kategori,harga,satuan) VALUES ($1,$2,$3,$4) RETURNING *', validMenu(req.body || {}))));
app.put('/api/menu/:id', auth('owner'), h(async (req, c) => {
  const m = await c.one('UPDATE menu SET nama=$1,kategori=$2,harga=$3,satuan=$4 WHERE id=$5 RETURNING *', [...validMenu(req.body || {}), Number(req.params.id) || 0]);
  return m || gagal(404, 'Menu tidak ditemukan.');
}));
app.patch('/api/menu/:id/aktif', auth('owner'), h(async (req, c) => {
  const m = await c.one('UPDATE menu SET aktif=NOT aktif WHERE id=$1 RETURNING *', [Number(req.params.id) || 0]);
  return m || gagal(404, 'Menu tidak ditemukan.');
}));

// ---------- Hari / laporan harian ----------
app.get('/api/hari-ini', auth(), h((req, c) => L.hariLengkap(c, L.todayKey())));
app.get('/api/hari/:tanggal', auth(), h((req, c) => L.hariLengkap(c, cekTanggal(req.params.tanggal))));

app.post('/api/hari-ini/buka', auth('kasir'), h(async (req, c) => {
  const k = L.todayKey(), hr = await L.pastikanHari(c, k, true);
  if (hr.sesi === 'buka') gagal(409, `Sesi kasir tanggal ini sudah dibuka oleh ${hr.dibuka_oleh}. Satu tanggal hanya memiliki satu sesi kasir.`);
  if (hr.sesi === 'tutup') gagal(409, 'Kasir hari ini sudah ditutup.');
  const modal = angka(req.body && req.body.modal);
  if (!(modal >= 0)) gagal(400, 'Isi modal awal.');
  await c.q(`UPDATE laporan_harian SET sesi='buka',modal_awal=$1,dibuka_oleh=$2,jam_buka=$3 WHERE tanggal=$4`, [Math.round(modal), req.user.nama, L.jam(), k]);
  return L.hariLengkap(c, k);
}));

app.post('/api/hari-ini/contoh', auth('kasir'), h(async (req, c) => { await muatContohHariIni(c); return L.hariLengkap(c, L.todayKey()); }));

app.post('/api/transaksi', auth('kasir'), h(async (req, c) => {
  const k = L.todayKey(), hr = await L.pastikanHari(c, k, true), b = req.body || {};
  if (hr.sesi !== 'buka') gagal(409, 'Kasir sedang tidak dibuka.');
  const list = (b.items || []).filter((i) => Number(i.qty) > 0);
  if (!list.length) gagal(400, 'Pilih minimal satu menu.');
  const items = [];
  for (const i of list) {
    const m = await c.one('SELECT * FROM menu WHERE id=$1 AND aktif', [Number(i.menu_id) || 0]);
    if (!m) gagal(400, 'Menu tidak tersedia.');
    items.push({ menu_id: m.id, nama: m.nama, harga: m.harga, qty: Math.round(Number(i.qty)) });
  }
  const total = items.reduce((a, i) => a + i.harga * i.qty, 0);
  const data = { metode: b.metode, pekerja: req.user.nama, items };
  if (b.metode === 'tunai') {
    const d = angka(b.diterima) || 0;
    if (d < total) gagal(400, `Uang tunai kurang. Total ${L.rp(total)}, uang diterima ${L.rp(d)}.`);
    Object.assign(data, { diterima: Math.round(d), kembalian: Math.round(d) - total });
  } else if (b.metode === 'qris') {
    if (!b.qrisMasuk) gagal(400, 'Pastikan pembayaran QRIS sudah masuk.');
    data.diterima = total;
  } else if (b.metode === 'shopee') {
    const no = (b.shopeeNo || '').trim();
    if (!no) gagal(400, 'Isi nomor pesanan Shopee.');
    const pot = angka(b.potongan);
    if (pot > total) gagal(400, 'Potongan melebihi nilai pesanan.');
    data.shopee = { no, potongan: pot > 0 ? Math.round(pot) : null, status: 'Menunggu', tgl: null };
  } else gagal(400, 'Metode pembayaran tidak valid.');
  const id = await L.buatTransaksi(c, k, data);
  return (await L.ambilTransaksi(c, k)).find((t) => t.id === id);
}));

app.post('/api/transaksi/:id/batal', auth('kasir'), h(async (req, c) => {
  const t = await c.one('SELECT * FROM transaksi WHERE id=$1', [Number(req.params.id) || 0]);
  if (!t) gagal(404, 'Transaksi tidak ditemukan.');
  const hr = await L.pastikanHari(c, t.tanggal, true);
  if (t.status === 'batal') gagal(409, 'Transaksi sudah dibatalkan.');
  if (!L.bisaUbah(hr)) gagal(409, 'Laporan terkunci. Ajukan koreksi kepada owner.');
  const alasan = ((req.body && req.body.alasan) || '').trim();
  if (!alasan) gagal(400, 'Alasan pembatalan wajib diisi.');
  await c.q(`UPDATE transaksi SET status='batal',alasan_batal=$1 WHERE id=$2`, [alasan, t.id]);
  if (hr.sesi === 'tutup') await L.catatRiwayat(c, t.tanggal, req.user.nama, 'Status transaksi ' + t.kode, 'selesai', 'batal', alasan);
  return L.hariLengkap(c, t.tanggal);
}));

app.post('/api/pengeluaran', auth('kasir'), h(async (req, c) => {
  const k = L.todayKey(), hr = await L.pastikanHari(c, k, true), b = req.body || {};
  if (hr.sesi !== 'buka') gagal(409, 'Kasir tidak sedang dibuka.');
  const ket = (b.keterangan || '').trim(), nom = angka(b.nominal);
  if (!ket || !(nom > 0)) gagal(400, 'Isi keterangan dan nominal pengeluaran.');
  if (!['laci', 'transfer', 'pribadi'].includes(b.sumber)) gagal(400, 'Sumber dana tidak valid.');
  if (b.nota && !/^data:image\/(jpeg|png|webp);base64,/.test(b.nota)) gagal(400, 'Format foto nota tidak didukung.');
  await L.tambahPengeluaran(c, k, { ket, nominal: Math.round(nom), sumber: b.sumber, pekerja: req.user.nama, nota: b.nota });
  return L.hariLengkap(c, k);
}));

app.put('/api/pengeluaran/:id', auth(), h(async (req, c) => {
  const p = await c.one('SELECT * FROM pengeluaran WHERE id=$1', [Number(req.params.id) || 0]);
  if (!p) gagal(404, 'Pengeluaran tidak ditemukan.');
  const hr = await L.pastikanHari(c, p.tanggal, true), b = req.body || {};
  const ownerBoleh = req.user.peran === 'owner' && hr.status === 'dibuka';
  const kasirBoleh = req.user.peran === 'kasir' && L.bisaUbah(hr);
  if (!ownerBoleh && !kasirBoleh) gagal(409, 'Laporan terkunci. Perubahan hanya melalui permintaan koreksi.');
  const ket = (b.keterangan || '').trim(), nom = Math.round(angka(b.nominal)), sum = b.sumber;
  if (!ket || !(nom > 0)) gagal(400, 'Isi keterangan dan nominal.');
  if (!['laci', 'transfer', 'pribadi'].includes(sum)) gagal(400, 'Sumber dana tidak valid.');
  const perluAlasan = ['revisi', 'dibuka'].includes(hr.status);
  const alasan = (b.alasan || '').trim();
  if (perluAlasan && !alasan) gagal(400, 'Alasan perubahan wajib diisi.');
  if (perluAlasan) {
    if (ket !== p.keterangan) await L.catatRiwayat(c, p.tanggal, req.user.nama, 'Keterangan pengeluaran', p.keterangan, ket, alasan);
    if (nom !== p.nominal) await L.catatRiwayat(c, p.tanggal, req.user.nama, `Nominal pengeluaran "${ket}"`, L.rp(p.nominal), L.rp(nom), alasan);
    if (sum !== p.sumber) await L.catatRiwayat(c, p.tanggal, req.user.nama, `Sumber dana "${ket}"`, L.labelSumber(p.sumber), L.labelSumber(sum), alasan);
  }
  await c.q('UPDATE pengeluaran SET keterangan=$1,nominal=$2,sumber=$3 WHERE id=$4', [ket, nom, sum, p.id]);
  return L.hariLengkap(c, p.tanggal);
}));

app.post('/api/hari-ini/tutup', auth('kasir'), h(async (req, c) => {
  const k = L.todayKey();
  await L.pastikanHari(c, k, true);
  const hr = await L.hariLengkap(c, k), b = req.body || {};
  if (hr.sesi !== 'buka') gagal(409, 'Kasir belum dibuka.');
  const fisik = angka(b.uangFisik);
  if (!(fisik >= 0)) gagal(400, 'Isi uang fisik di laci.');
  const sel = Math.round(fisik) - hr.ringkasan.kas;
  const alasan = (b.alasanSelisih || '').trim();
  if (sel !== 0 && !alasan) gagal(400, `Terdapat selisih ${sel > 0 ? '+' : '−'}${L.rp(Math.abs(sel))}. Alasan selisih wajib diisi sebelum laporan dikirim.`);
  await c.q(`UPDATE laporan_harian SET uang_fisik=$1,alasan_selisih=$2,sesi='tutup',ditutup_oleh=$3,jam_tutup=$4,status='menunggu',catatan_owner='' WHERE tanggal=$5`,
    [Math.round(fisik), sel !== 0 ? alasan : '', req.user.nama, L.jam(), k]);
  return L.hariLengkap(c, k);
}));

app.post('/api/hari/:tanggal/kirim-ulang', auth(), h(async (req, c) => {
  const hr = await L.pastikanHari(c, cekTanggal(req.params.tanggal), true);
  if (!['revisi', 'dibuka'].includes(hr.status)) gagal(409, 'Laporan tidak dalam status revisi atau dibuka kembali.');
  if (hr.status === 'dibuka') await L.catatRiwayat(c, hr.tanggal, req.user.nama, 'Status laporan', 'dibuka', 'menunggu', 'Dikirim ulang untuk persetujuan owner');
  await c.q(`UPDATE laporan_harian SET status='menunggu',catatan_owner='' WHERE tanggal=$1`, [hr.tanggal]);
  return L.hariLengkap(c, hr.tanggal);
}));

app.post('/api/hari/:tanggal/koreksi', auth('kasir'), h(async (req, c) => {
  const hr = await L.pastikanHari(c, cekTanggal(req.params.tanggal), true);
  if (hr.status !== 'disetujui') gagal(409, 'Koreksi hanya untuk laporan yang sudah disetujui.');
  const alasan = ((req.body && req.body.alasan) || '').trim();
  if (!alasan) gagal(400, 'Isi alasan koreksi.');
  if (await c.one(`SELECT 1 FROM permintaan_koreksi WHERE tanggal=$1 AND status='menunggu'`, [hr.tanggal])) gagal(409, 'Permintaan koreksi sebelumnya masih menunggu.');
  await c.q('INSERT INTO permintaan_koreksi (tanggal,alasan,diajukan_oleh,waktu) VALUES ($1,$2,$3,$4)', [hr.tanggal, alasan, req.user.nama, L.jam()]);
  return L.hariLengkap(c, hr.tanggal);
}));

// ---------- Owner ----------
app.get('/api/owner/beranda', auth('owner'), h(async (req, c) => {
  const hari = await L.hariLengkap(c, L.todayKey());
  const x = await c.one(`SELECT
    (SELECT COUNT(*)::int FROM laporan_harian WHERE status='menunggu') menunggu,
    (SELECT COUNT(*)::int FROM permintaan_koreksi WHERE status='menunggu') koreksi,
    (SELECT COUNT(*)::int FROM transaksi WHERE metode='shopee' AND status='selesai' AND shopee_status='Menunggu') belum_cair`);
  return { hari, menunggu: x.menunggu, koreksi: x.koreksi, belumCair: x.belum_cair };
}));

app.get('/api/laporan', auth('owner'), h(async (req, c) => {
  // Kas seharusnya dihitung langsung di SQL agar daftar tetap cepat di database online
  const laporan = await c.q(`SELECT l.tanggal, l.status, l.sesi,
      (l.modal_awal
        + COALESCE((SELECT SUM(t.total) FROM transaksi t WHERE t.tanggal=l.tanggal AND t.status='selesai' AND t.metode='tunai'),0)
        - COALESCE((SELECT SUM(p.nominal) FROM pengeluaran p WHERE p.tanggal=l.tanggal AND p.sumber='laci'),0))::int AS kas
    FROM laporan_harian l WHERE l.sesi IS NOT NULL OR l.status<>'belum' ORDER BY l.tanggal DESC LIMIT 120`);
  const koreksi = await c.q(`SELECT * FROM permintaan_koreksi WHERE status='menunggu' ORDER BY tanggal DESC, id`);
  return { laporan, koreksi };
}));

app.post('/api/laporan/:tanggal/setujui', auth('owner'), h(async (req, c) => {
  const hr = await L.pastikanHari(c, cekTanggal(req.params.tanggal), true);
  if (hr.status !== 'menunggu') gagal(409, 'Laporan tidak sedang menunggu persetujuan.');
  await c.q(`UPDATE laporan_harian SET status='disetujui',catatan_owner='' WHERE tanggal=$1`, [hr.tanggal]);
  return L.hariLengkap(c, hr.tanggal);
}));

app.post('/api/laporan/:tanggal/revisi', auth('owner'), h(async (req, c) => {
  const hr = await L.pastikanHari(c, cekTanggal(req.params.tanggal), true);
  if (hr.status !== 'menunggu') gagal(409, 'Laporan tidak sedang menunggu persetujuan.');
  const cat = ((req.body && req.body.catatan) || '').trim();
  if (!cat) gagal(400, 'Isi catatan revisi.');
  await c.q(`UPDATE laporan_harian SET status='revisi',catatan_owner=$1 WHERE tanggal=$2`, [cat, hr.tanggal]);
  await L.catatRiwayat(c, hr.tanggal, req.user.nama, 'Status laporan', 'menunggu', 'revisi', cat);
  return L.hariLengkap(c, hr.tanggal);
}));

app.post('/api/koreksi/:id/putus', auth('owner'), h(async (req, c) => {
  const k = await c.one('SELECT * FROM permintaan_koreksi WHERE id=$1 FOR UPDATE', [Number(req.params.id) || 0]);
  if (!k || k.status !== 'menunggu') gagal(404, 'Permintaan koreksi tidak ditemukan.');
  if (req.body && req.body.setuju) {
    await c.q(`UPDATE permintaan_koreksi SET status='disetujui' WHERE id=$1`, [k.id]);
    await c.q(`UPDATE laporan_harian SET status='dibuka' WHERE tanggal=$1`, [k.tanggal]);
    await L.catatRiwayat(c, k.tanggal, req.user.nama, 'Status laporan', 'disetujui', 'dibuka', k.alasan);
  } else {
    await c.q(`UPDATE permintaan_koreksi SET status='ditolak' WHERE id=$1`, [k.id]);
  }
  return { ok: true };
}));

app.get('/api/rekap', auth('owner'), h(async (req, c) => {
  const per = ['harian', 'mingguan', 'bulanan'].includes(req.query.per) ? req.query.per : 'harian';
  let dari, sampai;
  if (per === 'harian') { dari = sampai = req.query.tgl ? cekTanggal(req.query.tgl) : L.todayKey(); }
  else { sampai = L.todayKey(); dari = per === 'mingguan' ? L.shiftKey(-6) : sampai.slice(0, 8) + '01'; }
  // Rekap hanya menghitung laporan yang sudah disetujui
  const disetujui = await c.q(`SELECT tanggal FROM laporan_harian WHERE status='disetujui' AND tanggal BETWEEN $1 AND $2 ORDER BY tanggal`, [dari, sampai]);
  const trx = (await L.ambilTransaksi(c, dari, sampai, true)).filter((x) => x.status === 'selesai');
  const t = { tunai: 0, qris: 0, shopee: 0, bersih: 0, n: trx.length };
  const menu = {}, pekerja = {}, perTgl = {};
  trx.forEach((x) => {
    t[x.metode] += x.total;
    if (x.metode === 'shopee' && x.shopee_potongan != null) t.bersih += x.total - x.shopee_potongan;
    perTgl[x.tanggal] = (perTgl[x.tanggal] || 0) + x.total;
    pekerja[x.pekerja] = (pekerja[x.pekerja] || 0) + x.total;
    x.items.forEach((i) => { menu[i.nama] = menu[i.nama] || { qty: 0, rp: 0 }; menu[i.nama].qty += i.qty; menu[i.nama].rp += i.harga * i.qty; });
  });
  const terlaris = Object.entries(menu).sort((a, b) => b[1].qty - a[1].qty).slice(0, 5).map(([nama, v]) => ({ nama, ...v }));
  const perHari = disetujui.map((d) => ({ tanggal: d.tanggal, total: perTgl[d.tanggal] || 0 }));
  return { per, dari, sampai, laporan: disetujui.length, ...t, total: t.tunai + t.qris + t.shopee, perHari, terlaris, pekerja };
}));

app.get('/api/shopee', auth('owner'), h((req, c) => c.q(`SELECT id,tanggal,pekerja,total,shopee_no,shopee_potongan,shopee_status,shopee_tgl_cair
  FROM transaksi WHERE metode='shopee' AND status='selesai' ORDER BY tanggal DESC, id DESC LIMIT 300`)));

app.post('/api/shopee/:id/cair', auth('owner'), h(async (req, c) => {
  const t = await c.one(`SELECT * FROM transaksi WHERE id=$1 AND metode='shopee' FOR UPDATE`, [Number(req.params.id) || 0]);
  if (!t) gagal(404, 'Pesanan Shopee tidak ditemukan.');
  if (t.shopee_status === 'Dicairkan') gagal(409, 'Pesanan ini sudah dicairkan.');
  const pot = angka(req.body && req.body.potongan);
  if (!(pot >= 0)) gagal(400, 'Isi potongan Shopee.');
  if (pot > t.total) gagal(400, 'Potongan melebihi nilai pesanan.');
  const tgl = req.body && req.body.tanggal ? cekTanggal(req.body.tanggal) : L.todayKey();
  await c.q(`UPDATE transaksi SET shopee_potongan=$1,shopee_status='Dicairkan',shopee_tgl_cair=$2 WHERE id=$3`, [Math.round(pot), tgl, t.id]);
  return { ok: true };
}));

app.use('/api', (req, res) => res.status(404).json({ pesan: 'Endpoint tidak ditemukan.' }));

module.exports = app;
