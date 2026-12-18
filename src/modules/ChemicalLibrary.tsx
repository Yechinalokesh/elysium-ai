import { useMemo, useState, type ReactNode } from 'react'
import {
  DEMO_NOTICE,
  SDS_REMINDER,
  getChemical,
  isLithiumSalt,
  searchChemicals,
  type Chemical,
  type ChemicalCategory,
} from '../data/chemicals'
import { checkMolecularWeight } from '../lib/formula'
import { navigate } from '../lib/router'
import { DemoBadge, FormulaText, IconAlert, IconBack, IconSearch, Notice, PageHeader, Pill } from '../components/ui'

const CATEGORIES: (ChemicalCategory | 'All')[] = ['All', 'Lithium salt', 'Solvent', 'Additive']

export function ChemicalLibrary({ selectedId }: { selectedId: string | null }) {
  if (selectedId) {
    const chem = getChemical(selectedId)
    return chem ? <ChemicalDetail chem={chem} /> : <NotFound id={selectedId} />
  }
  return <LibraryList />
}

// ---------------------------------------------------------------------------
// List / search
// ---------------------------------------------------------------------------

function LibraryList() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<ChemicalCategory | 'All'>('All')
  const results = useMemo(() => searchChemicals(query, category), [query, category])

  return (
    <>
      <PageHeader
        title="Chemical Intelligence Library"
        subtitle="Search electrolyte salts, solvents and additives. Open a record for properties, safety summary and verification status."
        right={<DemoBadge />}
      />

      <div className="mb-4">
        <Notice title="Demonstration data">{DEMO_NOTICE}</Notice>
      </div>

      <div className="card mb-5 p-3 sm:p-4">
        <label htmlFor="chem-search" className="field-label">
          Search chemicals
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
            <IconSearch />
          </span>
          <input
            id="chem-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. LiPF6, DMC, 96-49-1"
            className="field-input pl-10"
            autoComplete="off"
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                category === c
                  ? 'border-teal-600 bg-teal-600 text-white'
                  : 'border-slate-300 bg-white text-slate-600 hover:border-teal-400'
              }`}
            >
              {c === 'All' ? 'All' : c === 'Additive' ? 'Additives' : c === 'Solvent' ? 'Solvents' : 'Lithium salts'}
            </button>
          ))}
        </div>
      </div>

      <p className="mb-3 text-sm text-slate-500" aria-live="polite">
        {results.length} {results.length === 1 ? 'chemical' : 'chemicals'}
      </p>

      {results.length === 0 ? (
        <div className="card p-8 text-center text-sm text-slate-500">
          No chemical in the demo database matches “{query}”. The database currently holds LiPF6, LiFSI, EC, DEC, DMC,
          EMC and FEC.
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {results.map((c) => (
            <li key={c.id}>
              <ChemicalCard chem={c} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function ChemicalCard({ chem }: { chem: Chemical }) {
  return (
    <button
      onClick={() => navigate(`/library/${chem.id}`)}
      className="card group flex h-full w-full flex-col p-4 text-left transition hover:border-teal-400 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-lg font-semibold text-slate-900">{chem.abbreviation}</p>
          <p className="text-sm text-slate-500">{chem.name}</p>
        </div>
        <Pill tone={chem.category === 'Lithium salt' ? 'teal' : 'slate'}>{chem.category}</Pill>
      </div>

      <p className="mt-3 text-base text-slate-700">
        <FormulaText formula={chem.formula} />
      </p>

      <dl className="num mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs">
        <div>
          <dt className="text-slate-400">MW</dt>
          <dd className="font-semibold text-slate-800">{chem.molecularWeight} g/mol</dd>
        </div>
        <div>
          <dt className="text-slate-400">Density</dt>
          <dd className="font-semibold text-slate-800">
            {chem.density.value} {chem.density.unit}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">Purity</dt>
          <dd className="font-semibold text-slate-800">{chem.purity.valuePct} %</dd>
        </div>
      </dl>

      <div className="mt-3 flex items-center justify-between">
        <Pill tone={chem.safety.signalWord === 'Danger' ? 'red' : 'amber'}>{chem.safety.signalWord}</Pill>
        <DemoBadge />
      </div>
    </button>
  )
}

// ---------------------------------------------------------------------------
// Detail page
// ---------------------------------------------------------------------------

function ChemicalDetail({ chem }: { chem: Chemical }) {
  const mw = checkMolecularWeight(chem)
  const salt = isLithiumSalt(chem.id)

  const props: [string, ReactNode][] = [
    ['Formula', <FormulaText key="f" formula={chem.formula} />],
    ['CAS number', <span key="c" className="font-mono">{chem.cas}</span>],
    ['Molecular weight', `${chem.molecularWeight} g/mol`],
    ['Density', `${chem.density.value} ${chem.density.unit}`],
    ['Purity', `${chem.purity.valuePct} % (${chem.purity.grade})`],
    ['Appearance', chem.appearance],
    ['Role', chem.role],
  ]

  return (
    <>
      <button onClick={() => navigate('/library')} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:text-teal-900">
        <IconBack /> Back to library
      </button>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{chem.abbreviation}</h1>
            <Pill tone={chem.category === 'Lithium salt' ? 'teal' : 'slate'}>{chem.category}</Pill>
            <DemoBadge />
          </div>
          <p className="mt-1 text-slate-500">{chem.name}</p>
        </div>
        {salt && (
          <button className="btn-primary" onClick={() => navigate(`/calculator?salt=${chem.id}`)}>
            Use in calculator
          </button>
        )}
      </div>

      <div className="mb-5">
        <Notice title="Demonstration data">{DEMO_NOTICE}</Notice>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2" aria-labelledby="props-h">
          <h2 id="props-h" className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
            Properties
          </h2>
          <dl className="divide-y divide-slate-100">
            {props.map(([label, value]) => (
              <div key={label} className="grid grid-cols-3 gap-3 py-2.5 text-sm">
                <dt className="text-slate-500">{label}</dt>
                <dd className="num col-span-2 font-medium text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-slate-500">Density reference: {chem.density.condition}</p>
        </section>

        <section className="card p-5" aria-labelledby="verify-h">
          <h2 id="verify-h" className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
            Source and verification
          </h2>
          <ul className="space-y-3 text-sm">
            <li className="flex items-start justify-between gap-3">
              <span className="text-slate-600">Overall status</span>
              <Pill tone="amber">Demo, unverified</Pill>
            </li>
            <li className="flex items-start justify-between gap-3">
              <span className="text-slate-600">Molecular weight</span>
              {mw.computed === null ? (
                <Pill tone="slate">Not checked</Pill>
              ) : mw.ok ? (
                <Pill tone="green">Formula-checked</Pill>
              ) : (
                <Pill tone="red">Mismatch</Pill>
              )}
            </li>
            {(['Density', 'Purity', 'Safety text'] as const).map((f) => (
              <li key={f} className="flex items-start justify-between gap-3">
                <span className="text-slate-600">{f}</span>
                <Pill tone="amber">Unverified</Pill>
              </li>
            ))}
          </ul>
          {mw.computed !== null && (
            <p className="num mt-3 text-xs text-slate-500">
              Stored {chem.molecularWeight} g/mol vs {mw.computed.toFixed(3)} g/mol computed from the formula with standard
              atomic weights (tolerance 0.05).
            </p>
          )}
          <p className="mt-3 text-xs leading-relaxed text-slate-500">{chem.sourceNote}</p>
        </section>

        <section className="card p-5 lg:col-span-3" aria-labelledby="safety-h">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 id="safety-h" className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Safety information
            </h2>
            <Pill tone={chem.safety.signalWord === 'Danger' ? 'red' : 'amber'}>{chem.safety.signalWord}</Pill>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            <div>
              <h3 className="mb-1.5 text-sm font-semibold text-slate-800">Hazard summary</h3>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                {chem.safety.statements.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-1.5 text-sm font-semibold text-slate-800">Handling</h3>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                {chem.safety.handling.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-1.5 text-sm font-semibold text-slate-800">Storage</h3>
              <p className="text-sm text-slate-700">{chem.safety.storage}</p>
            </div>
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{SDS_REMINDER}</p>
          </div>
        </section>
      </div>
    </>
  )
}

function NotFound({ id }: { id: string }) {
  return (
    <div className="card p-8 text-center">
      <p className="text-slate-700">No chemical with id “{id}” exists in the demo database.</p>
      <button className="btn-primary mt-4" onClick={() => navigate('/library')}>
        Back to library
      </button>
    </div>
  )
}
