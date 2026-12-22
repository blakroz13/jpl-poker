export const screens = Object.freeze(['machine', 'history', 'stats', 'lore', 'settings', 'help'])
export const inactivityMs = 120_000

export function createApplication() {
  let state = Object.freeze({ phase: 'age', screen: 'machine' })
  const transitions = {
    age: ['startup'],
    startup: ['studio', 'error'],
    studio: ['ready', 'error'],
    ready: ['error'],
    error: ['startup']
  }
  return {
    get state() { return state },
    enter(phase) {
      if (!transitions[state.phase].includes(phase)) return false
      state = Object.freeze({ ...state, phase })
      return true
    },
    navigate(screen) {
      if (state.phase !== 'ready' || !screens.includes(screen) || state.screen === screen) return false
      state = Object.freeze({ ...state, screen })
      return true
    }
  }
}

export function activeDuration({ elapsed, visible, phase, idleFor, threshold = inactivityMs }) {
  if (![elapsed, idleFor, threshold].every(value => Number.isFinite(value) && value >= 0)) throw new RangeError('Invalid timing sample')
  if (!visible || !['active', 'result', 'feature', 'nested'].includes(phase)) return 0
  return Math.max(0, Math.min(elapsed, threshold - (idleFor - elapsed)))
}

export const personalResets = Object.freeze([
  'Start New Game', 'Clear Game History', 'Reset Settings', 'Reset Lore Collection', 'Reset All Progress'
])
