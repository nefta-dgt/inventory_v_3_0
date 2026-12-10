import { useCallback, useEffect, useState } from 'react'

export const DEPARTMENTS = ['Digital', 'HR', 'Rental']
export const CONDITIONS = ['Baik', 'Rusak Ringan', 'Rusak Berat', 'Hilang']

export async function api(path, options = {}) {
  const isForm = options.body instanceof FormData
  const res = await fetch(`/api${path}`, {
    headers: isForm ? {} : { 'Content-Type': 'application/json' },
    ...options,
    body: options.body && (isForm ? options.body : JSON.stringify(options.body)),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`)
  return data
}

export function useStore() {
  const [db, setDb] = useState({ received: [], details: [], usage: [], initial: [], sku: [], opname: [], users: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const refresh = useCallback(async () => {
    try {
      const [received, usage, initial, sku, opname, users] = await Promise.all(
        ['/received', '/usage', '/initial-assets', '/sku-assets', '/stock-opname', '/users'].map(p => api(p)))
      setDb({
        received: received.map(({ items: _items, ...r }) => r),
        details: received.flatMap(r => r.items),
        usage,
        initial,
        sku,
        opname,
        users,
      })
      setError(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { refresh() }, [refresh])

  const usedQty = (id_ard, exceptId) =>
    db.usage.filter(u => u.id_ard === id_ard && u.id !== exceptId).reduce((s, u) => s + u.qty, 0)

  // Jalankan request, tampilkan error, lalu muat ulang data
  const run = async (fn) => {
    try {
      await fn()
      await refresh()
      return true
    } catch (e) {
      alert(e.message)
      return false
    }
  }

  return {
    db,
    loading,
    error,
    usedQty,
    saveReceived: (header, items) => run(() =>
      header.id_ar
        ? api(`/received/${header.id_ar}`, { method: 'PUT', body: { ...header, items } })
        : api('/received', { method: 'POST', body: { ...header, items } })),
    deleteReceived: id_ar => run(() => api(`/received/${id_ar}`, { method: 'DELETE' })),
    saveUsage: row => run(() =>
      row.id
        ? api(`/usage/${row.id}`, { method: 'PUT', body: row })
        : api('/usage', { method: 'POST', body: row })),
    deleteUsage: id => run(() => api(`/usage/${id}`, { method: 'DELETE' })),
    // Initial: isEdit karena PK = sku_id (dipilih user saat tambah)
    saveInitial: (row, isEdit) => run(() =>
      isEdit
        ? api(`/initial-assets/${row.sku_id}`, { method: 'PUT', body: row })
        : api('/initial-assets', { method: 'POST', body: row })),
    deleteInitial: sku_id => run(() => api(`/initial-assets/${sku_id}`, { method: 'DELETE' })),
    // SKU: row + file foto (opsional) dikirim sebagai multipart
    saveSku: (row, file, hapusFoto) => run(() => {
      const fd = new FormData()
      for (const k of ['user_id', 'item_name', 'unit', 'serial_number', 'merk', 'remarks']) fd.append(k, row[k] ?? '')
      if (file) fd.append('foto', file)
      if (hapusFoto) fd.append('hapus_foto', 'true')
      return row.sku_id
        ? api(`/sku-assets/${row.sku_id}`, { method: 'PUT', body: fd })
        : api('/sku-assets', { method: 'POST', body: fd })
    }),
    deleteSku: sku_id => run(() => api(`/sku-assets/${sku_id}`, { method: 'DELETE' })),
    saveOpname: row => run(() =>
      row.id
        ? api(`/stock-opname/${row.id}`, { method: 'PUT', body: row })
        : api('/stock-opname', { method: 'POST', body: row })),
    // Form Initial Balance: return { sku_id, stock_opname_id }, throw kalau gagal
    saveInitialBalance: async fd => {
      const result = await api('/initial-balance', { method: 'POST', body: fd })
      await refresh()
      return result
    },
    deleteOpname: id => run(() => api(`/stock-opname/${id}`, { method: 'DELETE' })),
  }
}
