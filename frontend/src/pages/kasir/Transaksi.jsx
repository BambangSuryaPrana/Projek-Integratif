import React, { useMemo, useState } from 'react';
import { api } from '../../api.js';
import { useApp, Card, Sec, Kv, Note, NumInput } from '../../components/ui.jsx';
import { useData } from '../../components/hooks.js';
import { rp, KATEGORI } from '../../format.js';

function Struk({ t }) {
  const { closeModal } = useApp();
  const bersih = t.shopee_potongan != null ? t.total - t.shopee_potongan : null;
  return (
    <>
      <div className="center"><div className="mu">Warung Seblak</div><b>{t.kode}</b><div className="mu">{t.waktu} · {t.pekerja}</div></div>
      {t.items.map((i) => <Kv key={i.id} label={`${i.nama} ×${i.qty}`} value={rp(i.harga * i.qty)} />)}
      <Kv label="Total" value={rp(t.total)} strong />
      {t.metode === 'tunai' && <><Kv label="Tunai diterima" value={rp(t.diterima)} /><Kv label="Kembalian" value={rp(t.kembalian)} /></>}
      {t.metode === 'qris' && <Kv label="Metode" value="QRIS, pembayaran masuk" />}
      {t.metode === 'shopee' && <><Kv label="Pesanan Shopee" value={t.shopee_no} />{bersih != null ? <Kv label="Penerimaan bersih" value={rp(bersih)} /> : <div className="mu">Potongan diisi saat dicairkan.</div>}</>}
      <p className="mu center">Struk hanya ditampilkan di layar.</p>
      <button className="btn" onClick={closeModal}>Transaksi baru</button>
    </>
  );
}

export default function KasirTransaksi() {
  const { run, openModal } = useApp();
  const [h] = useData('/hari-ini');
  const [menu] = useData('/menu');
  const [cart, setCart] = useState({});
  const [metode, setMetode] = useState('tunai');
  const [f, setF] = useState({ diterima: '', qrisMasuk: false, shopeeNo: '', potongan: '' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const total = useMemo(() => (menu || []).reduce((a, m) => a + (cart[m.id] || 0) * m.harga, 0), [menu, cart]);
  if (!h || !menu) return <p className="mu">Memuat…</p>;
  if (h.sesi !== 'buka') return <Card><p>{h.sesi ? 'Kasir hari ini sudah ditutup, transaksi baru tidak dapat dicatat.' : 'Buka kasir terlebih dahulu di Beranda.'}</p></Card>;

  const inc = (id, d) => setCart((c) => { const q = (c[id] || 0) + d; const n = { ...c }; if (q <= 0) delete n[id]; else n[id] = q; return n; });
  const simpan = () => run(() => api('/transaksi', { method: 'POST', body: {
    metode, items: Object.entries(cart).map(([menu_id, qty]) => ({ menu_id: Number(menu_id), qty })), ...f,
  } })).then((t) => {
    setCart({}); setMetode('tunai'); setF({ diterima: '', qrisMasuk: false, shopeeNo: '', potongan: '' });
    openModal(<Struk t={t} />);
  }).catch(() => {});

  const pot = Number(f.potongan) || 0;
  return (
    <>
      {KATEGORI.map((kat) => {
        const items = menu.filter((m) => m.kategori === kat);
        if (!items.length) return null;
        return (
          <React.Fragment key={kat}>
            <Sec>{kat}</Sec>
            {items.map((m) => {
              const q = cart[m.id] || 0;
              return (
                <div className="item" key={m.id}>
                  <div className="sp"><b>{m.nama}</b><div className="mu">{rp(m.harga)} / {m.satuan}</div></div>
                  <div className="qty">
                    <button onClick={() => inc(m.id, -1)} disabled={!q} aria-label={'Kurangi ' + m.nama}>−</button>
                    <span>{q}</span>
                    <button className="plus" onClick={() => inc(m.id, 1)} aria-label={'Tambah ' + m.nama}>+</button>
                  </div>
                </div>
              );
            })}
          </React.Fragment>
        );
      })}
      <Card>
        <div className="lbl">Metode pembayaran</div>
        <div className="seg2">
          {[['tunai', 'Tunai'], ['qris', 'QRIS'], ['shopee', 'Shopee']].map(([k, l]) => <button key={k} className={metode === k ? 'on' : ''} onClick={() => setMetode(k)}>{l}</button>)}
        </div>
        {metode === 'tunai' && <>
          <label>Uang diterima</label>
          <div className="row"><NumInput value={f.diterima} onChange={set('diterima')} placeholder="0" /><button className="btn alt sm" onClick={() => set('diterima')(String(total))}>Pas</button></div>
          <Kv label="Kembalian" value={rp(Math.max((Number(f.diterima) || 0) - total, 0))} />
        </>}
        {metode === 'qris' && <>
          <label className="chk"><input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={f.qrisMasuk} onChange={(e) => set('qrisMasuk')(e.target.checked)} /> Pembayaran QRIS sudah masuk</label>
          <Note>QRIS dicatat sebagai nontunai dan tidak dihitung ke kas laci.</Note>
        </>}
        {metode === 'shopee' && <>
          <label>Nomor pesanan Shopee</label><input value={f.shopeeNo} onChange={(e) => set('shopeeNo')(e.target.value)} placeholder="Contoh: SHP-0001" />
          <label>Potongan Shopee (jika sudah diketahui)</label><NumInput value={f.potongan} onChange={set('potongan')} placeholder="0" />
          <Kv label="Penerimaan bersih" value={pot > 0 ? rp(total - pot) : 'Diisi saat dicairkan'} />
          <Note>Pesanan Shopee tidak dihitung ke kas laci.</Note>
        </>}
        <div className="row tot"><span className="sp">Total</span><b>{rp(total)}</b></div>
        <button className="btn" onClick={simpan} disabled={!total}>Simpan transaksi</button>
      </Card>
    </>
  );
}
