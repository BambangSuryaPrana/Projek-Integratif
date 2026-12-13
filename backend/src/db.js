// Lapisan database PostgreSQL.
// - DATABASE_URL diisi  -> PostgreSQL sungguhan (Supabase, Neon, atau server sendiri) lewat driver `pg`
// - DATABASE_URL kosong -> PGlite: PostgreSQL yang berjalan di dalam Node, disimpan di backend/data/pglite
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const SCHEMA = fs.readFileSync(path.join(__dirname, '..', 'sql', 'schema.sql'), 'utf8');

// Bentuk seragam untuk kedua mesin: q() -> baris, one() -> satu baris, run() -> jumlah baris berubah, exec() -> SQL banyak pernyataan
function runner(query, exec) {
  return {
    q: async (sql, p = []) => (await query(sql, p)).rows,
    one: async (sql, p = []) => (await query(sql, p)).rows[0],
    run: async (sql, p = []) => { const r = await query(sql, p); return r.rowCount ?? r.affectedRows ?? 0; },
    exec,
  };
}

function bersihkanUrl(url) {
  // sslmode/channel_binding diatur lewat opsi `ssl` di bawah agar perilakunya sama untuk Supabase dan Neon
  try {
    const u = new URL(url);
    u.searchParams.delete('sslmode');
    u.searchParams.delete('channel_binding');
    return u.toString();
  } catch { return url; }
}

async function buatKoneksi() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const { Pool } = require('pg');
    const lokal = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    const ssl = process.env.PGSSL === '0' || lokal ? false : { rejectUnauthorized: false };
    const pool = new Pool({
      connectionString: bersihkanUrl(url),
      ssl,
      max: Number(process.env.PG_POOL_MAX || 3), // kecil, karena Vercel menjalankan banyak instance
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
    return {
      jenis: 'postgres',
      async tx(fn) {
        const c = await pool.connect();
        try {
          await c.query('BEGIN');
          const out = await fn(runner((s, p) => c.query(s, p), (s) => c.query(s)));
          await c.query('COMMIT');
          return out;
        } catch (e) {
          try { await c.query('ROLLBACK'); } catch { /* koneksi sudah putus */ }
          throw e;
        } finally {
          c.release();
        }
      },
      end: () => pool.end(),
    };
  }
  if (process.env.VERCEL) {
    throw new Error('DATABASE_URL belum diatur. Isi dengan connection string Supabase atau Neon di Vercel > Settings > Environment Variables.');
  }
  // Dimuat lewat require tidak langsung agar PGlite (±27 MB) tidak ikut dibundel ke fungsi Vercel
  const muat = eval('require'); // eslint-disable-line no-eval
  const { PGlite } = muat('@electric-sql/pglite');
  const dir = process.env.PGLITE_DIR || path.join(__dirname, '..', 'data', 'pglite');
  if (dir !== 'memory://') fs.mkdirSync(dir, { recursive: true });
  const pg = new PGlite(dir);
  await pg.waitReady;
  return {
    jenis: 'pglite',
    tx: (fn) => pg.transaction((t) => fn(runner((s, p) => t.query(s, p), (s) => t.exec(s)))),
    end: () => pg.close(),
  };
}

const MENU_AWAL = [
  ['Seblak Original', 'Seblak', 15000, 'porsi'],
  ['Seblak Ceker', 'Seblak', 20000, 'porsi'],
  ['Seblak Komplit', 'Seblak', 25000, 'porsi'],
  ['Telur', 'Topping', 3000, 'buah'],
  ['Sosis', 'Topping', 2000, 'buah'],
  ['Bakso', 'Topping', 3000, 'buah'],
  ['Es Teh Manis', 'Minuman', 5000, 'gelas'],
  ['Es Jeruk', 'Minuman', 6000, 'gelas'],
  ['Air Mineral', 'Minuman', 3000, 'botol'],
];

async function inisialisasi(c) {
  // Kunci agar dua instance serverless tidak membuat skema bersamaan
  await c.q('SELECT pg_advisory_xact_lock(7340021)');
  await c.exec(SCHEMA);
  const n = (await c.one('SELECT COUNT(*)::int n FROM pengguna')).n;
  if (!n) {
    const pw = process.env.OWNER_PASSWORD || 'owner123';
    await c.q('INSERT INTO pengguna (username,nama,peran,password_hash) VALUES ($1,$2,$3,$4)', ['owner', 'Owner Warung', 'owner', bcrypt.hashSync(pw, 10)]);
    await c.q('INSERT INTO pengguna (username,nama,peran) VALUES ($1,$2,$3)', ['kasira', 'Pekerja A', 'kasir']);
    await c.q('INSERT INTO pengguna (username,nama,peran) VALUES ($1,$2,$3)', ['kasirb', 'Pekerja B', 'kasir']);
  }
  const m = (await c.one('SELECT COUNT(*)::int n FROM menu')).n;
  if (!m) {
    for (const x of MENU_AWAL) await c.q('INSERT INTO menu (nama,kategori,harga,satuan) VALUES ($1,$2,$3,$4)', x);
  }
}

let koneksi = null;
let siapPromise = null;

// Dipanggil sebelum setiap permintaan. Koneksi dan skema dibuat sekali per instance.
function siap(setelahInit) {
  if (!siapPromise) {
    siapPromise = (async () => {
      koneksi = await buatKoneksi();
      await koneksi.tx(inisialisasi);
      if (setelahInit) await koneksi.tx(setelahInit);
      return koneksi;
    })().catch((e) => { siapPromise = null; throw e; });
  }
  return siapPromise;
}

async function tx(fn) {
  const k = await siap();
  return k.tx(fn);
}

module.exports = { siap, tx, inisialisasi, buatKoneksi };
