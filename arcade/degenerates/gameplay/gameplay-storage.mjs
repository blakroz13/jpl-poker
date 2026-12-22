import { recognise, selectedAmount, validateOutcome } from './gameplay-rules.mjs'
import { settle, summariseFeatures } from './gameplay-accounting.mjs'
import { advanceFeatures } from './gameplay-features.mjs'
import { summariseSession } from './gameplay-session.mjs'

const databaseName = 'jpl-degenerates-private-v1'
const legacySchema = 1
const schema = 2
const slot = 'profile'
const headKey = 'head'
const leaseMs = 8000
const invalid = () => { throw new Error('Saved progress is inconsistent or uses an unsupported version. The saved record was retained.') }
const eventTypes = new Set([
  'session-started', 'session-completed', 'ordinary-result', 'feature-result', 'feature-recognised',
  'feature-entered', 'feature-completed', 'feature-resumed', 'feature-paused', 'held-chips-recorded',
  'ledger-entry', 'personality-appeared', 'personality-result', 'expansion-recognised', 'jackpot-recognised',
  'lore-discovered'
])

const request = operation => new Promise((resolve, reject) => {
  operation.onsuccess = () => resolve(operation.result)
  operation.onerror = () => reject(operation.error)
})

export function validateProfile(profile, config, scope = 'private-trial') {
  if (profile?.schema !== legacySchema || profile.configuration !== config.id ||
      !Number.isSafeInteger(profile.sequence) || !Array.isArray(profile.lore) ||
      !Array.isArray(profile.checkpoint?.history) || !profile.checkpoint.state) invalid()
  const sessions = [...profile.checkpoint.history, profile.checkpoint.state]
  if (new Set(sessions.map(session => session.id)).size !== sessions.length) invalid()
  for (const session of sessions) {
    if (session.scope !== scope || !Number.isFinite(session.startedAt) ||
        !Number.isSafeInteger(session.activeMs) || session.activeMs < 0 ||
        !config.currency.amounts.includes(session.amount) ||
        (config.currency.defaultSelection && selectedAmount(config.currency, session.selection) !== session.amount) ||
        session.start !== config.currency.start || !Array.isArray(session.events) ||
        !Array.isArray(session.results) || !Array.isArray(session.stack) || !Array.isArray(session.queue)) invalid()
    const archived = session !== profile.checkpoint.state
    if (session.events[0]?.type !== 'session-started' || session.events[0].balance !== session.start ||
        (archived ? session.events.at(-1)?.type !== 'session-completed' ||
          session.events.at(-1).balance !== session.balance || session.finishedAt < session.startedAt ||
          !Number.isFinite(session.finishedAt) : session.finishedAt !== undefined)) invalid()
    const ids = new Set()
    let balance = session.start
    for (const event of session.events) {
      if (!eventTypes.has(event.type) || !event.id || ids.has(event.id) || event.sessionId !== session.id ||
          event.scope !== session.scope || event.configuration !== profile.configuration) invalid()
      ids.add(event.id)
      if (event.type === 'ledger-entry') {
        balance += event.amount
        if (!Number.isSafeInteger(event.amount) || !Number.isSafeInteger(balance) || balance < 0) invalid()
      }
    }
    if (balance !== session.balance || new Set(session.results.map(result => result.commandId)).size !== session.results.length) invalid()
    const ledger = new Map()
    for (const event of session.events) {
      if (event.type !== 'ledger-entry') continue
      const { type, id, resultId, sessionId, scope, configuration, ...entry } = event
      if (!ledger.has(resultId)) ledger.set(resultId, [])
      ledger.get(resultId).push(entry)
    }
    balance = session.start
    let summaries = {}
    let preceding = { stack: [], queue: [] }
    const resultEvents = session.events.filter(event => ['ordinary-result', 'feature-result'].includes(event.type))
    if (resultEvents.length !== session.results.length) invalid()
    for (const [index, result] of session.results.entries()) {
      if (!result.commandId || result.configuration !== profile.configuration ||
          resultEvents[index].resultId !== result.id || resultEvents[index].phase !== result.phase) invalid()
      if (!['ordinary', 'aces', 'hold'].includes(result.phase)) invalid()
      const grid = validateOutcome(result.columns, result.phase, result.priorGrid)
      const facts = recognise(config, grid, result.phase)
      if (JSON.stringify(facts) !== JSON.stringify(result.facts)) invalid()
      const entries = ledger.get(result.id) ?? []
      if (JSON.stringify(entries) !== JSON.stringify(result.settlement.entries)) invalid()
      if (config.currency.defaultSelection) {
        const frame = preceding.stack.at(-1)
        if (result.phase !== (frame?.type ?? 'ordinary') ||
            !config.currency.amounts.includes(result.amount) || (frame && result.amount !== frame.amount) ||
            (frame?.type === 'hold' && JSON.stringify(result.priorGrid) !== JSON.stringify(frame.grid))) invalid()
        const feature = advanceFeatures(config, preceding, { id: result.id, phase: result.phase, grid, facts, amount: result.amount })
        const settlement = settle(config, { phase: result.phase, amount: result.amount, balance, facts,
          featureEvents: feature.events, activeFeature: frame })
        if (JSON.stringify(feature) !== JSON.stringify(result.feature) ||
            JSON.stringify(settlement) !== JSON.stringify(result.settlement)) invalid()
        preceding = feature
      }
      summaries = summariseFeatures(summaries, result.feature.events, entries)
      const completions = result.feature.events.filter(event => event.type === 'feature-completed')
        .map(event => summaries[event.frame.id])
      const pocket = result.feature.stack.find(frame => frame.type === 'aces')
      const pocketTotal = pocket ? summaries[pocket.id] : completions.find(summary => summary.type === 'aces')
      if (JSON.stringify(completions) !== JSON.stringify(result.completions) ||
          JSON.stringify(pocketTotal) !== JSON.stringify(result.pocketAces)) invalid()
      balance += entries.reduce((sum, entry) => sum + entry.amount, 0)
      if (result.settlement.balance !== balance) invalid()
      ledger.delete(result.id)
    }
    if (ledger.size || balance !== session.balance ||
        JSON.stringify(summaries) !== JSON.stringify(session.featureSummaries)) invalid()
    const latest = session.results.at(-1)
    if (JSON.stringify(session.stack) !== JSON.stringify(latest?.feature.stack ?? []) ||
        JSON.stringify(session.queue) !== JSON.stringify(latest?.feature.queue ?? [])) invalid()
    const resultIds = new Set(session.results.map(result => result.id))
    for (const event of session.events.filter(event => event.type === 'held-chips-recorded')) {
      if (!Array.isArray(event.chips) || event.chips.some(chip =>
        chip.id !== `${event.featureId}:chip:${chip.reel}:${chip.row}` || !resultIds.has(chip.resultId) ||
        !Number.isSafeInteger(chip.value) || chip.value < 1)) invalid()
    }
  }
  if (new Set(profile.lore.map(entry => entry.id)).size !== profile.lore.length ||
      profile.lore.some(entry => typeof entry.id !== 'string' || !entry.resultId || !Number.isFinite(entry.at))) invalid()
  return profile
}

const journalRange = id => IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER])
const archiveKey = id => ['archive', id]

function appendSession(journal, session, prior = {}) {
  const { events, results, ...state } = session
  const eventStart = prior.eventCount ?? 0
  const resultStart = prior.resultCount ?? 0
  if (events.length < eventStart || results.length < resultStart) invalid()
  if (events.length > eventStart || results.length > resultStart) {
    journal.add({ events: events.slice(eventStart), results: results.slice(resultStart), resultStart },
      [state.id, eventStart])
  }
  return { state, eventCount: events.length, resultCount: results.length }
}

async function loadSession(journal, { state, eventCount, resultCount }) {
  const range = journalRange(state.id)
  const [chunks, keys] = await Promise.all([
    request(journal.getAll(range)), request(journal.getAllKeys(range))
  ])
  const events = [], results = []
  for (const [index, chunk] of chunks.entries()) {
    if (keys[index][1] !== events.length || chunk.resultStart !== results.length ||
        !Array.isArray(chunk.events) || !Array.isArray(chunk.results)) invalid()
    for (const event of chunk.events) events.push(event)
    for (const result of chunk.results) results.push(result)
  }
  if (events.length !== eventCount || results.length !== resultCount) invalid()
  return { ...state, events, results }
}

async function loadProfile(stores, head, auditHistory, config) {
  if (head.schema !== schema || head.configuration !== config.id ||
      !head.active?.state?.id || !Number.isSafeInteger(head.sequence)) invalid()
  const { progress, journal } = stores
  const [active, history, lore, settings] = await Promise.all([
    loadSession(journal, head.active), request(progress.get('history')),
    request(progress.get('lore')), request(progress.get('settings'))
  ])
  if (!Array.isArray(history) ||
      new Set([active.id, ...history.map(session => session.id)]).size !== history.length + 1 ||
      history.some(summary => !summary.stats || !summary.appearances || !summary.featureCounts ||
        !Number.isFinite(summary.finishedAt))) invalid()
  const archived = []
  if (auditHistory) {
    for (const summary of history) {
      const archive = await request(progress.get(archiveKey(summary.id)))
      if (!archive) invalid()
      const session = await loadSession(journal, archive)
      archived.push(session)
    }
  }
  validateProfile({ ...head, schema: legacySchema, lore, checkpoint: { state: active, history: archived } }, config)
  for (const [index, session] of archived.entries()) {
    if (JSON.stringify(summariseSession(session)) !== JSON.stringify(history[index])) invalid()
  }
  const { active: _active, ...metadata } = head
  return { ...metadata, checkpoint: { state: active, history }, lore, settings }
}

function writeInitial(stores, profile) {
  const { checkpoint, lore, settings, ...metadata } = profile
  const history = checkpoint.history.map(session => {
    stores.progress.add(appendSession(stores.journal, session), archiveKey(session.id))
    return summariseSession(session)
  })
  stores.progress.put(history, 'history')
  stores.progress.put(lore, 'lore')
  stores.progress.put(settings, 'settings')
  const head = { ...metadata, schema, active: appendSession(stores.journal, checkpoint.state) }
  stores.progress.put(head, headKey)
  return { ...metadata, schema, checkpoint: { state: checkpoint.state, history }, lore, settings }
}

export async function openGameplayStorage(config) {
  const name = config.id === '008b-synthetic-v1' ? databaseName : 'jpl-degenerates-' + config.id
  const opening = indexedDB.open(name, schema)
  let upgradeFailure
  let blocked = false
  opening.onupgradeneeded = ({ oldVersion }) => {
    const tx = opening.transaction
    if (blocked) { tx.abort(); return }
    const progress = oldVersion === 0 ? opening.result.createObjectStore('progress') : tx.objectStore('progress')
    const journal = opening.result.createObjectStore('journal')
    if (oldVersion === 1) {
      const legacy = progress.get(slot)
      legacy.onsuccess = () => {
        if (legacy.result === undefined) return
        try {
          const profile = validateProfile(legacy.result, config)
          writeInitial({ progress, journal }, profile)
          progress.delete(slot)
        } catch (error) {
          upgradeFailure = error
          tx.abort()
        }
      }
    }
  }
  const db = await new Promise((resolve, reject) => {
    opening.onblocked = () => {
      blocked = true
      reject(new Error('Close other game tabs to finish the storage upgrade.'))
    }
    opening.onerror = () => reject(upgradeFailure ?? opening.error)
    opening.onsuccess = () => resolve(opening.result)
  })
  db.onversionchange = () => db.close()
  async function transaction(write, work) {
    const names = ['progress', 'journal']
    const tx = db.transaction(names, write ? 'readwrite' : 'readonly', write ? { durability: 'strict' } : {})
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onabort = () => reject(tx.error ?? new Error('Local save transaction was interrupted.'))
    })
    done.catch(() => {})
    try {
      const progress = tx.objectStore('progress')
      const journal = tx.objectStore('journal')
      const current = await request(progress.get(headKey))
      const result = await work({ progress, journal }, current)
      await done
      return result
    } catch (error) {
      try { tx.abort() } catch { /* Transaction already closed. */ }
      await done.catch(() => {})
      throw error
    }
  }
  return {
    read: ({ auditHistory = false } = {}) => transaction(false, (stores, current) => {
      if (!current) return
      return loadProfile(stores, current, auditHistory, config)
    }),
    claim(writer, resume, initial, takeover = false) {
      return transaction(true, async (stores, current) => {
        if (current?.writer && current.resume !== resume && current.leaseUntil > Date.now() && !takeover) {
          throw new Error('Another tab controls this game. Use Take over saved game to continue here.')
        }
        const claim = { configuration: config.id,
          writer, resume, leaseUntil: Date.now() + leaseMs, sequence: (current?.sequence ?? 0) + 1 }
        if (!current) return writeInitial(stores, { ...initial, ...claim })
        const profile = await loadProfile(stores, current, false, config)
        stores.progress.put({ ...current, ...claim }, headKey)
        return { ...profile, ...claim }
      })
    },
    save(expected, changes) {
      return transaction(true, ({ progress, journal }, current) => {
        if (current?.writer !== expected.writer || current?.sequence !== expected.sequence) {
          throw new Error('This tab lost control of the saved game. Use Take over saved game to reload it.')
        }
        const { state, history } = changes.checkpoint
        const previous = expected.checkpoint.history
        const activeId = current.active.state.id
        let nextHistory = previous
        if (state.id !== activeId) {
          const finished = history.at(-1)
          if (finished?.id === activeId) {
            progress.add(appendSession(journal, finished, current.active), archiveKey(finished.id))
            nextHistory = [...previous, summariseSession(finished)]
          } else {
            journal.delete(journalRange(activeId))
            nextHistory = []
          }
        } else if (history.length === 0 && previous.length) {
          nextHistory = []
        }
        if (nextHistory !== previous) {
          if (!nextHistory.length) {
            for (const { id } of previous) {
              journal.delete(journalRange(id))
              progress.delete(archiveKey(id))
            }
          }
          progress.put(nextHistory, 'history')
        }
        const { settings = expected.settings, lore = expected.lore } = changes
        if (JSON.stringify(settings) !== JSON.stringify(expected.settings)) progress.put(settings, 'settings')
        if (JSON.stringify(lore) !== JSON.stringify(expected.lore)) progress.put(lore, 'lore')
        const claim = { sequence: current.sequence + 1, leaseUntil: Date.now() + leaseMs }
        progress.put({ ...current, ...claim,
          active: appendSession(journal, state, activeId === state.id ? current.active : undefined)
        }, headKey)
        return { ...expected, ...claim, settings, lore, checkpoint: { state, history: nextHistory } }
      })
    }
  }
}
