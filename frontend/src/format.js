export const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
export const rpS = (n) => { n = Math.round(n); return (n < 0 ? '−' : n > 0 ? '+' : '') + rp(Math.abs(n)); };
export const tglLabel = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};
export const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const labelSumber = (v) => ({ laci: 'Uang laci', transfer: 'Transfer', pribadi: 'Uang pribadi owner' }[v] || v);
export const metodeLabel = (m) => ({ tunai: 'Tunai', qris: 'QRIS', shopee: 'Shopee' }[m] || m);
export const KATEGORI = ['Seblak', 'Topping', 'Minuman'];
