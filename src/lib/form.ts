import { getChemical } from '../data/chemicals'
import type { CalcInput, RatioBasis, VolumeUnit } from './calc'

/** Calculator form values kept as strings so that blank fields can be flagged as missing. */
export interface FormState {
  saltId: string
  concentration: string
  volume: string
  volumeUnit: VolumeUnit
  molecularWeight: string
  purity: string
  ecParts: string
  decParts: string
  ratioBasis: RatioBasis
  saltVolumeMl: string
  name: string
  notes: string
}

export function defaultForm(saltId = 'lipf6'): FormState {
  const salt = getChemical(saltId)
  return {
    saltId,
    concentration: '1',
    volume: '100',
    volumeUnit: 'mL',
    molecularWeight: salt ? String(salt.molecularWeight) : '',
    purity: salt ? String(salt.purity.valuePct) : '',
    ecParts: '',
    decParts: '',
    ratioBasis: 'volume',
    saltVolumeMl: '',
    name: '',
    notes: '',
  }
}

/** Blank or unparsable text becomes null ("missing"). Accepts a decimal comma. */
export function parseField(s: string): number | null {
  const t = s.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

export function formToInput(f: FormState): CalcInput {
  return {
    saltId: f.saltId,
    concentration: parseField(f.concentration),
    volume: parseField(f.volume),
    volumeUnit: f.volumeUnit,
    molecularWeight: parseField(f.molecularWeight),
    purityPct: parseField(f.purity),
    ecParts: parseField(f.ecParts),
    decParts: parseField(f.decParts),
    ratioBasis: f.ratioBasis,
    saltVolumeMl: parseField(f.saltVolumeMl),
  }
}

const str = (n: number | null): string => (n === null ? '' : String(n))

export function inputToForm(input: CalcInput, name: string, notes: string): FormState {
  return {
    saltId: input.saltId,
    concentration: str(input.concentration),
    volume: str(input.volume),
    volumeUnit: input.volumeUnit,
    molecularWeight: str(input.molecularWeight),
    purity: str(input.purityPct),
    ecParts: str(input.ecParts),
    decParts: str(input.decParts),
    ratioBasis: input.ratioBasis,
    saltVolumeMl: str(input.saltVolumeMl),
    name,
    notes,
  }
}
