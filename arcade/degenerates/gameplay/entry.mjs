import { start } from '../gate.mjs'
import { createAudio } from '../audio.mjs'
import { loadAudioSettings } from '../audio-settings.mjs'
import { reviewConfiguration } from './gameplay-review-config.mjs'
import { mountGameplay } from './gameplay-ui.mjs'

const gameAudio = createAudio({ visible: () => !document.hidden, preferences: loadAudioSettings() })

start(async (outlet, machine) => {
  const style = document.createElement('link')
  style.rel = 'stylesheet'
  style.href = new URL('./gameplay.css', import.meta.url).href
  await new Promise((resolve, reject) => {
    style.addEventListener('load', resolve, { once: true })
    style.addEventListener('error', () => { style.remove(); reject(new Error('Gameplay styles unavailable')) }, { once: true })
    document.head.append(style)
  })
  await mountGameplay(outlet, machine, { configuration: reviewConfiguration, autoStart: true })
  const back = document.querySelector('#back-to-arcade[href]')
  if (back) {
    const link = back.cloneNode(true)
    link.id = 'gameplay-back-to-arcade'
    outlet.querySelector('[data-screen="help"]').append(link)
  }
}, { gameAudio })
