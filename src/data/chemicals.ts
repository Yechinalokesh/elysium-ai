// ---------------------------------------------------------------------------
// ELYSIUM AI – demonstration chemical database
//
// IMPORTANT: every value in this file is DEMONSTRATION DATA. Values are
// representative of commonly published figures for battery-grade material but
// carry no document-level citation (SDS / CoA / handbook page). Only the
// molecular weight is cross-checked automatically (see lib/formula.ts).
// Replace or extend this file with verified, referenced data before using the
// platform for real work.
// ---------------------------------------------------------------------------

export type ChemicalCategory = 'Lithium salt' | 'Solvent' | 'Additive'

export interface Hazard {
  signalWord: 'Danger' | 'Warning'
  statements: string[]
  handling: string[]
  storage: string
}

export interface Chemical {
  id: string
  name: string
  abbreviation: string
  aliases: string[]
  category: ChemicalCategory
  role: string
  /** Plain-text formula, parseable by lib/formula.ts (e.g. "LiN(SO2F)2"). */
  formula: string
  cas: string
  /** g/mol */
  molecularWeight: number
  density: { value: number; unit: string; condition: string }
  purity: { valuePct: number; grade: string }
  appearance: string
  safety: Hazard
  sourceNote: string
}

export const DATA_VERSION = 'demo-0.1'

export const DEMO_NOTICE =
  'Demonstration data. Values are illustrative and have not been verified against supplier SDS / CoA documents. Do not use them for real formulation or safety decisions.'

export const SDS_REMINDER =
  'Hazard text is a simplified summary and classifications vary by supplier. Always read the supplier SDS before handling.'

const SOURCE_NOTE =
  'Representative values compiled for this demonstration build. No document-level citation (SDS, CoA, handbook page) is attached. Molecular weight is cross-checked automatically against the chemical formula; all other fields are unverified.'

const SALT_HANDLING = [
  'Handle in an argon- or nitrogen-filled glovebox or dry room.',
  'Wear chemical-resistant gloves, eye/face protection and a lab coat.',
  'Keep containers tightly closed; avoid any contact with moisture.',
]

const FLAMMABLE_HANDLING = [
  'Keep away from heat, sparks and open flames.',
  'Use grounded equipment and handle in a ventilated area or glovebox.',
  'Wear chemical-resistant gloves and eye protection.',
]

export const CHEMICALS: Chemical[] = [
  {
    id: 'lipf6',
    name: 'Lithium hexafluorophosphate',
    abbreviation: 'LiPF6',
    aliases: ['lithium hexafluorophosphate', 'lipf6', 'lithium hexafluorophosphate(v)'],
    category: 'Lithium salt',
    role: 'Conducting salt used in conventional Li-ion electrolytes',
    formula: 'LiPF6',
    cas: '21324-40-3',
    molecularWeight: 151.91,
    density: { value: 1.5, unit: 'g/cm³', condition: 'Solid; indicative value' },
    purity: { valuePct: 99.9, grade: 'Battery grade (demo value)' },
    appearance: 'White crystalline powder',
    safety: {
      signalWord: 'Danger',
      statements: [
        'Causes severe skin burns and eye damage.',
        'Toxic if swallowed.',
        'Reacts with moisture to form hydrogen fluoride (HF).',
      ],
      handling: [
        ...SALT_HANDLING,
        'HF-specific first-aid measures (e.g. calcium gluconate gel) should be available according to site procedures.',
      ],
      storage: 'Store sealed, dry and under inert atmosphere, away from water and bases.',
    },
    sourceNote: SOURCE_NOTE,
  },
  {
    id: 'lifsi',
    name: 'Lithium bis(fluorosulfonyl)imide',
    abbreviation: 'LiFSI',
    aliases: [
      'lithium bis(fluorosulfonyl)imide',
      'lithium bis(fluorosulfonyl)amide',
      'lifsi',
      'li-fsi',
    ],
    category: 'Lithium salt',
    role: 'Conducting salt used as an alternative or co-salt to LiPF6',
    formula: 'LiN(SO2F)2',
    cas: '171611-11-3',
    molecularWeight: 187.07,
    density: {
      value: 1.9,
      unit: 'g/cm³',
      condition: 'Solid; indicative only, supplier values vary',
    },
    purity: { valuePct: 99.9, grade: 'Battery grade (demo value)' },
    appearance: 'White to off-white powder',
    safety: {
      signalWord: 'Danger',
      statements: [
        'Causes severe skin burns and eye damage.',
        'Harmful if swallowed.',
        'Moisture sensitive.',
      ],
      handling: SALT_HANDLING,
      storage: 'Store sealed, dry and under inert atmosphere.',
    },
    sourceNote: SOURCE_NOTE,
  },
  {
    id: 'ec',
    name: 'Ethylene carbonate',
    abbreviation: 'EC',
    aliases: ['ethylene carbonate', '1,3-dioxolan-2-one'],
    category: 'Solvent',
    role: 'Cyclic carbonate solvent',
    formula: 'C3H4O3',
    cas: '96-49-1',
    molecularWeight: 88.06,
    density: {
      value: 1.32,
      unit: 'g/mL',
      condition:
        'Reference value. EC is solid at room temperature (melts at roughly 36 °C); state the temperature before using this value.',
    },
    purity: { valuePct: 99.9, grade: 'Battery grade (demo value)' },
    appearance: 'Colourless crystalline solid at room temperature; clear liquid when molten',
    safety: {
      signalWord: 'Warning',
      statements: ['Harmful if swallowed.', 'Causes serious eye irritation.'],
      handling: [
        'Wear chemical-resistant gloves and eye protection.',
        'Handle molten material with heat-resistant gloves.',
        'Keep dry; handle in a glovebox or dry room for battery work.',
      ],
      storage: 'Store sealed and dry at room temperature.',
    },
    sourceNote: SOURCE_NOTE,
  },
  {
    id: 'dec',
    name: 'Diethyl carbonate',
    abbreviation: 'DEC',
    aliases: ['diethyl carbonate'],
    category: 'Solvent',
    role: 'Linear carbonate co-solvent',
    formula: 'C5H10O3',
    cas: '105-58-8',
    molecularWeight: 118.13,
    density: { value: 0.975, unit: 'g/mL', condition: 'Liquid at 25 °C (reference value)' },
    purity: { valuePct: 99.9, grade: 'Battery grade (demo value)' },
    appearance: 'Colourless liquid',
    safety: {
      signalWord: 'Warning',
      statements: ['Flammable liquid and vapour.'],
      handling: FLAMMABLE_HANDLING,
      storage: 'Store sealed, dry and cool, away from ignition sources.',
    },
    sourceNote: SOURCE_NOTE,
  },
  {
    id: 'dmc',
    name: 'Dimethyl carbonate',
    abbreviation: 'DMC',
    aliases: ['dimethyl carbonate'],
    category: 'Solvent',
    role: 'Linear carbonate co-solvent',
    formula: 'C3H6O3',
    cas: '616-38-6',
    molecularWeight: 90.08,
    density: { value: 1.069, unit: 'g/mL', condition: 'Liquid at 25 °C (reference value)' },
    purity: { valuePct: 99.9, grade: 'Battery grade (demo value)' },
    appearance: 'Colourless liquid',
    safety: {
      signalWord: 'Danger',
      statements: ['Highly flammable liquid and vapour.'],
      handling: FLAMMABLE_HANDLING,
      storage: 'Store sealed, dry and cool, away from ignition sources.',
    },
    sourceNote: SOURCE_NOTE,
  },
  {
    id: 'emc',
    name: 'Ethyl methyl carbonate',
    abbreviation: 'EMC',
    aliases: ['ethyl methyl carbonate', 'methyl ethyl carbonate'],
    category: 'Solvent',
    role: 'Linear carbonate co-solvent',
    formula: 'C4H8O3',
    cas: '623-53-0',
    molecularWeight: 104.1,
    density: { value: 1.006, unit: 'g/mL', condition: 'Liquid at 25 °C (reference value)' },
    purity: { valuePct: 99.9, grade: 'Battery grade (demo value)' },
    appearance: 'Colourless liquid',
    safety: {
      signalWord: 'Warning',
      statements: ['Flammable liquid and vapour.'],
      handling: FLAMMABLE_HANDLING,
      storage: 'Store sealed, dry and cool, away from ignition sources.',
    },
    sourceNote: SOURCE_NOTE,
  },
  {
    id: 'fec',
    name: 'Fluoroethylene carbonate',
    abbreviation: 'FEC',
    aliases: ['fluoroethylene carbonate', '4-fluoro-1,3-dioxolan-2-one'],
    category: 'Additive',
    role: 'Additive often used to modify electrode–electrolyte interphase formation',
    formula: 'C3H3FO3',
    cas: '114435-02-8',
    molecularWeight: 106.05,
    density: { value: 1.454, unit: 'g/mL', condition: 'Liquid at 25 °C (reference value)' },
    purity: { valuePct: 99.9, grade: 'Battery grade (demo value)' },
    appearance: 'Colourless liquid (low-melting solid; may solidify in a cool lab)',
    safety: {
      signalWord: 'Warning',
      statements: [
        'Harmful if swallowed.',
        'Skin and eye irritant (classification varies by supplier).',
      ],
      handling: [
        'Wear chemical-resistant gloves and eye protection.',
        'Handle in a ventilated area or glovebox; keep dry.',
      ],
      storage: 'Store sealed and dry; follow the supplier storage temperature.',
    },
    sourceNote: SOURCE_NOTE,
  },
]

export function getChemical(id: string): Chemical | undefined {
  return CHEMICALS.find((c) => c.id === id)
}

export const LITHIUM_SALTS: Chemical[] = CHEMICALS.filter((c) => c.category === 'Lithium salt')

export function isLithiumSalt(id: string): boolean {
  return LITHIUM_SALTS.some((c) => c.id === id)
}

function normalise(s: string): string {
  return s.toLowerCase().replace(/[\s\-_()[\],]/g, '')
}

/**
 * Free-text search over name, abbreviation, formula, CAS and aliases.
 * Exact matches rank first, then prefix matches, then substring matches
 * (substring matching only for queries of three or more characters).
 */
export function searchChemicals(query: string, category: ChemicalCategory | 'All' = 'All'): Chemical[] {
  const q = normalise(query)
  const pool = CHEMICALS.filter((c) => category === 'All' || c.category === category)
  if (!q) return pool

  const scored: { chem: Chemical; score: number; order: number }[] = []
  pool.forEach((chem, order) => {
    const keys = [chem.id, chem.name, chem.abbreviation, chem.formula, chem.cas, ...chem.aliases].map(normalise)
    let score = Infinity
    for (const k of keys) {
      if (k === q) score = Math.min(score, 0)
      else if (k.startsWith(q)) score = Math.min(score, 1)
      else if (q.length >= 3 && k.includes(q)) score = Math.min(score, 2)
    }
    if (score !== Infinity) scored.push({ chem, score, order })
  })
  return scored.sort((a, b) => a.score - b.score || a.order - b.order).map((s) => s.chem)
}
