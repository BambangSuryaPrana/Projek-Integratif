import React, { useState } from 'react';
import { api } from '../../api.js';
import { useApp, Card, Kv, Badge, Stat, Note, NumInput } from '../../components/ui.jsx';
import { useData } from '../../components/hooks.js';
import { rp, tglLabel } from '../../format.js';

function BukaKasir({ onDone }) {
  const { run, closeModal } = useApp();
  const [modal, setModal] = useState('');
  const buka = () => run(() => api('/hari-ini/buka', { method: 'POST', body: { modal } }), 'Kasir berhasil dibuka.')
    .then((h) => { closeModal(); onDone(h); }).catch(() => closeModal());
  return (
    <>
      <h3>Buka kasir</h3>
      <p className="mu">Pekerja pertama mengisi modal awal. Satu tanggal hanya memiliki satu sesi kasir.</p>
      <label>Modal awal (uang laci)</label><NumInput value={modal} onChange={setModal} placeholder="500000" autoFocus />
      <div className="row"><button className="btn alt" onClick={closeModal}>Batal</button><button className="btn" onClick={buka}>Buka kasir</button></div>
    </>
  );
}

export default function KasirBeranda() {
  const { run, openModal, go } = useApp();
  const [h, , setH] = useData('/hari-ini');
  if (!h) return <p className="mu">Memuat…</p>;
  const r = h.ringkasan;
  const contoh = () => run(() => api('/hari-ini/contoh', { method: 'POST' }), 'Data contoh dimuat sesuai Tabel 4.4.').then(setH).catch(() => {});
  return (
    <>
      <Card><div className="row"><div className="sp"><div className="lbl">Kasir hari ini</div><div className="big">{tglLabel(h.tanggal)}</div></div><Badge status={h.status} /></div></Card>
      {!h.sesi ? (
        <Card>
          <p>Kasir belum dibuka. Pekerja pertama mengisi modal awal.</p>
          <button className="btn" onClick={() => openModal(<BukaKasir onDone={setH} />)}>Buka kasir</button>
          {!h.transaksi.length && <button className="btn alt" onClick={contoh}>Muat data contoh (Tabel 4.4)</button>}
        </Card>
      ) : (
        <Card>
          <Kv label="Dibuka oleh" value={`${h.dibuka_oleh} · ${h.jam_buka}`} />
          <Kv label="Modal awal" value={rp(h.modal_awal)} />
          {h.sesi === 'tutup' && <Note>Kasir sudah ditutup untuk tanggal ini.</Note>}
        </Card>
      )}
      <Card>
        <div className="lbl">Ringkasan hari ini</div>
        <div className="grid2">
          <Stat label="Tunai" value={rp(r.tunai)} /><Stat label="QRIS" value={rp(r.qris)} />
          <Stat label="Shopee (nilai pesanan)" value={rp(r.shopee)} /><Stat label="Pengeluaran dari laci" value={rp(r.laci)} />
        </div>
        <div style={{ marginTop: 8 }}><Kv label="Kas seharusnya" value={h.sesi ? rp(r.kas) : '–'} strong /></div>
        <Note>QRIS dan Shopee tidak menambah uang di laci. Pengeluaran transfer dan uang pribadi owner tidak mengurangi laci.</Note>
      </Card>
      {h.sesi === 'buka' && <button className="btn" onClick={() => go('transaksi')}>+ Transaksi baru</button>}
    </>
  );
}
