import { renderSound, sounds } from './sounds.mjs'

export const audioDefaults = Object.freeze({
  master: 55, reel: 65, feature: 60, commentary: 40, voice: 45,
  muted: false, spoken: false, announcements: false, bubbles: true
})
export const audioCategories = Object.freeze({
  reel: 'Reel and mechanical', feature: 'Feature and musical', commentary: 'Commentary notifications', voice: 'Voice volume'
})
const voiceLimit = 4

export function createAudio({ Context = globalThis.AudioContext ?? globalThis.webkitAudioContext,
  visible = () => true, preferences = {} } = {}) {
  const settings = { ...audioDefaults }
  const active = new Set()
  const recent = new Set()
  const listeners = new Set()
  const buffers = new Map()
  let context, master, enabling, failure = '', lastCue = ''
  let channel = {}
  const notify = () => listeners.forEach(listener => listener())
  function update(patch) {
    for (const key of Object.keys(settings)) {
      if (typeof audioDefaults[key] === 'boolean' && typeof patch[key] === 'boolean') settings[key] = patch[key]
      if (typeof audioDefaults[key] === 'number' && Number.isFinite(patch[key])) settings[key] = Math.max(0, Math.min(100, patch[key]))
    }
    if (master) {
      master.gain.value = (settings.muted ? 0 : settings.master / 100) / voiceLimit
      for (const key of Object.keys(audioCategories)) channel[key].gain.value = settings[key] / 100
    }
    if (settings.muted || !settings.master) stop()
    else for (const entry of active) if (!settings[entry.category]) dispose(entry, true)
    notify()
  }
  function dispose(entry, cancel) {
    if (!active.delete(entry)) return
    entry.source.onended = null
    if (cancel) {
      try { entry.source.stop() } catch { /* already ended */ }
    }
    entry.source.disconnect()
    entry.onEnd?.(cancel)
  }
  function stop(group, id) {
    for (const entry of active) {
      if ((!group || entry.group === group) && (!id || entry.id === id)) dispose(entry, true)
    }
    notify()
  }
  async function enable() {
    if (!visible()) return false
    if (context?.state === 'running') return true
    if (enabling) return enabling
    let timeout
    enabling = (async () => {
      try {
        if (!Context) throw new Error('Web Audio is unavailable')
        if (!context || context.state === 'closed') {
          const next = new Context()
          const output = next.createGain()
          output.connect(next.destination)
          channel = Object.fromEntries(Object.keys(audioCategories).map(category => {
            const gain = next.createGain()
            gain.connect(output)
            return [category, gain]
          }))
          context = next
          master = output
          buffers.clear()
          context.addEventListener('statechange', () => {
            if (context.state !== 'running') stop()
            else { failure = ''; notify() }
          })
          update(settings)
        }
        if (context.state !== 'running') await Promise.race([
          context.resume(), new Promise(resolve => { timeout = setTimeout(resolve, 1000) })
        ])
        if (context.state !== 'running') throw new Error('Playback is suspended. Use Enable audio to retry.')
        failure = ''
        if (!visible()) { suspend(); return false }
        return true
      } catch (error) {
        failure = error.message
        return false
      } finally {
        clearTimeout(timeout)
        notify()
      }
    })()
    try { return await enabling } finally { enabling = undefined }
  }
  function play(id, { cue, group = 'machine', repeat = false, delay = 0, definition = sounds[id] } = {}) {
    if (cue) {
      if (recent.has(cue)) return false
      recent.add(cue)
      if (recent.size > 256) recent.delete(recent.values().next().value)
    }
    if (!definition || !visible() || context?.state !== 'running' || settings.muted ||
      !settings.master || !settings[definition.category] || active.size >= voiceLimit ||
      (repeat && [...active].some(entry => entry.group === group && entry.id === id))) return false
    try {
      let buffer = buffers.get(definition)
      if (!buffer) {
        const samples = renderSound(definition, context.sampleRate)
        buffer = context.createBuffer(1, samples.length, context.sampleRate)
        buffer.getChannelData(0).set(samples)
        buffers.set(definition, buffer)
      }
      return startBuffer(buffer, { id, group, category: definition.category, cue,
        loop: repeat && Boolean(definition.loop), delay })
    } catch (error) {
      failure = error.message
      notify()
      return false
    }
  }
  function startBuffer(buffer, { id, group, category, cue, loop = false, delay = 0, onEnd }) {
    const source = context.createBufferSource()
    const entry = { source, id, group, loop, category, onEnd }
    source.buffer = buffer
    source.loop = loop
    source.connect(channel[category])
    try { source.start(context.currentTime + delay) } catch (error) { source.disconnect(); throw error }
    lastCue = cue ?? id
    active.add(entry)
    source.onended = () => { dispose(entry, false); notify() }
    notify()
    return true
  }
  async function playVoiceAsset(path, { signal, onEnd, cue, file }) {
    const eligible = () => !signal.aborted && visible() && context?.state === 'running' &&
      !settings.muted && settings.master > 0 && settings.voice > 0
    if (!eligible()) return false
    let bytes
    if (file) {
      if (file.size > 2 * 1024 * 1024) throw new Error('Voice audition file must be 2 MiB or smaller.')
      bytes = await file.arrayBuffer()
    } else {
      const url = new URL(path, document.baseURI)
      if (url.origin !== location.origin || !['http:', 'https:'].includes(url.protocol)) throw new Error('Voice asset must be local to this site')
      const response = await fetch(url, { signal, redirect: 'error' })
      if (!response.ok) throw new Error('Voice asset unavailable (HTTP ' + response.status + ')')
      bytes = await response.arrayBuffer()
    }
    if (!eligible()) return false
    const buffer = await context.decodeAudioData(bytes)
    if (!eligible() || active.size >= voiceLimit) return false
    if (buffer.duration > 8) throw new Error('Voice clip must be 8 seconds or shorter.')
    return startBuffer(buffer, { id: cue, cue, group: 'voice', category: 'voice', onEnd })
  }
  function suspend() {
    stop()
    if (context?.state === 'running') context.suspend().catch(() => {})
  }
  update(preferences)
  return {
    enable, play, playVoiceAsset, stop, suspend, update,
    subscribe(listener) { listeners.add(listener); listener(); return () => listeners.delete(listener) },
    get status() {
      return { state: context?.state ?? (failure ? 'unavailable' : 'idle'), failure, lastCue, settings: { ...settings },
        active: [...active].map(({ id, loop, category }) => ({ id, loop, category })) }
    }
  }
}
