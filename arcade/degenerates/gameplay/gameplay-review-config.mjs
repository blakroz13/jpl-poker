import { symbolIds } from '../reel-symbols.mjs'
import { categoryOf, freeze, sharedConfiguration } from './gameplay-rules.mjs'

// Provisional inputs for loopback review. Keep this module outside the release manifest.
const denominations = [1, 2, 5, 10, 100, 200]
const multipliers = [1, 2, 5]
const baseCredits = 10
const factors = { standard: [3, 6, 12], themed: [6, 12, 24], premium: [9, 18, 36], signature: [9, 18, 36] }
export const reviewConfiguration = freeze({
  ...sharedConfiguration, id: '010b-cent-review-v1', status: 'provisional-review',
  currency: { code: 'JPL$', start: 100000, default: 100, baseCredits, denominations, multipliers,
    defaultSelection: { denomination: 10, multiplier: 1 },
    amounts: [...new Set(denominations.flatMap(value => multipliers.map(multiplier => value * baseCredits * multiplier)))] },
  scoring: { settlement: 'integer-cents', divisor: 10,
    paytable: Object.fromEntries(symbolIds.filter(id => categoryOf[id] !== 'special').map(id => [
      id, Object.fromEntries(factors[categoryOf[id]].map((factor, index) => [index + 3, factor]))
    ])),
    triggerMultiple: 2, triggerPolicy: 'per-result', nestedTrigger: false,
    awards: { aces: 0, jackpot: 20 }, jackpotReplacesHold: false,
    holdChipValues: [2, 2, 4, 2, 4, 6, ...Array.from({ length: 14 }, (_, index) => (index % 3 + 1) * 2)]
  },
  outcomes: Object.fromEntries(['ordinary', 'aces', 'hold'].map(phase => [
    phase, Object.fromEntries(symbolIds.map(id => [id, phase === 'hold' ? Number(id !== 'aces') : id === 'chip' ? 2 : 1]))
  ]))
})
