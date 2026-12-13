import React, { useState } from 'react';
import { api } from '../api.js';
import { useApp, NumInput } from './ui.jsx';
import { labelSumber } from '../format.js';

export const SumberSelect = ({ value, onChange }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)}>
    {['laci', 'transfer', 'pribadi'].map((v) => <option key={v} value={v}>{labelSumber(v)}</option>)}
  </select>
);

// Ubah pengeluaran. Saat laporan revisi atau dibuka kembali, alasan wajib dan perubahan dicatat di riwayat.
export default function EditPengeluaran({ item, perluAlasan, onDone }) {
  const { run, closeModal } = useApp();
  const [ket, setKet] = useState(item.keterangan);
  const [nom, setNom] = useState(String(item.nominal));
  const [sum, setSum] = useState(item.sumber);
  const [als, setAls] = useState('');
  const simpan = () => run(() => api('/pengeluaran/' + item.id, { method: 'PUT', body: { keterangan: ket, nominal: nom, sumber: sum, alasan: als } }), 'Pengeluaran diperbarui.')
    .then((h) => { closeModal(); onDone && onDone(h); }).catch(() => {});
  return (
    <>
      <h3>Ubah pengeluaran</h3>
      <label>Keterangan</label><input value={ket} onChange={(e) => setKet(e.target.value)} />
      <label>Nominal</label><NumInput value={nom} onChange={setNom} />
      <label>Sumber dana</label><SumberSelect value={sum} onChange={setSum} />
      {perluAlasan && <><label>Alasan perubahan (wajib)</label><textarea value={als} onChange={(e) => setAls(e.target.value)} placeholder="Contoh: nominal salah ketik" /></>}
      <div className="row"><button className="btn alt" onClick={closeModal}>Batal</button><button className="btn" onClick={simpan}>Simpan perubahan</button></div>
    </>
  );
}
