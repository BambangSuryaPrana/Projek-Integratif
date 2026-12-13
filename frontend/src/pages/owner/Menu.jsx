import React, { useState } from 'react';
import { api } from '../../api.js';
import { useApp, Card, Sec, Note, NumInput } from '../../components/ui.jsx';
import { useData } from '../../components/hooks.js';
import { rp, KATEGORI } from '../../format.js';

function FormMenu({ m, onDone }) {
  const { run, closeModal } = useApp();
  const [f, setF] = useState(m ? { nama: m.nama, kategori: m.kategori, harga: String(m.harga), satuan: m.satuan } : { nama: '', kategori: 'Seblak', harga: '', satuan: 'porsi' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const simpan = () => run(() => api(m ? '/menu/' + m.id : '/menu', { method: m ? 'PUT' : 'POST', body: f }), 'Menu disimpan.')
    .then(() => { closeModal(); onDone(); }).catch(() => {});
  return (
    <>
      <h3>{m ? 'Ubah menu' : 'Tambah menu'}</h3>
      <label>Nama</label><input value={f.nama} onChange={(e) => set('nama')(e.target.value)} />
      <label>Kategori</label>
      <select value={f.kategori} onChange={(e) => set('kategori')(e.target.value)}>{KATEGORI.map((k) => <option key={k}>{k}</option>)}</select>
      <div className="row">
        <div className="sp"><label>Harga</label><NumInput value={f.harga} onChange={set('harga')} /></div>
        <div className="sp"><label>Satuan</label><input value={f.satuan} onChange={(e) => set('satuan')(e.target.value)} /></div>
      </div>
      <div className="row"><button className="btn alt" onClick={closeModal}>Batal</button><button className="btn" onClick={simpan}>Simpan</button></div>
    </>
  );
}

export default function OwnerMenu() {
  const { run, openModal } = useApp();
  const [menu, reload] = useData('/menu?semua=1');
  if (!menu) return <p className="mu">Memuat…</p>;
  const toggle = (m) => run(() => api(`/menu/${m.id}/aktif`, { method: 'PATCH' })).then(reload).catch(() => {});
  return (
    <>
      <button className="btn" onClick={() => openModal(<FormMenu onDone={reload} />)}>+ Tambah menu</button>
      {KATEGORI.map((kat) => {
        const items = menu.filter((m) => m.kategori === kat);
        if (!items.length) return null;
        return (
          <React.Fragment key={kat}>
            <Sec>{kat}</Sec>
            {items.map((m) => (
              <Card key={m.id} className={m.aktif ? '' : 'dim'}>
                <div className="row">
                  <div className="sp"><b>{m.nama}</b><div className="mu">{rp(m.harga)} / {m.satuan}</div></div>
                  <button className="btn alt sm" onClick={() => toggle(m)}>{m.aktif ? 'Aktif' : 'Nonaktif'}</button>
                  <button className="btn alt sm" onClick={() => openModal(<FormMenu m={m} onDone={reload} />)}>Ubah</button>
                </div>
              </Card>
            ))}
          </React.Fragment>
        );
      })}
      <Note>Menu dikelola owner. Kasir hanya dapat memilih menu yang aktif. Stok bahan tidak dikelola sistem.</Note>
    </>
  );
}
