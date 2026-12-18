// ---------------------------------------------------------------------------
// ELYSIUM AI – Research Assistant engine
//
// A deterministic, rule-based assistant. It runs entirely in the browser, needs
// no API key and answers ONLY from (a) the demo chemical database and (b) the
// calculator engine. If something is not in those sources it says so instead of
// guessing. There is no language model behind it.
// ---------------------------------------------------------------------------

import { CHEMICALS, LITHIUM_SALTS, SDS_REMINDER, type Chemical } from '../data/chemicals'
import {
  calculate,
  fmt,
  trimNum,
  type CalcInput,
  type CalcResult,
  type RatioBasis,
  type SolventResult,
  type Step,
  type VolumeUnit,
} from './calc'
import { checkMolecularWeight } from './formula'
import type { HistoryEntry } from './history'

export type Block =
  | { kind: 'text'; text: string }
  | { kind: 'list'; title?: string; items: string[] }
  | { kind: 'kv'; title?: string; rows: [string, string][] }
  | { kind: 'table'; title?: string; header: string[]; rows: string[][] }
  | { kind: 'warn'; text: string }
  | { kind: 'steps'; steps: Step[] }

export interface AssistantReply {
  blocks: Block[]
  sources: string[]
}

export interface LiveCalc {
  input: CalcInput
  result: CalcResult
}

export interface AssistantContext {
  /** Whatever is currently entered in the Calculator (null before first visit). */
  live: LiveCalc | null
  /** Saved formulations, newest first. */
  history: HistoryEntry[]
}

const SRC_DB = 'Demo chemical database (demonstration data; only molecular weight is formula-checked)'
const SRC_CALC = 'Deterministic calculator engine (same code as the Formulation Calculator)'

export const SUGGESTED_PROMPTS = [
  'What is the molecular weight of LiPF6?',
  'How much LiPF6 do I need for 1 M in 250 mL?',
  'Compare EC and DEC',
  'Safety information for LiFSI',
  'Explain my calculation',
  'What am I missing for 1 M LiFSI in EC:DEC 3:7?',
  'What is the viscosity of DEC?',
]

// ---- small block helpers --------------------------------------------------

const text = (t: string): Block => ({ kind: 'text', text: t })
const warn = (t: string): Block => ({ kind: 'warn', text: t })
const list = (items: string[], title?: string): Block => ({ kind: 'list', title, items })
const reply = (blocks: Block[], sources: string[] = [SRC_DB]): AssistantReply => ({ blocks, sources })

// ---- chemical detection ---------------------------------------------------

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Chemicals mentioned in the text, in order of first appearance. */
export function findChemicals(lower: string): Chemical[] {
  const hits: { chem: Chemical; index: number }[] = []
  for (const chem of CHEMICALS) {
    const names = [chem.id, chem.abbreviation, chem.name, chem.formula, chem.cas, ...chem.aliases].map((n) =>
      n.toLowerCase(),
    )
    let best = -1
    for (const n of names) {
      const m = new RegExp(`(^|[^a-z0-9])${escapeRe(n)}(?![a-z0-9])`).exec(lower)
      if (m) {
        const idx = m.index + m[1].length
        if (best === -1 || idx < best) best = idx
      }
    }
    if (best !== -1) hits.push({ chem, index: best })
  }
  return hits.sort((a, b) => a.index - b.index).map((h) => h.chem)
}

// ---- formulation parsing --------------------------------------------------

interface Parsed {
  chems: Chemical[]
  salt?: Chemical
  concentration: number | null
  volume: number | null
  volumeUnit: VolumeUnit
  purityPct: number | null
  ratio: { a: number; b: number } | null
  ecParts: number | null
  decParts: number | null
  basis: RatioBasis | null
}

const toNum = (s: string): number => parseFloat(s.replace(',', '.'))

function parseQuery(q: string, chems: Chemical[]): Parsed {
  const vol = /(\d+(?:[.,]\d+)?)\s*(ml|millilit(?:er|re)s?|l|lit(?:er|re)s?)\b/i.exec(q)
  const conc = /(\d+(?:[.,]\d+)?)\s*(?:mol\s*\/\s*l|mol\s*l-1|molar|m)(?![a-z])/i.exec(q)
  const pur =
    /(\d+(?:[.,]\d+)?)\s*%\s*(?:pure|purity|assay)/i.exec(q) ??
    /(?:purity|assay)\D{0,12}?(\d+(?:[.,]\d+)?)/i.exec(q)
  const ratio = /(\d+(?:[.,]\d+)?)\s*[:/]\s*(\d+(?:[.,]\d+)?)/.exec(q)

  const volBasis = /v\s*\/\s*v|by\s+vol(?:ume)?|vol(?:ume)?\s+(?:ratio|basis|%|percent)|\bvol\b/i.test(q)
  const massBasis =
    /w\s*\/\s*w|wt\s*%|by\s+(?:weight|mass)|(?:mass|weight)\s+(?:ratio|basis|%|percent)/i.test(q)
  const basis: RatioBasis | null = volBasis && !massBasis ? 'volume' : massBasis && !volBasis ? 'mass' : null

  const ecdec = chems.filter((c) => c.id === 'ec' || c.id === 'dec')
  let ecParts: number | null = null
  let decParts: number | null = null
  const parsedRatio = ratio ? { a: toNum(ratio[1]), b: toNum(ratio[2]) } : null
  if (parsedRatio && ecdec.length === 2) {
    const ecFirst = ecdec[0].id === 'ec'
    ecParts = ecFirst ? parsedRatio.a : parsedRatio.b
    decParts = ecFirst ? parsedRatio.b : parsedRatio.a
  }

  return {
    chems,
    salt: chems.find((c) => c.category === 'Lithium salt'),
    concentration: conc ? toNum(conc[1]) : null,
    volume: vol ? toNum(vol[1]) : null,
    volumeUnit: vol && /^m/i.test(vol[2]) ? 'mL' : 'L',
    purityPct: pur ? toNum(pur[1]) : null,
    ratio: parsedRatio,
    ecParts,
    decParts,
    basis,
  }
}

// ---- shared reply fragments ----------------------------------------------

function solventBlocks(s: SolventResult): Block[] {
  switch (s.status) {
    case 'not-entered':
      return [text('No EC : DEC ratio was provided, so I did not calculate any solvent quantities.')]
    case 'incomplete':
      return [warn(`The solvent ratio is incomplete. Missing: ${s.missing.join(', ')}. I have not assumed a value.`)]
    case 'invalid':
      return [warn('The solvent ratio is not valid. Parts must be zero or positive and at least one must be greater than zero.')]
    case 'ratio-only': {
      const blocks: Block[] = [
        {
          kind: 'table',
          title: `Solvent ratio normalised (${s.basis} basis)`,
          header: ['Solvent', 'Parts', 'Fraction of solvent'],
          rows: s.components.map((c) => [c.name, trimNum(c.parts), `${fmt(c.fractionPct, 2)} %`]),
        },
        warn('Absolute solvent quantities were NOT calculated, and I have not estimated them.'),
      ]
      if (s.missing.length) blocks.push(list(s.missing, 'Information still needed for absolute amounts'))
      return blocks
    }
    case 'absolute':
      return [
        {
          kind: 'table',
          title: `Solvent amounts (volume basis, ${fmt(s.solventVolumeMl ?? 0, 2)} mL total solvent)`,
          header: ['Solvent', 'Parts', 'Fraction', 'Volume (mL)', 'Mass (g)'],
          rows: s.components.map((c) => [
            c.name,
            trimNum(c.parts),
            `${fmt(c.fractionPct, 2)} %`,
            fmt(c.volumeMl ?? 0, 3),
            fmt(c.massG ?? 0, 3),
          ]),
        },
      ]
  }
}

function warningBlocks(result: CalcResult): Block[] {
  return result.flags.filter((f) => f.level === 'warning').map((f) => warn(f.message))
}

/** Walks through a valid calculation: steps, plain-language reasoning and solvent status. */
function calcBlocks(input: CalcInput, result: CalcResult, intro: string, assumptions: string[] = []): Block[] {
  const salt = LITHIUM_SALTS.find((s) => s.id === input.saltId)
  const blocks: Block[] = [text(intro)]
  if (!result.valid) {
    const errors = result.flags.filter((f) => f.level === 'error').map((f) => f.message)
    blocks.push(list(errors, 'This cannot be calculated yet'))
    return blocks
  }
  const abbr = salt?.abbreviation ?? 'the salt'
  const M = input.molecularWeight as number
  const P = input.purityPct as number

  blocks.push({ kind: 'steps', steps: result.steps })
  blocks.push(
    text(
      `Result: weigh ${fmt(result.massWeighedG as number, 4)} g of ${abbr} (${fmt((result.massWeighedG as number) * 1000, 1)} mg) and make up to ${trimNum(input.volume as number)} ${input.volumeUnit} of final solution.`,
    ),
  )
  const why = [
    `Molarity is moles per litre of finished solution, so n = C × V gives ${fmt(result.moles as number, 4)} mol of ${abbr}.`,
    `Multiplying by the molecular weight (${trimNum(M)} g/mol) converts moles into ${fmt(result.massPureG as number, 4)} g of 100 % pure salt.`,
    P < 100
      ? `The salt is ${trimNum(P)} % pure, so only ${trimNum(P)} g of each 100 g weighed is ${abbr}. Dividing by ${trimNum(P / 100)} raises the weighed mass to compensate.`
      : 'Purity is 100 %, so no purity correction changes the mass.',
  ]
  blocks.push(list(why, 'Why each step is there'))
  if (assumptions.length) blocks.push(list(assumptions, 'Assumptions used (please check)'))
  blocks.push(...warningBlocks(result))
  blocks.push(...solventBlocks(result.solvent))
  return blocks
}

// ---- intent: property questions ------------------------------------------

type PropKey = 'mw' | 'density' | 'purity' | 'formula' | 'cas' | 'safety' | 'status' | 'appearance'

const PROPERTY_PATTERNS: { key: PropKey; re: RegExp }[] = [
  { key: 'mw', re: /molecular (weight|mass|wt)|molar mass|\bmw\b|g\/mol/ },
  { key: 'density', re: /densit/ },
  { key: 'purity', re: /purity|grade|assay/ },
  { key: 'formula', re: /formula/ },
  { key: 'cas', re: /\bcas\b/ },
  { key: 'safety', re: /safe|hazard|danger|toxic|flammab|corros|handl|storage|store|\bsds\b|\bppe\b|risk/ },
  { key: 'status', re: /verif|source|status|reliab|trust|citation|reference/ },
  { key: 'appearance', re: /appearance|colou?r|physical state|looks? like/ },
]

function verificationText(chem: Chemical): string[] {
  const mw = checkMolecularWeight(chem)
  const mwLine =
    mw.computed === null
      ? 'Molecular weight: could not be cross-checked.'
      : mw.ok
        ? `Molecular weight: stored ${chem.molecularWeight} g/mol is consistent with the formula (${fmt(mw.computed, 2)} g/mol from standard atomic weights).`
        : `Molecular weight: stored ${chem.molecularWeight} g/mol does NOT match the formula (${fmt(mw.computed, 2)} g/mol). Treat with caution.`
  return [
    'Status: demonstration data, not verified against supplier SDS / CoA documents.',
    mwLine,
    'Density, purity, appearance and hazard text: unverified.',
  ]
}

function propertyReply(chem: Chemical, lower: string): AssistantReply {
  const keys = PROPERTY_PATTERNS.filter((p) => p.re.test(lower)).map((p) => p.key)
  const blocks: Block[] = []
  const head = `${chem.name} (${chem.abbreviation}), ${chem.category.toLowerCase()}.`

  if (keys.length === 0) {
    blocks.push(text(head))
    blocks.push({
      kind: 'kv',
      rows: [
        ['Formula', chem.formula],
        ['CAS', chem.cas],
        ['Molecular weight', `${chem.molecularWeight} g/mol`],
        ['Density', `${chem.density.value} ${chem.density.unit} · ${chem.density.condition}`],
        ['Purity', `${chem.purity.valuePct} % · ${chem.purity.grade}`],
        ['Appearance', chem.appearance],
        ['Role', chem.role],
        ['Hazard signal word', chem.safety.signalWord],
      ],
    })
    blocks.push(warn('Demonstration data. Open the chemical page in the Library for safety and verification details.'))
    return reply(blocks)
  }

  const rows: [string, string][] = []
  for (const key of keys) {
    if (key === 'mw') rows.push(['Molecular weight', `${chem.molecularWeight} g/mol`])
    if (key === 'density') rows.push(['Density', `${chem.density.value} ${chem.density.unit} · ${chem.density.condition}`])
    if (key === 'purity') rows.push(['Purity', `${chem.purity.valuePct} % · ${chem.purity.grade}`])
    if (key === 'formula') rows.push(['Formula', chem.formula])
    if (key === 'cas') rows.push(['CAS number', chem.cas])
    if (key === 'appearance') rows.push(['Appearance', chem.appearance])
  }
  blocks.push(text(head))
  if (rows.length) blocks.push({ kind: 'kv', rows })

  if (keys.includes('safety')) {
    blocks.push({ kind: 'kv', rows: [['Hazard signal word', chem.safety.signalWord]] })
    blocks.push(list(chem.safety.statements, 'Hazard summary'))
    blocks.push(list(chem.safety.handling, 'Handling'))
    blocks.push(text(`Storage: ${chem.safety.storage}`))
    blocks.push(warn(SDS_REMINDER))
  }
  if (keys.includes('status')) {
    blocks.push(list(verificationText(chem), 'Verification status'))
  } else if (!keys.includes('safety')) {
    blocks.push(warn('Demonstration data, not verified against supplier documents.'))
  }
  return reply(blocks)
}

function compareReply(chems: Chemical[]): AssistantReply {
  const set = chems.slice(0, 3)
  const row = (label: string, f: (c: Chemical) => string): string[] => [label, ...set.map(f)]
  return reply([
    text(`Side-by-side comparison of ${set.map((c) => c.abbreviation).join(', ')} from the demo database:`),
    {
      kind: 'table',
      header: ['Property', ...set.map((c) => c.abbreviation)],
      rows: [
        row('Name', (c) => c.name),
        row('Formula', (c) => c.formula),
        row('Category', (c) => c.category),
        row('Molecular weight', (c) => `${c.molecularWeight} g/mol`),
        row('Density', (c) => `${c.density.value} ${c.density.unit}`),
        row('Purity', (c) => `${c.purity.valuePct} %`),
        row('Hazard signal word', (c) => c.safety.signalWord),
      ],
    },
    warn('Demonstration data. I am comparing only stored fields and make no claims about performance in a cell.'),
  ])
}

function listReply(): AssistantReply {
  return reply([
    text('The demo database contains these electrolyte chemicals:'),
    {
      kind: 'table',
      header: ['Abbrev.', 'Name', 'Category', 'MW (g/mol)'],
      rows: CHEMICALS.map((c) => [c.abbreviation, c.name, c.category, String(c.molecularWeight)]),
    },
  ])
}

// ---- intent: calculation --------------------------------------------------

function computeReply(p: Parsed): AssistantReply {
  if (!p.salt) {
    const solventMentioned = p.chems.length > 0
    return reply(
      [
        text(
          solventMentioned
            ? `${p.chems[0].abbreviation} is not a lithium salt. The calculator works out the mass of a lithium salt (${LITHIUM_SALTS.map((s) => s.abbreviation).join(' or ')}). For solvents I can only normalise a ratio, because absolute solvent amounts need extra inputs.`
            : `Which lithium salt is this for? I can calculate for ${LITHIUM_SALTS.map((s) => s.abbreviation).join(' or ')}.`,
        ),
      ],
      [SRC_DB],
    )
  }

  const missing: string[] = []
  if (p.concentration === null) missing.push('Molar concentration (for example "1 M" or "0.8 mol/L")')
  if (p.volume === null) missing.push('Final solution volume (for example "250 mL" or "1 L")')
  if (missing.length) {
    const understood: string[] = [`Salt: ${p.salt.abbreviation}`]
    if (p.concentration !== null) understood.push(`Concentration: ${trimNum(p.concentration)} mol/L`)
    if (p.volume !== null) understood.push(`Final volume: ${trimNum(p.volume)} ${p.volumeUnit}`)
    return reply(
      [
        text('I need a little more information before I can calculate a salt mass. I have not guessed the missing values.'),
        list(understood, 'What I understood'),
        list(missing, 'Still needed'),
      ],
      [SRC_CALC],
    )
  }

  const assumptions: string[] = [`Molecular weight taken from the database: ${p.salt.molecularWeight} g/mol.`]
  let purity = p.purityPct
  if (purity === null) {
    purity = p.salt.purity.valuePct
    assumptions.push(`Purity was not stated, so the demo database value of ${purity} % was used.`)
  }
  if (p.ratio && p.ecParts === null) {
    assumptions.push('A ratio was detected, but I could not tell which number belongs to EC and which to DEC. It was ignored.')
  }
  if (p.ratio && p.ecParts !== null) {
    assumptions.push(`Ratio read as EC ${trimNum(p.ecParts)} : DEC ${trimNum(p.decParts as number)} (in the order the solvents were mentioned).`)
  }

  const input: CalcInput = {
    saltId: p.salt.id,
    concentration: p.concentration,
    volume: p.volume,
    volumeUnit: p.volumeUnit,
    molecularWeight: p.salt.molecularWeight,
    purityPct: purity,
    ecParts: p.ecParts,
    decParts: p.decParts,
    ratioBasis: p.basis ?? 'volume',
    saltVolumeMl: null,
  }
  const result = calculate(input)
  const blocks = calcBlocks(
    input,
    result,
    `Salt mass for ${trimNum(p.concentration as number)} mol/L ${p.salt.abbreviation} in ${trimNum(p.volume as number)} ${p.volumeUnit} of final solution:`,
    assumptions,
  )
  if (p.ratio && p.ecParts !== null && p.basis === null) {
    blocks.push(warn('The ratio basis (volume or mass) was not stated, so the ratio above is shown on a volume basis only as a placeholder. Please confirm.'))
  }
  return reply(blocks, [SRC_CALC, SRC_DB])
}

function explainReply(ctx: AssistantContext): AssistantReply {
  if (ctx.live && ctx.live.result.valid) {
    return reply(
      calcBlocks(ctx.live.input, ctx.live.result, 'Here is how the calculation currently open in the Formulation Calculator works out:'),
      [SRC_CALC],
    )
  }
  const latest = ctx.history[0]
  if (latest) {
    const result = calculate(latest.input)
    return reply(
      calcBlocks(latest.input, result, `Here is how your most recent saved formulation ("${latest.name}") works out:`),
      [SRC_CALC],
    )
  }
  if (ctx.live) return missingFromLive(ctx.live)
  return reply(
    [
      text(
        'There is no calculation to explain yet. Open the Formulation Calculator, enter a salt, concentration and final volume, and ask me again. You can also ask a complete question such as "How much LiPF6 for 1 M in 250 mL?".',
      ),
    ],
    [],
  )
}

// ---- intent: missing parameters ------------------------------------------

function missingFromLive(live: LiveCalc): AssistantReply {
  const required = live.result.flags.filter((f) => f.level === 'error').map((f) => f.message)
  const blocks: Block[] = []
  if (required.length) {
    blocks.push(text('The calculation open in the Calculator is not complete.'))
    blocks.push(list(required, 'Missing or invalid (required for the salt mass)'))
  } else {
    blocks.push(text('Nothing required is missing for the salt mass. It was calculated from every parameter it needs.'))
  }
  const sm = live.result.solvent.missing
  if (live.result.solvent.status === 'invalid') {
    blocks.push(warn('The solvent ratio entered is not valid.'))
  } else if (sm.length) {
    blocks.push(list(sm, 'Still missing for solvent quantities'))
  } else if (live.result.solvent.status === 'absolute') {
    blocks.push(text('Solvent amounts were also fully specified.'))
  }
  return reply(blocks, [SRC_CALC])
}

function missingReply(p: Parsed, ctx: AssistantContext): AssistantReply {
  const hasSignal = Boolean(p.salt) || p.concentration !== null || p.volume !== null || p.ratio !== null
  if (!hasSignal && ctx.live) return missingFromLive(ctx.live)

  const given: string[] = []
  const required: string[] = []
  const defaults: string[] = []
  const solventNeeds: string[] = []

  if (p.salt) given.push(`Lithium salt: ${p.salt.abbreviation}`)
  else required.push(`Lithium salt (${LITHIUM_SALTS.map((s) => s.abbreviation).join(' or ')})`)

  if (p.concentration !== null) given.push(`Concentration: ${trimNum(p.concentration)} mol/L`)
  else required.push('Molar concentration (mol/L of the finished solution)')

  if (p.volume !== null) given.push(`Final solution volume: ${trimNum(p.volume)} ${p.volumeUnit}`)
  else required.push('Final solution volume (mL or L)')

  if (p.purityPct !== null) given.push(`Purity: ${trimNum(p.purityPct)} %`)
  else
    defaults.push(
      `Purity${p.salt ? ` (database value ${p.salt.purity.valuePct} %)` : ''}: not stated. Enter the assay from your certificate of analysis.`,
    )
  defaults.push(
    `Molecular weight${p.salt ? ` (database value ${p.salt.molecularWeight} g/mol)` : ''}: taken from the database unless you override it.`,
  )

  if (p.ecParts !== null && p.decParts !== null) {
    given.push(`Solvent ratio: EC ${trimNum(p.ecParts)} : DEC ${trimNum(p.decParts)}`)
  } else if (p.ratio) {
    solventNeeds.push('Which solvent each ratio number refers to (EC and DEC must both be named)')
  } else {
    solventNeeds.push('Solvent ratio, for example EC : DEC = 3 : 7')
  }
  if (p.basis) given.push(`Ratio basis: ${p.basis}`)
  else solventNeeds.push('Ratio basis: volume or mass')
  solventNeeds.push('For a volume ratio: the apparent volume the dissolved salt adds to the solution')
  solventNeeds.push('For a mass ratio: the total solvent mass or the measured density of the final solution')

  const blocks: Block[] = [
    text(
      required.length
        ? 'Here is what I still need before a salt mass can be calculated:'
        : 'The salt mass can be calculated from what you gave me. This is what remains open:',
    ),
  ]
  if (given.length) blocks.push(list(given, 'Provided'))
  if (required.length) blocks.push(list(required, 'Missing, required for the salt mass'))
  blocks.push(list(defaults, 'Defaults / to confirm'))
  blocks.push(list(solventNeeds, 'Needed only for solvent quantities'))
  blocks.push(text('I will not fill these gaps with estimates, so solvent amounts stay uncalculated until they are provided.'))
  return reply(blocks, [SRC_CALC, SRC_DB])
}

function ratioReply(p: Parsed): AssistantReply {
  const { ratio, ecParts, decParts } = p
  if (!ratio) return fallbackReply()
  if (ecParts === null || decParts === null) {
    return reply(
      [
        text(
          `I see a ratio of ${trimNum(ratio.a)} : ${trimNum(ratio.b)}, but I cannot tell which solvents it refers to. The calculator supports EC and DEC. Please name both, for example "EC:DEC ${trimNum(ratio.a)}:${trimNum(ratio.b)}".`,
        ),
      ],
      [],
    )
  }
  const total = ecParts + decParts
  if (!(total > 0) || ecParts < 0 || decParts < 0) {
    return reply([warn('Ratio parts must be zero or positive, with at least one greater than zero.')], [])
  }
  const blocks: Block[] = [
    text(`Reading this as EC ${trimNum(ecParts)} : DEC ${trimNum(decParts)} (in the order the solvents were mentioned).`),
    {
      kind: 'table',
      title: p.basis ? `Normalised (${p.basis} basis)` : 'Normalised',
      header: ['Solvent', 'Parts', 'Fraction of solvent'],
      rows: [
        ['Ethylene carbonate (EC)', trimNum(ecParts), `${fmt((ecParts / total) * 100, 2)} %`],
        ['Diethyl carbonate (DEC)', trimNum(decParts), `${fmt((decParts / total) * 100, 2)} %`],
      ],
    },
  ]
  if (!p.basis) blocks.push(warn('The basis (volume or mass) was not stated, so I cannot say what these percentages are a percentage of.'))
  blocks.push(text('Absolute solvent amounts additionally need the final volume, the salt concentration and either the salt volume contribution (volume ratio) or the solution density / total solvent mass (mass ratio). I will not estimate them.'))
  return reply(blocks, [SRC_CALC])
}

// ---- intent: unsupported --------------------------------------------------

const UNSUPPORTED: { re: RegExp; term: string; kind: 'data' | 'calc' }[] = [
  { re: /conductiv/, term: 'ionic conductivity', kind: 'data' },
  { re: /viscos/, term: 'viscosity', kind: 'data' },
  { re: /melting|boiling|freezing point|flash ?point|vapou?r pressure|\bmp\b|\bbp\b/, term: 'melting, boiling or flash point', kind: 'data' },
  { re: /dielectric|permittiv/, term: 'dielectric constant', kind: 'data' },
  { re: /electrochemical (stability|window)|voltage|oxidation|reduction potential|redox/, term: 'electrochemical stability', kind: 'data' },
  { re: /\bsei\b|\bcei\b|interphase|cycle life|capacity|performance|efficiency|coulombic|rate capability/, term: 'cell performance or interphase behaviour', kind: 'data' },
  { re: /solubilit/, term: 'solubility', kind: 'data' },
  { re: /\bcost\b|price|supplier|vendor|availability/, term: 'pricing or supplier', kind: 'data' },
  { re: /ld50|toxicity data|ecotox|exposure limit|\btlv\b|\bpel\b/, term: 'quantitative toxicology', kind: 'data' },
  { re: /decompos|thermal (stability|runaway)|reactiv|compatib/, term: 'decomposition, thermal stability or compatibility', kind: 'data' },
  { re: /water content|moisture content|\bppm\b|karl fischer|impurit/, term: 'impurity or water-content specification', kind: 'data' },
  { re: /recommend|best (ratio|formulation|salt|solvent|composition)|optimi[sz]|optimal|ideal ratio|which ratio should/, term: 'formulation recommendations or optimisation', kind: 'data' },
  { re: /\bph\b|ionic strength|activity coefficient|molality|\byield\b|energy density|specific capacity/, term: 'that kind of calculation', kind: 'calc' },
]

function findUnsupported(lower: string): { term: string; kind: 'data' | 'calc' } | null {
  const hit = UNSUPPORTED.find((u) => u.re.test(lower))
  return hit ? { term: hit.term, kind: hit.kind } : null
}

function unsupportedReply(u: { term: string; kind: 'data' | 'calc' }, chems: Chemical[]): AssistantReply {
  const subject = chems.length ? ` for ${chems.map((c) => c.abbreviation).join(', ')}` : ''
  const blocks: Block[] =
    u.kind === 'data'
      ? [
          text(
            `I do not have ${u.term} data${subject} in the demo database, and I will not estimate it or recall it from memory. An unverified number could easily be mistaken for a real property.`,
          ),
        ]
      : [
          text(
            `I cannot do ${u.term} reliably. The only calculations I run are the deterministic lithium-salt mass calculation (molarity, volume, molecular weight, purity) and normalising an EC : DEC ratio.`,
          ),
        ]
  blocks.push(
    list(
      [
        'Formula, CAS number, molecular weight, density and purity grade',
        'Appearance and a simplified hazard / handling summary',
        'Verification status of each record',
        'Salt mass for a given molarity, volume, molecular weight and purity',
      ],
      'What I can answer from the database',
    ),
  )
  if (u.kind === 'data') {
    blocks.push(text('For this, use supplier datasheets or peer-reviewed literature, or add referenced values to src/data/chemicals.ts.'))
  }
  return reply(blocks, [])
}

// ---- help / fallback ------------------------------------------------------

export function helpReply(): AssistantReply {
  return reply(
    [
      text(
        'I am the ELYSIUM research assistant. I answer from the demo chemical database and the calculator engine only, and I will say so when I cannot answer.',
      ),
      list(
        [
          'Chemical facts: formula, molecular weight, density, purity, CAS, safety summary, verification status',
          'Salt mass: "How much LiFSI for 0.5 M in 1 L?"',
          'Explain a calculation from the Calculator or your saved history',
          'Spot missing formulation parameters',
          'Compare two chemicals from the database',
        ],
        'What I can do',
      ),
      warn('All chemical data is demonstration data. I do not invent properties and I do not guess missing inputs.'),
    ],
    [],
  )
}

function fallbackReply(): AssistantReply {
  return reply(
    [
      text('I could not match that to something I can answer reliably from the demo database or the calculator.'),
      list(
        [
          '"What is the density of EMC?"',
          '"Safety information for LiPF6"',
          '"How much LiPF6 for 1 M in 100 mL?"',
          '"Explain my calculation"',
          '"What am I missing for 1 M LiFSI in EC:DEC 3:7?"',
        ],
        'Try asking something like',
      ),
    ],
    [],
  )
}

// ---- entry point ----------------------------------------------------------

const GREETING = /^(hi|hello|hey|help|what can you do|who are you)\b/
const WANTS_EXPLAIN = /\b(explain|walk me through|how (was|did|is)|why)\b/
const EXPLAIN_TOPIC = /(calculat|result|\bmass\b|\bsteps?\b|formula|history|number|\bthat\b|\bthis\b|\bit\b)/
const WANTS_MISSING =
  /\b(missing|what do i need|what else|which parameters|what parameters|what information|what info|incomplete|am i missing|still need)\b/
const COMPUTE_ACTION =
  /how much|how many|\bcalculate\b|\bcalc\b|\bweigh\b|\bweighing\b|prepare|make up|make a|dissolve|\bmass (of|needed|required)\b|\bgrams?\b|\bneed\b|\brequired\b/

export function respond(raw: string, ctx: AssistantContext): AssistantReply {
  const q = raw.trim()
  if (!q) return helpReply()
  const lower = q.toLowerCase()
  if (GREETING.test(lower)) return helpReply()

  const chems = findChemicals(lower)
  const p = parseQuery(q, chems)
  const hasBothNumbers = p.concentration !== null && p.volume !== null

  const unsupported = findUnsupported(lower)
  if (unsupported && (unsupported.kind === 'calc' || !hasBothNumbers)) return unsupportedReply(unsupported, chems)

  if (WANTS_MISSING.test(lower)) return missingReply(p, ctx)

  if (WANTS_EXPLAIN.test(lower) && EXPLAIN_TOPIC.test(lower) && !hasBothNumbers) return explainReply(ctx)

  const hasNumbers = p.concentration !== null || p.volume !== null
  const wantsCompute =
    (Boolean(p.salt) && (hasNumbers || COMPUTE_ACTION.test(lower))) ||
    (hasNumbers && COMPUTE_ACTION.test(lower)) ||
    hasBothNumbers
  if (wantsCompute) {
    const answer = computeReply(p)
    if (unsupported) {
      answer.blocks.push(
        warn(`I did not address ${unsupported.term}: I have no verified data for it. Only the salt mass calculation was performed.`),
      )
    }
    return answer
  }

  if (p.ratio) return ratioReply(p)

  if (chems.length >= 2 && /compare|\bvs\.?\b|versus|difference|differ/.test(lower)) return compareReply(chems)

  if (chems.length >= 1) return propertyReply(chems[0], lower)

  if (/(which|what|list|show).*(chemical|salt|solvent|additive|database)/.test(lower)) return listReply()

  return fallbackReply()
}
