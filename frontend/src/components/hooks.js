import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useApp } from './ui.jsx';

// Ambil data dari API dan sediakan fungsi muat ulang
export function useData(path) {
  const { run } = useApp();
  const [data, setData] = useState(null);
  const reload = useCallback(() => run(() => api(path)).then(setData).catch(() => {}), [path, run]);
  useEffect(() => { reload(); }, [reload]);
  return [data, reload, setData];
}
