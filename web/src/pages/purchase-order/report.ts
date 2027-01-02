import { useEffect, useState } from 'react'
import { sum } from './data'
import { getReport } from './store'
import type { ReportRow } from './store'

const MAX_DAYS = 366

// What is wrong with the period, or an empty text
export function periodError(from: string, to: string): string {
  if (!from || !to) return 'Fill in both dates.'
  if (from > to) return 'From date must be before To date.'
  return (Date.parse(to) - Date.parse(from)) / 86_400_000 < MAX_DAYS ? '' : `The period can be at most ${MAX_DAYS} days.`
}

// The report of a period. Loads nothing while allowed is false.
export function useReport(from: string, to: string, allowed: boolean) {
  const [result, setResult] = useState<{ key: string; rows?: ReportRow[]; error?: Error }>()
  const key = `${from} ${to}`
  useEffect(() => {
    if (!allowed) return
    let current = true
    const invalid = periodError(from, to)
    const load = invalid ? Promise.reject(new Error(invalid.slice(0, -1))) : getReport(from, to)
    load.then((rows) => current && setResult({ key, rows }), (error: Error) => current && setResult({ key, error }))
    return () => {
      current = false
    }
  }, [from, to, allowed, key])
  return result?.key === key ? result : { rows: undefined, error: undefined }
}

export const reportSummary = (rows: ReportRow[]) => ({ orders: new Set(rows.map((r) => r.poId)).size, totalIdr: sum(rows.map((r) => r.totalIdr)) })
