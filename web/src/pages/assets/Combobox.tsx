import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

// Input yang bisa diketik bebas + dropdown pilihan (port dari branch inventory-assets).
export interface ComboOption {
  value: string
  hint?: string
}

interface Props {
  id: string
  value: string
  onChange: (v: string) => void
  options: ComboOption[]
  invalid?: boolean
  placeholder?: string
  newLabel?: string
  maxLength?: number
}

export default function Combobox({ id, value, onChange, options, invalid, placeholder, newLabel = 'Tambah baru', maxLength }: Props) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const wrapRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  const q = value.trim().toLowerCase()
  const filtered = useMemo(() => {
    if (!q) return options
    const starts: ComboOption[] = []
    const contains: ComboOption[] = []
    for (const o of options) {
      const hay = `${o.value} ${o.hint ?? ''}`.toLowerCase()
      if (hay.startsWith(q) || (o.hint ?? '').toLowerCase().startsWith(q)) starts.push(o)
      else if (hay.includes(q)) contains.push(o)
    }
    return [...starts, ...contains]
  }, [options, q])

  const exact = options.some((o) => o.value.toLowerCase() === q || (o.hint ?? '').toLowerCase() === q)
  const items: (ComboOption & { isNew?: boolean })[] = [
    ...filtered,
    ...(q && !exact ? [{ value: value.trim(), isNew: true }] : []),
  ]

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [])

  const pick = (o: ComboOption) => {
    onChange(o.value)
    setOpen(false)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) setOpen(true)
      else setActive((a) => Math.min(a + 1, items.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && open && items[active]) {
      e.preventDefault()
      pick(items[active])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className="relative" ref={wrapRef}>
      <input
        id={id}
        name={id}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        onFocus={() => {
          setOpen(true)
          setActive(0)
        }}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
          setActive(0)
        }}
        onKeyDown={onKeyDown}
        className={`w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-200 ${
          invalid ? 'border-rose-400' : 'border-slate-300 focus:border-amber-400'
        }`}
      />
      {open && items.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {items.map((o, i) => (
            <li
              key={o.isNew ? '__new' : o.value}
              role="option"
              aria-selected={i === active}
              onPointerEnter={() => setActive(i)}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
              className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-sm ${
                i === active ? 'bg-amber-50' : ''
              }`}
            >
              {o.isNew ? (
                <span className="text-amber-700">
                  ＋ {newLabel} <strong>“{o.value}”</strong>
                </span>
              ) : (
                <>
                  <span className="truncate">{o.value}</span>
                  {o.hint && <span className="font-mono text-xs text-slate-400">{o.hint}</span>}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
