import type { ReactNode } from 'react'
import { DATA_VERSION } from '../data/chemicals'
import { navigate, type ModuleId } from '../lib/router'
import { DemoBadge, IconCalculator, IconChat, IconFlask, IconLogo } from './ui'

const NAV: { id: ModuleId; label: string; short: string; hint: string; icon: ReactNode }[] = [
  {
    id: 'library',
    label: 'Chemical Intelligence Library',
    short: 'Library',
    hint: 'Search and inspect electrolyte chemicals',
    icon: <IconFlask />,
  },
  {
    id: 'calculator',
    label: 'Formulation Calculator',
    short: 'Calculator',
    hint: 'Salt mass, solvent ratio, history',
    icon: <IconCalculator />,
  },
  {
    id: 'assistant',
    label: 'AI Research Assistant',
    short: 'Assistant',
    hint: 'Ask about chemicals and results',
    icon: <IconChat />,
  },
]

function go(id: ModuleId) {
  navigate(`/${id}`)
}

export function Layout({
  active,
  compact = false,
  children,
}: {
  active: ModuleId
  /** Less bottom padding on mobile (used by the full-height chat view). */
  compact?: boolean
  children: ReactNode
}) {
  return (
    <div className="min-h-dvh">
      {/* ---- desktop sidebar ---- */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col bg-navy-900 text-slate-300 lg:flex">
        <div className="flex items-center gap-3 border-b border-white/10 px-6 py-6">
          <span className="text-teal-400">
            <IconLogo />
          </span>
          <div>
            <p className="text-lg font-semibold leading-tight tracking-[0.18em] text-white">ELYSIUM</p>
            <p className="text-[11px] uppercase tracking-widest text-teal-400">Electrolyte R&amp;D Intelligence</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Modules">
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            Workspace
          </p>
          {NAV.map((item) => {
            const isActive = item.id === active
            return (
              <button
                key={item.id}
                onClick={() => go(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`group flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left transition ${
                  isActive
                    ? 'bg-navy-700 text-white shadow-inner ring-1 ring-teal-400/30'
                    : 'hover:bg-navy-800 hover:text-white'
                }`}
              >
                <span className={`mt-0.5 ${isActive ? 'text-teal-400' : 'text-slate-500 group-hover:text-teal-400'}`}>
                  {item.icon}
                </span>
                <span>
                  <span className="block text-sm font-medium">{item.label}</span>
                  <span className="block text-xs text-slate-400">{item.hint}</span>
                </span>
              </button>
            )
          })}
        </nav>

        <div className="space-y-2 border-t border-white/10 px-6 py-5 text-xs text-slate-400">
          <DemoBadge />
          <p className="leading-relaxed">
            Prototype build {DATA_VERSION}. All chemical data is illustrative and unverified.
          </p>
        </div>
      </aside>

      {/* ---- mobile top bar ---- */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between bg-navy-900 px-4 text-white lg:hidden">
        <div className="flex items-center gap-2.5">
          <span className="text-teal-400">
            <IconLogo />
          </span>
          <span className="text-base font-semibold tracking-[0.18em]">ELYSIUM</span>
        </div>
        <DemoBadge />
      </header>

      {/* ---- workspace ---- */}
      <main className="lg:pl-72">
        <div className={`mx-auto w-full max-w-6xl px-4 ${compact ? 'pb-20' : 'pb-28'} pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8`}>
          {children}
        </div>
      </main>

      {/* ---- mobile bottom navigation ---- */}
      <nav
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-navy-900 lg:hidden"
        aria-label="Modules"
      >
        <ul className="grid grid-cols-3">
          {NAV.map((item) => {
            const isActive = item.id === active
            return (
              <li key={item.id}>
                <button
                  onClick={() => go(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition ${
                    isActive ? 'text-teal-400' : 'text-slate-400'
                  }`}
                >
                  {item.icon}
                  {item.short}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
