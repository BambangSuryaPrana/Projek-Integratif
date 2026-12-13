// Membuat tabel (dan data contoh bila SEED bukan 0) lalu keluar. Pakai: npm run db:init
const { siap } = require('./db');
const { seedJikaKosong } = require('./seed');
siap(seedJikaKosong)
  .then(async (k) => { console.log(`Skema siap di ${k.jenis === 'pglite' ? 'PGlite lokal' : 'PostgreSQL (DATABASE_URL)'}.`); await k.end(); })
  .catch((e) => { console.error('Gagal:', e.message); process.exit(1); });
