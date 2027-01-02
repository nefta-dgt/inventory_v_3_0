import type { CSSProperties } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { firstLinkOf, sections, SWITCH_MENU_PERMISSION, writeChosenSection } from '../sections'
import type { Section } from '../sections'
import bg from '../assets/bg-pilih-bagian.jpg'

const iconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className: 'h-6 w-6',
  'aria-hidden': true,
}

function SectionIcon({ section }: { section: Section }) {
  if (section.key === 'purchase-request')
    return (
      <svg {...iconProps}>
        <rect x="5" y="3" width="14" height="18" rx="2" />
        <path d="M9 8h6M9 12h6M9 16h3" />
      </svg>
    )
  if (section.key === 'purchasing')
    return (
      <svg {...iconProps}>
        <path d="M6 6h15l-1.5 9h-12z" />
        <path d="M6 6 5 3H2" />
        <circle cx="9" cy="20" r="1.4" />
        <circle cx="18" cy="20" r="1.4" />
      </svg>
    )
  if (section.key === 'goods-received')
    return (
      <svg {...iconProps}>
        <path d="M2 6h12v10H2zM14 9h4l4 4v3h-8" />
        <circle cx="7" cy="18" r="1.8" />
        <circle cx="17.5" cy="18" r="1.8" />
      </svg>
    )
  if (section.key === 'assets')
    return (
      <svg {...iconProps}>
        <rect x="3" y="4" width="18" height="12" rx="1.5" />
        <path d="M8 20h8M12 16v4" />
      </svg>
    )
  return (
    <svg {...iconProps}>
      <path d="M3 7l9-4 9 4v10l-9 4-9-4z" />
      <path d="M3 7l9 4 9-4M12 11v10" />
    </svg>
  )
}

export default function PilihBagianPage() {
  const { user, can, logout } = useAuth()
  const navigate = useNavigate()

  if (!can(SWITCH_MENU_PERMISSION)) return <Navigate to="/" replace />

  // Hanya bagian yang punya minimal satu menu yang boleh dibuka.
  const available = sections
    .map((s) => ({ section: s, target: firstLinkOf(s.key, can) }))
    .filter((x) => x.target)

  const initials = (user?.name ?? 'U').slice(0, 2).toUpperCase()

  return (
    <div
      className="flex min-h-screen flex-col bg-cover bg-center bg-fixed"
      style={{
        backgroundImage: `linear-gradient(180deg, rgba(2,6,23,.74), rgba(2,6,23,.86)), url(${bg})`,
      }}
    >
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-white/10 bg-slate-950/40 px-4 backdrop-blur-md sm:px-5">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-extrabold text-white shadow-sm">
          IN
        </div>
        <div className="leading-tight">
          <div className="text-sm font-bold tracking-tight text-white">Inventory v3.0</div>
          <div className="text-[11px] font-medium text-slate-400">Select section</div>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <div className="flex items-center gap-2.5 rounded-full border border-white/15 bg-white/5 py-1 pl-1 pr-3">
            <div className="grid h-7 w-7 place-items-center rounded-full bg-white/15 text-xs font-bold text-white">
              {initials}
            </div>
            <div className="text-xs leading-tight">
              <div className="font-semibold text-white">{user?.name}</div>
              <div className="text-[11px] text-slate-400">{user?.role ?? 'no role'}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg border border-white/20 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="flex-1 px-5 py-16 sm:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-block rounded-full border border-white/25 px-3 py-1 text-[11px] font-semibold uppercase tracking-[.12em] text-slate-200">
            Inventory v3
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">Welcome, {user?.name}</h1>
          <p className="mt-2 text-slate-300">
            Choose the section you want to open. You can switch at any time using{' '}
            <b className="text-white">Switch section</b>.
          </p>

          <div className="mt-9 grid gap-5 text-left sm:grid-cols-2">
            {available.map(({ section, target }) => (
              <button
                key={section.key}
                type="button"
                onClick={() => {
                  writeChosenSection(section.key)
                  navigate(target!.path)
                }}
                style={{ '--c': section.color } as CSSProperties}
                className="group relative overflow-hidden rounded-[18px] border border-white/20 bg-white/10 p-6 text-white shadow-[0_10px_30px_rgba(0,0,0,.25),inset_0_1px_0_rgba(255,255,255,.12)] backdrop-blur-md transition duration-200 hover:-translate-y-1 hover:border-[color-mix(in_srgb,var(--c)_70%,white)] hover:bg-white/15 hover:shadow-[0_18px_44px_rgba(0,0,0,.4)]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-55 transition-opacity group-hover:opacity-100"
                  style={{
                    background:
                      'radial-gradient(120% 80% at 0% 0%, color-mix(in srgb, var(--c) 35%, transparent), transparent 60%)',
                  }}
                />
                <span className="relative block">
                  <span
                    className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-white/20"
                    style={{ background: 'color-mix(in srgb, var(--c) 25%, transparent)' }}
                  >
                    <SectionIcon section={section} />
                  </span>
                  <span className="block text-lg font-semibold">{section.label}</span>
                  <span className="mt-1 block text-sm text-slate-300">{section.description}</span>
                  <span
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-all group-hover:gap-2.5"
                    style={{ background: 'var(--c)' }}
                  >
                    Open {section.label} <span aria-hidden="true">→</span>
                  </span>
                </span>
              </button>
            ))}
          </div>

          {available.length === 0 && (
            <p className="mt-8 text-slate-300">Your account does not have access to any section yet.</p>
          )}
        </div>
      </main>
    </div>
  )
}
