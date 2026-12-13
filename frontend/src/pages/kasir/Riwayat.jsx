
import React, { useState } from 'react';
import { api } from '../../api.js';
import { useApp, Card, Sec, Note } from '../../components/ui.jsx';
import { useData } from '../../components/hooks.js';
import { rp, metodeLabel } from '../../format.js';

function Batal({ t, onDone }) {
  const { run, closeModal } = useApp();
  const [als, setAls] = useState('');
  const go = () => run(() => api(`/transaksi/${t.id}/batal`, { method: 'POST', body: { alasan: als } }), `Transaksi ${t.kode} dibatalkan.`)
    .then((h) => { closeModal(); onDone(h); }).catch(() => {});
  return (
    <>
      <h3>Batalkan {t.kode}</h3>
      <p className="mu">{rp(t.total)} · {metodeLabel(t.metode)}. Transaksi batal tidak dihitung lagi.</p>
      <label>Alasan pembatalan (wajib)</label><textarea value={als} onChange={(e) => setAls(e.target.value)} />
      <div className="row"><button className="btn alt" onClick={closeModal}>Tutup</button><button className="btn" onClick={go}>Batalkan transaksi</button></div>
    </>
  );
}

export default function KasirRiwayat() {
  const { openModal } = useApp();
  const [h, , setH] = useData('/hari-ini');
  if (!h) return <p className="mu">Memuat…</p>;
  const bisaBatal = h.sesi === 'buka' || ['revisi', 'dibuka'].includes(h.status);
  const list = h.transaksi.slice().sort((a, b) => b.waktu.localeCompare(a.waktu) || b.id - a.id);
  const shopee = h.transaksi.filter((t) => t.metode === 'shopee');
  return (
    <>
      <Sec>Transaksi hari ini</Sec>
      {!list.length && <Card><p className="mu">Belum ada transaksi.</p></Card>}
      {list.map((t) => {
        const bat = t.status === 'batal';
        return (
          <Card key={t.id} className={bat ? 'dim' : ''}>
            <div className="row"><div className="sp"><b>{t.kode}</b><div className="mu">{t.waktu} · {t.pekerja}</div></div>
              <span className={'chip2 ' + (bat ? 'bad' : '')}>{bat ? 'Dibatalkan' : metodeLabel(t.metode)}</span></div>
            <div className="mu">{t.items.map((i) => `${i.nama} ×${i.qty}`).join(', ')}</div>
            <div className="row"><b className="sp">{rp(t.total)}</b>
              {!bat && bisaBatal && <button className="btn alt sm" onClick={() => openModal(<Batal t={t} onDone={setH} />)}>Batalkan</button>}</div>
            {bat && <Note>Alasan: {t.alasan_batal}</Note>}
          </Card>
        );
      })}
      {shopee.length > 0 && <>
        <Sec>Pesanan Shopee</Sec>
        {shopee.map((t) => (
          <Card key={t.id}>
            <div className="row"><b className="sp">{t.shopee_no}</b><span className={'chip2 ' + (t.shopee_status === 'Dicairkan' ? 'ok' : 'warn')}>{t.shopee_status}</span></div>
            <div className="mu">{rp(t.total)}{t.shopee_potongan != null && ` · potongan ${rp(t.shopee_potongan)} · bersih ${rp(t.total - t.shopee_potongan)}`}</div>
          </Card>
        ))}
      </>}
    </>
  );
}
