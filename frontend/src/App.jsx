import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, setToken } from './api.js';
import { AppCtx, Sheet } from './components/ui.jsx';
import Login from './pages/Login.jsx';
import KasirBeranda from './pages/kasir/Beranda.jsx';
import KasirTransaksi from './pages/kasir/Transaksi.jsx';
import KasirPengeluaran from './pages/kasir/Pengeluaran.jsx';
import KasirRiwayat from './pages/kasir/Riwayat.jsx';
import KasirTutup from './pages/kasir/Tutup.jsx';
import OwnerBeranda from './pages/owner/Beranda.jsx';
import OwnerPeriksa from './pages/owner/Periksa.jsx';
import OwnerRekap from './pages/owner/Rekap.jsx';
import OwnerShopee from './pages/owner/Shopee.jsx';
import OwnerMenu from './pages/owner/Menu.jsx';

const NAV_KASIR = [['beranda', '🏠', 'Beranda'], ['transaksi', '🧾', 'Transaksi'], ['pengeluaran', '💸', 'Keluar'], ['riwayat', '📜', 'Riwayat'], ['tutup', '🔒', 'Tutup']];
const NAV_OWNER = [['beranda', '🏠', 'Beranda'], ['periksa', '✅', 'Periksa'], ['rekap', '📊', 'Rekap'], ['shopee', '🛍️', 'Shopee'], ['menu', '📋', 'Menu']];

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('pos_user') || 'null'); } catch { return null; }
  });
  const [tab, setTab] = useState('beranda');
  const [modal, setModal] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [badge, setBadge] = useState(0);
  const timer = useRef();

  const toast = useCallback((pesan, error) => {
    setToastMsg({ pesan, error });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToastMsg(null), 2800);
  }, []);
  const closeModal = useCallback(() => setModal(null), []);

  const logout = useCallback(() => {
    setToken(null); sessionStorage.removeItem('pos_user'); setUser(null); setTab('beranda'); setModal(null);
  }, []);

  // Jalankan permintaan API; tampilkan pesan galat sebagai toast
  const run = useCallback(async (fn, pesanSukses) => {
    try {
      const out = await fn();
      if (pesanSukses) toast(pesanSukses);
      return out;
    } catch (e) {
      if (e.status === 401 && user) logout();
      toast(e.message, true);
      throw e;
    }
  }, [toast, logout, user]);

  const login = (u, token) => {
    setToken(token); sessionStorage.setItem('pos_user', JSON.stringify(u)); setUser(u); setTab('beranda');
  };

  const owner = user && user.peran === 'owner';
  const refreshBadge = useCallback(() => {
    if (!owner) return;
    api('/owner/beranda').then((d) => setBadge(d.menunggu + d.koreksi)).catch(() => {});
  }, [owner]);
  useEffect(() => { refreshBadge(); }, [refreshBadge, tab]);

  const ctx = { user, toast, run, openModal: setModal, closeModal, go: setTab, refreshBadge };

  let body = null;
  if (user) {
    if (owner) {
      body = { periksa: <OwnerPeriksa />, rekap: <OwnerRekap />, shopee: <OwnerShopee />, menu: <OwnerMenu /> }[tab] || <OwnerBeranda />;
    } else {
      body = { transaksi: <KasirTransaksi />, pengeluaran: <KasirPengeluaran />, riwayat: <KasirRiwayat />, tutup: <KasirTutup /> }[tab] || <KasirBeranda />;
    }
  }

  return (
    <AppCtx.Provider value={ctx}>
      {!user ? <Login onLogin={login} /> : (
        <div>
          <header className="top">
            <div><b>POS Warung Seblak</b><div className="sm2">{user.nama} · {owner ? 'Owner' : 'Kasir'}</div></div>
            <button className="btn alt sm" onClick={logout}>Keluar</button>
          </header>
          <main className="main" key={tab}>{body}</main>
          <nav className="bnav">
            {(owner ? NAV_OWNER : NAV_KASIR).map(([k, i, l]) => (
              <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
                <span>{i}</span>{l}{owner && k === 'periksa' && badge > 0 && <i className="bdg">{badge}</i>}
              </button>
            ))}
          </nav>
        </div>
      )}
      {modal && <Sheet onClose={closeModal}>{modal}</Sheet>}
      <div id="toast" className={toastMsg ? 'show' + (toastMsg.error ? ' err' : '') : ''}>{toastMsg && toastMsg.pesan}</div>
    </AppCtx.Provider>
  );
}
