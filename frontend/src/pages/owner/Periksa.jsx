import React, { useState } from 'react';
import { api } from '../../api.js';
import { useApp, Card, Sec, Kv, Badge, Note, RiwayatRevisi } from '../../components/ui.jsx';
import { useData } from '../../components/hooks.js';
import EditPengeluaran from '../../components/EditPengeluaran.jsx';
import { rp, rpS, tglLabel, labelSumber } from '../../format.js';

function MintaRevisi({ tanggal, onDone }) {
  const { run, closeModal } = useApp();
  const [c, setC] = useState('');
  const kirim = () => run(() => api(`/laporan/${tanggal}/revisi`, { method: 'POST', body: { catatan: c } }), 'Catatan revisi dikirim ke kasir.')
    .then((h) => { closeModal(); onDone(h); }).catch(() => {});
  return (
    <>
      <h3>Minta revisi</h3>
      <label>Catatan untuk kasir (wajib)</label><textarea value={c} onChange={(e) => setC(e.target.value)} placeholder="Contoh: lengkapi keterangan pengeluaran gas" />
      <div className="row"><button className="btn alt" onClick={closeModal}>Batal</button><button className="btn" onClick={kirim}>Kirim catatan</button></div>
    </>
  );
}

function Detail({ tanggal, onBack }) {
  const { run, openModal, refreshBadge } = useApp();
  const [h, , setH] = useData('/hari/' + tanggal);
  if (!h) return <p className="mu">Memuat…</p>;
  const r = h.ringkasan, st = h.status;
  const perPekerja = {};
  h.transaksi.filter((t) => t.status === 'selesai').forEach((t) => {
    perPekerja[t.pekerja] = perPekerja[t.pekerja] || { n: 0, total: 0 };
    perPekerja[t.pekerja].n++; perPekerja[t.pekerja].total += t.total;
  });
  const rows = Object.entries(perPekerja);
  const setujui = () => run(() => api(`/laporan/${tanggal}/setujui`, { method: 'POST' }), 'Laporan disetujui dan dikunci.').then((x) => { setH(x); refreshBadge(); }).catch(() => {});
  const kirimUlang = () => run(() => api(`/hari/${tanggal}/kirim-ulang`, { method: 'POST' }), 'Laporan dikirim ulang untuk persetujuan.').then((x) => { setH(x); refreshBadge(); }).catch(() => {});
  return (
    <>
      <button className="back" onClick={onBack}>← Daftar laporan</button>
      <Card>
        <div className="row"><div className="sp"><div className="lbl">Laporan harian</div><b>{tglLabel(tanggal)}</b></div><Badge status={st} /></div>
        {h.ditutup_oleh && <div className="mu">Kasir ditutup oleh {h.ditutup_oleh} pukul {h.jam_tutup}</div>}
        <Kv label="Modal awal" value={rp(h.modal_awal)} />
        <Kv label="Penjualan tunai" value={rp(r.tunai)} />
        <Kv label="Pengeluaran dari laci" value={rp(r.laci)} />
        <Kv label="Kas seharusnya" value={rp(r.kas)} strong />
        <Kv label="Uang fisik" value={h.uang_fisik == null ? '–' : rp(h.uang_fisik)} />
        <Kv label="Selisih" value={r.selisih == null ? '–' : rpS(r.selisih)} />
        {h.alasan_selisih && <Note>Alasan selisih: {h.alasan_selisih}</Note>}
      </Card>
      <Sec>Penjualan per metode</Sec>
      <Card>
        <Kv label="Tunai" value={rp(r.tunai)} /><Kv label="QRIS" value={rp(r.qris)} />
        <Kv label="Shopee (nilai pesanan)" value={rp(r.shopee)} /><Kv label="Shopee (penerimaan bersih)" value={rp(r.shopeeBersih)} />
        <Note>Penjualan Shopee tercatat di laporan, tetapi tidak masuk ke kas laci.</Note>
      </Card>
      <Sec>Rincian per pekerja</Sec>
      <Card>
        {rows.length ? (
          <table className="tbl"><tbody>
            <tr><th>Pekerja</th><th>Transaksi</th><th>Total</th></tr>
            {rows.map(([n, v]) => <tr key={n}><td>{n}</td><td>{v.n}</td><td>{rp(v.total)}</td></tr>)}
            <tr className="tt"><td>Total harian</td><td></td><td>{rp(rows.reduce((a, [, v]) => a + v.total, 0))}</td></tr>
          </tbody></table>
        ) : <p className="mu">Belum ada transaksi.</p>}
      </Card>
      <Sec>Pengeluaran</Sec>
      {!h.pengeluaran.length && <Card><p className="mu">Tidak ada pengeluaran.</p></Card>}
      {h.pengeluaran.map((k) => (
        <Card key={k.id}>
          <div className="row"><div className="sp"><b>{k.keterangan}</b><div className="mu">{k.waktu} · {k.pekerja} · {labelSumber(k.sumber)}</div></div><b>{rp(k.nominal)}</b></div>
          {k.nota ? <img className="nota-thumb" src={k.nota} alt="Nota" /> : <div className="mu">Tanpa foto nota</div>}
          {st === 'dibuka' && <button className="btn alt sm" onClick={() => openModal(<EditPengeluaran item={k} perluAlasan onDone={setH} />)}>Perbaiki</button>}
        </Card>
      ))}
      <Sec>Riwayat perubahan</Sec>
      <RiwayatRevisi riwayat={h.riwayat} />
      {h.koreksi.length > 0 && <>
        <Sec>Permintaan koreksi</Sec>
        {h.koreksi.map((x) => <Card key={x.id}><b>{x.alasan}</b><div className="mu">{x.diajukan_oleh} · {x.waktu} · {x.status}</div></Card>)}
      </>}
      {st === 'menunggu' && <Card><div className="row">
        <button className="btn alt" onClick={() => openModal(<MintaRevisi tanggal={tanggal} onDone={(x) => { setH(x); refreshBadge(); }} />)}>Minta revisi</button>
        <button className="btn" onClick={setujui}>Setujui laporan</button>
      </div></Card>}
      {st === 'dibuka' && <Card><div className="infobox">Laporan dibuka untuk koreksi. Perbaiki data, lalu kirim ulang untuk persetujuan.</div><button className="btn" onClick={kirimUlang}>Kirim ulang untuk persetujuan</button></Card>}
      {st === 'revisi' && <Card><div className="infobox">Menunggu kasir memperbaiki data.</div></Card>}
      {st === 'disetujui' && <Card><div className="okbox">Laporan disetujui dan terkunci. Perubahan hanya melalui permintaan koreksi.</div></Card>}
    </>
  );
}

export default function OwnerPeriksa() {
  const { run, refreshBadge } = useApp();
  const [pick, setPick] = useState(null);
  const [d, reload] = useData('/laporan');
  if (pick) return <Detail tanggal={pick} onBack={() => { setPick(null); reload(); }} />;
  if (!d) return <p className="mu">Memuat…</p>;
  const putus = (id, setuju) => run(() => api(`/koreksi/${id}/putus`, { method: 'POST', body: { setuju } }), setuju ? 'Laporan dibuka kembali untuk koreksi.' : 'Permintaan koreksi ditolak.')
    .then(() => { reload(); refreshBadge(); }).catch(() => {});
  return (
    <>
      {d.koreksi.length > 0 && <>
        <Sec>Permintaan koreksi</Sec>
        {d.koreksi.map((x) => (
          <Card key={x.id}>
            <div className="lbl">{tglLabel(x.tanggal)}</div>
            <p><b>{x.alasan}</b></p>
            <div className="mu">Diajukan {x.diajukan_oleh} · {x.waktu}</div>
            <div className="row"><button className="btn alt" onClick={() => putus(x.id, false)}>Tolak</button><button className="btn" onClick={() => putus(x.id, true)}>Buka kembali</button></div>
          </Card>
        ))}
      </>}
      <Sec>Laporan harian</Sec>
      {!d.laporan.length && <Card><p className="mu">Belum ada laporan.</p></Card>}
      {d.laporan.map((l) => (
        <div key={l.tanggal} className="card tap" onClick={() => setPick(l.tanggal)}>
          <div className="row"><div className="sp"><b>{tglLabel(l.tanggal)}</b><div className="mu">Kas seharusnya {rp(l.kas)}</div></div><Badge status={l.status} /></div>
        </div>
      ))}
    </>
  );
}
