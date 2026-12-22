import { snapshotColumns, symbolIds } from '../reel-symbols.mjs'
import { personalities } from '../config.mjs'

export function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) freeze(item)
    Object.freeze(value)
  }
  return value
}

const groups = {
  standard: ['pint', 'chips', 'hand'],
  themed: ['spoon', 'pineapple', 'bbq', 'bounty'],
  premium: ['reaper', 'trophy'],
  signature: Object.keys(personalities),
  special: ['aces', 'chip']
}
export const categories = freeze(groups)
export const categoryOf = freeze(Object.fromEntries(Object.entries(categories)
  .flatMap(([category, ids]) => ids.map(id => [id, category]))))
export const sharedConfiguration = freeze({
  version: 1, symbols: categoryOf,
  combinations: { rule: 'longest-per-symbol', minimum: 3 },
  features: { acesThreshold: 3, acesSpins: 6, chipThreshold: 6, holdSpins: 3, maxDepth: 2, childRepeat: true },
  expansion: { run: 3, basis: 'underlying', testMultiplier: 2 },
  lore: { 'fixture-paperwork': 'director' },
  commentary: { catalogue: 'written-006d' },
  presentation: { reels: 5, rows: 4, aces: 'aces', hold: 'hold', jackpot: 'jackpot' }
})
const positive = value => Number.isSafeInteger(value) && value > 0
const nonnegative = value => Number.isSafeInteger(value) && value >= 0
const complete = (record, keys, valid) => record && Object.keys(record).length === keys.length &&
  keys.every(key => Object.hasOwn(record, key) && valid(record[key]))

export function selectedAmount(currency, selection) {
  if (currency.denominations?.includes(selection?.denomination) &&
      currency.multipliers?.includes(selection?.multiplier)) {
    return selection.denomination * currency.baseCredits * selection.multiplier
  }
}

export function validateConfiguration(input) {
  const c = structuredClone(input)
  const cents = c?.status === 'provisional-review'
  if (!c || c.version !== 1 || (!cents && c.status !== 'synthetic-test-only') || typeof c.id !== 'string' || !c.id.trim()) {
    throw new Error('Expected versioned development configuration')
  }
  if (c.currency?.code !== 'JPL$' || c.currency.start !== (cents ? 100000 : 1000) || !Array.isArray(c.currency.amounts) ||
      !c.currency.amounts.length || !c.currency.amounts.every(positive) ||
      new Set(c.currency.amounts).size !== c.currency.amounts.length ||
      !c.currency.amounts.includes(c.currency.default)) throw new Error('Invalid synthetic currency settings')
  if (!cents && (c.currency.defaultSelection !== undefined || c.scoring?.divisor !== undefined)) {
    throw new Error('Legacy amounts cannot use cent configuration fields')
  }
  if (cents) {
    const { currency, scoring } = c
    if (!Array.isArray(currency.denominations) || currency.denominations.join() !== '1,2,5,10,100,200' ||
        !Array.isArray(currency.multipliers) || currency.multipliers.join() !== '1,2,5' ||
        !currency.denominations.every(positive) || !currency.multipliers.every(positive) ||
        !positive(currency.baseCredits) || selectedAmount(currency, currency.defaultSelection) !== currency.default ||
        scoring?.divisor !== 10) throw new Error('Invalid denomination or settlement configuration')
    const amounts = new Set(currency.denominations.flatMap(denomination => currency.multipliers.map(multiplier =>
      selectedAmount(currency, { denomination, multiplier }))))
    if (amounts.size !== currency.amounts.length || currency.amounts.some(amount => !amounts.has(amount) || amount % scoring.divisor)) {
      throw new Error('All selectable amounts must settle in whole fictional cents')
    }
  }
  if (!complete(c.symbols, symbolIds, category => Object.hasOwn(categories, category)) ||
      symbolIds.some(id => c.symbols[id] !== categoryOf[id])) throw new Error('Invalid symbol catalogue')
  if (c.combinations?.rule !== 'longest-per-symbol' ||
      !Number.isInteger(c.combinations.minimum) || c.combinations.minimum < 2 || c.combinations.minimum > 5) throw new Error('Invalid ways configuration')
  if (c.features?.acesThreshold !== 3 || c.features.acesSpins !== 6 || c.features.chipThreshold !== 6 ||
      c.features.holdSpins !== 3 || c.features.maxDepth !== 2 || c.features.childRepeat !== true) throw new Error('Invalid approved feature rules')
  if (c.expansion?.run !== 3 || c.expansion.basis !== 'underlying' || !positive(c.expansion.testMultiplier)) throw new Error('Invalid expansion configuration')
  const lengths = Array.from({ length: 6 - c.combinations.minimum }, (_, i) => c.combinations.minimum + i)
  const ordinary = symbolIds.filter(id => c.symbols[id] !== 'special')
  if (!complete(c.scoring?.paytable, ordinary, values => complete(values, lengths, nonnegative)) ||
      !ordinary.filter(id => c.symbols[id] === 'signature').every(id =>
        lengths.every(length => c.scoring.paytable[id][length] === c.scoring.paytable.host[length])) ||
      !complete(c.scoring?.awards, ['aces', 'jackpot'], nonnegative) ||
      !Array.isArray(c.scoring.holdChipValues) || c.scoring.holdChipValues.length !== 20 ||
      !Array.from(c.scoring.holdChipValues).every(positive) ||
      !positive(c.scoring.holdChipValues.reduce((total, value) => total + value, 0)) ||
      c.scoring.triggerMultiple !== 2 || !['per-result', 'per-feature'].includes(c.scoring.triggerPolicy) ||
      typeof c.scoring.nestedTrigger !== 'boolean' || typeof c.scoring.jackpotReplacesHold !== 'boolean' ||
      c.scoring.settlement !== (cents ? 'integer-cents' : 'whole-test-units') ||
      (cents && (c.scoring.triggerPolicy !== 'per-result' || c.scoring.nestedTrigger ||
        c.scoring.awards.aces !== 0 || c.scoring.jackpotReplacesHold || c.expansion.testMultiplier !== 2))) {
    throw new Error('Incomplete scoring settings')
  }
  if (!complete(c.outcomes, ['ordinary', 'aces', 'hold'], table => complete(table, symbolIds, nonnegative) &&
      positive(Object.values(table).reduce((sum, weight) => sum + weight, 0)) &&
      positive(symbolIds.filter(id => id !== 'aces').reduce((sum, id) => sum + table[id], 0)))) {
    throw new Error('Incomplete synthetic outcome tables')
  }
  if (c.outcomes.hold.aces !== 0 || !c.lore || typeof c.lore !== 'object' ||
      Object.values(c.lore).some(id => c.symbols[id] !== 'signature') || c.commentary?.catalogue !== 'written-006d' ||
      c.presentation?.reels !== 5 || c.presentation.rows !== 4 ||
      c.presentation.aces !== 'aces' || c.presentation.hold !== 'hold' || c.presentation.jackpot !== 'jackpot') {
    throw new Error('Invalid presentation or hold references')
  }
  return freeze(c)
}

export function validateOutcome(input, phase = 'ordinary', priorGrid) {
  const grid = snapshotColumns(input)
  if (phase === 'hold') {
    if (!priorGrid) throw new Error('Hold & Spin requires the preceding grid')
    grid.forEach((column, x) => column.forEach((id, y) => {
      if (priorGrid[x][y] === 'chip' && id !== 'chip') throw new Error('Held chip moved')
      if (id === 'aces') throw new Error('Pocket Aces is unavailable in the synthetic hold phase')
    }))
  }
  return grid
}

export function generateOutcome(config, phase, priorGrid, random = Math.random) {
  const table = config.outcomes[phase]
  return Array.from({ length: 5 }, (_, x) => {
    let aceHeld = false
    return Array.from({ length: 4 }, (_, y) => {
      if (phase === 'hold' && priorGrid[x][y] === 'chip') return 'chip'
      const eligible = symbolIds.filter(id => table[id] > 0 && !(aceHeld && id === 'aces'))
      const total = eligible.reduce((sum, id) => sum + table[id], 0)
      const draw = random()
      if (!Number.isFinite(draw) || draw < 0 || draw >= 1) throw new Error('Invalid outcome draw')
      let remainder = draw * total
      for (const id of eligible) {
        remainder -= table[id]
        if (remainder < 0) {
          if (id === 'aces') aceHeld = true
          return id
        }
      }
      return eligible.at(-1)
    })
  })
}

export function recognise(config, grid, phase) {
  const counts = Object.fromEntries(symbolIds.map(id => [id, grid.flat().filter(cell => cell === id).length]))
  const ways = []
  const expansions = []
  if (phase !== 'hold') {
    for (const id of symbolIds) {
      if (config.symbols[id] === 'special') continue
      const reelCounts = []
      for (const reel of grid) {
        const matching = reel.filter(cell => cell === id).length
        if (!matching) break
        reelCounts.push(matching)
      }
      if (reelCounts.length >= config.combinations.minimum) {
        ways.push({ id, reelCounts, ways: reelCounts.reduce((product, count) => product * count, 1) })
      }
    }
    grid.forEach((reel, index) => {
      const id = reel.find((symbol, row) => config.symbols[symbol] === 'signature' &&
        reel[row + 1] === symbol && reel[row + 2] === symbol)
      if (id) expansions.push({ reel: index, id })
    })
  }
  const triggers = []
  if (phase !== 'hold' && counts.chip >= config.features.chipThreshold) triggers.push('hold')
  if (phase === 'ordinary' && counts.aces >= config.features.acesThreshold) triggers.push('aces')
  return freeze({ counts, ways, expansions, triggers })
}
