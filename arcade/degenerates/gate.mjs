import { createApplication } from './application.mjs'
import { branding } from './config.mjs'

export function start(extend, { gameAudio } = {}) {
  const application = createApplication()
  const confirmation = 'jpl-arcade-pub-reels-preview-adult-v1'
  const gate = document.querySelector('#gate')
  const button = document.querySelector('#enter')
  const outlet = document.querySelector('#app')


  document.title = gameAudio ? branding.title : branding.title + ' · Private prototype'
  for (const label of document.querySelectorAll('[data-brand]')) label.textContent = branding[label.dataset.brand]
  const exit = document.querySelector('#exit')
  exit.href = branding.exit
  exit.addEventListener('click', () => {
    try { sessionStorage.removeItem(confirmation) } catch { /* The exit remains available. */ }
  })

  async function enter() {
    if (button.disabled || !application.enter('startup')) return
    button.disabled = true
    if (gameAudio) document.querySelector('#gate-status').textContent = 'Opening the machine…'
    let css
    try {
      css = document.createElement('link')
      css.rel = 'stylesheet'
      css.href = new URL('./machine.css', import.meta.url).href
      const styled = new Promise((resolve, reject) => {
        css.addEventListener('load', resolve, { once: true })
        css.addEventListener('error', () => { css.remove(); reject(new Error('Styles unavailable')) }, { once: true })
      })
      document.head.append(css)
      const [machine] = await Promise.all([import('./machine.mjs'), styled])
      application.enter('studio')
      const view = machine.mount(outlet, branding, application, { gameAudio })
      await extend?.(outlet, view)
      application.enter('ready')
      gate.hidden = true
      outlet.hidden = false
      outlet.querySelector('h1').focus()
    } catch {
      css?.remove()
      application.enter('error')
      document.querySelector('#gate-status').textContent = 'The machine could not load. Try entering again.'
    } finally {
      button.disabled = false
    }
  }

  button.addEventListener('click', () => {
    try { sessionStorage.setItem(confirmation, 'yes') } catch { /* Use this visit only. */ }
    if (gameAudio && !gameAudio.status.settings.muted && gameAudio.status.settings.master) void gameAudio.enable()
    void enter()
  })
  try {
    if (sessionStorage.getItem(confirmation) === 'yes') void enter()
  } catch { /* Keep the gate visible. */ }
}
