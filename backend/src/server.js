// Server lokal: menjalankan API dan (jika sudah di-build) menyajikan frontend/dist
const path = require('path');
const fs = require('fs');
const express = require('express');
const app = require('./app');
const { siap } = require('./db');
const { seedJikaKosong } = require('./seed');

const PORT = Number(process.env.PORT || 4000);
const DIST = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(DIST, 'index.html')));
}

siap(seedJikaKosong)
  .then((k) => {
    app.listen(PORT, () => {
      console.log(`Database: ${k.jenis === 'pglite' ? 'PGlite lokal (backend/data/pglite)' : 'PostgreSQL dari DATABASE_URL'}`);
      console.log(`API POS Warung Seblak berjalan di http://localhost:${PORT}`);
    });
  })
  .catch((e) => { console.error('Gagal terhubung ke database:', e.message); process.exit(1); });
