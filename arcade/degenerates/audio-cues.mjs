const cueSounds = {
  'manual-activation': 'spin', 'reel-stopped': 'stop', 'feature-bell': 'bell',
  'held-symbol-presentation': 'chip', 'additional-held-chip': 'chip', 'scripted-counter-reset': 'counter',
  'personality-expansion': 'personality', 'feature-completion': 'complete',
  'winner-banner': 'winner', 'ultimate-degenerate-introduction': 'jackpot', 'character-appearance': 'commentary'
}

export function playRoutedCue(audio, event, group) {
  if (event.type === 'presentation-completed') {
    audio.stop(group, event.interrupted ? undefined : 'roll')
    return
  }
  if (event.type === 'nested-feature-introduction') {
    audio.stop(group)
    return
  }
  if (event.type === 'reel-movement-started') {
    audio.play('roll', { group, cue: event.id, repeat: true })
    return
  }
  if (event.type === 'feature-introduction') {
    audio.play(event.feature === 'hold' ? 'chip-clatter' : 'aces', { group, cue: event.id })
    return
  }
  if (event.type === 'feature-bell' && ['aces', 'hold'].includes(event.feature)) return
  const id = cueSounds[event.type]
  if (id && !(id === 'winner' && event.celebration === 'jackpot')) audio.play(id, { group, cue: event.id })
}
