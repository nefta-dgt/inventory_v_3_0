import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../../auth'
import { Actions } from '../purchase-request/Actions'
import { Select } from '../purchase-request/Dropdown'
import { useLive } from '../purchase-request/requests'
import { capitalize } from '../purchase-order/data'
import { deleteMaster, listMaster, saveMaster, setMasterActive } from '../purchase-order/store'
import { border, btn, card, Drawer, Empty, ErrorNote, fieldTitle, input, LoadState, NoAccess, PageHead, Pager, Pill, SearchBox, td, th } from '../purchase-order/ui'
import { MASTERS } from './data'
import type { MasterKind, MasterRow } from './data'

const STATUSES = [{ value: '', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]

// One page for vendors, owners, delivery addresses, and accounts. Give it a key per kind, so nothing carries over.
export default function MasterPage({ kind }: { kind: MasterKind }) {
  const { can } = useAuth()
  const config = MASTERS[kind]
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<MasterRow | 'new'>()
  const allowed = can('purchasing_master:manage')
  const { data, error, reload } = useLive(allowed ? JSON.stringify([kind, q, status, page]) : null, () => listMaster(kind, q, status, page))
  if (!allowed) return <NoAccess />

  const columns = config.fields.filter((f) => f.inTable)
  const close = () => setEditing(undefined)
  const done = async () => {
    close()
    await reload()
  }

  return (
    <div className="space-y-4 text-sm">
      <PageHead title={config.title} description={config.description}>
        <button type="button" onClick={() => setEditing('new')} className={btn.primary}>+ New {config.single}</button>
      </PageHead>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <SearchBox placeholder={`Search ${config.title.toLowerCase()}`} onSearch={(text) => { setQ(text); setPage(1) }} />
        <Select label="Status" placeholder="All statuses" value={status} options={STATUSES} onChange={(value) => { setStatus(value); setPage(1) }} />
      </div>
      <LoadState data={data} error={error} />
      {data?.total === 0 && <Empty>{q || status ? 'No matching data.' : `No ${config.single} yet.`}</Empty>}
      {data && data.total > 0 && (
        <>
          <div className={`${card} overflow-x-auto !p-0`}>
            <table className="w-full">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  {config.idLabel && <th className={th}>{config.idLabel}</th>}
                  {columns.map((f) => <th key={f.key} className={th}>{f.label}</th>)}
                  <th className={th}>Status</th>
                  <th className={th}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows.map((m) => (
                  <tr key={m.id}>
                    {config.idLabel && <td className={`${td} whitespace-nowrap`}>{m.id}</td>}
                    {columns.map((f, n) => <td key={f.key} className={`${td} ${n ? '' : 'font-semibold'}`}>{f.choices ? capitalize(m.values[f.key]) : m.values[f.key] || '—'}</td>)}
                    <td className={td}><Pill color={m.isActive ? 'green' : 'gray'}>{m.isActive ? 'Active' : 'Inactive'}</Pill></td>
                    <td className={`${td} text-right`}><button type="button" aria-label={`Edit ${m.values.name}`} onClick={() => setEditing(m)} className={btn.small}>Edit</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} total={data.total} onPage={setPage} />
        </>
      )}
      {editing && <MasterDrawer kind={kind} row={editing === 'new' ? undefined : editing} onClose={close} onDone={done} />}
    </div>
  )
}

function MasterDrawer({ kind, row, onClose, onDone }: { kind: MasterKind; row?: MasterRow; onClose: () => void; onDone: () => Promise<void> }) {
  const config = MASTERS[kind]
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(config.fields.map((f) => [f.key, row?.values[f.key] ?? ''])))
  const [id, setId] = useState(row?.id ?? '')
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const typesId = config.typedId && !row
  const wrong = (key: string) => tried && !config.fields.find((f) => f.key === key)?.optional && !values[key].trim()

  function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setTried(true)
    if ((typesId && !id.trim()) || config.fields.some((f) => !f.optional && !values[f.key].trim())) return setError('Complete the highlighted fields.')
    setError('')
    setSaving(true)
    const trimmed = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()]))
    saveMaster(kind, trimmed, row?.id, typesId ? id.trim() : undefined)
      .then(onDone)
      .catch((err: Error) => {
        setError(err.message)
        setSaving(false)
      })
  }

  return (
    <Drawer title={row ? `Edit ${row.values.name}` : `New ${config.single}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-3">
        {config.typedId && (
          <label className="block">
            <span className={fieldTitle}>{config.idLabel} *{typesId && ' (cannot be changed later)'}</span>
            <input value={id} disabled={!typesId} maxLength={20} aria-invalid={tried && !id.trim()} onChange={(e) => setId(e.target.value)} className={`${input} ${border(tried && !id.trim())} disabled:bg-slate-100`} />
          </label>
        )}
        {config.fields.map((f) => {
          const shared = { 'aria-invalid': wrong(f.key), value: values[f.key], maxLength: f.max, className: `${input} ${border(wrong(f.key))}` }
          const change = (value: string) => setValues({ ...values, [f.key]: value })
          const title = `${f.label}${f.optional ? '' : ' *'}`
          if (f.choices)
            return (
              <div key={f.key}>
                <span aria-hidden="true" className={fieldTitle}>{title}</span>
                <Select label={f.label} placeholder="Select" value={values[f.key]} invalid={wrong(f.key)} options={f.choices.map((c) => ({ value: c, label: capitalize(c) }))} onChange={change} />
              </div>
            )
          return (
            <label key={f.key} className="block">
              <span className={fieldTitle}>{title}</span>
              {f.long ? <textarea rows={3} {...shared} onChange={(e) => change(e.target.value)} /> : <input {...shared} onChange={(e) => change(e.target.value)} />}
            </label>
          )
        })}
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btn.plain}>Back</button>
          <button type="submit" disabled={saving} className={btn.primary}>{saving ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
      {row && (
        <div className="space-y-2 border-t border-slate-200 pt-4 text-sm">
          <p className="text-slate-500">{row.used ? 'Already in use, so it can only be deactivated.' : 'Not used yet, so it can be deleted.'}</p>
          <Actions
            actions={[
              row.isActive
                ? { key: 'off', button: 'Deactivate', style: 'plain' as const, message: 'It can no longer be chosen for a new PO. Existing POs do not change.', confirm: 'Deactivate', run: () => setMasterActive(kind, row.id, false).then(onDone) }
                : { key: 'on', button: 'Activate', style: 'plain' as const, message: 'It can be chosen for a new PO again.', confirm: 'Activate', run: () => setMasterActive(kind, row.id, true).then(onDone) },
              ...(row.used ? [] : [{ key: 'delete', button: 'Delete', style: 'danger' as const, message: 'This cannot be undone.', confirm: 'Yes, delete it', run: () => deleteMaster(kind, row.id).then(onDone) }]),
            ]}
          />
        </div>
      )}
    </Drawer>
  )
}
