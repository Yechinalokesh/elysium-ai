import { describe, expect, it } from 'vitest'
import { CHEMICALS } from '../data/chemicals'
import { respond } from './assistant'
import { calculate, type CalcInput } from './calc'
import { checkMolecularWeight } from './formula'

const base: CalcInput = {
  saltId: 'lipf6',
  concentration: 1,
  volume: 250,
  volumeUnit: 'mL',
  molecularWeight: 151.91,
  purityPct: 99.9,
  ecParts: null,
  decParts: null,
  ratioBasis: 'volume',
  saltVolumeMl: null,
}

describe('salt mass', () => {
  it('computes 1 M LiPF6 in 250 mL at 99.9 % purity', () => {
    const r = calculate(base)
    expect(r.valid).toBe(true)
    expect(r.massPureG).toBeCloseTo(37.9775, 4)
    expect(r.massWeighedG).toBeCloseTo(38.0155, 4)
    expect(r.steps).toHaveLength(4)
  })
  it('handles litres and LiFSI', () => {
    const r = calculate({ ...base, saltId: 'lifsi', concentration: 0.5, volume: 1, volumeUnit: 'L', molecularWeight: 187.07, purityPct: 99.5 })
    expect(r.massPureG).toBeCloseTo(93.535, 4)
    expect(r.massWeighedG).toBeCloseTo(94.005, 3)
  })
  it('flags missing and invalid inputs instead of calculating', () => {
    const r = calculate({ ...base, concentration: null, purityPct: 120 })
    expect(r.valid).toBe(false)
    expect(r.flags.map((f) => f.code)).toEqual(expect.arrayContaining(['MISSING_CONCENTRATION', 'INVALID_PURITY']))
  })
})

describe('solvent handling', () => {
  it('normalises a ratio but does not invent absolute amounts', () => {
    const r = calculate({ ...base, ecParts: 3, decParts: 7 })
    expect(r.solvent.status).toBe('ratio-only')
    expect(r.solvent.components.map((c) => c.fractionPct)).toEqual([30, 70])
    expect(r.solvent.components[0].volumeMl).toBeUndefined()
    expect(r.solvent.missing.length).toBeGreaterThan(0)
  })
  it('only gives volumes when the salt volume contribution is supplied', () => {
    const r = calculate({ ...base, ecParts: 3, decParts: 7, saltVolumeMl: 10 })
    expect(r.solvent.status).toBe('absolute')
    expect(r.solvent.components[0].volumeMl).toBeCloseTo(72, 6)
  })
})

describe('database and assistant', () => {
  it('stored molecular weights match their formulas', () => {
    for (const c of CHEMICALS) expect(checkMolecularWeight(c).ok).toBe(true)
  })
  it('refuses to invent properties', () => {
    const a = respond('What is the viscosity of DEC?', { live: null, history: [] })
    expect(JSON.stringify(a.blocks)).toContain('will not estimate')
  })
  it('answers molecular weight from the database', () => {
    const a = respond('molecular weight of LiPF6', { live: null, history: [] })
    expect(JSON.stringify(a.blocks)).toContain('151.91')
  })
})
