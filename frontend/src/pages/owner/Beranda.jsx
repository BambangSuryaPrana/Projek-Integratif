import React from 'react';
import { useApp, Card, Sec, Kv, Stat } from '../../components/ui.jsx';
import { useData } from '../../components/hooks.js';
import { rp, tglLabel } from '../../format.js';

export default function OwnerBeranda() {
  const { go } = useApp();
  const [d] = useData('/owner/beranda');
  if (!d) return <p className="mu">Memuat…</p>;
  const h = d.hari, r = h.ringkasan;
  return (
    <>
      <Card>
        <div className="lbl">Hari ini · {tglLabel(h.tanggal)}</div>
        <div className="big">{rp(r.total)}</div>
        <div className="mu">Penjualan tercatat (tunai, QRIS, Shopee)</div>
        <div className="grid2">
          <Stat label="Tunai" value={rp(r.tunai)} /><Stat label="QRIS" value={rp(r.qris)} />
          <Stat label="Shopee" value={rp(r.shopee)} />
          <Stat label="Status kasir" value={h.sesi === 'buka' ? 'Buka' : h.sesi === 'tutup' ? 'Tutup' : 'Belum dibuka'} />
        </div>
      </Card>
      <Sec>Perlu tindakan</Sec>
      <Card>
        <Kv label="Laporan menunggu persetujuan" value={d.menunggu} />
        <Kv label="Permintaan koreksi" value={d.koreksi} />
        <Kv label="Pesanan Shopee belum dicairkan" value={d.belumCair} />
      </Card>
      <button className="btn" onClick={() => go('periksa')}>Periksa laporan</button>
      <button className="btn alt" onClick={() => go('rekap')}>Lihat rekap</button>
    </>
  );
}
