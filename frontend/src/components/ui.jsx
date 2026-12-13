import React, { createContext, useContext } from 'react';
import { rp } from '../format.js';

export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

export const Card = ({ children, className = '', ...p }) => <div className={'card ' + className} {...p}>{children}</div>;
export const Sec = ({ children }) => <div className="sec">{children}</div>;
export const Kv = ({ label, value, strong, valueClass }) => (
  <div className={'kv' + (strong ? ' strong' : '')}><span>{label}</span><b className={valueClass}>{value}</b></div>
);
export const Note = ({ children }) => <div className="note">{children}</div>;

const BADGE = {
  belum: ['Belum ditutup', ''],
  menunggu: ['Menunggu persetujuan', 'warn'],
  revisi: ['Revisi', 'bad'],
  disetujui: ['Disetujui, terkunci', 'ok'],
  dibuka: ['Dibuka kembali', 'info'],
};
export const Badge = ({ status }) => {
  const [t, c] = BADGE[status] || BADGE.belum;
  return <span className={'chip2 ' + c}>{t}</span>;
};

export const Stat = ({ label, value }) => <div className="stat"><span>{label}</span><b>{value}</b></div>;

// Rincian kas: modal awal + penjualan tunai - pengeluaran dari uang laci
export const KasRows = ({ hari }) => {
  const r = hari.ringkasan;
  return (
    <>
      <Kv label="Modal awal" value={rp(hari.modal_awal)} />
      <Kv label="+ Penjualan tunai" value={rp(r.tunai)} />
      <Kv label="− Pengeluaran dari uang laci" value={rp(r.laci)} />
      <Kv label="= Kas seharusnya" value={rp(r.kas)} strong />
      <Note>Tidak dihitung ke laci: QRIS {rp(r.qris)}, Shopee {rp(r.shopee)}, pengeluaran transfer dan uang pribadi owner {rp(r.lain)}.</Note>
    </>
  );
};

export const RiwayatRevisi = ({ riwayat }) => (
  <Card>
    {riwayat.length ? riwayat.map((x) => (
      <div className="rv" key={x.id}>
        <div className="mu">{x.waktu} · {x.pengguna}</div>
        <div><b>{x.field}</b>: {x.nilai_lama} → {x.nilai_baru}</div>
        <div className="mu">Alasan: {x.alasan}</div>
      </div>
    )) : <p className="mu">Belum ada perubahan setelah persetujuan.</p>}
  </Card>
);

export function Sheet({ children, onClose }) {
  return (
    <div className="scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet">{children}</div>
    </div>
  );
}

export const NumInput = ({ value, onChange, ...p }) => (
  <input type="number" inputMode="numeric" min="0" value={value} onChange={(e) => onChange(e.target.value)} {...p} />
);
