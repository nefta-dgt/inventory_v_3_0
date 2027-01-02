import { useState, useSyncExternalStore } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../../auth'
import {
  assetStatusClass,
  assetStatusLabel,
  CONDITIONS,
  conditionClass,
  conditionLabel,
  deleteInitialBalance,
  deleteMovement,
  errorText,
  fmtDate,
  fmtTs,
  updateInitialBalance,
  updateMovement,
  useAssets,
} from './data'
import type { AssetStatus, Condition } from './data'

const desktop = window.matchMedia('(min-width: 48rem)')
const watchDesktop = (notify: () => void) => {
  desktop.addEventListener('change', notify)
  return () => desktop.removeEventListener('change', notify)
}

const columnHead =
  'flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500'
const fieldCls =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200 disabled:bg-slate-100 disabled:text-slate-500'

function PhotoList({ fotos, onPreview }: { fotos: string[]; onPreview: (src: string) => void }) {
  if (fotos.length === 0) return <>-</>
  return (
    <div className="flex gap-1.5">
      {fotos.map((src) => (
        <button key={src} type="button" onClick={() => onPreview(src)}>
          <img src={src} alt="Photo" className="h-8 w-8 rounded object-cover" />
        </button>
      ))}
    </div>
  )
}

function FotoEditor({
  keepFoto,
  newFoto,
  disabled,
  onRemoveKeep,
  onAddNew,
  onRemoveNew,
}: {
  keepFoto: string[]
  newFoto: File[]
  disabled?: boolean
  onRemoveKeep: (url: string) => void
  onAddNew: (files: File[]) => void
  onRemoveNew: (idx: number) => void
}) {
  const total = keepFoto.length + newFoto.length
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {keepFoto.map((src) => (
          <div key={src} className="relative">
            <img src={src} alt="Photo" className="h-14 w-14 rounded-lg border border-slate-200 object-cover" />
            {!disabled && (
              <button
                type="button"
                onClick={() => onRemoveKeep(src)}
                aria-label="Remove photo"
                className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-rose-600 text-[11px] font-bold text-white shadow"
              >
                ×
              </button>
            )}
          </div>
        ))}
        {newFoto.map((f, idx) => (
          <div key={`${f.name}-${idx}`} className="relative">
            <img
              src={URL.createObjectURL(f)}
              alt={f.name}
              className="h-14 w-14 rounded-lg border border-amber-300 object-cover"
            />
            {!disabled && (
              <button
                type="button"
                onClick={() => onRemoveNew(idx)}
                aria-label="Cancel adding photo"
                className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-slate-700 text-[11px] font-bold text-white shadow"
              >
                ×
              </button>
            )}
          </div>
        ))}
        {total === 0 && <span className="text-xs text-slate-400">No photos yet</span>}
      </div>
      {!disabled && total < 5 && (
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => {
            const picked = Array.from(e.target.files ?? []).slice(0, 5 - total)
            if (picked.length) onAddNew(picked)
            e.target.value = ''
          }}
          className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-50"
        />
      )}
    </div>
  )
}

interface InitialDraft {
  sku_id: string
  date: string
  qty: string
  condition: Condition | ''
  location: string
  pic: string
  keepFoto: string[]
  newFoto: File[]
}

interface MovementDraft {
  id: number
  date: string
  asset_status: AssetStatus
  qty: string
  condition: Condition | ''
  location: string
  assigned_to: string
  remarks: string
  keepFoto: string[]
  newFoto: File[]
}

// Master-detail Initial Stock (kiri) dan Stock Movement per SKU (kanan) di /assets/initial-balance/history.
export default function InitialBalanceHistoryPage() {
  const { can } = useAuth()
  const canEdit = can('asset:edit')
  const db = useAssets()
  const isDesktop = useSyncExternalStore(watchDesktop, () => desktop.matches)
  const [q, setQ] = useState('')
  const [selectedSku, setSelectedSku] = useState<string | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [initialDraft, setInitialDraft] = useState<InitialDraft | null>(null)
  const [movementDrafts, setMovementDrafts] = useState<MovementDraft[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const namaKat = (k1: string, k2?: string) => {
    const a = db.kategori.find((k) => k.kode === k1)
    if (k2 === undefined) return a?.nama ?? k1
    return a?.sub.find((s) => s.kode === k2)?.nama ?? k2
  }

  const initialRows = db.initial
    .map((i) => {
      const so = db.opname.find((o) => o.sku_id === i.sku_id && o.sumber === 'initial_balance')
      return { ...i, condition: so?.condition, foto: so?.foto ?? [], sku: db.sku.find((s) => s.sku_id === i.sku_id) }
    })
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))

  const t = q.trim().toLowerCase()
  const filtered = initialRows.filter((r) =>
    [r.sku_id, r.sku?.item_name, r.location, r.pic, r.condition && conditionLabel[r.condition], namaKat(r.sku?.kategori_1 ?? '')]
      .join(' ')
      .toLowerCase()
      .includes(t),
  )

  const active = filtered.find((r) => r.sku_id === selectedSku) ?? filtered[0]

  const movements = active
    ? db.movement
        .filter((m) => m.sku_id === active.sku_id)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    : []

  const openEditModal = () => {
    if (!active) return
    setErr(null)
    setInitialDraft({
      sku_id: active.sku_id,
      date: active.date,
      qty: String(active.qty),
      condition: active.condition ?? '',
      location: active.location,
      pic: active.pic,
      keepFoto: active.foto,
      newFoto: [],
    })
    setMovementDrafts(
      movements.map((m) => ({
        id: m.id,
        date: m.date,
        asset_status: m.asset_status,
        qty: m.qty != null ? String(m.qty) : '',
        condition: m.condition ?? '',
        location: m.location ?? '',
        assigned_to: m.assigned_to ?? '',
        remarks: m.remarks ?? '',
        keepFoto: m.foto,
        newFoto: [],
      })),
    )
    setModalOpen(true)
  }

  const closeModal = () => {
    if (busy) return
    setModalOpen(false)
    setErr(null)
  }

  const patchMovementDraft = (id: number, patch: Partial<MovementDraft>) => {
    setMovementDrafts((list) => list.map((m) => (m.id === id ? { ...m, ...patch } : m)))
  }

  const handleDeleteMovementInModal = async (id: number) => {
    if (busy || !window.confirm('Delete this stock movement?')) return
    setBusy(true)
    setErr(null)
    try {
      await deleteMovement(id)
      setMovementDrafts((list) => list.filter((m) => m.id !== id))
    } catch (error) {
      setErr(errorText(error))
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteInitialInModal = async () => {
    if (!initialDraft || busy || movementDrafts.length > 0) return
    if (!window.confirm(`Delete the initial balance for ${initialDraft.sku_id}?`)) return
    setBusy(true)
    setErr(null)
    try {
      await deleteInitialBalance(initialDraft.sku_id)
      if (selectedSku === initialDraft.sku_id) setSelectedSku(null)
      setModalOpen(false)
      setMobileOpen(false)
    } catch (error) {
      setErr(errorText(error))
    } finally {
      setBusy(false)
    }
  }

  const handleSaveAll = async (e: FormEvent) => {
    e.preventDefault()
    if (!initialDraft || busy) return
    setBusy(true)
    setErr(null)
    try {
      for (const m of movementDrafts) {
        await updateMovement(
          m.id,
          {
            date: m.date,
            asset_status: m.asset_status,
            location: m.location.trim() || null,
            assigned_to: m.assigned_to.trim() || null,
            condition: m.condition || null,
            qty: m.qty.trim() ? Number(m.qty) : null,
            remarks: m.remarks.trim() || null,
          },
          m.keepFoto,
          m.newFoto,
        )
      }
      if (movementDrafts.length === 0) {
        await updateInitialBalance(
          initialDraft.sku_id,
          {
            date: initialDraft.date,
            qty: Number(initialDraft.qty),
            condition: initialDraft.condition || undefined,
            location: initialDraft.location,
            pic: initialDraft.pic,
          },
          initialDraft.keepFoto,
          initialDraft.newFoto,
        )
      }
      setModalOpen(false)
    } catch (error) {
      setErr(errorText(error))
    } finally {
      setBusy(false)
    }
  }

  const initialLocked = movementDrafts.length > 0

  const detailPanel = active && (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className={columnHead}>
        <span>Stock Movement</span>
        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] text-slate-600">{movements.length}</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-lg font-semibold text-amber-700">{active.sku_id}</span>
          {active.condition && (
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${conditionClass[active.condition]}`}>
              {conditionLabel[active.condition]}
            </span>
          )}
          <span className="text-sm font-medium text-slate-700">{active.sku?.item_name ?? '-'}</span>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openEditModal}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Edit
          </button>
        )}
      </div>

      <dl className="grid gap-3 border-b border-slate-200 p-4 text-sm sm:grid-cols-2 lg:grid-cols-6">
        <div>
          <dt className="text-xs font-semibold text-slate-500">Category</dt>
          <dd className="truncate">
            {namaKat(active.sku?.kategori_1 ?? '')} › {namaKat(active.sku?.kategori_1 ?? '', active.sku?.kategori_2 ?? '')}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-slate-500">Initial Qty</dt>
          <dd>
            {active.qty} {active.sku?.unit ?? ''}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-slate-500">Date</dt>
          <dd>{fmtDate(active.date)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-slate-500">Location</dt>
          <dd>{active.location}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-slate-500">PIC</dt>
          <dd>{active.pic}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-slate-500">Photo</dt>
          <dd className="pt-0.5">
            <PhotoList fotos={active.foto} onPreview={setPreview} />
          </dd>
        </div>
      </dl>

      <div className="min-h-0 flex-1 overflow-auto px-4">
        <table className="w-full whitespace-nowrap text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              {['Date', 'Status', 'Qty', 'Condition', 'Location', 'Assigned To', 'Remarks', 'Photo', 'Created'].map((h) => (
                <th key={h} className="sticky top-0 bg-white py-3 pr-4 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {movements.map((m) => (
              <tr key={m.id} className="hover:bg-slate-50">
                <td className="py-2.5 pr-4">{fmtDate(m.date)}</td>
                <td className="py-2.5 pr-4">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${assetStatusClass[m.asset_status]}`}>
                    {assetStatusLabel[m.asset_status]}
                  </span>
                </td>
                <td className="py-2.5 pr-4">{m.qty != null ? `${m.qty} ${active.sku?.unit ?? ''}`.trim() : '-'}</td>
                <td className="py-2.5 pr-4">
                  {m.condition ? (
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${conditionClass[m.condition]}`}>
                      {conditionLabel[m.condition]}
                    </span>
                  ) : (
                    '-'
                  )}
                </td>
                <td className="py-2.5 pr-4">{m.location ?? '-'}</td>
                <td className="py-2.5 pr-4">{m.assigned_to ?? '-'}</td>
                <td className="max-w-xs truncate py-2.5 pr-4 text-slate-600" title={m.remarks ?? undefined}>
                  {m.remarks ?? '-'}
                </td>
                <td className="py-2.5 pr-4">
                  <PhotoList fotos={m.foto} onPreview={setPreview} />
                </td>
                <td className="py-2.5 pr-4 text-slate-500">{fmtTs(m.timestamp)}</td>
              </tr>
            ))}
            {movements.length === 0 && (
              <tr>
                <td colSpan={9} className="py-8 text-center text-slate-500">
                  No stock movements for this SKU yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )

  const overlays = (
    <>
      {preview && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/70 p-6" onClick={() => setPreview(null)}>
          <img src={preview} alt="Photo" className="max-h-full max-w-full rounded-lg" />
        </div>
      )}

      {modalOpen &&
        initialDraft &&
        createPortal(
          <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4" onClick={closeModal}>
            <form
              onSubmit={handleSaveAll}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <h2 className="text-lg font-semibold text-slate-900">
                  Edit Data — <span className="font-mono text-amber-700">{initialDraft.sku_id}</span>
                </h2>
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
                >
                  ✕
                </button>
              </div>

              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5">
                {err && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>}

                {/* Section Initial Balance */}
                <section className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">Initial Balance</h3>
                    <button
                      type="button"
                      disabled={busy || initialLocked}
                      onClick={() => void handleDeleteInitialInModal()}
                      className="rounded-lg border border-rose-200 px-3 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Delete Initial Balance
                    </button>
                  </div>

                  {initialLocked && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      The Initial Balance for this SKU cannot be changed or deleted while it still has Stock Movements. Delete all Stock Movements first to edit or delete the Initial Balance.
                    </p>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-sm font-medium text-slate-700">
                      SKU ID
                      <input type="text" disabled value={initialDraft.sku_id} className={fieldCls} />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Date
                      <input
                        type="date"
                        required
                        disabled={initialLocked || busy}
                        value={initialDraft.date}
                        onChange={(e) => setInitialDraft({ ...initialDraft, date: e.target.value })}
                        className={fieldCls}
                      />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Qty
                      <input
                        type="number"
                        min={1}
                        required
                        disabled={initialLocked || busy}
                        value={initialDraft.qty}
                        onChange={(e) => setInitialDraft({ ...initialDraft, qty: e.target.value })}
                        className={fieldCls}
                      />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Condition
                      <select
                        disabled={initialLocked || busy}
                        value={initialDraft.condition}
                        onChange={(e) =>
                          setInitialDraft({ ...initialDraft, condition: e.target.value as Condition | '' })
                        }
                        className={fieldCls}
                      >
                        <option value="">-</option>
                        {CONDITIONS.map((c) => (
                          <option key={c} value={c}>
                            {conditionLabel[c]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Location
                      <input
                        type="text"
                        required
                        disabled={initialLocked || busy}
                        value={initialDraft.location}
                        onChange={(e) => setInitialDraft({ ...initialDraft, location: e.target.value })}
                        className={fieldCls}
                      />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      PIC
                      <input
                        type="text"
                        required
                        disabled={initialLocked || busy}
                        value={initialDraft.pic}
                        onChange={(e) => setInitialDraft({ ...initialDraft, pic: e.target.value })}
                        className={fieldCls}
                      />
                    </label>
                  </div>

                  <div className="space-y-1">
                    <span className="block text-sm font-medium text-slate-700">Photo</span>
                    <FotoEditor
                      keepFoto={initialDraft.keepFoto}
                      newFoto={initialDraft.newFoto}
                      disabled={initialLocked || busy}
                      onRemoveKeep={(url) =>
                        setInitialDraft({ ...initialDraft, keepFoto: initialDraft.keepFoto.filter((f) => f !== url) })
                      }
                      onAddNew={(files) =>
                        setInitialDraft({ ...initialDraft, newFoto: [...initialDraft.newFoto, ...files] })
                      }
                      onRemoveNew={(idx) =>
                        setInitialDraft({
                          ...initialDraft,
                          newFoto: initialDraft.newFoto.filter((_, i) => i !== idx),
                        })
                      }
                    />
                  </div>
                </section>

                {/* Section Stock Movement */}
                <section className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                      Stock Movement ({movementDrafts.length})
                    </h3>
                  </div>

                  {movementDrafts.length === 0 && (
                    <p className="text-sm text-slate-500">No stock movements for this SKU yet.</p>
                  )}

                  {movementDrafts.map((m, idx) => (
                    <div key={m.id} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-600">Movement #{idx + 1}</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeleteMovementInModal(m.id)}
                          className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          Delete Movement
                        </button>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="text-sm font-medium text-slate-700">
                          Date
                          <input
                            type="date"
                            required
                            disabled={busy}
                            value={m.date}
                            onChange={(e) => patchMovementDraft(m.id, { date: e.target.value })}
                            className={fieldCls}
                          />
                        </label>
                        <label className="text-sm font-medium text-slate-700">
                          Status
                          <select
                            disabled={busy}
                            value={m.asset_status}
                            onChange={(e) =>
                              patchMovementDraft(m.id, { asset_status: e.target.value as AssetStatus })
                            }
                            className={fieldCls}
                          >
                            {(Object.keys(assetStatusLabel) as AssetStatus[]).map((s) => (
                              <option key={s} value={s}>
                                {assetStatusLabel[s]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-sm font-medium text-slate-700">
                          Qty
                          <input
                            type="number"
                            min={1}
                            placeholder="Optional"
                            disabled={busy}
                            value={m.qty}
                            onChange={(e) => patchMovementDraft(m.id, { qty: e.target.value })}
                            className={fieldCls}
                          />
                        </label>
                        <label className="text-sm font-medium text-slate-700">
                          Condition
                          <select
                            disabled={busy}
                            value={m.condition}
                            onChange={(e) =>
                              patchMovementDraft(m.id, { condition: e.target.value as Condition | '' })
                            }
                            className={fieldCls}
                          >
                            <option value="">-</option>
                            {CONDITIONS.map((c) => (
                              <option key={c} value={c}>
                                {conditionLabel[c]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-sm font-medium text-slate-700">
                          Location
                          <input
                            type="text"
                            disabled={busy}
                            value={m.location}
                            onChange={(e) => patchMovementDraft(m.id, { location: e.target.value })}
                            className={fieldCls}
                          />
                        </label>
                        <label className="text-sm font-medium text-slate-700">
                          Assigned To
                          <input
                            type="text"
                            disabled={busy}
                            value={m.assigned_to}
                            onChange={(e) => patchMovementDraft(m.id, { assigned_to: e.target.value })}
                            className={fieldCls}
                          />
                        </label>
                      </div>

                      <label className="block text-sm font-medium text-slate-700">
                        Remarks
                        <textarea
                          rows={2}
                          disabled={busy}
                          value={m.remarks}
                          onChange={(e) => patchMovementDraft(m.id, { remarks: e.target.value })}
                          className={fieldCls}
                        />
                      </label>

                      <div className="space-y-1">
                        <span className="block text-sm font-medium text-slate-700">Photo</span>
                        <FotoEditor
                          keepFoto={m.keepFoto}
                          newFoto={m.newFoto}
                          disabled={busy}
                          onRemoveKeep={(url) =>
                            patchMovementDraft(m.id, { keepFoto: m.keepFoto.filter((f) => f !== url) })
                          }
                          onAddNew={(files) =>
                            patchMovementDraft(m.id, { newFoto: [...m.newFoto, ...files] })
                          }
                          onRemoveNew={(fileIdx) =>
                            patchMovementDraft(m.id, {
                              newFoto: m.newFoto.filter((_, i) => i !== fileIdx),
                            })
                          }
                        />
                      </div>
                    </div>
                  ))}
                </section>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 px-5 py-3.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={closeModal}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}
    </>
  )

  if (!isDesktop && mobileOpen && active) {
    return (
      <div className="flex flex-col gap-3 pb-10">
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="self-start rounded-lg px-2 py-1 text-sm font-medium text-slate-600 hover:bg-slate-100"
        >
          ← Back
        </button>
        {detailPanel}
        {overlays}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 pb-10 md:h-[calc(100dvh-6.5rem)] md:pb-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Assets Movement</h1>
          <p className="text-sm text-slate-500">Select an Initial Stock SKU on the left to view its Stock Movement history</p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <input
            type="search"
            placeholder="Search SKU, item, location, PIC..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200 sm:w-72"
          />
        </div>
      </div>

      {filtered.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
          {initialRows.length ? 'Not found' : 'No data yet'}
        </div>
      )}

      {isDesktop && active && (
        <div className="grid min-h-0 flex-1 grid-cols-[18rem_minmax(0,1fr)] gap-4 xl:grid-cols-[24rem_minmax(0,1fr)]">
          <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className={columnHead}>
              <span>Initial Stock</span>
              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] text-slate-600">{filtered.length}</span>
            </div>
            <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
              {filtered.map((r) => {
                const on = r.sku_id === active.sku_id
                return (
                  <li key={r.sku_id}>
                    <button
                      type="button"
                      aria-current={on}
                      onClick={() => setSelectedSku(r.sku_id)}
                      className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm ${on ? 'bg-slate-200' : 'hover:bg-slate-100'}`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate">
                          <b className="font-mono text-amber-700">{r.sku_id}</b> · {r.sku?.item_name ?? '-'}
                        </span>
                        {r.condition && (
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${conditionClass[r.condition]}`}>
                            {conditionLabel[r.condition]}
                          </span>
                        )}
                      </span>
                      <span className="block truncate text-slate-700">
                        {r.qty} {r.sku?.unit ?? ''} · {r.location}
                      </span>
                      <span className={`block truncate text-xs ${on ? 'text-slate-600' : 'text-slate-500'}`}>
                        {fmtDate(r.date)} · {r.pic}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="flex min-h-0 flex-col">{detailPanel}</div>
        </div>
      )}

      {!isDesktop && filtered.length > 0 && (
        <div className="space-y-2.5">
          {filtered.map((r) => (
            <button
              key={r.sku_id}
              type="button"
              onClick={() => {
                setSelectedSku(r.sku_id)
                setMobileOpen(true)
              }}
              className="block w-full rounded-xl border border-slate-200 bg-white p-3.5 text-left text-sm shadow-sm"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">
                  <b className="font-mono text-amber-700">{r.sku_id}</b> · {r.sku?.item_name ?? '-'}
                </span>
                {r.condition && (
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${conditionClass[r.condition]}`}>
                    {conditionLabel[r.condition]}
                  </span>
                )}
              </span>
              <span className="block text-slate-700">
                {r.qty} {r.sku?.unit ?? ''} · {r.location}
              </span>
              <span className="block text-xs text-slate-500">
                {fmtDate(r.date)} · {r.pic}
              </span>
            </button>
          ))}
        </div>
      )}

      {overlays}
    </div>
  )
}
