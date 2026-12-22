import { freeze } from './gameplay-rules.mjs'

export function settle(config, { phase, amount, balance, facts, featureEvents, activeFeature }) {
  const entries = []
  const divisor = config.scoring.divisor ?? 1
  if (phase === 'ordinary') entries.push({ reason: 'ordinary-play', amount: -amount })
  for (const group of facts.ways) {
    const base = config.scoring.paytable[group.id][group.reelCounts.length]
    const expands = facts.expansions.some(expansion => expansion.id === group.id && expansion.reel < group.reelCounts.length)
    const multiplier = expands ? config.expansion.testMultiplier : 1
    entries.push({ reason: 'ordinary-ways', ...(activeFeature ? { featureId: activeFeature.id } : {}),
      symbol: group.id, ways: group.ways, base, multiplier,
      amount: (amount / divisor) * group.ways * base * multiplier })
  }
  const triggers = featureEvents.filter(event => event.type === 'feature-recognised' &&
    (!event.frame.parentId || config.scoring.nestedTrigger))
  const awardedTriggers = config.scoring.triggerPolicy === 'per-result' ? triggers.slice(0, 1) : triggers
  for (const { frame } of awardedTriggers) {
    entries.push({ reason: 'feature-trigger', featureId: frame.id, amount: config.scoring.triggerMultiple * amount })
  }
  for (const { frame, jackpot } of featureEvents.filter(event => event.type === 'feature-completed')) {
    if (!jackpot || !config.scoring.jackpotReplacesHold) {
      const award = frame.type === 'hold' ? chipValueTotal(frame.chips) : config.scoring.awards.aces
      entries.push({ reason: 'feature-award', featureId: frame.id, amount: award })
    }
    if (jackpot) {
      const award = config.scoring.awards.jackpot
      entries.push({ reason: 'jackpot-award', featureId: frame.id, amount: divisor === 1 ? award : frame.amount * award })
    }
  }
  let nextBalance = balance
  for (const entry of entries) {
    nextBalance += entry.amount
    if (!Number.isSafeInteger(entry.amount) || !Number.isSafeInteger(nextBalance) || nextBalance < 0) {
      throw new Error('Synthetic accounting exceeded the supported balance')
    }
  }
  return freeze({ balance: nextBalance, entries })
}

export function chipValueTotal(chips) {
  return chips.reduce((sum, chip) => sum + chip.value, 0)
}

// Read model only. Settlement above is the sole writer of balance entries.
export function summariseFeatures(previous, featureEvents, entries) {
  const summaries = { ...previous }
  for (const { frame } of featureEvents.filter(event => event.type === 'feature-recognised')) {
    summaries[frame.id] = { featureId: frame.id, parentId: frame.parentId, type: frame.type,
      amount: frame.amount, own: 0, nested: 0, total: 0, children: [], completed: false }
  }
  for (const entry of entries) {
    if (!entry.featureId || entry.reason === 'feature-trigger') continue
    const summary = summaries[entry.featureId]
    summaries[entry.featureId] = { ...summary, own: summary.own + entry.amount, total: summary.total + entry.amount }
  }
  for (const { frame, jackpot } of featureEvents.filter(event => event.type === 'feature-completed')) {
    const summary = summaries[frame.id]
    summaries[frame.id] = { ...summary, completed: true, ...(frame.chips && {
      chips: frame.chips, chipTotal: chipValueTotal(frame.chips), jackpot
    }) }
    if (frame.parentId) {
      const parent = summaries[frame.parentId]
      summaries[frame.parentId] = { ...parent, nested: parent.nested + summary.total,
        total: parent.total + summary.total, children: [...parent.children, frame.id] }
    }
  }
  return freeze(summaries)
}
