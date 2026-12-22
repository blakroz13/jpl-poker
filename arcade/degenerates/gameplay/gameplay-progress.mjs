import { personalities } from '../config.mjs'
import { combineStats, summariseSession } from './gameplay-session.mjs'

const cash = amount => new Intl.NumberFormat('en-AU', {
  style: 'currency', currency: 'AUD', currencyDisplay: 'narrowSymbol'
}).format(amount).replace('$', 'JPL$')
const duration = ms => {
  const seconds = Math.floor(ms / 1000)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value, index) => index ? String(value).padStart(2, '0') : value).join(':')
}
const date = timestamp => new Date(timestamp).toLocaleString('en-AU')
function renderMetrics(container, values) {
  const list = document.createElement('dl')
  list.className = 'stat-grid'
  for (const [label, value] of Object.entries(values)) {
    const row = document.createElement('div')
    const term = document.createElement('dt')
    const detail = document.createElement('dd')
    term.textContent = label
    detail.textContent = value
    row.append(term, detail)
    list.append(row)
  }
  container.replaceChildren(list)
}
export function mountProgress(outlet, reset, formatCash = cash) {
  const history = outlet.querySelector('#history')
  const historyHeading = outlet.querySelector('[data-screen="history"] > p')
  const stats = outlet.querySelector('[data-screen="stats"]')
  const lore = outlet.querySelector('[data-screen="lore"]')
  const settings = outlet.querySelector('#reset-settings').parentElement
  settings.querySelector('p').remove()
  settings.querySelector('ul').remove()
  for (const [action, label] of Object.entries({
    history: 'Clear Game History', lore: 'Reset Lore Collection', all: 'Reset All Progress'
  })) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.progressReset = action
    button.textContent = label
    button.addEventListener('click', () => reset(action))
    settings.append(button)
  }
  const selector = document.createElement('select')
  selector.id = 'progress-history-sort'
  for (const [id, label] of Object.entries({
    finishedAt: 'Most recently finished', startedAt: 'Most recently started',
    balance: 'Highest closing balance', activeMs: 'Longest active time'
  })) selector.add(new Option(label, id))
  const label = document.createElement('label')
  label.textContent = 'Sort completed games '
  label.hidden = true
  label.append(selector)
  history.before(label)
  const lifetime = document.createElement('div')
  lifetime.id = 'progress-lifetime'
  const loreStatus = document.createElement('p')
  loreStatus.id = 'progress-lore'
  lore.querySelector('p').after(loreStatus)
  let sessions = []
  function renderHistory() {
    history.replaceChildren()
    if (!sessions.length) {
      history.textContent = 'No completed games. New Game archives your current game here.'
      return
    }
    const field = selector.value
    for (const session of [...sessions].sort((a, b) => b[field] - a[field])) {
      const card = document.createElement('article')
      const { stats, featureCounts } = session
      renderMetrics(card, {
        'Session ID': session.id, Started: date(session.startedAt), Finished: date(session.finishedAt),
        'Starting balance': formatCash(session.start), 'Closing balance': formatCash(session.balance),
        'Net change': formatCash(session.balance - session.start), 'Active duration': duration(session.activeMs),
        'Ordinary spins': stats.ordinarySpins, 'Feature spins': stats.featureSpins,
        'Pocket Aces': featureCounts.aces, 'Hold & Spin': featureCounts.hold,
        'Nested features': stats.nested, 'Personality expansions': stats.expansions,
        'Ultimate Degenerate': stats.jackpots, 'Personality symbols': stats.personalitySymbols,
        'Results with personalities': stats.personalityResults, 'Lore discoveries': stats.loreDiscoveries,
        'Completion reason': session.reason === 'new-game' ? 'New Game' : session.reason
      })
      history.append(card)
    }
  }
  selector.addEventListener('change', renderHistory)
  return {
    render(game, discoveries) {
      if (!label.hidden && !game) return
      label.hidden = false
      sessions = game.history.map(session => session.stats ? session : summariseSession(session))
      historyHeading.textContent = 'Completed games saved on this browser.'
      renderHistory()
      if (!lifetime.isConnected) {
        stats.querySelector('p').textContent = 'Totals from the current game and retained completed games.'
        stats.querySelector('.stat-grid')?.remove()
        stats.append(lifetime)
      }
      const retained = [...sessions, summariseSession(game.state)]
      const totals = combineStats(retained)
      const counts = new Map()
      for (const session of retained) {
        for (const [id, cells] of Object.entries(session.appearances)) {
          counts.set(id, (counts.get(id) ?? 0) + cells)
        }
      }
      const max = Math.max(0, ...counts.values())
      const leaders = [...counts].filter(([, count]) => count === max).map(([id]) => personalities[id][2])
      const available = Object.keys(game.config.lore)
      const found = discoveries.filter(entry => available.includes(entry.id)).length
      const collection = available.length ? Math.round(found * 100 / available.length) : 0
      renderMetrics(lifetime, {
        'Games started': totals.gamesStarted, 'Games completed': totals.gamesCompleted,
        'Ordinary spins': totals.ordinarySpins, 'Feature spins': totals.featureSpins, Features: totals.features,
        'Pocket Aces': retained.reduce((sum, session) => sum + session.featureCounts.aces, 0),
        'Hold & Spin': retained.reduce((sum, session) => sum + session.featureCounts.hold, 0),
        'Nested features': totals.nested, 'Personality expansions': totals.expansions, 'Ultimate Degenerate': totals.jackpots,
        'Active duration': duration(retained.reduce((sum, session) => sum + session.activeMs, 0)),
        'Unique personalities': totals.uniquePersonalities.length,
        'Personality symbols': totals.personalitySymbols, 'Results with personalities': totals.personalityResults,
        'Most encountered': leaders.length ? leaders.join(', ') + (leaders.length > 1 ? ' (tie)' : '') : 'None yet',
        'Personal Lore discoveries': discoveries.length, 'Lore collection': collection + '%'
      })
      loreStatus.textContent = `Personal collection: ${found} of ${available.length} available (${collection}%). ` +
        (discoveries.length > found ? `${discoveries.length - found} retired discoveries retained. ` : '') +
        'Browsing does not unlock discoveries. The current eligible entry is fictional Tournament Director paperwork.'
    }
  }
}
