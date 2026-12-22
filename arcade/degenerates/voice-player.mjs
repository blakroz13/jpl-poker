// Presentation adapter. Dialogue selection and speech provider are supplied by the caller.
export function createVoicePlayer(audio, { visible = () => true, expiry = 3500 } = {}) {
  const listeners = new Set()
  const recent = new Set()
  let current
  let status = { active: false, phase: 'idle', voice: '', dialogue: '', source: 'None', error: '', reason: '', selected: '' }
  const history = []
  const notify = () => listeners.forEach(listener => listener())
  function report(details, phase, { error = '', reason = '' } = {}) {
    status = { ...details, active: Boolean(current), phase, error, reason }
    history.push(`${phase} · ${details.dialogue} · ${details.source}${error || reason ? ' · ' + (error || reason) : ''}`)
    if (history.length > 10) history.shift()
    notify()
  }
  function finish(run, phase, options) {
    if (current !== run) return
    current = undefined
    clearTimeout(run.timer)
    run.abort.abort()
    if (run.temporary) run.temporary.stop()
    else audio.stop('voice')
    report(run.details, phase, options)
  }
  function stop(reason = 'Stopped or presentation changed.') {
    if (current) finish(current, 'cancelled', { reason })
  }
  function suppression(line, settings = audio.status.settings) {
    if (!visible()) return 'Page is hidden.'
    if (line.announcement && !settings.announcements) return 'Spoken feature announcements are Off.'
    if (!line.announcement && !settings.spoken) return 'Spoken commentary is Off.'
    if (settings.muted) return 'Master mute is On.'
    if (settings.master <= 0) return 'Master volume is zero.'
    if (settings.voice <= 0) return 'Voice volume is zero.'
    if (audio.status.state !== 'running') return audio.status.failure || 'Enable audio before requesting speech.'
    return ''
  }
  audio.subscribe(() => {
    const { settings } = audio.status
    if (!current) return
    const reason = suppression(current.line, settings)
    if (reason) stop(reason)
    else if (current.temporary && current.volume !== settings.voice * settings.master / 10000) {
      stop('Volume changed. Replay to apply the level to temporary browser speech.')
    }
  })
  async function play(line, { cue, temporary, file, blocked, unavailable } = {}) {
    if (!line) return false
    const asset = line.asset?.approved ? line.asset.src : null
    const recorded = asset || file
    const details = {
      voice: line.voice, dialogue: line.id,
      source: file ? 'Local audition file · Web Audio' : asset ? 'Approved recording · Web Audio' :
        temporary ? 'Local browser speech · Web Speech API' : 'Unavailable',
      selected: file?.name ?? asset ?? temporary?.label ?? ''
    }
    report(details, 'requested')
    const reason = blocked || suppression(line) || (cue && recent.has(cue) ? 'Duplicate cue.' : '') ||
      (current?.line.announcement && !line.announcement ? 'Feature announcement has priority.' : '')
    if (reason) {
      report(details, 'suppressed', { reason })
      return false
    }
    stop('Replaced by a new dialogue request.')
    if (!recorded && !temporary) {
      report(details, 'suppressed', { reason: unavailable || 'Recording pending. Written dialogue is available.' })
      return false
    }
    if (cue) {
      recent.add(cue)
      if (recent.size > 128) recent.delete(recent.values().next().value)
    }
    const { settings } = audio.status
    const run = { line, details, temporary: recorded ? null : temporary, abort: new AbortController(),
      volume: settings.voice * settings.master / 10000 }
    current = run
    report(details, 'pending')
    run.timer = setTimeout(() => finish(run, 'failed', { error: 'Playback expired.' }), expiry)
    const onStart = () => {
      if (current !== run) return
      clearTimeout(run.timer)
      run.timer = setTimeout(() => finish(run, 'failed', { error: 'Playback expired.' }), 8500)
      report(details, 'started')
    }
    try {
      if (recorded) {
        const started = await audio.playVoiceAsset(asset, { file, signal: run.abort.signal, cue: line.id,
          onEnd: cancelled => finish(run, cancelled ? 'cancelled' : 'completed',
            cancelled ? { reason: suppression(line) || 'Audio stopped.' } : undefined) })
        if (started) onStart()
        else finish(run, 'failed', { error: 'Audio unavailable or the playback limit was reached.' })
        return started
      }
      return temporary.play(line, run.volume,
        error => finish(run, error ? 'failed' : 'completed', { error: error || '' }), onStart)
    } catch (error) {
      finish(run, 'failed', { error: error.message })
      return false
    }
  }
  return {
    play, stop,
    get status() { return { ...status, history: [...history] } },
    subscribe(listener) { listeners.add(listener); listener(); return () => listeners.delete(listener) }
  }
}
