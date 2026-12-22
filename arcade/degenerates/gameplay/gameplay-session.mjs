import { categoryOf, freeze, generateOutcome, recognise, selectedAmount, validateConfiguration, validateOutcome } from './gameplay-rules.mjs'
import { advanceFeatures } from './gameplay-features.mjs'
import { settle, summariseFeatures } from './gameplay-accounting.mjs'

export function projectStats(events) {
  const count = type => events.filter(event => event.type === type).length
  return freeze({
    gamesStarted: count('session-started'), gamesCompleted: count('session-completed'),
    ordinarySpins: count('ordinary-result'), featureSpins: count('feature-result'),
    features: count('feature-recognised'), featuresCompleted: count('feature-completed'),
    nested: events.filter(event => event.type === 'feature-recognised' && event.frame.parentId).length,
    expansions: count('expansion-recognised'), jackpots: count('jackpot-recognised'),
    personalitySymbols: events.filter(event => event.type === 'personality-appeared').reduce((sum, event) => sum + event.cells, 0),
    personalityResults: count('personality-result'),
    uniquePersonalities: [...new Set(events.filter(event => event.type === 'personality-appeared').map(event => event.personality))],
    loreDiscoveries: count('lore-discovered')
  })
}

export function summariseSession(session) {
  const { id, startedAt, finishedAt, start, balance, activeMs, reason, events } = session
  const featureCounts = { aces: 0, hold: 0 }
  const appearances = {}
  for (const event of events) {
    if (event.type === 'feature-recognised') featureCounts[event.frame.type]++
    if (event.type === 'personality-appeared') {
      appearances[event.personality] = (appearances[event.personality] ?? 0) + event.cells
    }
  }
  return { id, startedAt, finishedAt, start, balance, activeMs, reason, stats: projectStats(events),
    featureCounts, appearances }
}

export function combineStats(summaries) {
  const { uniquePersonalities, ...counts } = projectStats([])
  const unique = new Set(uniquePersonalities)
  for (const { stats } of summaries) {
    for (const key of Object.keys(counts)) counts[key] += stats[key]
    for (const id of stats.uniquePersonalities) unique.add(id)
  }
  return freeze({ ...counts, uniquePersonalities: [...unique] })
}

export function createGameplay(input, { scope, outcome, checkpoint, makeId = () => crypto.randomUUID() } = {}) {
  const config = validateConfiguration(input)
  if (!['private-trial', 'fixture'].includes(scope)) throw new Error('Gameplay requires an isolated development scope')
  const nextOutcome = outcome ?? (({ phase, priorGrid }) => generateOutcome(config, phase, priorGrid))
  let history = freeze(checkpoint?.history ?? [])
  let lock = null
  const stamp = (draft, events, prefix) => events.map((event, index) =>
    ({ ...event, id: prefix + ':event:' + index, sessionId: draft.id, scope, configuration: config.id }))
  function start(amount) {
    const id = makeId()
    const draft = { id, scope, revision: 0, amount, start: config.currency.start, balance: config.currency.start,
      ...(config.currency.defaultSelection && { selection: config.currency.defaultSelection }),
      startedAt: Date.now(), activeMs: 0,
      stack: [], queue: [], results: [], featureSummaries: {} }
    return freeze({ ...draft, events: stamp(draft, [{ type: 'session-started', balance: draft.balance }], id) })
  }
  let state = checkpoint ? freeze(checkpoint.state) : start(config.currency.default)
  const receipts = new Map([...history, state].flatMap(session => (session.results ?? [])
    .filter(result => result.commandId).map(result => [session.id + ':' + result.commandId, result])))
  const reject = reason => ({ ok: false, reason })

  function play({ id, sessionId, revision }) {
    if (typeof id !== 'string' || !id.trim()) return reject('A command ID is required.')
    const key = sessionId + ':' + id
    if (receipts.has(key)) return { ok: true, duplicate: true, result: receipts.get(key) }
    if (sessionId !== state.id || revision !== state.revision) return reject('Stale session or revision.')
    if (lock) return reject('Wait for the current result to settle.')
    const prior = state.stack.at(-1)
    const phase = prior?.type ?? 'ordinary'
    if (phase === 'ordinary' && state.balance < state.amount) return reject('Insufficient balance for this play amount.')
    try {
      const resultId = state.id + ':result:' + (state.revision + 1)
      const priorGrid = phase === 'hold' ? prior.grid : undefined
      const columns = validateOutcome(nextOutcome(freeze({ phase, priorGrid })), phase, priorGrid)
      const facts = recognise(config, columns, phase)
      const amount = prior?.amount ?? state.amount
      const feature = advanceFeatures(config, state, { id: resultId, phase, grid: columns, facts, amount })
      const settlement = settle(config, { phase, amount, balance: state.balance, facts,
        featureEvents: feature.events, activeFeature: prior })
      const featureSummaries = summariseFeatures(state.featureSummaries, feature.events, settlement.entries)
      const completions = feature.events.filter(event => event.type === 'feature-completed')
        .map(event => featureSummaries[event.frame.id])
      const pocket = feature.stack.find(frame => frame.type === 'aces')
      const pocketAces = pocket ? featureSummaries[pocket.id] : completions.find(summary => summary.type === 'aces')
      const result = freeze({ id: resultId, commandId: id, columns, phase, priorGrid, facts, feature, settlement,
        amount, pocketAces, completions, configuration: config.id })
      const events = [{ type: phase === 'ordinary' ? 'ordinary-result' : 'feature-result', resultId, phase },
        ...feature.events, ...settlement.entries.map(entry => ({ type: 'ledger-entry', resultId, ...entry }))]
      if (phase !== 'hold') {
        const appearances = Object.entries(facts.counts).filter(([symbol, count]) => categoryOf[symbol] === 'signature' && count > 0)
        if (appearances.length) events.push({ type: 'personality-result', resultId })
        for (const [personality, cells] of appearances) events.push({ type: 'personality-appeared', resultId, personality, cells })
      }
      for (const expansion of facts.expansions) events.push({ type: 'expansion-recognised', resultId, ...expansion })
      state = freeze({ ...state, revision: state.revision + 1, balance: settlement.balance,
        stack: feature.stack, queue: feature.queue, featureSummaries, results: [...state.results, result],
        events: [...state.events, ...stamp(state, events, resultId)] })
      receipts.set(key, result)
      lock = resultId
      return { ok: true, duplicate: false, result }
    } catch (error) {
      return reject(error.message)
    }
  }

  function amount(value, selection) {
    if (lock || state.stack.length || state.queue.length) return reject('Play amount stays fixed until the sequence resolves.')
    if (!config.currency.amounts.includes(value) ||
        (config.currency.defaultSelection && selectedAmount(config.currency, selection) !== value)) {
      return reject('Unknown play amount.')
    }
    if (value !== state.amount || selection?.denomination !== state.selection?.denomination ||
        selection?.multiplier !== state.selection?.multiplier) {
      const savedSelection = config.currency.defaultSelection ?
        { denomination: selection.denomination, multiplier: selection.multiplier } : undefined
      state = freeze({ ...state, amount: value, ...(savedSelection && { selection: savedSelection }),
        revision: state.revision + 1 })
    }
    return { ok: true }
  }

  function replace(confirmed, abandonFeature = false) {
    if (!confirmed) return reject('Confirm New Game to finalise this session.')
    if (lock || (!abandonFeature && (state.stack.length || state.queue.length))) return reject('Resolve the active result and features before starting a new game.')
    const reason = 'new-game'
    const terminal = freeze({ ...state, reason, finishedAt: Date.now(),
      events: [...state.events, ...stamp(state, [{ type: 'session-completed', reason, balance: state.balance }], state.id + ':end')] })
    const replacement = start(config.currency.default)
    history = freeze([...history, terminal])
    state = replacement
    return { ok: true }
  }

  function discoverLore(id, resultId, durable = false) {
    const result = state.results.find(entry => entry.id === resultId)
    if ((!durable && lock) || !result || result.phase === 'hold' || !Object.hasOwn(config.lore, id) ||
        !result.facts.counts[config.lore[id]]) return reject('Lore requires an eligible settled result.')
    if (!durable && [...history, state].some(session => session.events?.some(event => event.type === 'lore-discovered' && event.loreId === id))) {
      return { ok: true, duplicate: true }
    }
    const events = stamp(state, [{ type: 'lore-discovered', loreId: id, resultId }], state.id + ':lore:' + state.revision)
    state = freeze({ ...state, revision: state.revision + 1, events: [...state.events, ...events] })
    return { ok: true, duplicate: false }
  }

  return {
    config, play, amount, replace, discoverLore,
    addActiveTime(ms) { state = freeze({ ...state, activeMs: state.activeMs + ms }) },
    clearHistory() { history = freeze([]); receipts.clear(); for (const result of state.results) receipts.set(state.id + ':' + result.commandId, result) },
    checkpoint() { return { state, history } },
    acknowledge(resultId) {
      if (lock !== resultId || !lock) return false
      lock = null
      return true
    },
    get state() { return state },
    get history() { return history },
    get pending() { return lock },
    get stats() {
      return scope === 'private-trial' ? combineStats([
        ...history.map(session => session.stats ? session : summariseSession(session)), summariseSession(state)
      ]) : null
    }
  }
}
