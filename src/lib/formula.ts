import type { Chemical } from '../data/chemicals'

// Standard atomic weights (IUPAC conventional values) for the elements that
// appear in the demo database. Used only to cross-check stored molecular weights.
const ATOMIC_WEIGHTS: Record<string, number> = {
  H: 1.008,
  Li: 6.94,
  C: 12.011,
  N: 14.007,
  O: 15.999,
  F: 18.998,
  P: 30.974,
  S: 32.06,
}

/**
 * Computes a molar mass (g/mol) from a plain-text formula such as "LiPF6" or
 * "LiN(SO2F)2". Supports nested parentheses. Returns null for unknown elements
 * or malformed formulas rather than guessing.
 */
export function computeMolarMass(formula: string): number | null {
  const stack: Record<string, number>[] = [{}]
  let i = 0

  const readNumber = (): number => {
    let digits = ''
    while (i < formula.length && /\d/.test(formula[i])) {
      digits += formula[i]
      i++
    }
    return digits ? parseInt(digits, 10) : 1
  }

  while (i < formula.length) {
    const ch = formula[i]
    if (ch === '(') {
      stack.push({})
      i++
    } else if (ch === ')') {
      i++
      const multiplier = readNumber()
      if (stack.length < 2) return null
      const group = stack.pop() as Record<string, number>
      const parent = stack[stack.length - 1]
      for (const [el, n] of Object.entries(group)) {
        parent[el] = (parent[el] ?? 0) + n * multiplier
      }
    } else if (/[A-Z]/.test(ch)) {
      let element = ch
      i++
      while (i < formula.length && /[a-z]/.test(formula[i])) {
        element += formula[i]
        i++
      }
      const count = readNumber()
      if (!(element in ATOMIC_WEIGHTS)) return null
      const top = stack[stack.length - 1]
      top[element] = (top[element] ?? 0) + count
    } else {
      return null
    }
  }

  if (stack.length !== 1) return null
  let total = 0
  for (const [el, n] of Object.entries(stack[0])) total += ATOMIC_WEIGHTS[el] * n
  return total
}

export interface MwCheck {
  computed: number | null
  difference: number | null
  ok: boolean
}

/** Tolerance in g/mol for treating a stored MW as consistent with its formula. */
export const MW_TOLERANCE = 0.05

export function checkMolecularWeight(chem: Chemical): MwCheck {
  const computed = computeMolarMass(chem.formula)
  if (computed === null) return { computed: null, difference: null, ok: false }
  const difference = Math.abs(computed - chem.molecularWeight)
  return { computed, difference, ok: difference <= MW_TOLERANCE }
}
