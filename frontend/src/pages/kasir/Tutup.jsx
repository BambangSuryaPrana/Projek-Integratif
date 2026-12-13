import React, { useState } from 'react';
import { api } from '../../api.js';
import { useApp, Card, Sec, Kv, Badge, KasRows, Note, NumInput, RiwayatRevisi } from '../../components/ui.jsx';
import { useData } from '../../components/hooks.js';
import { rp, rpS } from '../../format.js';

function AjukanKoreksi({ tanggal, onDone }) {
  const { run, closeModal } = useApp();
  const [als, setAls] = useState('');
  const kirim = () => run(() => api(`/hari/${tanggal}/koreksi`, { method: 'POST', body: { alasan: als } }), 'Permintaan koreksi dikirim ke owner.')
    .then((h) => { closeModal(); onDone(h); }).catch(() => {});
  return (
    <>
      <h3>Ajukan koreksi laporan</h3>
      <p className="mu">Laporan yang sudah disetujui terkunci. Koreksi memerlukan persetujuan owner.</p>
      <label>Alasan koreksi</label><textarea value={als} onChange={(e) => setAls(e.target.value)} placeholder="Contoh: nominal listrik salah ketik" />
      <div className="row"><button className="btn alt" onClick={closeModal}>Batal</button><button className="btn" onClick={kirim}>Kirim permintaan</button></div>
    </>
  );
}

export default function KasirTutup() {
  const { run, openModal } = useApp();
  const [h, , setH] = useData('/hari-ini');
  const [fisik, setFisik] = useState('');
  const [alasan, setAlasan] = useState('');
  if (!h) return <p className="mu">Memuat…</p>;
  if (!h.sesi) return <Card><p>Kasir belum dibuka hari ini.</p></Card>;
  const r = h.ringkasan;

  if (h.sesi === 'buka') {
    const sel = fisik === '' ? null : Number(fisik) - r.kas;
    const tutup = () => run(() => api('/hari-ini/tutup', { method: 'POST', body: { uangFisik: fisik, alasanSelisih: alasan } }), 'Kasir ditutup. Laporan menunggu persetujuan owner.').then(setH).catch(() => {});
    return (
      <Card>
        <div className="lbl">Rincian kas</div>
        <KasRows hari={h} />
        <label>Uang fisik di laci (hitung)</label><NumInput value={fisik} onChange={setFisik} placeholder="0" />
        <Kv label="Selisih" value={sel == null ? '–' : rpS(sel)} valueClass={sel == null ? '' : sel ? 'bad-t' : 'ok-t'} />
        <label>Alasan selisih (wajib jika selisih tidak nol)</label>
        <textarea value={alasan} onChange={(e) => setAlasan(e.target.value)} placeholder="Contoh: uang kembalian kurang" />
        <button className="btn" onClick={tutup}>Tutup kasir dan kirim laporan</button>
        <Note>Kasir ditutup sekali per hari oleh pekerja terakhir. Setelah dikirim, laporan menunggu persetujuan owner.</Note>
      </Card>
    );
  }

  const st = h.status;
  const kirimUlang = () => run(() => api(`/hari/${h.tanggal}/kirim-ulang`, { method: 'POST' }), 'Laporan dikirim ulang dan menunggu persetujuan owner.').then(setH).catch(() => {});
  return (
    <>
      <Card>
        <div className="row"><b className="sp">Laporan harian</b><Badge status={st} /></div>
        <KasRows hari={h} />
        <Kv label="Uang fisik" value={rp(h.uang_fisik)} />
        <Kv label="Selisih" value={rpS(r.selisih)} />
        {h.alasan_selisih && <Note>Alasan selisih: {h.alasan_selisih}</Note>}
      </Card>
      {st === 'menunggu' && <Card><p>Laporan menunggu persetujuan owner. Data belum dapat diubah.</p></Card>}
      {st === 'revisi' && <Card>
        <div className="wbox"><b>Owner meminta revisi</b><p>{h.catatan_owner}</p></div>
        <p className="mu">Perbaiki data di menu Keluar atau Riwayat, lalu kirim ulang.</p>
        <button className="btn" onClick={kirimUlang}>Kirim ulang laporan</button>
      </Card>}
      {st === 'disetujui' && <Card>
        <div className="okbox">Laporan disetujui dan terkunci.</div>
        <p className="mu">Jika ada kesalahan, ajukan koreksi kepada owner.</p>
        <button className="btn alt" onClick={() => openModal(<AjukanKoreksi tanggal={h.tanggal} onDone={setH} />)}>Ajukan koreksi</button>
      </Card>}
      {st === 'dibuka' && <Card>
        <div className="infobox">Laporan dibuka kembali untuk koreksi. Perbaiki data, lalu kirim ulang.</div>
        <button className="btn" onClick={kirimUlang}>Kirim ulang untuk persetujuan</button>
      </Card>}
      {h.koreksi.length > 0 && <>
        <Sec>Permintaan koreksi</Sec>
        {h.koreksi.map((x) => <Card key={x.id}><b>{x.alasan}</b><div className="mu">{x.diajukan_oleh} · {x.waktu} · {x.status}</div></Card>)}
      </>}
      <Sec>Riwayat perubahan</Sec>
      <RiwayatRevisi riwayat={h.riwayat} />
    </>
  );
}
