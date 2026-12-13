-- Skema database POS Warung Seblak (PostgreSQL: Supabase, Neon, atau PGlite lokal)
-- Aman dijalankan berulang kali. Backend menjalankannya otomatis saat pertama kali terhubung,
-- atau tempel file ini di SQL Editor Supabase / Neon.

CREATE TABLE IF NOT EXISTS pengguna (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  nama TEXT NOT NULL,
  peran TEXT NOT NULL CHECK (peran IN ('owner','kasir')),
  password_hash TEXT
);

CREATE TABLE IF NOT EXISTS menu (
  id SERIAL PRIMARY KEY,
  nama TEXT NOT NULL,
  kategori TEXT NOT NULL CHECK (kategori IN ('Seblak','Topping','Minuman')),
  harga INTEGER NOT NULL CHECK (harga > 0),
  satuan TEXT NOT NULL DEFAULT 'porsi',
  aktif BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS laporan_harian (
  tanggal TEXT PRIMARY KEY CHECK (tanggal ~ '^\d{4}-\d{2}-\d{2}$'),
  sesi TEXT CHECK (sesi IN ('buka','tutup')),
  modal_awal INTEGER NOT NULL DEFAULT 0,
  dibuka_oleh TEXT,
  jam_buka TEXT,
  uang_fisik INTEGER,
  alasan_selisih TEXT NOT NULL DEFAULT '',
  ditutup_oleh TEXT,
  jam_tutup TEXT,
  status TEXT NOT NULL DEFAULT 'belum' CHECK (status IN ('belum','menunggu','revisi','disetujui','dibuka')),
  catatan_owner TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS transaksi (
  id SERIAL PRIMARY KEY,
  kode TEXT UNIQUE NOT NULL,
  tanggal TEXT NOT NULL REFERENCES laporan_harian(tanggal),
  waktu TEXT NOT NULL,
  pekerja TEXT NOT NULL,
  metode TEXT NOT NULL CHECK (metode IN ('tunai','qris','shopee')),
  total INTEGER NOT NULL,
  diterima INTEGER NOT NULL DEFAULT 0,
  kembalian INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'selesai' CHECK (status IN ('selesai','batal')),
  alasan_batal TEXT NOT NULL DEFAULT '',
  shopee_no TEXT,
  shopee_potongan INTEGER,
  shopee_status TEXT,
  shopee_tgl_cair TEXT
);
CREATE INDEX IF NOT EXISTS transaksi_tanggal_idx ON transaksi(tanggal);

CREATE TABLE IF NOT EXISTS transaksi_item (
  id SERIAL PRIMARY KEY,
  transaksi_id INTEGER NOT NULL REFERENCES transaksi(id) ON DELETE CASCADE,
  menu_id INTEGER NOT NULL,
  nama TEXT NOT NULL,
  harga INTEGER NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0)
);
CREATE INDEX IF NOT EXISTS transaksi_item_trx_idx ON transaksi_item(transaksi_id);

CREATE TABLE IF NOT EXISTS pengeluaran (
  id SERIAL PRIMARY KEY,
  tanggal TEXT NOT NULL REFERENCES laporan_harian(tanggal),
  waktu TEXT NOT NULL,
  pekerja TEXT NOT NULL,
  keterangan TEXT NOT NULL,
  nominal INTEGER NOT NULL CHECK (nominal > 0),
  sumber TEXT NOT NULL CHECK (sumber IN ('laci','transfer','pribadi')),
  nota TEXT
);
CREATE INDEX IF NOT EXISTS pengeluaran_tanggal_idx ON pengeluaran(tanggal);

CREATE TABLE IF NOT EXISTS permintaan_koreksi (
  id SERIAL PRIMARY KEY,
  tanggal TEXT NOT NULL REFERENCES laporan_harian(tanggal),
  alasan TEXT NOT NULL,
  diajukan_oleh TEXT NOT NULL,
  waktu TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu','disetujui','ditolak'))
);

-- Riwayat revisi hanya boleh ditambah (append-only)
CREATE TABLE IF NOT EXISTS riwayat_revisi (
  id SERIAL PRIMARY KEY,
  tanggal TEXT NOT NULL REFERENCES laporan_harian(tanggal),
  waktu TEXT NOT NULL,
  pengguna TEXT NOT NULL,
  field TEXT NOT NULL,
  nilai_lama TEXT NOT NULL,
  nilai_baru TEXT NOT NULL,
  alasan TEXT NOT NULL DEFAULT ''
);

CREATE OR REPLACE FUNCTION riwayat_revisi_tolak() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'riwayat_revisi tidak boleh diubah atau dihapus';
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER riwayat_revisi_append_only
  BEFORE UPDATE OR DELETE ON riwayat_revisi
  FOR EACH ROW EXECUTE FUNCTION riwayat_revisi_tolak();

-- Supabase membuka tabel skema public lewat Data API (anon key). RLS tanpa policy menutup akses itu.
-- Backend tetap bisa membaca/menulis karena terhubung sebagai pemilik tabel.
ALTER TABLE pengguna ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu ENABLE ROW LEVEL SECURITY;
ALTER TABLE laporan_harian ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaksi ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaksi_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE pengeluaran ENABLE ROW LEVEL SECURITY;
ALTER TABLE permintaan_koreksi ENABLE ROW LEVEL SECURITY;
ALTER TABLE riwayat_revisi ENABLE ROW LEVEL SECURITY;
