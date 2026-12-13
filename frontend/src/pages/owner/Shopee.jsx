import React, { useState } from 'react';
import { api } from '../../api.js';
import { useApp, Card, Kv, Note, NumInput } from '../../components/ui.jsx';
import { useData } from '../../components/hooks.js';
import { rp, tglLabel, todayKey } from '../../format.js';

function FormCair({ t, onDone }) {
  const { run } = useApp();
  const [pot, setPot] = useState('');
  const [tgl, setTgl] = useState(todayKey());
  const simpan = () => run(() => api(`/shopee/${t.id}/cair`, { method: 'POST', body: { potongan: pot, tanggal: tgl } }), 'Pencairan Shopee dicatat.').then(onDone).catch(() => {});
  return (
    <>
      <div className="row"><NumInput value={pot} onChange={setPot} placeholder="Potongan" /><input type="date" value={tgl} onChange={(e) => setTgl(e.target.value)} /></div>
      <button className="btn" onClick={simpan}>Catat pencairan</button>
    </>
  );
}

export default function OwnerShopee() {
  const [list, reload] = useData('/shopee');
  if (!list) return <p className="mu">Memuat…</p>;
  const menunggu = list.filter((t) => t.shopee_status === 'Menunggu');
  return (
    <>
      <Card>
        <Kv label="Menunggu pencairan (nilai pesanan)" value={rp(menunggu.reduce((a, t) => a + t.total, 0))} />
        <Note>Penerimaan bersih baru dihitung sebagai uang masuk setelah owner mencatat pencairan.</Note>
      </Card>
      {!list.length && <Card><p className="mu">Belum ada pesanan Shopee.</p></Card>}
      {list.map((t) => {
        const done = t.shopee_status === 'Dicairkan';
        return (
          <Card key={t.id}>
            <div className="row"><div className="sp"><b>{t.shopee_no}</b><div className="mu">{tglLabel(t.tanggal)} · {t.pekerja}</div></div>
              <span className={'chip2 ' + (done ? 'ok' : 'warn')}>{done ? 'Dicairkan' : 'Menunggu'}</span></div>
            <Kv label="Nilai pesanan" value={rp(t.total)} />
            {done ? <>
              <Kv label="Potongan" value={rp(t.shopee_potongan)} />
              <Kv label="Penerimaan bersih" value={rp(t.total - t.shopee_potongan)} />
              <div className="mu">Dicairkan {t.shopee_tgl_cair}</div>
            </> : <FormCair t={t} onDone={reload} />}
          </Card>
        );
      })}
    </>
  );
}
