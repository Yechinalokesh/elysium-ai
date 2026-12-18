import { useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { LITHIUM_SALTS, getChemical } from '../data/chemicals'
import { calculate, fmt, trimNum, type CalcResult, type Flag } from '../lib/calc'
import { formToInput, inputToForm, type FormState } from '../lib/form'
import { defaultName, makeHistoryEntry, type HistoryEntry } from '../lib/history'
import type { LiveCalc } from '../lib/assistant'
import { DemoBadge, IconAlert, IconInfo, IconTrash, Notice, PageHeader, Pill } from '../components/ui'

interface Props {
  form: FormState
  setForm: Dispatch<SetStateAction<FormState>>
  history: HistoryEntry[]
  setHistory: Dispatch<SetStateAction<HistoryEntry[]>>
  onLiveChange: (live: LiveCalc) => void
}

const MAX_HISTORY = 100

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string
  htmlFor: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="field-label">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

function WithSuffix({ suffix, children }: { suffix: string; children: ReactNode }) {
  return (
    <div className="relative">
      {children}
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
        {suffix}
      </span>
    </div>
  )
}

export function Calculator({ form, setForm, history, setHistory, onLiveChange }: Props) {
  const input = useMemo(() => formToInput(form), [form])
  const result = useMemo(() => calculate(input), [input])
  const salt = getChemical(form.saltId)
  const [justSaved, setJustSaved] = useState(false)

  // Let the assistant see what is currently entered.
  useEffect(() => {
    onLiveChange({ input, result })
  }, [input, result, onLiveChange])

  useEffect(() => {
    if (!justSaved) return
    const t = window.setTimeout(() => setJustSaved(false), 2500)
    return () => window.clearTimeout(t)
  }, [justSaved])

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  function changeSalt(id: string) {
    const next = getChemical(id)
    if (!next) return
    setForm((f) => ({
      ...f,
      saltId: id,
      molecularWeight: String(next.molecularWeight),
      purity: String(next.purity.valuePct),
    }))
  }

  function save() {
    const entry = makeHistoryEntry(input, result, form.name, form.notes)
    if (!entry) return
    setHistory((h) => [entry, ...h].slice(0, MAX_HISTORY))
    setJustSaved(true)
  }

  function load(entry: HistoryEntry) {
    setForm(inputToForm(entry.input, entry.name, entry.notes))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const mwDiffers = salt !== undefined && form.molecularWeight.trim() !== String(salt.molecularWeight)
  const purityDiffers = salt !== undefined && form.purity.trim() !== String(salt.purity.valuePct)

  return (
    <>
      <PageHeader
        title="Electrolyte Formulation Calculator"
        subtitle="Required lithium-salt mass for a target molarity and final volume, with every step shown. Missing solvent information is flagged, never invented."
        right={<DemoBadge />}
      />

      <div className="grid gap-5 lg:grid-cols-5">
        {/* ------------------------------------------------ inputs */}
        <section className="card space-y-5 p-5 lg:col-span-2" aria-labelledby="inputs-h">
          <h2 id="inputs-h" className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Inputs
          </h2>

          <Field label="Lithium salt" htmlFor="salt">
            <select
              id="salt"
              value={form.saltId}
              onChange={(e) => changeSalt(e.target.value)}
              className="field-input"
            >
              {LITHIUM_SALTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.abbreviation} – {s.name}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Concentration" htmlFor="conc">
              <WithSuffix suffix="mol/L">
                <input
                  id="conc"
                  inputMode="decimal"
                  value={form.concentration}
                  onChange={(e) => update('concentration', e.target.value)}
                  className="field-input num pr-14"
                  placeholder="1.0"
                />
              </WithSuffix>
            </Field>
            <Field label="Final volume" htmlFor="vol">
              <div className="flex gap-2">
                <input
                  id="vol"
                  inputMode="decimal"
                  value={form.volume}
                  onChange={(e) => update('volume', e.target.value)}
                  className="field-input num min-w-0"
                  placeholder="100"
                />
                <select
                  aria-label="Volume unit"
                  value={form.volumeUnit}
                  onChange={(e) => update('volumeUnit', e.target.value as FormState['volumeUnit'])}
                  className="field-input w-20 shrink-0 px-2"
                >
                  <option value="mL">mL</option>
                  <option value="L">L</option>
                </select>
              </div>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Molecular weight"
              htmlFor="mw"
              hint={
                salt && (
                  <>
                    Database: <span className="num">{salt.molecularWeight}</span>
                    {mwDiffers && (
                      <button
                        className="ml-1 font-medium text-teal-700 underline"
                        onClick={() => update('molecularWeight', String(salt.molecularWeight))}
                      >
                        reset
                      </button>
                    )}
                  </>
                )
              }
            >
              <WithSuffix suffix="g/mol">
                <input
                  id="mw"
                  inputMode="decimal"
                  value={form.molecularWeight}
                  onChange={(e) => update('molecularWeight', e.target.value)}
                  className="field-input num pr-14"
                />
              </WithSuffix>
            </Field>
            <Field
              label="Purity"
              htmlFor="purity"
              hint={
                salt && (
                  <>
                    Database: <span className="num">{salt.purity.valuePct}</span>
                    {purityDiffers && (
                      <button
                        className="ml-1 font-medium text-teal-700 underline"
                        onClick={() => update('purity', String(salt.purity.valuePct))}
                      >
                        reset
                      </button>
                    )}
                  </>
                )
              }
            >
              <WithSuffix suffix="%">
                <input
                  id="purity"
                  inputMode="decimal"
                  value={form.purity}
                  onChange={(e) => update('purity', e.target.value)}
                  className="field-input num pr-9"
                />
              </WithSuffix>
            </Field>
          </div>

          <fieldset className="space-y-3 rounded-lg border border-slate-200 p-3">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Solvent system (EC / DEC)
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <Field label="EC parts" htmlFor="ec">
                <input
                  id="ec"
                  inputMode="decimal"
                  value={form.ecParts}
                  onChange={(e) => update('ecParts', e.target.value)}
                  className="field-input num"
                  placeholder="e.g. 3"
                />
              </Field>
              <Field label="DEC parts" htmlFor="dec">
                <input
                  id="dec"
                  inputMode="decimal"
                  value={form.decParts}
                  onChange={(e) => update('decParts', e.target.value)}
                  className="field-input num"
                  placeholder="e.g. 7"
                />
              </Field>
            </div>

            <div>
              <span className="field-label">Ratio basis</span>
              <div className="flex gap-2" role="radiogroup" aria-label="Ratio basis">
                {(['volume', 'mass'] as const).map((b) => (
                  <button
                    key={b}
                    role="radio"
                    aria-checked={form.ratioBasis === b}
                    onClick={() => update('ratioBasis', b)}
                    className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium capitalize transition ${
                      form.ratioBasis === b
                        ? 'border-teal-600 bg-teal-50 text-teal-800'
                        : 'border-slate-300 bg-white text-slate-600 hover:border-teal-400'
                    }`}
                  >
                    {b} ratio
                  </button>
                ))}
              </div>
            </div>

            {form.ratioBasis === 'volume' ? (
              <Field
                label="Salt volume contribution (optional)"
                htmlFor="saltvol"
                hint="Apparent volume the dissolved salt adds. Leave blank if unknown: solvent amounts are then not calculated."
              >
                <WithSuffix suffix="mL">
                  <input
                    id="saltvol"
                    inputMode="decimal"
                    value={form.saltVolumeMl}
                    onChange={(e) => update('saltVolumeMl', e.target.value)}
                    className="field-input num pr-10"
                    placeholder="unknown"
                  />
                </WithSuffix>
              </Field>
            ) : (
              <p className="text-xs text-slate-500">
                A mass ratio can only be converted to grams with the total solvent mass or the measured solution
                density, which this prototype does not accept. Only the normalised ratio is shown.
              </p>
            )}
          </fieldset>

          <div className="space-y-3">
            <Field label="Formulation name (optional)" htmlFor="fname">
              <input
                id="fname"
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                className="field-input"
                placeholder={defaultName(input)}
              />
            </Field>
            <Field label="Notes (optional)" htmlFor="fnotes">
              <textarea
                id="fnotes"
                rows={2}
                value={form.notes}
                onChange={(e) => update('notes', e.target.value)}
                className="field-input resize-y"
              />
            </Field>
          </div>

          <div className="flex items-center gap-3">
            <button className="btn-primary" disabled={!result.valid} onClick={save}>
              Save to history
            </button>
            <span className="text-sm text-teal-700" aria-live="polite">
              {justSaved ? 'Saved' : ''}
            </span>
          </div>
        </section>

        {/* ------------------------------------------------ results */}
        <div className="space-y-5 lg:col-span-3">
          <ResultPanel result={result} saltAbbr={salt?.abbreviation ?? ''} concentration={input.concentration} volumeLabel={volumeLabel(form)} />
          {result.valid && <StepsPanel result={result} />}
          <SolventPanel result={result} />
          <FlagsPanel flags={result.flags} />
        </div>
      </div>

      <HistoryPanel history={history} setHistory={setHistory} onLoad={load} />
    </>
  )
}

function volumeLabel(f: FormState): string {
  return f.volume.trim() ? `${f.volume.trim()} ${f.volumeUnit}` : ''
}

// ---------------------------------------------------------------------------
// Result panels
// ---------------------------------------------------------------------------

function ResultPanel({
  result,
  saltAbbr,
  concentration,
  volumeLabel,
}: {
  result: CalcResult
  saltAbbr: string
  concentration: number | null
  volumeLabel: string
}) {
  if (!result.valid) {
    const errors = result.flags.filter((f) => f.level === 'error')
    return (
      <section className="card border-dashed p-5" aria-live="polite">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">Result</h2>
        <p className="mb-2 text-sm text-slate-700">The salt mass cannot be calculated yet:</p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-red-800">
          {errors.map((e) => (
            <li key={e.code}>{e.message}</li>
          ))}
        </ul>
      </section>
    )
  }
  const weigh = result.massWeighedG as number
  return (
    <section
      className="overflow-hidden rounded-xl bg-gradient-to-br from-navy-900 to-navy-700 p-5 text-white shadow-md"
      aria-live="polite"
    >
      <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">Mass to weigh</p>
      <p className="num mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">
        {fmt(weigh, 4)} <span className="text-2xl font-medium text-teal-300">g</span>
      </p>
      <p className="mt-1 text-sm text-slate-300">
        {saltAbbr}
        {concentration !== null && ` · ${trimNum(concentration)} mol/L`}
        {volumeLabel && ` · ${volumeLabel} final volume`}
      </p>
      <dl className="num mt-4 grid grid-cols-3 gap-3 border-t border-white/15 pt-4 text-sm">
        <div>
          <dt className="text-xs text-slate-400">Moles</dt>
          <dd className="font-semibold">{fmt(result.moles as number, 4)} mol</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-400">Pure-salt mass</dt>
          <dd className="font-semibold">{fmt(result.massPureG as number, 4)} g</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-400">In milligrams</dt>
          <dd className="font-semibold">{fmt(weigh * 1000, 1)} mg</dd>
        </div>
      </dl>
    </section>
  )
}

function StepsPanel({ result }: { result: CalcResult }) {
  return (
    <section className="card p-5" aria-labelledby="steps-h">
      <h2 id="steps-h" className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
        Calculation steps
      </h2>
      <ol className="space-y-4">
        {result.steps.map((s, i) => (
          <li key={s.label} className="flex gap-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-800">{s.label}</p>
              <p className="mt-1 break-words font-mono text-xs text-slate-500">{s.formula}</p>
              <p className="num break-words font-mono text-xs text-slate-700">{s.substitution}</p>
              <p className="num mt-0.5 font-mono text-sm font-semibold text-teal-700">= {s.result}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

function SolventPanel({ result }: { result: CalcResult }) {
  const s = result.solvent
  return (
    <section className="card p-5" aria-labelledby="solvent-h">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="solvent-h" className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Solvent composition
        </h2>
        {s.status === 'absolute' && <Pill tone="green">Amounts calculated</Pill>}
        {s.status === 'ratio-only' && <Pill tone="amber">Ratio only</Pill>}
        {s.status === 'not-entered' && <Pill tone="slate">Not entered</Pill>}
        {(s.status === 'incomplete' || s.status === 'invalid') && <Pill tone="amber">Needs attention</Pill>}
      </div>

      {s.components.length > 0 && (
        <div className="overflow-x-auto">
          <table className="num w-full min-w-[22rem] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-3 font-semibold">Solvent</th>
                <th className="py-2 pr-3 font-semibold">Parts</th>
                <th className="py-2 pr-3 font-semibold">Fraction ({s.basis})</th>
                {s.status === 'absolute' && (
                  <>
                    <th className="py-2 pr-3 font-semibold">Volume</th>
                    <th className="py-2 font-semibold">Mass</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {s.components.map((c) => (
                <tr key={c.id}>
                  <td className="py-2 pr-3 font-medium text-slate-800">{c.name}</td>
                  <td className="py-2 pr-3">{trimNum(c.parts)}</td>
                  <td className="py-2 pr-3">{fmt(c.fractionPct, 2)} %</td>
                  {s.status === 'absolute' && (
                    <>
                      <td className="py-2 pr-3">{fmt(c.volumeMl ?? 0, 3)} mL</td>
                      <td className="py-2">{fmt(c.massG ?? 0, 3)} g</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {s.status === 'absolute' && (
        <p className="num mt-3 text-xs text-slate-500">
          Total solvent volume = final volume − salt volume contribution = {fmt(s.solventVolumeMl ?? 0, 3)} mL. Masses use
          the demo-database densities.
        </p>
      )}

      {s.status === 'not-entered' && (
        <p className="text-sm text-slate-600">
          Enter EC and DEC parts to normalise a solvent ratio. The salt mass above does not depend on it.
        </p>
      )}

      {s.missing.length > 0 && s.status !== 'absolute' && (
        <div className="mt-3">
          <Notice tone="amber" title="Not calculated: information missing">
            <ul className="list-disc space-y-0.5 pl-5">
              {s.missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
            <p className="mt-1.5">No solvent quantities have been estimated.</p>
          </Notice>
        </div>
      )}
    </section>
  )
}

function FlagsPanel({ flags }: { flags: Flag[] }) {
  const shown = flags.filter((f) => f.level !== 'error')
  if (shown.length === 0) return null
  const ordered = [...shown].sort((a, b) => (a.level === b.level ? 0 : a.level === 'warning' ? -1 : 1))
  return (
    <section className="card p-5" aria-labelledby="flags-h">
      <h2 id="flags-h" className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
        Flags and assumptions
      </h2>
      <ul className="space-y-2.5">
        {ordered.map((f) => (
          <li key={f.code} className="flex items-start gap-2 text-sm">
            {f.level === 'warning' ? (
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <IconInfo className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            )}
            <span className={f.level === 'warning' ? 'text-amber-900' : 'text-slate-600'}>{f.message}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

function HistoryPanel({
  history,
  setHistory,
  onLoad,
}: {
  history: HistoryEntry[]
  setHistory: Dispatch<SetStateAction<HistoryEntry[]>>
  onLoad: (e: HistoryEntry) => void
}) {
  function remove(id: string) {
    setHistory((h) => h.filter((e) => e.id !== id))
  }
  function clearAll() {
    if (window.confirm('Delete all saved formulations from this browser?')) setHistory([])
  }

  return (
    <section className="mt-8" aria-labelledby="history-h">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 id="history-h" className="text-lg font-semibold text-slate-900">
            Formulation history
          </h2>
          <p className="text-sm text-slate-500">Saved in this browser only (local storage).</p>
        </div>
        {history.length > 0 && (
          <button className="btn-ghost" onClick={clearAll}>
            <IconTrash className="h-4 w-4" /> Clear all
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="card p-6 text-center text-sm text-slate-500">
          No saved formulations yet. Complete the inputs above and choose “Save to history”.
        </div>
      ) : (
        <ul className="space-y-3">
          {history.map((e) => (
            <HistoryItem key={e.id} entry={e} onLoad={() => onLoad(e)} onDelete={() => remove(e.id)} />
          ))}
        </ul>
      )}
    </section>
  )
}

function HistoryItem({
  entry,
  onLoad,
  onDelete,
}: {
  entry: HistoryEntry
  onLoad: () => void
  onDelete: () => void
}) {
  const { input, summary } = entry
  const salt = getChemical(input.saltId)
  const ratio =
    input.ecParts !== null && input.decParts !== null
      ? `EC ${trimNum(input.ecParts)} : DEC ${trimNum(input.decParts)} (${input.ratioBasis})`
      : 'No solvent ratio'
  const solventPill =
    summary.solventStatus === 'absolute' ? (
      <Pill tone="green">Solvent amounts complete</Pill>
    ) : summary.solventStatus === 'not-entered' ? (
      <Pill tone="slate">No solvent ratio</Pill>
    ) : (
      <Pill tone="amber">Solvent amounts not calculated</Pill>
    )

  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-900">{entry.name}</p>
          <p className="text-xs text-slate-500">
            {new Date(entry.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
        </div>
        <div className="text-right">
          <p className="num text-lg font-semibold text-teal-700">{fmt(summary.massWeighedG, 4)} g</p>
          <p className="text-xs text-slate-500">to weigh</p>
        </div>
      </div>

      <p className="num mt-2 text-sm text-slate-700">
        {salt?.abbreviation ?? input.saltId} · {input.concentration !== null ? trimNum(input.concentration) : '?'} mol/L ·{' '}
        {input.volume !== null ? trimNum(input.volume) : '?'} {input.volumeUnit} · MW{' '}
        {input.molecularWeight !== null ? trimNum(input.molecularWeight) : '?'} · {input.purityPct !== null ? trimNum(input.purityPct) : '?'} % pure
      </p>
      <p className="mt-1 text-sm text-slate-600">{ratio}</p>
      {entry.notes && <p className="mt-1 text-sm italic text-slate-500">{entry.notes}</p>}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {solventPill}
          {summary.warnings > 0 && (
            <Pill tone="amber">
              {summary.warnings} {summary.warnings === 1 ? 'warning' : 'warnings'}
            </Pill>
          )}
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={onLoad}>
            Load
          </button>
          <button className="btn-ghost" onClick={onDelete} aria-label={`Delete ${entry.name}`}>
            <IconTrash className="h-4 w-4" />
          </button>
        </div>
      </div>
    </li>
  )
}
