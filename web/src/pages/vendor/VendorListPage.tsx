import { useEffect, useMemo, useState } from 'react'
import { api } from '../../api'

interface Vendor {
  vendor_id: string
  vendor_name: string
  contact_name: string | null
  email: string | null
  phone: string | null
  address: string | null
  type: string | null
  is_active: boolean
}

function VendorMobileRow({ v }: { v: Vendor }) {
  return (
    <div className="px-4 py-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-slate-900">{v.vendor_name}</div>
          <div className="font-mono text-xs text-slate-400">{v.vendor_id}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {v.type && (
            <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
              {v.type}
            </span>
          )}
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${v.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
              }`}
          >
            {v.is_active ? 'Active' : 'Inactive'}
          </span>
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
        <div className="min-w-0">
          <span className="text-slate-400">Contact: </span>
          <span className="font-medium text-slate-700">{v.contact_name || '-'}</span>
        </div>
        <div className="min-w-0">
          <span className="text-slate-400">Phone: </span>
          <span className="font-mono text-slate-700">{v.phone || '-'}</span>
        </div>
        <div className="col-span-2 min-w-0 truncate">
          <span className="text-slate-400">Email: </span>
          <span className="text-slate-700">{v.email || '-'}</span>
        </div>
      </div>
    </div>
  )
}

export default function VendorListPage() {
  const [vendors, setVendors] = useState<Vendor[] | null>(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')

  useEffect(() => {
    api<Vendor[]>('/purchasing/vendors')
      .then(setVendors)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load data'))
  }, [])

  const filtered = useMemo(() => {
    if (!vendors) return []
    const q = search.trim().toLowerCase()
    return vendors.filter((v) => {
      const okStatus =
        statusFilter === 'all' || (statusFilter === 'active' ? v.is_active : !v.is_active)
      const okSearch =
        !q ||
        [v.vendor_name, v.vendor_id, v.contact_name, v.type, v.email]
          .filter(Boolean)
          .some((v2) => String(v2).toLowerCase().includes(q))
      return okStatus && okSearch
    })
  }, [vendors, search, statusFilter])

  const activeCount = useMemo(() => vendors?.filter((v) => v.is_active).length ?? 0, [vendors])
  const inactiveCount = useMemo(() => vendors?.filter((v) => !v.is_active).length ?? 0, [vendors])

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold tracking-tight text-slate-900">Vendor Master</h2>
        <p className="text-sm text-slate-500">Directory of all vendors and procurement suppliers.</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', `All (${vendors?.length ?? 0})`],
              ['active', `Active (${activeCount})`],
              ['inactive', `Inactive (${inactiveCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${statusFilter === key
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-72 max-w-full">
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          >
            <circle cx="9" cy="9" r="6" />
            <path strokeLinecap="round" d="M13.5 13.5L17 17" />
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, code, or contact..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {!error && !vendors && <p className="text-sm text-slate-500">Loading data...</p>}

      {!error && vendors && filtered.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-500">
          No matching vendors.
        </p>
      )}

      {filtered.length > 0 && (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Vendor Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((v) => (
                    <tr key={v.vendor_id} className="transition hover:bg-slate-50">
                      <td className="px-4 py-3 align-middle font-mono text-xs font-semibold text-blue-600">
                        {v.vendor_id}
                      </td>
                      <td className="px-4 py-3 align-middle font-semibold text-slate-900">{v.vendor_name}</td>
                      <td className="px-4 py-3 align-middle">
                        {v.type ? (
                          <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
                            {v.type}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-middle text-slate-700">{v.contact_name || '-'}</td>
                      <td className="px-4 py-3 align-middle font-mono text-xs text-slate-700">{v.phone || '-'}</td>
                      <td className="px-4 py-3 align-middle text-slate-600">{v.email || '-'}</td>
                      <td className="px-4 py-3 align-middle">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${v.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                            }`}
                        >
                          {v.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:hidden">
            {filtered.map((v) => (
              <VendorMobileRow key={v.vendor_id} v={v} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
