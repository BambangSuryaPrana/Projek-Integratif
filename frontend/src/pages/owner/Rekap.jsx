import React, { useState } from 'react';
import { Card, Kv, Stat } from '../../components/ui.jsx';
import { useData } from '../../components/hooks.js';
import { rp, tglLabel, todayKey } from '../../format.js';

export default function OwnerRekap() {
  const [per, setPer] = useState('harian');
  const [tgl, setTgl] = useState(todayKey());
  const [d] = useData(`/rekap?per=${per}&tgl=${tgl}`);
  const mx = d ? Math.max(1, ...d.perHari.map((x) => x.total)) : 1;
  return (
    <>
      <div className="seg2">
        {['harian', 'mingguan', 'bulanan'].map((p) => <button key={p} className={per === p ? 'on' : ''} onClick={() => setPer(p)}>{p[0].toUpperCase() + p.slice(1)}</button>)}
      </div>
      {per === 'harian'
        ? <Card><label>Tanggal</label><input type="date" value={tgl} onChange={(e) => e.target.value && setTgl(e.target.value)} /></Card>
        : d && <Card><div className="mu">{tglLabel(d.dari)} – {tglLabel(d.sampai)}</div></Card>}
      {!d ? <p className="mu">Memuat…</p> : <>
        <Card>
          <div className="lbl">Penjualan disetujui</div>
          <div className="big">{rp(d.total)}</div>
          <div className="mu">{d.laporan} laporan disetujui · {d.n} transaksi selesai</div>
          <div className="grid2">
            <Stat label="Tunai (laci)" value={rp(d.tunai)} /><Stat label="QRIS" value={rp(d.qris)} />
            <Stat label="Shopee (nilai pesanan)" value={rp(d.shopee)} /><Stat label="Shopee (bersih)" value={rp(d.bersih)} />
          </div>
        </Card>
        {!d.laporan ? <Card><p className="mu">Belum ada laporan disetujui pada rentang ini. Rekap hanya menghitung laporan yang sudah disetujui.</p></Card> : <>
          <Card>
            <div className="lbl">Grafik per hari</div>
            <div className="bars">
              {d.perHari.map((x) => <div key={x.tanggal} title={rp(x.total)}><i style={{ height: Math.max(4, (x.total / mx) * 120) }} />{x.tanggal.slice(8)}</div>)}
            </div>
          </Card>
          <Card>
            <div className="lbl">Menu terlaris</div>
            {d.terlaris.map((m, i) => <Kv key={m.nama} label={`${i + 1}. ${m.nama} (${m.qty} terjual)`} value={rp(m.rp)} />)}
          </Card>
          <Card>
            <div className="lbl">Total per pekerja</div>
            {Object.entries(d.pekerja).map(([n, v]) => <Kv key={n} label={n} value={rp(v)} />)}
          </Card>
        </>}
      </>}
    </>
  );
}
