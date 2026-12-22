import { playRoutedCue } from '../audio-cues.mjs'
import { saveAudioSettings } from '../audio-settings.mjs'
import { artwork } from '../config.mjs'
import { createReelController } from '../reel-controller.mjs'
import { createReelView } from '../reel-view.mjs'
import { openingColumns } from '../reel-symbols.mjs'
import { createCelebration } from './celebration.mjs'
import { categories, selectedAmount } from './gameplay-rules.mjs'
import { createGameplay } from './gameplay-session.mjs'
import { openGameplayStorage } from './gameplay-storage.mjs'
import { mountProgress } from './gameplay-progress.mjs'
import { audioDefaults } from '../audio.mjs'
import { showExpansions } from './gameplay-portraits.mjs'

const names = { aces: 'Pocket Aces', hold: 'Hold & Spin' }
const money = new Intl.NumberFormat('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const wholeMoney = new Intl.NumberFormat('en-AU')

export function mountGameplay(outlet, machine, {
  inactivityMs = 120000, configuration, installTools, autoStart = false
}) {
  const cents = Boolean(configuration.currency.defaultSelection)
  const jpl = value => {
    if (!cents) return 'JPL$' + money.format(value)
    const minor = BigInt(Math.abs(value))
    return (value < 0 ? '-' : '') + 'JPL$' + wholeMoney.format(minor / 100n) + '.' + String(minor % 100n).padStart(2, '0')
  }
  const openTrialStorage = () => openGameplayStorage(configuration)
  const screen = outlet.querySelector('.machine')
  const reels = screen.querySelector('.reels')
  const cabinet = screen.querySelector('.cabinet')
  const label = screen.querySelector('.result')
  const spin = screen.querySelector('#spin')
  const help = outlet.querySelector('[data-screen="help"]')
  if (cents) spin.hidden = true
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const reducedMotion = () => motion.matches || outlet.querySelector('#motion').checked
  const find = id => outlet.querySelector('#' + id)
  find('commentary').parentElement.insertAdjacentHTML('afterend',
    '<label><input type="checkbox" id="gameplay-clean"> Clean commentary filter</label>')
  find('gameplay-clean').addEventListener('change', machine.refreshCommentary)
  const stage = document.createElement('div')
  stage.className = 'gameplay-stage'
  cabinet.before(stage)
  stage.append(cabinet)
  cabinet.insertAdjacentHTML('beforebegin', `
    <div id="gameplay-banner" hidden>
      <img alt="">
      <div role="status">
        <strong id="gameplay-banner-title"></strong>
        <span id="gameplay-banner-count"></span>
        <span id="gameplay-banner-chips"></span>
        <span id="gameplay-banner-parent"></span>
        <span id="gameplay-banner-completion"></span>
      </div>
    </div>`)
  stage.insertAdjacentHTML('afterend', `
    <section id="gameplay-meters" aria-label="Fictional currency displays" hidden>
      <dl>
        <div><dt>Current Balance</dt><dd id="gameplay-balance"></dd></div>
        <div><dt>Bet</dt><dd id="gameplay-bet"></dd></div>
        <div><dt>Win</dt><dd id="gameplay-win" aria-live="polite"></dd></div>
      </dl>
      <p id="gameplay-win-caption" hidden></p>
      <p>JPL Dollars have no monetary value.</p>
    </section>`)
  screen.querySelector('.console').insertAdjacentHTML('beforeend', `
    <button type="button" id="gameplay-sound" aria-label="Sound" aria-pressed="false"
      aria-describedby="gameplay-sound-status" hidden>Enable sound</button>
    <button type="button" id="gameplay-result-open" hidden>Result details</button>`)
  outlet.insertAdjacentHTML('beforeend', `
    <dialog id="gameplay-result-details" aria-labelledby="gameplay-result-title">
      <h2 id="gameplay-result-title">Last result breakdown</h2>
      <p id="gameplay-scope"></p>
      <pre id="gameplay-breakdown"></pre>
      <section id="gameplay-chip-values" aria-labelledby="gameplay-chip-title" hidden>
        <h3 id="gameplay-chip-title">Committed chip values</h3>
        <p id="gameplay-chip-total"></p>
        <ul id="gameplay-chip-list"></ul>
      </section>
      <form method="dialog"><button autofocus>Close result details</button></form>
    </dialog>`)
  outlet.querySelector('.settings').insertAdjacentHTML('beforeend',
    '<button type="button" id="gameplay-new">New Game</button>')
  const nav = outlet.querySelector('.nav')
  nav.id = 'gameplay-nav'
  nav.setAttribute('aria-label', 'Game screens')
  outlet.querySelector('.title').insertAdjacentHTML('beforeend',
    '<button type="button" id="gameplay-menu" aria-controls="gameplay-nav" aria-expanded="false" hidden>Menu</button>')
  const menu = find('gameplay-menu')
  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open))
    nav.toggleAttribute('data-menu-open', open)
  }
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true'
    setMenu(open)
    if (open) nav.querySelector('button').focus()
  })
  nav.addEventListener('click', event => {
    const choice = event.target.closest('[data-view]')
    if (!choice) return
    const wasOpen = nav.hasAttribute('data-menu-open')
    setMenu(false)
    if (wasOpen && choice.dataset.view === 'machine') menu.focus()
  })
  outlet.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.hasAttribute('data-menu-open')) { setMenu(false); menu.focus() }
  })
  find('line').tabIndex = 0
  help.insertAdjacentHTML('beforeend', `
    <h2>How to Play</h2>
    <p>JPL Dollars are free fictional units. Start with JPL$1,000. New Game is the only way to receive a fresh balance.
       ${cents ? 'Choose a denomination and multiplier. The bet equals denomination × ' + configuration.currency.baseCredits + ' base credits × multiplier. Awards and outcome weights are provisional.'
       : 'Play amounts, awards and symbol frequencies are synthetic.'}</p>
    <dl>${Object.entries(categories).map(([name, ids]) =>
      `<dt>${name}</dt><dd>${ids.map(id => labels[id]).join(', ')}</dd>`).join('')}</dl>
    <p>Ways to Win counts matching cells on consecutive reels from the left. Each symbol uses its longest qualifying prefix.
       Distinct symbol groups are evaluated independently. Pocket Aces and dedicated JPL chips qualify separately from ways.</p>
    <p>Three or more Aces on separate reels grant six free spins. Each reel holds at most one Ace. Free spins have no extra
       debit and cannot retrigger Pocket Aces. Hold &amp; Spin starts at six or more dedicated chips and holds all qualifying cells.
       Its counter starts at three, resets to three on an addition and decreases otherwise. Twenty held chips complete
       The Ultimate Degenerate. If both features qualify, Hold &amp; Spin plays first.
       A child Hold &amp; Spin pauses Pocket Aces and the parent resumes afterwards.</p>
    <p>Three or four consecutive matching personalities on a reel qualify for expansion.
       Ordinary ways and expansions are also recognised during free spins. The underlying grid stays intact.</p>
    <p>Choose your play amount between sequences. An unaffordable selected play is blocked. New Game requires confirmation
       and finalises the current saved session. A saved result restores without replaying its award.
       Audio, reduced motion, commentary and mute remain available under Settings.</p>`)
  screen.insertAdjacentHTML('beforeend', `
    ${autoStart ? '' : '<button type="button" id="gameplay-start">Open private gameplay</button>'}
    <div id="gameplay-save-controls">
      <p id="gameplay-storage" role="status"></p>
      <button type="button" id="gameplay-takeover" hidden>Take over saved game</button>
    </div>
    <section id="gameplay-controls" class="panel" hidden aria-label="Gameplay controls">
      <p id="gameplay-sound-status" role="status"></p>
      <p id="gameplay-expansion" role="status"></p>
      <p id="gameplay-feedback" role="status"></p>
      ${cents ? `
        <label>Denomination <select id="gameplay-denomination">${configuration.currency.denominations.map(value =>
          `<option value="${value}">${value < 100 ? value + 'c' : '$' + value / 100}</option>`).join('')}</select></label>
        <label>Multiplier <select id="gameplay-multiplier">${configuration.currency.multipliers.map(value =>
          `<option value="${value}">×${value}</option>`).join('')}</select></label>
        <span class="gameplay-base-credits">Base credits: ${configuration.currency.baseCredits}</span>` :
        `<label>Test play amount <select id="gameplay-amount">${configuration.currency.amounts.map(amount =>
          `<option> ${amount} </option>`).join('')}</select></label>`}
      <button type="button" id="gameplay-skip" disabled>Skip reel movement</button>
      <button type="button" id="gameplay-reveal-skip" hidden>Show all values</button>
    </section>`)
  const createTrial = checkpoint => createGameplay(configuration, { scope: 'private-trial', checkpoint })
  let trial = createTrial()
  let game = trial
  let playing = false
  let view, reel, plate, result, lastCommand
  let heldGrid
  let skipped = false
  let presentationCancelled = false
  let finishReveal
  let previewKey, previewLabel, tools
  const showError = message => { find('gameplay-feedback').textContent = message }
  const storageStatus = message => {
    const status = find('gameplay-storage')
    status.textContent = message
    status.toggleAttribute('data-saved', message === 'Saved on this browser.')
  }
  const writer = crypto.randomUUID()
  const writerChannel = cents ? 'jpl-degenerates-' + configuration.id : 'jpl-degenerates-private'
  const writerKey = cents ? writerChannel + '-writer' : 'jpl-degenerates-writer'
  let resume = writer
  try {
    if (performance.getEntriesByType('navigation')[0]?.type === 'reload') {
      resume = sessionStorage.getItem(writerKey) ?? writer
    }
  } catch { /* Explicit takeover remains available. */ }
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(writerChannel) : null
  let store, profile, saving = false, stale = false, applyingPreferences = false
  let saveFinished = Promise.resolve()
  let releaseWriter
  let activityUntil = 0
  let measuredAt = Date.now()
  let uncommittedMs = 0
  const activeMachine = () => Boolean(profile && !stale && !previewKey && reel && !document.hidden &&
    !screen.hidden && !tools?.visible() && !outlet.querySelector('.shell').hidden)
  function stopClock() {
    const now = Date.now()
    uncommittedMs += Math.max(0, Math.min(now, activityUntil) - measuredAt)
    measuredAt = now
    activityUntil = 0
  }
  function sampleClock() {
    const now = Date.now()
    if (!activeMachine()) return stopClock()
    uncommittedMs += Math.max(0, Math.min(now, activityUntil) - measuredAt)
    measuredAt = now
  }
  function activity() {
    sampleClock()
    if (activeMachine()) activityUntil = Date.now() + inactivityMs
  }
  const prefs = () => ({ audio: machine.audio.status.settings, mode: find('mode').value,
    commentary: find('commentary').checked, clean: find('gameplay-clean').checked, motion: find('motion').checked })
  function applyPreferences(saved) {
    if (!saved) return
    applyingPreferences = true
    machine.audio.update(saved.audio ?? audioDefaults)
    saveAudioSettings(machine.audio)
    if ([...find('mode').options].some(option => option.value === saved.mode)) find('mode').value = saved.mode
    find('commentary').checked = saved.commentary !== false
    find('gameplay-clean').checked = saved.clean === true
    find('motion').checked = saved.motion === true
    find('motion').dispatchEvent(new Event('change'))
    machine.refreshCommentary()
    applyingPreferences = false
  }
  const progress = mountProgress(outlet, async action => {
    await saveFinished
    if (!profile || stale || playing) return storageStatus('Open the saved game as writer and wait for the current result.')
    if (!window.confirm(action === 'all' ? 'Permanently erase all saved Degenerates progress and settings on this browser?' :
      action === 'history' ? 'Permanently clear completed Degenerates game history?' : 'Clear your personal Lore discoveries?')) return
    const candidate = action === 'all' ? createTrial() : createTrial(trial.checkpoint())
    if (action === 'history') candidate.clearHistory()
    const defaults = { audio: audioDefaults, mode: 'Pub Poker', commentary: true, clean: false, motion: motion.matches }
    if (await saveTrial(candidate, {
      lore: action === 'history' ? profile.lore : [],
      ...(action === 'all' ? { settings: defaults } : {})
    }, action === 'all')) {
      if (action === 'all') { applyPreferences(defaults); open(trial) }
      else update()
    }
  }, cents ? jpl : undefined)
  function storageFailure(error) {
    storageStatus(error.message || 'Could not save local progress. Try again.')
    const conflict = /another tab|lost control/i.test(error.message)
    if (conflict) {
      stopClock()
      stale = true
    }
    const retry = find('gameplay-takeover')
    retry.textContent = autoStart && !conflict ? 'Retry loading saved game' : 'Take over saved game'
    retry.hidden = false
    if (autoStart && !reel) label.textContent = 'Saved game unavailable'
    if (reel) update()
  }
  channel?.addEventListener('message', event => {
    if (profile && event.data !== writer) {
      releaseWriter?.()
      releaseWriter = undefined
      stale = true
      stopClock()
      uncommittedMs = 0
      reel?.interrupt()
      storageFailure(new Error('Another tab took control. Use Take over saved game to reload it.'))
    }
  })
  function holdWriter(takeover) {
    if (!navigator.locks || releaseWriter) return Promise.resolve(Boolean(releaseWriter))
    return new Promise((resolve, reject) => {
      navigator.locks.request(writerChannel + '-writer',
        takeover ? { steal: true } : { ifAvailable: true }, lock => {
          if (!lock) {
            reject(new Error('Another tab controls this game. Use Take over saved game to continue here.'))
            return
          }
          return new Promise(release => {
            releaseWriter = release
            resolve(true)
          })
        }).catch(reject)
    })
  }
  async function saveTrial(candidate, changes = {}, resetTime = false) {
    if (!profile || stale || saving) return false
    sampleClock()
    const counted = uncommittedMs
    if (!resetTime) candidate.addActiveTime(counted)
    saving = true
    let finishSave
    saveFinished = new Promise(resolve => { finishSave = resolve })
    if (reel && !playing) update()
    try {
      profile = await store.save(profile, { checkpoint: candidate.checkpoint(), settings: prefs(), ...changes })
      uncommittedMs = Math.max(0, uncommittedMs - counted)
      const showingTrial = game === trial
      trial = resetTime ? createTrial(profile.checkpoint) : candidate
      if (showingTrial) game = trial
      storageStatus('Saved on this browser.')
      progress.render(trial, profile.lore)
      return true
    } catch (error) {
      storageFailure(error)
      return false
    } finally {
      saving = false
      finishSave()
      if (reel && !playing) update()
    }
  }
  async function enterTrial(takeover = false) {
    if (!autoStart) activateSound()
    await saveFinished
    if (saving || playing) return
    saving = true
    try {
      store ??= await openTrialStorage()
      const writerLock = await holdWriter(takeover)
      profile = await store.claim(writer, resume, { checkpoint: trial.checkpoint(), lore: [], settings: prefs() },
        takeover || writerLock)
      try { sessionStorage.setItem(writerKey, resume) } catch { /* Explicit takeover remains available. */ }
      trial = createTrial(profile.checkpoint)
      stale = false
      uncommittedMs = 0
      measuredAt = Date.now()
      activityUntil = 0
      channel?.postMessage(writer)
      find('gameplay-takeover').hidden = true
      storageStatus('Saved on this browser.')
      applyPreferences(profile.settings)
      progress.render(trial, profile.lore)
      open(trial)
    } catch (error) {
      releaseWriter?.()
      releaseWriter = undefined
      storageFailure(error)
    }
    finally { saving = false; if (reel) update() }
  }
  const sound = find('gameplay-sound')
  const activateSound = () => {
    const { muted, master } = machine.audio.status.settings
    if (!muted && master) void machine.audio.enable()
  }
  sound.addEventListener('click', () => {
    const { settings, state } = machine.audio.status
    machine.audio.update({ muted: !settings.muted && state === 'running' })
    saveAudioSettings(machine.audio)
    activateSound()
    checkpoint()
  })
  machine.audio.subscribe(() => {
    const { settings, state, failure } = machine.audio.status
    const on = !settings.muted && state === 'running'
    sound.setAttribute('aria-pressed', String(on))
    sound.textContent = settings.muted ? 'Sound off' : on ? 'Sound on' : failure ? 'Retry sound' : 'Enable sound'
    const message = settings.muted ? 'Sound muted.' : failure ? 'Sound unavailable. Select Retry sound to try again.' : ''
    const status = find('gameplay-sound-status')
    if (status.textContent !== message) status.textContent = message
  })
  const announce = (type, id, feature) => playRoutedCue(machine.audio, { type, id, feature }, 'machine')
  const heldCells = x => heldGrid?.[x].flatMap((id, y) => id === 'chip' ? [y] : []) ?? []
  function showChipValues(completion, animate = false, onRevealed) {
    finishReveal?.()
    reels.querySelector('.chip-reveals')?.remove()
    for (const symbol of reels.querySelectorAll('.chip-underlay')) symbol.classList.remove('chip-underlay')
    const section = find('gameplay-chip-values')
    const list = find('gameplay-chip-list')
    const skip = find('gameplay-reveal-skip')
    section.hidden = !completion?.chips?.length
    list.replaceChildren()
    if (section.hidden) {
      onRevealed?.()
      return
    }
    find('gameplay-chip-total').textContent =
      'Recorded chips ' + jpl(completion.chipTotal) + ' ? Completed feature award ' + jpl(completion.total) +
      (completion.jackpot && game.config.scoring.jackpotReplacesHold ? ' ? Jackpot replaces the chip award' : '')
    const overlay = document.createElement('div')
    overlay.className = 'chip-reveals'
    overlay.setAttribute('aria-hidden', 'true')
    const chips = [...completion.chips].sort((a, b) => a.reel - b.reel || a.row - b.row)
    const windows = reels.querySelectorAll('.reel-window')
    const animations = []
    for (const [index, chip] of chips.entries()) {
      const amount = jpl(chip.value)
      const item = document.createElement('li')
      item.textContent = 'Reel ' + (chip.reel + 1) + ', row ' + (chip.row + 1) + ': ' + amount
      list.append(item)
      const tile = document.createElement('div')
      tile.className = 'chip-tile'
      tile.style.gridArea = (chip.row + 1) + ' / ' + (chip.reel + 1)
      const faces = document.createElement('div')
      faces.className = 'chip-faces'
      const front = document.createElement('span')
      front.className = 'chip-front'
      front.style.backgroundImage = 'url("' + artwork.chip[0] + '")'
      const reverse = document.createElement('span')
      reverse.className = 'chip-reverse'
      reverse.textContent = amount.replace('JPL$', '')
      faces.append(front, reverse)
      tile.append(faces)
      overlay.append(tile)
      windows[chip.reel]?.children[chip.row]?.classList.add('chip-underlay')
      if (animate) animations.push(faces.animate([
        { transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }
      ], { duration: 190, delay: index * Math.min(65, 700 / chips.length), fill: 'both', easing: 'ease-out' }))
    }
    reels.append(overlay)
    if (!animations.length) {
      onRevealed?.()
      return
    }
    function finish(celebrate = false) {
      const restoreFocus = document.activeElement === skip
      for (const animation of animations) animation.cancel()
      skip.hidden = true
      finishReveal = undefined
      if (celebrate) onRevealed?.()
      update()
      if (restoreFocus) spin.focus()
    }
    finishReveal = finish
    skip.hidden = false
    void Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (finishReveal === finish) finish(true)
    })
  }
  find('gameplay-reveal-skip').addEventListener('click', () => {
    finishReveal?.(true)
    spin.focus()
  })
  find('gameplay-result-open').addEventListener('click', () => {
    finishReveal?.(true)
    find('gameplay-result-details').showModal()
  })
  function update() {
    const { state, pending } = game
    const active = state.stack.at(-1)
    const latest = state.results.at(-1)
    const completed = pending ? state.results.at(-2) : latest
    const standaloneHold = completed?.completions.find(summary => summary.type === 'hold' && !summary.parentId)
    const award = standaloneHold?.total ?? completed?.pocketAces?.total ?? completed?.settlement.entries.reduce((total, entry) =>
      total + (entry.reason === 'ordinary-play' ? 0 : entry.amount), 0) ?? 0
    const caption = find('gameplay-win-caption')
    caption.hidden = Boolean(standaloneHold) || !completed?.pocketAces
    caption.textContent = completed?.pocketAces?.completed ? 'Pocket Aces final total' : 'Pocket Aces cumulative total'
    for (const [id, value] of [['balance', state.balance], ['bet', state.amount], ['win', award]]) {
      const meter = find('gameplay-' + id)
      const displayed = jpl(value)
      if (meter.textContent !== displayed) {
        meter.textContent = displayed
        meter.title = displayed
        meter.style.setProperty('--meter-length', displayed.length)
      }
    }
    const locked = Boolean(playing || pending || finishReveal || plate?.moving || (!previewKey && (saving || stale)))
    spin.disabled = locked
    spin.textContent = active ? active.type === 'aces' ? 'FREE SPIN' : 'HOLD & SPIN' : 'SPIN'
    spin.setAttribute('aria-label', active ? `${names[active.type]} next spin` : 'Spin reels once')
    const selections = cents
      ? [['denomination', state.selection.denomination], ['multiplier', state.selection.multiplier]]
      : [['amount', state.amount]]
    for (const [id, value] of selections) {
      const control = find('gameplay-' + id)
      control.value = value
      control.disabled = locked || Boolean(active) || state.queue.length > 0
    }
    find('gameplay-new').disabled = locked || Boolean(previewKey && active)
    find('gameplay-skip').disabled = !playing
    find('gameplay-scope').textContent = previewLabel || (autoStart ? '' : 'Private gameplay trial')
    const parent = state.stack.length === 2 ? state.stack[0] : null
    const banner = find('gameplay-banner')
    const finished = pending ? [] : latest?.completions ?? []
    const displayed = active ?? finished.at(-1)
    banner.hidden = !displayed
    if (displayed) {
      const image = banner.querySelector('img')
      const source = artwork[displayed.type + 'Banner'][0]
      if (image.getAttribute('src') !== source) image.src = source
      const count = active ? `${active.remaining} ${active.type === 'aces' ? 'free ' : ''}spin${active.remaining === 1 ? '' : 's'} remaining` : ''
      const paused = parent ? `Pocket Aces paused · ${parent.remaining} free spin${parent.remaining === 1 ? '' : 's'} remaining` : ''
      const completion = finished.map(summary =>
        `${summary.jackpot ? 'The Ultimate Degenerate' : names[summary.type]} complete · ${jpl(summary.total)}`).join(' · ')
      for (const [field, text] of Object.entries({
        title: active ? (parent ? 'Nested ' : '') + names[active.type] : '',
        count, chips: active?.type === 'hold' ? `CHIPS LOCKED: ${active.chips.length} / 20` : '',
        parent: paused, completion
      })) {
        const node = find('gameplay-banner-' + field)
        if (node.textContent !== text) node.textContent = text
        node.hidden = !text
      }
    }
    find('gameplay-breakdown').textContent = latest ? [
      latest.phase + ' · ' + latest.configuration,
      ...latest.settlement.entries.map(entry => [entry.reason, entry.symbol, entry.featureId,
        entry.ways ? `${entry.ways} ways × ${entry.base / (configuration.scoring.divisor ?? 1)} × ${jpl(latest.amount)} × ${entry.multiplier}` : '',
        jpl(entry.amount)].filter(Boolean).join(' · ')),
      ...(latest.pocketAces ? [
        `Pocket Aces own awards ${jpl(latest.pocketAces.own)} · Nested awards ${jpl(latest.pocketAces.nested)} · Total ${jpl(latest.pocketAces.total)}`
      ] : [])
    ].join('\n') : 'Spin to see a breakdown.'
    tools?.update()
  }
  function restoreGrid(completion = false) {
    const active = game.state.stack.at(-1)
    heldGrid = active?.type === 'hold' ? active.grid : undefined
    const latest = game.state.results.at(-1)
    view.final((completion ? latest?.columns : active?.grid) ?? latest?.columns ?? openingColumns)
    find('gameplay-expansion').replaceChildren()
  }
  async function play() {
    if (playing || finishReveal || plate.moving || reel.phase !== 'ready' || (!previewKey && (saving || stale))) return
    const prior = game.state
    activity()
    const command = { id: crypto.randomUUID(), sessionId: game.state.id, revision: game.state.revision }
    const candidate = previewKey ? game : createTrial(trial.checkpoint())
    const receipt = candidate.play(command)
    if (!receipt.ok) { showError(receipt.reason); return }
    if (!previewKey) {
      const lore = [...profile.lore]
      for (const [id, personality] of Object.entries(candidate.config.lore)) {
        if (receipt.result.phase !== 'hold' && receipt.result.facts.counts[personality] && !lore.some(entry => entry.id === id)) {
          candidate.discoverLore(id, receipt.result.id, true)
          lore.push({ id, resultId: receipt.result.id, at: Date.now() })
        }
      }
      spin.disabled = true
      if (!await saveTrial(candidate, { lore })) { update(); return }
    }
    const restoreBeforeMove = reels.querySelector('.chip-reveals') || plate.moving ||
      result?.feature.events.some(event => event.type === 'jackpot-recognised')
    showChipValues()
    if (restoreBeforeMove) {
      heldGrid = receipt.result.priorGrid
      view.final(prior.stack.at(-1)?.grid ?? prior.results.at(-1)?.columns ?? openingColumns)
    }
    lastCommand = command
    result = receipt.result
    heldGrid = result.priorGrid
    playing = true
    skipped = false
    presentationCancelled = false
    plate.clear()
    finishReveal?.()
    showError('')
    label.textContent = 'Committed result · Presenting'
    update()
    try {
      await reel.activate({ reduced: reducedMotion() || document.hidden })
    } finally {
      game.acknowledge(result.id)
      playing = false
      const active = game.state.stack.at(-1)
      const jackpot = result.feature.events.some(event => event.type === 'jackpot-recognised')
      const completedHold = result.completions.find(summary => summary.type === 'hold')
      if (active && active.grid !== result.columns && !jackpot && !completedHold) restoreGrid()
      else {
        heldGrid = active?.type === 'hold' ? active.grid : undefined
        view.final(result.columns)
        showExpansions(reels, result.facts.expansions, {
          reduced: reducedMotion() || skipped, notes: find('gameplay-expansion')
        })
      }
      label.textContent = autoStart ? 'Complete' : 'Complete · Synthetic result'
      const canCelebrate = () => !presentationCancelled && !stale &&
        !outlet.querySelector('.shell').hidden && !screen.hidden && !document.hidden
      const visible = canCelebrate()
      if (visible) {
        const entry = result.feature.events.find(event => event.type === 'feature-entered')
        const personality = [...result.facts.expansions, ...result.facts.ways]
          .find(({ id }) => id === 'director' || id === 'statistician')
        const topic = jackpot ? 'jackpot' : entry?.frame.parentId ? 'nested' : entry?.frame.type ??
          (result.completions.length ? 'completion' : result.facts.counts.chip === 5 ? 'five' :
            personality?.id ?? (result.facts.expansions.length ? 'expanding' :
              result.facts.counts.spoon ? 'spoon' : 'general'))
        machine.showCommentary(topic)
        if (!skipped) {
          for (const event of result.feature.events) {
            if (event.type === 'feature-entered') announce('feature-introduction', event.frame.id, event.frame.type)
            if (event.type === 'feature-completed' && !event.jackpot) announce('feature-completion', event.frame.id + ':end', event.frame.type)
          }
          if (result.facts.expansions.length) announce('personality-expansion', result.id + ':expand')
          if (result.phase === 'hold' && result.facts.counts.chip > result.priorGrid.flat().filter(id => id === 'chip').length) {
            announce('additional-held-chip', result.id + ':chips')
          }
        }
        if (jackpot) {
          plate.show('jackpot', { reduced: reducedMotion() || skipped, caption: 'Grand Jackpot' })
          if (!skipped) announce('ultimate-degenerate-introduction', result.id + ':jackpot')
        }
      }
      showChipValues(completedHold, visible && !reducedMotion() && !skipped, () => {
        if (jackpot || !result.completions.length || !canCelebrate()) return
        const completion = result.completions.at(-1)
        plate.show('winner', { reduced: reducedMotion() || skipped, caption: names[completion.type] + ' complete' })
        if (!skipped) announce('winner-banner', result.id + ':winner')
      })
      update()
    }
  }
  function open(gameToUse, key, labelText) {
    if (playing) return
    if (!reel) {
      if (!machine.attachPlay(play)) { label.textContent = 'Wait for the demonstration to finish.'; return }
      screen.dataset.gameplay = ''
      view = createReelView(reels, { heldRows: heldCells })
      reel = createReelController({ view, select: () => result.columns, scope: 'private-gameplay',
        emit: event => playRoutedCue(machine.audio, event, 'machine') })
      const layer = document.createElement('div')
      layer.className = 'gameplay-celebration'
      layer.hidden = true
      cabinet.append(layer)
      plate = createCelebration(layer, update)
      if (!autoStart) find('gameplay-start').hidden = true
      find('gameplay-controls').hidden = false
      find('gameplay-meters').hidden = false
      spin.hidden = false
      sound.hidden = false
      menu.hidden = false
      find('gameplay-result-open').hidden = false
      find('gameplay-meters').after(find('gameplay-controls'), screen.querySelector('.console'),
        screen.querySelector('.commentary'))
    }
    if (key) stopClock()
    game = gameToUse
    previewKey = key
    previewLabel = labelText
    lastCommand = undefined
    result = undefined
    plate.clear()
    const completedHold = game.state.results.at(-1)?.completions.find(summary => summary.type === 'hold')
    restoreGrid(Boolean(completedHold))
    showChipValues(completedHold)
    label.textContent = autoStart ? 'Ready' : 'Ready · Private gameplay'
    showError('')
    machine.showCommentary('general')
    update()
    tools?.close()
    outlet.querySelector('[data-view="machine"]').click()
    activateSound()
    spin.focus()
  }
  function cancelPresentation() {
    presentationCancelled = true
    reel?.interrupt()
    plate?.clear()
    finishReveal?.()
    if (reel) update()
  }
  for (const event of ['visibilitychange', 'pagehide']) {
    (event === 'pagehide' ? window : document).addEventListener(event, () => {
      if (event === 'pagehide' || document.hidden) cancelPresentation()
    })
  }
  for (const button of outlet.querySelectorAll('[data-view]:not([data-view="machine"]), .test-entry')) {
    button.addEventListener('click', () => { cancelPresentation(); machine.audio.stop('machine') })
  }
  motion.addEventListener('change', event => {
    if (!event.matches) return
    reel?.interrupt()
    plate?.stop()
    finishReveal?.(true)
    if (reel) update()
  })
  find('gameplay-start')?.addEventListener('click', () => enterTrial())
  const retry = find('gameplay-takeover')
  retry.addEventListener('click', () => enterTrial(!autoStart || stale))
  async function changeAmount(event) {
    activity()
    const candidate = previewKey ? game : createTrial(trial.checkpoint())
    const selection = cents ? { denomination: Number(find('gameplay-denomination').value),
      multiplier: Number(find('gameplay-multiplier').value) } : undefined
    const amount = cents ? selectedAmount(configuration.currency, selection) : Number(event.target.value)
    const change = candidate.amount(amount, selection)
    if (change.ok && !previewKey && !await saveTrial(candidate)) return
    showError(change.ok ? '' : change.reason)
    update()
  }
  for (const id of cents ? ['denomination', 'multiplier'] : ['amount']) {
    find('gameplay-' + id).addEventListener('change', changeAmount)
  }
  find('gameplay-skip').addEventListener('click', () => { skipped = true; reel.interrupt() })
  find('gameplay-new').addEventListener('click', async () => {
    if (!window.confirm('Finalise this session and start a new game? Unplayed feature steps will end.')) return
    const candidate = previewKey ? game : createTrial(trial.checkpoint())
    sampleClock()
    const counted = uncommittedMs
    if (!previewKey) candidate.addActiveTime(counted)
    const replacement = candidate.replace(true, !previewKey)
    if (replacement.ok && !previewKey && !await saveTrial(candidate, {}, true)) return
    showError(replacement.ok ? '' : replacement.reason)
    if (replacement.ok) {
      lastCommand = undefined
      restoreGrid()
      showChipValues()
      plate.clear()
      outlet.querySelector('[data-view="machine"]').click()
      label.textContent = 'Ready · New game'
      machine.showCommentary('general')
    }
    update()
  })
  function checkpoint() {
    sampleClock()
    if (profile && !stale && !saving && !playing && !applyingPreferences) {
      if (!uncommittedMs && profile.leaseUntil - Date.now() > 4000 &&
          JSON.stringify(profile.settings) === JSON.stringify(prefs())) return
      void saveTrial(createTrial(trial.checkpoint()))
    }
  }
  setInterval(() => { if (!document.hidden) checkpoint() }, 3000)
  for (const event of ['pointerdown', 'keydown']) screen.addEventListener(event, activity)
  outlet.addEventListener('input', event => {
    if (event.target.closest('[data-screen="settings"]')) checkpoint()
  })
  outlet.addEventListener('change', event => {
    if (event.target.closest('[data-screen="settings"]')) checkpoint()
  })
  find('reset-settings').addEventListener('click', checkpoint)
  for (const button of outlet.querySelectorAll('[data-view]:not([data-view="machine"]), .test-entry')) {
    button.addEventListener('click', () => { stopClock(); checkpoint() })
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stopClock(); checkpoint() } })
  window.addEventListener('pagehide', () => {
    stopClock()
    checkpoint()
    releaseWriter?.()
    releaseWriter = undefined
  })
  tools = installTools?.({
    get game() { return game },
    get trial() { return trial },
    get profile() { return profile },
    get stale() { return stale },
    get previewKey() { return previewKey },
    get lastCommand() { return lastCommand },
    get playing() { return playing },
    update,
    returnToPlay: () => profile && !stale ? open(trial) : enterTrial(),
    async readSaved() {
      store ??= await openTrialStorage()
      return store.read({ auditHistory: true })
    },
    setPreview(preview, key, title, stayOnCurrentScreen) {
      const labelText = title + ' - Deterministic preview'
      if (!stayOnCurrentScreen) { open(preview, key, labelText); return }
      game = preview
      previewKey = key
      previewLabel = labelText
      lastCommand = undefined
      result = undefined
      plate.clear()
      restoreGrid()
      showChipValues()
      update()
    }
  })
  if (autoStart) return enterTrial()
  void openTrialStorage().then(async opened => {
    store ??= opened
    const saved = await store.read()
    if (!profile && saved) {
      progress.render(createTrial(saved.checkpoint), saved.lore)
      applyPreferences(saved.settings)
      storageStatus('Saved game available. Open private gameplay to resume.')
    }
  }).catch(error => storageStatus(error.message))
}

const labels = {
  pint: 'Pub Pint', chips: 'Ordinary poker chips', hand: 'Poker Hand', spoon: 'Wooden Spoon',
  pineapple: 'Crazy Pineapple', bbq: 'BBQ', bounty: 'Mystery Bounty', reaper: 'Grim Reaper',
  trophy: 'Championship Trophy', host: 'Host', guest: 'Guest', director: 'Tournament Director',
  statistician: 'Statistician', aces: 'Pocket Aces', chip: 'Dedicated JPL logo chip'
}
