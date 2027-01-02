import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { btn } from './ui'

interface Props {
  fileName: string
  back: { to: string; label: string }
  landscape?: boolean
  ready: boolean // false: children is a message, and there is nothing to save
  children: ReactNode
}

// An A4 document shown without the menu. The browser saves it as a PDF, so no extra library is needed.
// Without a page margin the browser leaves out its own date and address lines.
// The empty head and foot of the outer table give every printed page its margin instead.
export default function PrintPage({ fileName, back, landscape = false, ready, children }: Props) {
  // The browser uses the page title as the file name.
  useEffect(() => {
    const before = document.title
    document.title = fileName
    return () => {
      document.title = before
    }
  }, [fileName])

  return (
    <div className="min-h-dvh bg-slate-100 print:min-h-0 print:bg-white">
      <style>{`@page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 0 } @media print { body { background: white } }`}</style>
      <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 print:hidden">
        <Link to={back.to} className="text-sm text-slate-500 hover:underline">← {back.label}</Link>
        {ready && <button type="button" onClick={() => window.print()} className={btn.primary}>Save as PDF</button>}
      </div>
      {ready ? (
        <div className="overflow-x-auto p-4 print:overflow-visible print:p-0">
          <table className={`mx-auto table-fixed bg-white shadow-sm print:w-full print:shadow-none ${landscape ? 'w-[297mm]' : 'w-[210mm]'}`}>
            <thead aria-hidden="true"><tr><td className={landscape ? 'h-[10mm]' : 'h-[14mm]'} /></tr></thead>
            <tfoot aria-hidden="true"><tr><td className={landscape ? 'h-[10mm]' : 'h-[14mm]'} /></tr></tfoot>
            <tbody><tr><td>{children}</td></tr></tbody>
          </table>
        </div>
      ) : (
        <div className="p-4 text-sm">{children}</div>
      )}
    </div>
  )
}
