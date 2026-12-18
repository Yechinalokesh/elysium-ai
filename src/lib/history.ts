import { getChemical } from '../data/chemicals'
import type { CalcInput, CalcResult, SolventResult } from './calc'
import { trimNum } from './calc'

export interface HistoryEntry {
  id: string
  createdAt: string
  name: string
  notes: string
  input: CalcInput
  summary: {
    massWeighedG: number
    massPureG: number
    moles: number
    solventStatus: SolventResult['status']
    warnings: number
  }
}

function newId(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  } catch {
    /* fall through */
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
}

export function defaultName(input: CalcInput): string {
  const salt = getChemical(input.saltId)
  const abbr = salt?.abbreviation ?? input.saltId
  const conc = input.concentration !== null ? `${trimNum(input.concentration)} M` : '? M'
  const vol = input.volume !== null ? `${trimNum(input.volume)} ${input.volumeUnit}` : '? volume'
  return `${abbr} ${conc} · ${vol}`
}

export function makeHistoryEntry(
  input: CalcInput,
  result: CalcResult,
  name: string,
  notes: string,
): HistoryEntry | null {
  if (!result.valid || result.massWeighedG === undefined || result.massPureG === undefined || result.moles === undefined) {
    return null
  }
  return {
    id: newId(),
    createdAt: new Date().toISOString(),
    name: name.trim() || defaultName(input),
    notes: notes.trim(),
    input,
    summary: {
      massWeighedG: result.massWeighedG,
      massPureG: result.massPureG,
      moles: result.moles,
      solventStatus: result.solvent.status,
      warnings: result.flags.filter((f) => f.level === 'warning').length,
    },
  }
}
