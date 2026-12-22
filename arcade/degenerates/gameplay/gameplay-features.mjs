import { freeze } from './gameplay-rules.mjs'

// Moves gameplay frames only. Animation requests are derived from the returned facts.
export function advanceFeatures(config, state, { id, phase, grid, facts, amount }) {
  const stack = [...state.stack]
  const queue = [...state.queue]
  const events = []
  function recordChips(frame, report = true) {
    const held = new Set(frame.chips.map(chip => chip.reel * 4 + chip.row))
    const added = grid.flatMap((column, reel) => column.flatMap((symbol, row) =>
      symbol === 'chip' && !held.has(reel * 4 + row) ? [{ reel, row }] : []))
      .map(({ reel, row }, index) => ({
        id: `${frame.id}:chip:${reel}:${row}`, reel, row, resultId: id,
        value: config.scoring.holdChipValues[frame.chips.length + index] *
          (config.scoring.divisor ? frame.amount / config.scoring.divisor : 1)
      }))
    if (report && added.length) events.push({ type: 'held-chips-recorded', featureId: frame.id, chips: added })
    return { ...frame, chips: [...frame.chips, ...added] }
  }
  function occurrence(type, parent) {
    const frame = {
      id: id + ':' + type, type, rootId: parent?.rootId ?? id, parentId: parent?.id ?? null,
      amount: parent?.amount ?? amount,
      grid, remaining: type === 'hold' ? config.features.holdSpins : config.features.acesSpins
    }
    return type === 'hold' ? recordChips({ ...frame, chips: [] }, false) : frame
  }
  const recognise = frame => {
    events.push({ type: 'feature-recognised', frame })
    if (frame.chips?.length) events.push({ type: 'held-chips-recorded', featureId: frame.id, chips: frame.chips })
  }
  const enter = frame => {
    stack.push(frame)
    events.push({ type: 'feature-entered', frame })
  }
  const complete = jackpot => {
    const frame = stack.pop()
    events.push({ type: 'feature-completed', frame, jackpot })
  }
  function finishHold() {
    const frame = stack.at(-1)
    const jackpot = frame.chips.length === 20
    if (!jackpot && frame.remaining > 0) return
    if (jackpot) events.push({ type: 'jackpot-recognised', frame })
    complete(jackpot)
    const parent = stack.at(-1)
    if (parent) {
      events.push({ type: 'feature-resumed', frame: parent })
      if (parent.remaining === 0) complete(false)
    }
  }
  if (phase === 'ordinary') {
    for (const type of facts.triggers) {
      const frame = occurrence(type)
      recognise(frame)
      queue.push(frame)
    }
  } else {
    const active = stack.at(-1)
    let remaining = active.remaining - 1
    if (phase === 'hold') {
      const updated = recordChips({ ...active, grid })
      if (updated.chips.length > active.chips.length) remaining = config.features.holdSpins
      stack[stack.length - 1] = { ...updated, remaining }
      finishHold()
    } else {
      const parent = { ...active, grid, remaining }
      stack[stack.length - 1] = parent
      if (facts.triggers.includes('hold')) {
        const child = occurrence('hold', parent)
        recognise(child)
        events.push({ type: 'feature-paused', frame: parent })
        enter(child)
        finishHold()
      } else if (remaining === 0) complete(false)
    }
  }
  while (!stack.length && queue.length) {
    const next = queue.shift()
    enter(next)
    if (next.type === 'hold') finishHold()
  }
  if (stack.length > config.features.maxDepth) throw new Error('Feature nesting exceeds the configured depth')
  return freeze({ stack, queue, events })
}
