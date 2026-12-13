import React, { useState } from 'react';
import { api } from '../../api.js';
import { useApp, Card, Sec, Note, NumInput } from '../../components/ui.jsx';
import { useData } from '../../components/hooks.js';
import EditPengeluaran, { SumberSelect } from '../../components/EditPengeluaran.jsx';
import { rp, labelSumber } from '../../format.js';

// Foto nota diperkecil (sisi terpanjang 640 px, JPEG) sebelum dikirim ke server
function kecilkanFoto(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = reject;
    r.onload = () => {
      const im = new Image();
      im.onerror = reject;
      im.onload = () => {
        const k = Math.min(1, 640 / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.7));
      };
      im.src = r.result;
    };
    r.readAsDataURL(file);
  });
}

export default function KasirPengeluaran() {
  const { run, openModal, toast } = useApp();
  const [h, , setH] = useData('/hari-ini');
  const [ket, setKet] = useState('');
  const [nom, setNom] = useState('');
  const [sumber, setSumber] = useState('laci');
  const [nota, setNota] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  if (!h) return <p className="mu">Memuat…</p>;
  const bisaUbah = h.sesi === 'buka' || ['revisi', 'dibuka'].includes(h.status);

  const simpan = () => run(() => api('/pengeluaran', { method: 'POST', body: { keterangan: ket, nominal: nom, sumber, nota } }), 'Pengeluaran tersimpan.')
    .then((d) => { setH(d); setKet(''); setNom(''); setNota(null); setFileKey((k) => k + 1); }).catch(() => {});
  const pilihNota = (file) => { if (file) kecilkanFoto(file).then(setNota).catch(() => toast('Foto nota tidak dapat dibaca.', true)); };

  return (
    <>
      {h.sesi === 'buka' ? (
        <Card>
          <div className="lbl">Catat pengeluaran</div>
          <label>Keterangan</label><input value={ket} onChange={(e) => setKet(e.target.value)} placeholder="Contoh: beli cabai 1 kg" />
          <label>Nominal</label><NumInput value={nom} onChange={setNom} placeholder="0" />
          <label>Sumber dana</label><SumberSelect value={sumber} onChange={setSumber} />
          <label>Foto nota</label><input key={fileKey} type="file" accept="image/*" onChange={(e) => pilihNota(e.target.files[0])} />
          {nota && <img className="nota-prev" src={nota} alt="Nota" />}
          <button className="btn" onClick={simpan}>Simpan pengeluaran</button>
          <Note>Hanya pengeluaran dari uang laci yang mengurangi kas laci.</Note>
        </Card>
      ) : <Card><p>{h.sesi ? 'Kasir sudah ditutup. Pengeluaran baru tidak dapat dicatat.' : 'Buka kasir dulu untuk mencatat pengeluaran.'}</p></Card>}
      <Sec>Pengeluaran hari ini</Sec>
      {!h.pengeluaran.length && <Card><p className="mu">Belum ada pengeluaran.</p></Card>}
      {h.pengeluaran.map((k) => (
        <Card key={k.id}>
          <div className="row"><div className="sp"><b>{k.keterangan}</b><div className="mu">{k.waktu} · {k.pekerja} · {labelSumber(k.sumber)}</div></div><b>{rp(k.nominal)}</b></div>
          {k.nota ? <img className="nota-thumb" src={k.nota} alt="Nota" /> : <div className="mu">Tanpa foto nota</div>}
          {bisaUbah && <button className="btn alt sm" onClick={() => openModal(<EditPengeluaran item={k} perluAlasan={['revisi', 'dibuka'].includes(h.status)} onDone={setH} />)}>Ubah</button>}
        </Card>
      ))}
    </>
  );
}
