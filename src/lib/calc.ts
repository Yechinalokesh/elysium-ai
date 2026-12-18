import { getChemical, isLithiumSalt } from '../data/chemicals'

export type VolumeUnit = 'mL' | 'L'
export type RatioBasis = 'volume' | 'mass'

export interface CalcInput {
  saltId: string
  /** mol/L of the finished solution */
  concentration: number | null
  volume: number | null
  volumeUnit: VolumeUnit
  /** g/mol */
  molecularWeight: number | null
  /** percent, 0 < p <= 100 */
  purityPct: number | null
  ecParts: number | null
  decParts: number | null
  ratioBasis: RatioBasis
  /** Apparent volume (mL) occupied by the dissolved salt, if known. */
  saltVolumeMl: number | null
}

export interface Flag {
  level: 'error' | 'warning' | 'info'
  code: string
  message: string
}

export interface Step {
  label: string
  formula: string
  substitution: string
  result: string
}

export interface SolventAmount {
  id: 'ec' | 'dec'
  name: string
  parts: number
  fractionPct: number
  volumeMl?: number
  massG?: number
}

export interface SolventResult {
  status: 'not-entered' | 'incomplete' | 'invalid' | 'ratio-only' | 'absolute'
  basis: RatioBasis
  components: SolventAmount[]
  solventVolumeMl?: number
  /** Human-readable list of information still needed for absolute amounts. */
  missing: string[]
}

export interface CalcResult {
  /** True when the salt mass could be computed. */
  valid: boolean
  volumeL?: number
  moles?: number
  massPureG?: number
  massWeighedG?: number
  steps: Step[]
  flags: Flag[]
  solvent: SolventResult
}

/** Relative MW deviation from the database value that triggers a warning. */
export const MW_DEVIATION_WARN = 0.001

/** Fixed-decimal formatting with rounding that avoids most binary-float artefacts. */
export function fmt(n: number, decimals = 4): string {
  const factor = Math.pow(10, decimals)
  const rounded = Math.round((n + Number.EPSILON) * factor) / factor
  return rounded.toFixed(decimals)
}

/** Shortest faithful representation of a user-entered number for display. */
export function trimNum(n: number): string {
  return String(parseFloat(n.toPrecision(12)))
}

function isPositive(n: number | null): n is number {
  return n !== null && Number.isFinite(n) && n > 0
}

export function calculate(input: CalcInput): CalcResult {
  const flags: Flag[] = []
  const steps: Step[] = []
  const salt = getChemical(input.saltId)

  if (!salt || !isLithiumSalt(input.saltId)) {
    flags.push({
      level: 'error',
      code: 'INVALID_SALT',
      message: 'Select a lithium salt from the database.',
    })
  }

  // ---- required inputs -------------------------------------------------
  if (input.concentration === null) {
    flags.push({ level: 'error', code: 'MISSING_CONCENTRATION', message: 'Molar concentration is required.' })
  } else if (!isPositive(input.concentration)) {
    flags.push({ level: 'error', code: 'INVALID_CONCENTRATION', message: 'Molar concentration must be greater than zero.' })
  }

  if (input.volume === null) {
    flags.push({ level: 'error', code: 'MISSING_VOLUME', message: 'Final solution volume is required.' })
  } else if (!isPositive(input.volume)) {
    flags.push({ level: 'error', code: 'INVALID_VOLUME', message: 'Final solution volume must be greater than zero.' })
  }

  if (input.molecularWeight === null) {
    flags.push({ level: 'error', code: 'MISSING_MW', message: 'Molecular weight is required.' })
  } else if (!isPositive(input.molecularWeight)) {
    flags.push({ level: 'error', code: 'INVALID_MW', message: 'Molecular weight must be greater than zero.' })
  }

  if (input.purityPct === null) {
    flags.push({ level: 'error', code: 'MISSING_PURITY', message: 'Purity is required (enter 100 if no purity correction is wanted).' })
  } else if (!isPositive(input.purityPct) || input.purityPct > 100) {
    flags.push({ level: 'error', code: 'INVALID_PURITY', message: 'Purity must be greater than 0 and no more than 100 %.' })
  } else if (input.purityPct < 90) {
    flags.push({ level: 'warning', code: 'LOW_PURITY', message: `Purity of ${trimNum(input.purityPct)} % is low for a battery-grade salt. Confirm the assay value.` })
  }

  // ---- consistency checks ----------------------------------------------
  if (salt && isPositive(input.molecularWeight)) {
    const dev = Math.abs(input.molecularWeight - salt.molecularWeight) / salt.molecularWeight
    if (dev > MW_DEVIATION_WARN) {
      flags.push({
        level: 'warning',
        code: 'MW_DIFFERS',
        message: `Entered molecular weight (${trimNum(input.molecularWeight)} g/mol) differs from the database value for ${salt.abbreviation} (${salt.molecularWeight} g/mol) by ${fmt(dev * 100, 2)} %.`,
      })
    }
  }

  const hasError = flags.some((f) => f.level === 'error')
  let volumeL: number | undefined
  let moles: number | undefined
  let massPureG: number | undefined
  let massWeighedG: number | undefined

  if (!hasError) {
    const C = input.concentration as number
    const V = input.volume as number
    const M = input.molecularWeight as number
    const P = input.purityPct as number

    volumeL = input.volumeUnit === 'mL' ? V / 1000 : V
    moles = C * volumeL
    massPureG = moles * M
    massWeighedG = massPureG / (P / 100)

    steps.push({
      label: 'Convert the final volume to litres',
      formula: input.volumeUnit === 'mL' ? 'V (L) = V (mL) ÷ 1000' : 'V (L) = V (L)  (already in litres)',
      substitution: input.volumeUnit === 'mL' ? `V = ${trimNum(V)} mL ÷ 1000` : `V = ${trimNum(V)} L`,
      result: `${fmt(volumeL, 4)} L`,
    })
    steps.push({
      label: 'Moles of salt required',
      formula: 'n = C × V',
      substitution: `n = ${trimNum(C)} mol/L × ${fmt(volumeL, 4)} L`,
      result: `${fmt(moles, 4)} mol`,
    })
    steps.push({
      label: 'Mass of 100 % pure salt',
      formula: 'm(pure) = n × M',
      substitution: `m = ${fmt(moles, 4)} mol × ${trimNum(M)} g/mol`,
      result: `${fmt(massPureG, 4)} g`,
    })
    steps.push({
      label: 'Correct for purity (mass to weigh)',
      formula: 'm(weigh) = m(pure) ÷ (P / 100)',
      substitution: `m = ${fmt(massPureG, 4)} g ÷ (${trimNum(P)} / 100)`,
      result: `${fmt(massWeighedG, 4)} g`,
    })

    flags.push({
      level: 'info',
      code: 'MOLARITY_DEFINITION',
      message:
        'Molarity is defined per litre of finished solution. The final volume is therefore the volume of the whole electrolyte, not of the solvent alone.',
    })
    flags.push({
      level: 'info',
      code: 'NOT_MODELLED',
      message:
        'Solubility limits, temperature effects and weighing losses are not modelled. Impurities are assumed to be inert (purity treated as a simple mass fraction).',
    })
  }

  const solvent = solventPlan(input, volumeL !== undefined ? volumeL * 1000 : undefined, flags)

  return { valid: !hasError, volumeL, moles, massPureG, massWeighedG, steps, flags, solvent }
}

function solventPlan(input: CalcInput, finalVolumeMl: number | undefined, flags: Flag[]): SolventResult {
  const basis = input.ratioBasis
  const base: SolventResult = { status: 'not-entered', basis, components: [], missing: [] }
  const { ecParts, decParts } = input

  if (ecParts === null && decParts === null) {
    flags.push({
      level: 'info',
      code: 'SOLVENT_NOT_ENTERED',
      message: 'No EC : DEC ratio entered. The salt mass above is unaffected; no solvent quantities were calculated.',
    })
    base.missing = ['EC ratio part', 'DEC ratio part']
    return base
  }

  if (ecParts === null || decParts === null) {
    const absent = ecParts === null ? 'EC ratio part' : 'DEC ratio part'
    flags.push({
      level: 'warning',
      code: 'SOLVENT_INCOMPLETE',
      message: `The solvent ratio is incomplete: ${absent} is missing. Enter 0 if that solvent is not used.`,
    })
    return { ...base, status: 'incomplete', missing: [absent] }
  }

  if (ecParts < 0 || decParts < 0 || !Number.isFinite(ecParts) || !Number.isFinite(decParts) || ecParts + decParts <= 0) {
    flags.push({
      level: 'error',
      code: 'SOLVENT_INVALID',
      message: 'Solvent ratio parts must be zero or positive, and at least one part must be greater than zero.',
    })
    return { ...base, status: 'invalid' }
  }

  const total = ecParts + decParts
  const ec = getChemical('ec')
  const dec = getChemical('dec')
  const components: SolventAmount[] = [
    { id: 'ec', name: ec?.name ?? 'Ethylene carbonate', parts: ecParts, fractionPct: (ecParts / total) * 100 },
    { id: 'dec', name: dec?.name ?? 'Diethyl carbonate', parts: decParts, fractionPct: (decParts / total) * 100 },
  ]

  // Absolute amounts: only when every needed quantity was actually supplied.
  const missing: string[] = []
  if (basis === 'volume') {
    if (input.saltVolumeMl === null) {
      missing.push('Apparent volume contributed by the dissolved salt (needed to know how much solvent fills the final volume)')
    }
    if (finalVolumeMl === undefined) {
      missing.push('A valid final solution volume')
    }
  } else {
    missing.push('Total solvent mass or the measured density of the final solution (needed to convert a mass ratio into grams)')
  }

  if (
    basis === 'volume' &&
    input.saltVolumeMl !== null &&
    finalVolumeMl !== undefined
  ) {
    if (!Number.isFinite(input.saltVolumeMl) || input.saltVolumeMl < 0 || input.saltVolumeMl >= finalVolumeMl) {
      flags.push({
        level: 'error',
        code: 'SALT_VOLUME_INVALID',
        message: `The salt volume contribution must be zero or positive and smaller than the final volume (${fmt(finalVolumeMl, 2)} mL).`,
      })
      return { status: 'ratio-only', basis, components, missing: ['A valid salt volume contribution'] }
    }

    const solventVolumeMl = finalVolumeMl - input.saltVolumeMl
    for (const c of components) {
      const chem = getChemical(c.id)
      c.volumeMl = (c.fractionPct / 100) * solventVolumeMl
      if (chem) c.massG = c.volumeMl * chem.density.value
    }
    flags.push({
      level: 'info',
      code: 'SOLVENT_ABSOLUTE_ASSUMPTIONS',
      message:
        'Solvent volumes assume ideal additivity of the solvent volumes. Masses use the demo-database densities at their stated reference conditions; EC is solid at room temperature, so confirm the temperature before dispensing by volume.',
    })
    return { status: 'absolute', basis, components, solventVolumeMl, missing: [] }
  }

  flags.push({
    level: 'info',
    code: 'SOLVENT_RATIO_ONLY',
    message: `Only the ${basis}-basis ratio could be normalised. Absolute solvent quantities were not calculated because required information is missing; none were estimated.`,
  })
  return { status: 'ratio-only', basis, components, missing }
}
