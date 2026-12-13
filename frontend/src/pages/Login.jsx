import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../components/ui.jsx';

const KET = {
  owner: 'Periksa, setujui, dan rekap laporan',
  kasira: 'Buka kasir, transaksi, tutup kasir',
  kasirb: 'Transaksi dan pengeluaran bergantian',
};

function SandiOwner({ akun, onLogin }) {
  const { closeModal } = useApp();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef();
  useEffect(() => { ref.current && ref.current.focus(); }, []);
  const masuk = async () => {
    setBusy(true);
    try {
      const r = await api('/auth/login', { method: 'POST', body: { username: akun.username, password: pw } });
      closeModal(); onLogin(r.user, r.token);
    } catch (e) {
      setErr(e.message); setPw(''); ref.current && ref.current.focus();
    } finally { setBusy(false); }
  };
  return (
    <>
      <h3>Masuk sebagai Owner</h3>
      <p className="mu">Masukkan kata sandi owner untuk melanjutkan.</p>
      <label>Kata sandi</label>
      <input ref={ref} type="password" placeholder="Kata sandi" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && masuk()} />
      {err && <p className="bad-t">{err}</p>}
      <div className="row">
        <button className="btn alt" onClick={closeModal}>Batal</button>
        <button className="btn" onClick={masuk} disabled={busy}>Masuk</button>
      </div>
    </>
  );
}

export default function Login({ onLogin }) {
  const { openModal, toast } = useApp();
  const [akun, setAkun] = useState([]);
  useEffect(() => { api('/akun').then(setAkun).catch((e) => toast(e.message, true)); }, [toast]);

  const pilih = async (a) => {
    if (a.perlu_sandi) return openModal(<SandiOwner akun={a} onLogin={onLogin} />);
    try {
      const r = await api('/auth/login', { method: 'POST', body: { username: a.username } });
      onLogin(r.user, r.token);
    } catch (e) { toast(e.message, true); }
  };

  return (
    <div className="login">
      <div className="logo">🌶️</div>
      <h1>POS Warung Seblak</h1>
      <p className="mu">Warung Seblak, Desa Sukagalih, Kecamatan Tarogong Kidul, Garut</p>
      {akun.map((a) => (
        <button key={a.username} className="acc" onClick={() => pilih(a)}>
          <b>{a.nama}{a.peran === 'kasir' ? ' (kasir)' : ''}</b>
          <span>{KET[a.username] || (a.peran === 'owner' ? 'Owner' : 'Kasir')}</span>
        </button>
      ))}
      <p className="note">Akun kasir masuk tanpa kata sandi. Akun owner memerlukan kata sandi (bawaan: owner123, ubah lewat variabel OWNER_PASSWORD di backend).</p>
    </div>
  );
}
