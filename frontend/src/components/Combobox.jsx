import { useEffect, useId, useMemo, useRef, useState } from 'react'

// Input yang bisa diketik bebas + dropdown pilihan.
// options: [{ value, label?, hint? }]  (hint = kode di kanan, mis. "KRS")
export default function Combobox({
  id, name, value, onChange, options = [], placeholder, invalid, allowNew = true, newLabel = 'Tambah baru',
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const wrapRef = useRef()
  const listRef = useRef()
  const listId = useId()

  const q = value.trim().toLowerCase()
  const filtered = useMemo(() => {
    if (!q) return options
    // Yang diawali teks ketikan di atas, lalu yang mengandung
    const starts = []
    const contains = []
    for (const o of options) {
      const hay = `${o.label ?? o.value} ${o.hint ?? ''}`.toLowerCase()
      if (hay.startsWith(q) || (o.hint ?? '').toLowerCase().startsWith(q)) starts.push(o)
      else if (hay.includes(q)) contains.push(o)
    }
    return [...starts, ...contains]
  }, [options, q])

  const exact = options.some(o => (o.label ?? o.value).toLowerCase() === q || (o.hint ?? '').toLowerCase() === q)
  const showNew = allowNew && q && !exact
  const items = [...filtered, ...(showNew ? [{ value: value.trim(), isNew: true }] : [])]

  // Tutup saat klik di luar
  useEffect(() => {
    const onDown = e => { if (!wrapRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [])

  // Scroll item aktif ke dalam view saat navigasi keyboard
  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const pick = o => {
    onChange(o.value)
    setOpen(false)
  }

  const onKeyDown = e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) setOpen(true)
      else setActive(a => Math.min(a + 1, items.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive(a => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && open && items[active]) {
      e.preventDefault()
      pick(items[active])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className={`combo ${open ? 'open' : ''}`} ref={wrapRef}>
      <div className="combo-input">
        <input
          id={id}
          name={name}
          value={value}
          placeholder={placeholder}
          className={invalid ? 'invalid' : ''}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          onFocus={() => { setOpen(true); setActive(0) }}
          onChange={e => { onChange(e.target.value); setOpen(true); setActive(0) }}
          onKeyDown={onKeyDown}
        />
        {value && (
          <button type="button" className="combo-clear" aria-label="Hapus" tabIndex={-1}
            onClick={() => { onChange(''); setOpen(true); wrapRef.current.querySelector('input').focus() }}>✕</button>
        )}
        <button type="button" className="combo-caret" aria-label="Buka pilihan" tabIndex={-1}
          onClick={() => { setOpen(o => !o); wrapRef.current.querySelector('input').focus() }}>
          <svg width="12" height="8" viewBox="0 0 12 8"><path d="M1 1l5 5 5-5" stroke="currentColor" strokeWidth="2" fill="none" /></svg>
        </button>
      </div>

      {open && items.length > 0 && (
        <ul className="combo-list" id={listId} role="listbox" ref={listRef}>
          {items.map((o, i) => (
            <li
              key={o.isNew ? '__new' : o.value}
              role="option"
              aria-selected={i === active}
              data-active={i === active}
              className={`combo-item ${o.isNew ? 'is-new' : ''} ${!o.isNew && (o.label ?? o.value) === value ? 'selected' : ''}`}
              onPointerEnter={() => setActive(i)}
              onPointerDown={e => e.preventDefault()}
              onClick={() => pick(o)}
            >
              {o.isNew ? (
                <><span className="combo-plus">＋</span><span>{newLabel} <strong>“{o.value}”</strong></span></>
              ) : (
                <>
                  <span className="combo-label"><Highlight text={o.label ?? o.value} q={q} /></span>
                  {o.hint && <span className="combo-hint">{o.hint}</span>}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Highlight({ text, q }) {
  if (!q) return text
  const i = text.toLowerCase().indexOf(q)
  if (i < 0) return text
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>
}
