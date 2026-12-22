export const eventCategories = Object.freeze({
  start: 'session', result: 'presentation', announce: 'feature', present: 'feature',
  completeFeature: 'feature', return: 'presentation', suspend: 'session', restore: 'session',
  finish: 'session', personality: 'content', commentary: 'content', lore: 'content'
})

const transitions = {
  idle: { start: 'active' },
  active: { result: 'result', finish: 'completed' },
  result: { announce: 'announcement', return: 'active' },
  announcement: { present: 'feature' },
  feature: { announce: 'nestedAnnouncement', completeFeature: 'featureComplete' },
  nestedAnnouncement: { present: 'nested' },
  nested: { completeFeature: 'feature' },
  featureComplete: { return: 'active' }
}
const resumable = new Set(['active', 'result', 'announcement', 'feature', 'nestedAnnouncement', 'nested', 'featureComplete'])
const types = new Set(['aces', 'hold'])
const contentEvents = new Set(['personality', 'commentary', 'lore'])

export function createSession({ scope, sessionId }) {
  if (!scope || !sessionId) throw new TypeError('Session and context are required')
  let phase = 'idle'
  let suspended
  let frames = []
  const events = new Map()
  return {
    get state() {
      return { phase, frames: frames.map(frame => ({ ...frame })), events: [...events.values()] }
    },
    accept(command) {
      const { id, type, feature, contentId } = command
      if (typeof id !== 'string' || !id || !Object.hasOwn(eventCategories, type) || events.has(id)) return false
      let next = transitions[phase]?.[type]
      if (type === 'suspend' && resumable.has(phase)) next = 'recovery'
      if (type === 'restore' && phase === 'recovery') next = suspended
      if (contentEvents.has(type) && resumable.has(phase) && typeof contentId === 'string' && contentId) next = phase
      if (!next) return false
      if (type === 'announce') {
        if (!types.has(feature) || (phase === 'feature' && (frames[0].feature !== 'aces' || feature !== 'hold'))) return false
        frames = [...frames, { feature, id }]
      }
      if (type === 'completeFeature') frames = frames.slice(0, -1)
      if (type === 'suspend') suspended = phase
      if (type === 'restore') suspended = undefined
      phase = next
      events.set(id, Object.freeze({ id, type, category: eventCategories[type], scope, sessionId, feature, contentId }))
      return true
    }
  }
}
