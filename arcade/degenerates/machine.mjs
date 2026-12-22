import { selectColumns } from './reel-symbols.mjs'
import { createReelController } from './reel-controller.mjs'
import { createReelView } from './reel-view.mjs'
﻿import { mountHistory } from './history.mjs'
﻿import { commentarySpeakers, fictionalCommentarySpeakers, modes, selectLine, writtenCommentary } from './commentary.mjs'
import { showFeature } from './presentation.mjs'
import { personalResets } from './application.mjs'
import { personalities } from './config.mjs'
import { audioDefaults, createAudio } from './audio.mjs'
import { audioControls, bindAudioControls, loadAudioSettings, saveAudioSettings } from './audio-settings.mjs'
import { playRoutedCue } from './audio-cues.mjs'
import { createVoicePlayer } from './voice-player.mjs'

const icons = ['⌂', '▥', '♛', '▤', '⚙', '?']
const sections = [['machine','Machine'],['history','History'],['stats','Lifetime'],['lore','Player Lore'],['settings','Settings'],['help','Help']]

export function mount(root, brand, application, { gameAudio } = {}) {
  const operational = Boolean(gameAudio)
  root.innerHTML = `
    <div class="pub"></div>
    <div class="shell">
      <main>
        <header class="title">
          <h1 tabindex="-1"><img src="${brand.titleArt}" alt=""></h1>
          <p data-tagline></p>
        </header>
        <section class="machine" data-screen="machine" aria-label="Machine">
          <div class="cabinet">
            <div class="reels" aria-label="Reel symbols"></div>
            <div class="result" role="status">${operational ? 'Opening the machine…' : 'Ready · Symbol demo'}</div>
          </div>
          <section class="commentary" aria-label="Commentary" aria-live="polite">
            <img id="speaker-art" alt="">
            <div><strong id="speaker"></strong><p id="line"></p></div>
          </section>
          <div class="console">
            ${operational ? '' : '<span>Private visual preview</span>'}
            <button type="button" id="spin" class="demo-button" aria-label="Spin reels once" ${operational ? 'disabled' : ''}>SPIN</button>
            ${operational ? '' : '<button type="button" id="alternate">Demo banter</button>'}
          </div>
        </section>
        <nav class="nav" aria-label="Game screens">
          ${sections.map(([id,label],i)=>`<button type="button" data-view="${id}" aria-pressed="${id==='machine'}"><b aria-hidden="true">${icons[i]}</b>${label}</button>`).join('')}
        </nav>
        <section class="panel screen" data-screen="history" hidden>
          <h2>Session history</h2><p class="muted">${operational ? 'Completed games are stored in this browser.' : 'Personal session history will be available after local saving is implemented.'}</p>
          <div class="history-grid" id="history"></div>
        </section>
        <section class="panel screen" data-screen="stats" hidden>
          <h2>Lifetime statistics</h2><p class="muted">${operational ? 'Statistics are stored in this browser.' : 'Personal statistics are pending event persistence.'}</p>
        </section>
        <section class="panel screen" data-screen="lore" hidden>
          <h2>Player Lore</h2><p class="muted">${operational ? 'Discover characters through play.' : 'Browse directly. Character artwork and historical copy are subject to approval.'}</p>
          <div class="lore-grid">
            ${Object.values(personalities).map(([path,label,name,bio]) => `<article><img class="avatar" src="${path}" loading="lazy" alt="${label}"><h3>${name}</h3><p>${bio}</p></article>`).join('')}
            ${operational ? '' : '<article><h3>Historical moments</h3><p>Reserved for sourced and approved JPL stories.</p></article>'}
          </div>
        </section>
        <section class="panel screen" data-screen="settings" hidden>
          <h2>Settings</h2>
          <div class="settings">
            <label for="mode">Commentary mode</label><select id="mode">${modes.map(x=>`<option>${x}</option>`).join('')}</select>
            <label><input type="checkbox" id="commentary" checked> Show commentary</label>
            <label><input type="checkbox" id="motion"> Reduce motion</label>
            ${audioControls()}
            <details><summary>Personal reset options</summary><button type="button" id="reset-settings">Reset Settings</button><p>Other reset options are pending local persistence.</p><ul>${personalResets.filter(name => name !== "Reset Settings").map(name => `<li>${name}</li>`).join('')}</ul></details>
            <button type="button" id="fullscreen">Toggle fullscreen</button><p id="fullscreen-status" role="status"></p>
          </div>
        </section>
        <section class="panel screen" data-screen="help" hidden>
          ${operational ? '' : `<h2>About this prototype</h2>
          <p>SPIN displays a random symbol demonstration with no wagers or prizes. Session saving and personal statistics are pending.</p>
          <p>The entry screen is an 18+ self-declaration. This preview is for private review.</p>`}
        </section>
      </main>
      <footer class="studio"><img src="${brand.studioArt}" alt=""><span></span></footer>
    </div>
    ${operational ? '' : `<dialog id="feature" aria-labelledby="feature-title">
      <div class="feature-mark" aria-hidden="true"></div>
      <p class="eyebrow">Feature presentation mock-up</p>
      <h2 id="feature-title"></h2><p class="feature-detail"></p>
      <p class="muted">Bell cue reserved · no animation or gameplay sequence runs.</p>
      <form method="dialog"><button autofocus>Close preview</button></form>
    </dialog>`}`
  const find = id => root.querySelector('#' + id)
  const audio = gameAudio ?? createAudio({ visible: () => !document.hidden, preferences: loadAudioSettings() })
  const voice = createVoicePlayer(audio, { visible: () => !document.hidden })
  bindAudioControls(root, audio)
  const bubble = root.querySelector('.commentary')
  audio.subscribe(() => { bubble.hidden = !audio.status.settings.bubbles })
  root.querySelector('h1 img').alt = brand.title
  root.querySelector('[data-tagline]').textContent = brand.tagline
  root.querySelector('.studio span').textContent = 'Created by ' + brand.studio + '.'

  root.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
    if (!application.navigate(button.dataset.view)) return
    voice.stop()
    audio.stop()
    root.querySelectorAll('[data-view]').forEach(item => item.setAttribute('aria-pressed', String(item === button)))
    root.querySelectorAll('[data-screen]').forEach(screen => { screen.hidden = screen.dataset.screen !== button.dataset.view })
  }))
  let previousLine
  let activeTopic
  const contextualLines = new Map()
  function line(topic = 'general', contextual = false) {
    const visible = find('commentary').checked
    const mode = find('mode').value
    const clean = find('gameplay-clean')?.checked ?? false
    const choose = selectedTopic => {
      const key = JSON.stringify([selectedTopic, mode, clean])
      const selected = selectLine(writtenCommentary, { topic: selectedTopic, mode,
        enabled: visible, clean, previous: contextual ? contextualLines.get(key) : previousLine,
        preferTone: contextual })
      if (selected && contextual) contextualLines.set(key, selected)
      return selected
    }
    const entry = choose(topic) ?? (contextual && topic !== 'general' ? choose('general') : undefined)
    if (entry) {
      previousLine = entry
      find('speaker-art').src = personalities[entry.speaker][0]
      const speakers = contextual ? fictionalCommentarySpeakers : commentarySpeakers
      find('speaker').textContent = speakers[entry.speaker] + (operational ? '' : ' · fictional sample')
    }
    find('speaker-art').hidden = !entry
    if (!operational) find('alternate').disabled = !visible
    find('line').textContent = entry?.text ?? (visible ? '' : 'Commentary off.')
    find('speaker').hidden = !entry
  }
  const refreshCommentary = () => line(activeTopic, activeTopic !== undefined)
  find('mode').value = 'Pub Poker'
  find('mode').addEventListener('change', refreshCommentary)
  find('commentary').addEventListener('change', refreshCommentary)
  find('alternate')?.addEventListener('click', () => {
    line()
    audio.play('commentary')
  })
  line()
  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)')
  find('motion').checked = systemMotion.matches
  find('motion').addEventListener('change', () => root.classList.toggle('reduce-motion', find('motion').checked))

  find('reset-settings').addEventListener('click', () => {
    if (!window.confirm('Restore the settings for this visit to their defaults?')) return
    find('mode').value = 'Pub Poker'
    find('commentary').checked = true
    if (find('gameplay-clean')) find('gameplay-clean').checked = false
    find('motion').checked = systemMotion.matches
    root.classList.remove('reduce-motion')
    audio.update(audioDefaults)
    saveAudioSettings(audio)
    refreshCommentary()
  })

  const reelElement = root.querySelector('.reels')
  const resultLabel = root.querySelector('.result')
  const spin = find('spin')
  let playOverride
  const reel = operational ? undefined : createReelController({
    select: selectColumns, view: createReelView(reelElement), scope: 'demonstration',
    emit(event) {
      playRoutedCue(audio, event, 'machine')
      reelElement.dispatchEvent(new CustomEvent('reel-presentation', { detail: event }))
    }
  })
  spin.addEventListener('click', async () => {
    if (playOverride) {
      await playOverride()
      return
    }
    const motion = !document.hidden && !systemMotion.matches && !find('motion').checked
    const pending = reel.activate({ reduced: !motion })
    if (!pending) return
    const returnFocus = document.activeElement === spin
    spin.disabled = true
    resultLabel.textContent = 'Spinning · Symbol demo'
    try {
      await pending
      resultLabel.textContent = 'Complete · Symbol demo'
    } finally {
      spin.disabled = false
      if (returnFocus && document.activeElement === document.body && application.state.screen === 'machine' &&
          !root.querySelector('.shell').hidden) spin.focus({ preventScroll: true })
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      reel?.interrupt()
      voice.stop()
      audio.suspend()
    }
  })
  window.addEventListener('pagehide', () => { voice.stop(); audio.suspend() })
  systemMotion.addEventListener('change', event => {
    if (event.matches) {
      reel?.interrupt()
      audio.stop('machine')
    }
  })
  root.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.view !== 'machine') reel?.interrupt()
  }))

  const dialog = find('feature')

  mountHistory(find('history'), [])
  const fullscreen = find('fullscreen')
  if (!document.fullscreenEnabled || !root.requestFullscreen) {
    fullscreen.disabled = true
    find('fullscreen-status').textContent = 'Fullscreen is unavailable in this browser.'
  }
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await root.requestFullscreen()
    } catch {
      find('fullscreen-status').textContent = 'Fullscreen could not be opened.'
    }
  })
  return { audio, voice, refreshCommentary, interruptReels: reel?.interrupt,
    showCommentary(topic) { activeTopic = topic; refreshCommentary() },
    attachPlay(handler) {
      if ((reel && reel.phase !== 'ready') || playOverride) return false
      playOverride = handler
      return true
    },
    showFeature: (feature, options) => showFeature(dialog, feature, options) }
}




