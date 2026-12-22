import { audioCategories } from './audio.mjs'

const key = 'jpl-degenerates-audio-v1'

export function loadAudioSettings() {
  try { return JSON.parse(localStorage.getItem(key)) ?? {} } catch { return {} }
}

export function audioControls() {
  return `<fieldset data-audio-settings><legend>Sound</legend>
    <button type="button" data-enable-audio>Enable audio</button>
    <label><input type="checkbox" data-audio-setting="muted"> Mute all sound</label>
    <label><input type="checkbox" data-audio-setting="spoken"> Spoken commentary</label>
    <label><input type="checkbox" data-audio-setting="announcements"> Spoken feature announcements</label>
    <label><input type="checkbox" data-audio-setting="bubbles"> Speech bubbles</label>
    ${Object.entries({ master: 'Master volume', ...audioCategories }).map(([id, label]) =>
      `<label>${label} <input type="range" min="0" max="100" data-audio-setting="${id}"> <output></output></label>`).join('')}
    <p class="muted" data-audio-status role="status"></p>
  </fieldset>`
}

export function bindAudioControls(container, audio) {
  const fields = container.querySelector('[data-audio-settings]')
  const status = fields.querySelector('[data-audio-status]')
  const inputs = [...fields.querySelectorAll('[data-audio-setting]')]
  const enable = fields.querySelector('[data-enable-audio]')
  enable.addEventListener('click', () => audio.enable())
  for (const input of inputs) input.addEventListener('input', () => {
    const name = input.dataset.audioSetting
    audio.update({ [name]: input.type === 'checkbox' ? input.checked : Number(input.value) })
    saveAudioSettings(audio)
  })
  audio.subscribe(() => {
    const { settings, state, failure } = audio.status
    for (const input of inputs) {
      const name = input.dataset.audioSetting
      if (input.type === 'checkbox') input.checked = settings[name]
      else {
        input.value = settings[name]
        input.nextElementSibling.value = settings[name] + '%'
      }
    }
    enable.disabled = state === 'running'
    const message = failure || (state === 'running' ? (settings.muted ? 'Sound muted.' : 'Audio enabled.') :
      state === 'idle' ? 'Select Enable audio to listen.' : 'Audio paused. Select Enable audio to resume.')
    if (status.textContent !== message) status.textContent = message
  })
}

export function saveAudioSettings(audio) {
  try { localStorage.setItem(key, JSON.stringify(audio.status.settings)) } catch { /* preferences stay in memory */ }
}
