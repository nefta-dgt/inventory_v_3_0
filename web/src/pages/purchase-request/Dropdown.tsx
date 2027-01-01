import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { border, input } from './ui'

// Pengganti <select> dan <datalist>: daftar pilihan bawaan sistem tidak bisa diberi gaya.
interface Option {
  value: string
  label: string
  hint?: string
}

interface ListProps {
  id: string
  options: Option[]
  active: number
  selected: string
  wide?: boolean // lebih lebar dari kolomnya
  onHover: (index: number) => void
  onPick: (option: Option) => void
}

function OptionList({ id, options, active, selected, wide, onHover, onPick }: ListProps) {
  const list = useRef<HTMLUListElement>(null)
  // Saat dibuka: pastikan daftar terlihat walau baris ada di dasar layar
  // scroll-mb: room for the action bar fixed to the bottom on phones
  // Kurung kurawal wajib: scrollIntoView bisa mengembalikan Promise, yang ditolak useEffect
  useEffect(() => {
    list.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active])

  return (
    <ul
      ref={list}
      id={id}
      role="listbox"
      className={`absolute left-0 top-full z-20 mt-1 max-h-60 scroll-mb-24 md:scroll-mb-2 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 text-sm shadow-lg ${wide ? 'w-full md:w-80' : 'w-full'}`}
    >
      {options.map((o, i) => (
        <li
          key={o.value}
          id={`${id}-${i}`}
          role="option"
          aria-selected={o.value === selected}
          onPointerEnter={() => onHover(i)}
          // Fokus tetap di kolom, supaya daftar tidak tertutup sebelum klik terbaca
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(o)}
          className={`flex cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2.5 md:py-2 ${i === active ? 'bg-slate-100' : ''} ${o.value === selected ? 'font-semibold' : ''}`}
        >
          <span className="min-w-0">
            <span className="block truncate">{o.label}</span>
            {o.hint && <span className="block truncate text-xs font-normal text-slate-500">{o.hint}</span>}
          </span>
          {o.value === selected && <span aria-hidden>✓</span>}
        </li>
      ))}
    </ul>
  )
}

// Panah, Enter, dan Escape untuk kedua dropdown
function listKeys(e: KeyboardEvent, s: { open: boolean; active: number; count: number; setOpen: (v: boolean) => void; setActive: (v: number) => void; pick: () => void }) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!s.open) return s.setOpen(true)
    s.setActive(Math.max(0, Math.min(s.active + (e.key === 'ArrowDown' ? 1 : -1), s.count - 1)))
  } else if (e.key === 'Enter' && s.open && s.count > 0) {
    e.preventDefault()
    s.pick()
  } else if (e.key === 'Escape' && s.open) {
    e.stopPropagation() // jangan ikut menutup popover filter
    s.setOpen(false)
  }
}

interface SelectProps {
  label: string // untuk pembaca layar
  value: string
  options: Option[]
  placeholder: string
  invalid?: boolean
  onChange: (value: string) => void
}

export function Select({ label, value, options, placeholder, invalid = false, onChange }: SelectProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const current = options.find((o) => o.value === value)

  const toggle = (next: boolean) => {
    if (next) setActive(Math.max(0, options.findIndex((o) => o.value === value)))
    setOpen(next)
  }
  const pick = (o: Option) => {
    onChange(o.value)
    setOpen(false)
  }

  return (
    <div className="relative" onBlur={() => setOpen(false)}>
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        aria-invalid={invalid}
        onClick={(e) => {
          e.currentTarget.focus() // Safari tidak memfokuskan tombol saat diklik
          toggle(!open)
        }}
        onKeyDown={(e) => listKeys(e, { open, active, count: options.length, setOpen: toggle, setActive, pick: () => pick(options[active]) })}
        className={`${input} ${border(invalid)} flex items-center justify-between gap-2 text-left font-normal text-slate-900`}
      >
        <span className={`truncate ${current ? '' : 'text-slate-400'}`}>{current?.label ?? placeholder}</span>
        <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 fill-none stroke-slate-500 ${open ? 'rotate-180' : ''}`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && <OptionList id={id} options={options} active={active} selected={value} onHover={setActive} onPick={pick} />}
    </div>
  )
}

const MAX_SHOWN = 50

interface SearchProps {
  label: string
  value: string
  options: Option[]
  placeholder: string
  invalid?: boolean
  maxLength?: number
  emptyText?: string // shown when nothing matches; leave out when free text is allowed
  onChange: (value: string) => void
}

// Kolom ketik dengan daftar saran. Mencari di kode dan nama.
export function SearchSelect({ label, value, options, placeholder, invalid = false, maxLength, emptyText, onChange }: SearchProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  const q = value.trim().toLowerCase()
  // Nilai yang sudah persis satu pilihan: tampilkan semua, supaya mudah diganti
  const exact = options.some((o) => o.value === value)
  const matches = options.filter((o) => exact || `${o.label} ${o.hint ?? ''}`.toLowerCase().includes(q))
  const shown = matches.slice(0, MAX_SHOWN)

  const pick = (o: Option) => {
    onChange(o.value)
    setOpen(false)
  }

  return (
    <div className="relative" onBlur={() => setOpen(false)}>
      <input
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        aria-autocomplete="list"
        aria-activedescendant={open && shown.length > 0 ? `${id}-${active}` : undefined}
        aria-invalid={invalid}
        maxLength={maxLength}
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onClick={() => {
          setActive(0)
          setOpen(true)
        }}
        onChange={(e) => {
          onChange(e.target.value)
          setActive(0)
          setOpen(true)
        }}
        onKeyDown={(e) => listKeys(e, { open, active, count: shown.length, setOpen, setActive, pick: () => pick(shown[active]) })}
        className={`${input} ${border(invalid)}`}
      />
      {open && shown.length > 0 && <OptionList id={id} options={shown} active={active} selected={value} wide onHover={setActive} onPick={pick} />}
      {open && shown.length === 0 && q && emptyText && (
        <p className="absolute left-0 top-full z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-500 shadow-lg md:w-80">{emptyText}</p>
      )}
    </div>
  )
}
